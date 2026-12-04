package dev.codingschool.mcide.actions.player;

import com.google.gson.JsonObject;
import dev.codingschool.mcide.actions.Action;
import dev.codingschool.mcide.actions.Args;
import dev.codingschool.mcide.protocol.ActionException;
import dev.codingschool.mcide.tasks.Task;
import dev.codingschool.mcide.workspace.BlockPos;
import org.bukkit.Location;
import org.bukkit.entity.Player;

/** {@code player.position}: reports where the player stands and looks, in workspace coordinates. */
public final class PlayerPositionAction implements Action {

    @Override
    public Task start(Args args) throws ActionException {
        Player player = Players.find(args);
        return Task.instant(() -> {
            Location location = player.getLocation();
            double[] exact = args.workspace().toLocal(location.getX(), location.getY(), location.getZ());
            BlockPos block = args.workspace().toLocal(
                    new BlockPos(location.getBlockX(), location.getBlockY(), location.getBlockZ()));

            JsonObject result = new JsonObject();
            result.addProperty("player", player.getName());
            result.addProperty("world", location.getWorld().getName());
            result.addProperty("x", exact[0]);
            result.addProperty("y", exact[1]);
            result.addProperty("z", exact[2]);
            result.addProperty("yaw", location.getYaw());
            result.addProperty("pitch", location.getPitch());
            result.addProperty("block_x", block.x());
            result.addProperty("block_y", block.y());
            result.addProperty("block_z", block.z());
            return result;
        });
    }
}
