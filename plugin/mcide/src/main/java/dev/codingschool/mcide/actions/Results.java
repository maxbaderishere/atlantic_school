package dev.codingschool.mcide.actions;

import com.google.gson.JsonObject;
import dev.codingschool.mcide.workspace.BlockPos;
import dev.codingschool.mcide.workspace.Vec3;
import dev.codingschool.mcide.workspace.Workspace;
import org.bukkit.Location;
import org.bukkit.World;

/** Parts of the answers that many actions share: positions, in the coordinates of the owner's workspace. */
public final class Results {
    private Results() {
    }

    /** Adds where a block is: {@code world}, then its {@code x}, {@code y}, {@code z} in the workspace. */
    public static void block(JsonObject result, Workspace workspace, World world, BlockPos worldPos) {
        BlockPos local = workspace.toLocal(worldPos);
        result.addProperty("world", world.getName());
        result.addProperty("x", local.x());
        result.addProperty("y", local.y());
        result.addProperty("z", local.z());
    }

    /** Adds an exact position, such as where an entity stands: its {@code x}, {@code y}, {@code z} in the workspace. */
    public static void exact(JsonObject result, Workspace workspace, Location location) {
        Vec3 local = workspace.toLocal(new Vec3(location.getX(), location.getY(), location.getZ()));
        result.addProperty("x", local.x());
        result.addProperty("y", local.y());
        result.addProperty("z", local.z());
    }
}
