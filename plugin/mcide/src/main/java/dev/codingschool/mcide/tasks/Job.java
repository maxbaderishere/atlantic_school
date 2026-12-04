package dev.codingschool.mcide.tasks;

import com.google.gson.JsonObject;
import dev.codingschool.mcide.protocol.ActionException;
import dev.codingschool.mcide.protocol.ErrorCode;

/**
 * One request waiting in its owner's queue. The task is created only when the job reaches the head
 * of the queue, on the main thread, so the action may read the world while it parses its arguments.
 *
 * @param owner      id of the user the request runs for; each owner has its own queue
 * @param starter    creates the task; may refuse the request with an {@link ActionException}
 * @param completion receives the outcome; called exactly once, on the main thread
 */
public record Job(String owner, Starter starter, Completion completion) {

    /** Creates the task of the job: parses the arguments and checks them. */
    @FunctionalInterface
    public interface Starter {
        Task start() throws ActionException;
    }

    /** Receives the outcome of a job. */
    public interface Completion {
        void succeeded(JsonObject data);

        void failed(ErrorCode code, String message);
    }
}
