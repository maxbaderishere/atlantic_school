package dev.codingschool.mcide.actions;

import dev.codingschool.mcide.protocol.ActionException;
import dev.codingschool.mcide.tasks.Task;

/**
 * One thing the API can ask the plugin to do, such as {@code world.get_block}: it turns a request
 * into a {@link Task}, which the scheduler runs in the user's turn.
 */
@FunctionalInterface
public interface Action {

    /**
     * Reads and checks the arguments and creates the task. Called on the server main thread when
     * the request reaches the head of its owner's queue, so the Bukkit API is safe to use.
     *
     * @param call the request: its arguments, owner, workspace and block marker
     * @return the task that does the work; {@link Task#instant} for work done in one go
     * @throws ActionException if the request cannot be carried out
     */
    Task start(Call call) throws ActionException;

    /**
     * The queue the request waits in. By default the owner's own, so a student's requests run one
     * after another. An action that must not wait behind the owner's code, or that stops it, such as
     * {@code plot.reset}, takes a queue of its own.
     *
     * @param owner public id of the user the request runs for
     */
    default String queue(String owner) {
        return owner;
    }
}
