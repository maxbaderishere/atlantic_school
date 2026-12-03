package dev.codingschool.bridge.protocol;

import com.google.gson.JsonNull;
import com.google.gson.JsonObject;

/** Builds response messages: {@code {"id", "ok", "data", "error"}}. */
public final class Responses {
    private Responses() {
    }

    public static String ok(long id, JsonObject data) {
        JsonObject response = new JsonObject();
        response.addProperty("id", id);
        response.addProperty("ok", true);
        response.add("data", data);
        response.add("error", JsonNull.INSTANCE);
        return response.toString();
    }

    /** Builds an error response; {@code id} is null when the request id could not be read. */
    public static String error(Long id, ErrorCode code, String message) {
        JsonObject error = new JsonObject();
        error.addProperty("code", code.wireName());
        error.addProperty("message", message);

        JsonObject response = new JsonObject();
        if (id == null) {
            response.add("id", JsonNull.INSTANCE);
        } else {
            response.addProperty("id", id);
        }
        response.addProperty("ok", false);
        response.add("data", JsonNull.INSTANCE);
        response.add("error", error);
        return response.toString();
    }
}
