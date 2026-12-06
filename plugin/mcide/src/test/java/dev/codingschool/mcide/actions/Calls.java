package dev.codingschool.mcide.actions;

import com.google.gson.JsonParser;
import dev.codingschool.mcide.marks.BlockMarker;
import dev.codingschool.mcide.protocol.Args;
import dev.codingschool.mcide.workspace.WholeWorld;
import dev.codingschool.mcide.workspace.Workspace;

/** Builds the {@link Call}s that the action tests start actions with. */
final class Calls {
    /** Owner of the calls that do not name one. */
    static final String OWNER = "test-owner";

    private Calls() {
    }

    /** A call of {@link #OWNER} in the whole world that marks no blocks. */
    static Call call(String json) {
        return call(json, WholeWorld.INSTANCE);
    }

    /** A call of {@link #OWNER} in the workspace that marks no blocks. */
    static Call call(String json, Workspace workspace) {
        return call(json, OWNER, workspace, BlockMarker.NONE);
    }

    static Call call(String json, String owner, Workspace workspace, BlockMarker marker) {
        return new Call(new Args(JsonParser.parseString(json).getAsJsonObject()), owner, workspace, marker);
    }
}
