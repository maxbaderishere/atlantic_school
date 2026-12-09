package dev.codingschool.mcide.tasks;

import dev.codingschool.mcide.protocol.ActionException;
import dev.codingschool.mcide.protocol.ErrorCode;
import dev.codingschool.mcide.protocol.Request;
import java.util.ArrayDeque;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ConcurrentLinkedQueue;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.logging.Level;
import java.util.logging.Logger;

/**
 * Queues of the users' requests, served round robin with a block budget per tick.
 *
 * <p>Each owner has a FIFO queue. Every tick the owners take turns: an owner's turn runs the head
 * of its queue for at most {@code blocksPerTurn} units, then the owner goes to the back of the line
 * if it still has work. The tick ends when {@code blocksPerTick} units are spent or no work is left;
 * the line order carries over to the next tick. So a student's huge {@code fill} or tight loop
 * cannot hold up other students or lag the server.
 *
 * <p>{@link #submit} may be called from any thread (the WebSocket threads); {@link #tick},
 * {@link #cancel} and {@link #cancelAll} only on the server main thread. The class has no Bukkit dependency.
 */
public final class TaskScheduler {
    private final int maxQueueSize;
    private final int blocksPerTick;
    private final int blocksPerTurn;
    private final Logger log;

    /** Jobs submitted since the last tick, handed over to the main thread. */
    private final ConcurrentLinkedQueue<Job> incoming = new ConcurrentLinkedQueue<>();
    /** Jobs per owner, waiting or running; checked on submit, so it is shared between threads. */
    private final ConcurrentHashMap<String, AtomicInteger> sizes = new ConcurrentHashMap<>();

    // Main thread only
    private final Map<String, ArrayDeque<Job>> queues = new HashMap<>();
    private final ArrayDeque<String> line = new ArrayDeque<>();
    /** The task of each owner's head job, once started. */
    private final Map<String, Task> started = new HashMap<>();

    /**
     * @param maxQueueSize  most jobs of one student at once; more are refused by {@link #submit}
     *                      (the API's own queue, {@link Request#API_OWNER}, is not limited)
     * @param blocksPerTick units all owners together may use in one tick
     * @param blocksPerTurn units one owner may use before the next owner's turn
     */
    public TaskScheduler(int maxQueueSize, int blocksPerTick, int blocksPerTurn, Logger log) {
        if (maxQueueSize < 1 || blocksPerTick < 1 || blocksPerTurn < 1) {
            throw new IllegalArgumentException("limits must be positive");
        }
        this.maxQueueSize = maxQueueSize;
        this.blocksPerTick = blocksPerTick;
        this.blocksPerTurn = blocksPerTurn;
        this.log = log;
    }

    /**
     * Puts a job at the end of its owner's queue; it starts on a later {@link #tick}.
     *
     * <p>The queue limit is for the students' queues; the API's own queue ({@link
     * Request#API_OWNER}) is unlimited, as those are API requests, not students' code.
     *
     * @return false if the owner's queue is full; the job is then dropped and never completed
     */
    public boolean submit(Job job) {
        AtomicInteger size = sizes.computeIfAbsent(job.owner(), owner -> new AtomicInteger());
        if (size.incrementAndGet() > maxQueueSize && !Request.API_OWNER.equals(job.owner())) {
            size.decrementAndGet();
            return false;
        }
        incoming.add(job);
        return true;
    }

    /** Jobs of the owner waiting or running. */
    public int size(String owner) {
        AtomicInteger size = sizes.get(owner);
        return size == null ? 0 : size.get();
    }

    /** Runs the queues for one tick. Main thread only. */
    public void tick() {
        takeIncoming();

        Budget tick = new Budget(blocksPerTick);
        while (!line.isEmpty() && !tick.exhausted()) {
            String owner = line.pollFirst();
            ArrayDeque<Job> queue = queues.get(owner);
            Budget turn = new Budget(Math.min(blocksPerTurn, tick.remaining()));
            runTurn(queue, turn);
            // At least one unit per turn, so the loop ends even if a task spends nothing
            tick.spend(Math.max(1, turn.used()));
            if (queue.isEmpty()) {
                queues.remove(owner);
            } else {
                line.addLast(owner);
            }
        }
    }

    /** Fails every queued job, for example when the plugin is disabled. Main thread only. */
    public void cancelAll(ErrorCode code, String message) {
        takeIncoming();
        for (ArrayDeque<Job> queue : queues.values()) {
            for (Job job; (job = queue.pollFirst()) != null; ) {
                finish(job);
                job.completion().failed(code, message);
            }
        }
        queues.clear();
        line.clear();
        started.clear();
    }

    /**
     * Fails every job of one owner, waiting or running, for example when their plot is reset: what
     * their code asked for before must not land on the fresh plot. Main thread only.
     */
    public void cancel(String owner, ErrorCode code, String message) {
        takeIncoming();
        ArrayDeque<Job> queue = queues.remove(owner);
        line.remove(owner);
        if (queue == null) {
            return;
        }
        for (Job job; (job = queue.pollFirst()) != null; ) {
            finish(job);
            job.completion().failed(code, message);
        }
    }

    /** Moves the submitted jobs into their owners' queues; a new owner joins the end of the line. */
    private void takeIncoming() {
        for (Job job; (job = incoming.poll()) != null; ) {
            ArrayDeque<Job> queue = queues.computeIfAbsent(job.owner(), owner -> new ArrayDeque<>());
            if (queue.isEmpty()) {
                line.addLast(job.owner());
            }
            queue.addLast(job);
        }
    }

    /** Runs jobs from the head of the queue while the turn has budget. */
    private void runTurn(ArrayDeque<Job> queue, Budget turn) {
        while (!queue.isEmpty() && !turn.exhausted()) {
            Job job = queue.peekFirst();
            boolean done;
            try {
                Task task = started.get(job.owner());
                if (task == null) {
                    task = job.starter().start();
                    started.put(job.owner(), task);
                }
                done = task.step(turn);
                if (done) {
                    queue.pollFirst();
                    finish(job);
                    job.completion().succeeded(task.result());
                }
            } catch (ActionException e) {
                queue.pollFirst();
                finish(job);
                job.completion().failed(e.code(), e.getMessage());
                continue;
            } catch (RuntimeException e) {
                log.log(Level.SEVERE, "Task of " + job.owner() + " failed", e);
                queue.pollFirst();
                finish(job);
                job.completion().failed(ErrorCode.INTERNAL_ERROR, "Internal plugin error");
                continue;
            }
            if (!done) {
                return;  // the task used up the turn; it continues on the owner's next turn
            }
        }
    }

    private void finish(Job job) {
        started.remove(job.owner());
        sizes.get(job.owner()).decrementAndGet();
    }
}
