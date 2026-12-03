package dev.codingschool.bridge.actions;

import com.google.gson.JsonObject;
import dev.codingschool.bridge.protocol.ActionException;

/** One thing the API can ask the plugin to do, such as {@code world.get_block}. */
@FunctionalInterface
public interface Action {

    /**
     * Runs the action. Always called on the server main thread, so the Bukkit API is safe to use.
     *
     * @param args the request arguments
     * @return the {@code data} of the response
     * @throws ActionException if the request cannot be carried out
     */
    JsonObject run(Args args) throws ActionException;
}
