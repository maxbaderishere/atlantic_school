package dev.codingschool.mcide.actions.player;

import com.google.gson.JsonObject;
import dev.codingschool.mcide.actions.Action;
import dev.codingschool.mcide.actions.Args;
import dev.codingschool.mcide.actions.Call;
import dev.codingschool.mcide.actions.world.Blocks;
import dev.codingschool.mcide.protocol.ActionException;
import dev.codingschool.mcide.tasks.Task;
import org.bukkit.Location;
import org.bukkit.entity.Player;

/**
 * {@code player.teleport}: moves the player to coordinates of their workspace, in the world they are
 * in. The target must be inside the workspace and within the world's height, so code cannot drop
 * the player into the void or high enough to fall to death.
 */
public final class PlayerTeleportAction implements Action {

    @Override
    public Task start(Call call) throws ActionException {
        Args args = call.args();
        Player player = Players.find(args);
        double x = args.getDouble("x");
        double y = args.getDouble("y");
        double z = args.getDouble("z");
        double[] world = call.workspace().toWorld(x, y, z);
        Blocks.checkHeight(player.getWorld(), (int) Math.floor(y));

        return Task.instant(() -> {
            Location current = player.getLocation();
            Location target = new Location(
                    current.getWorld(),  // stay in the world the player is in
                    world[0], world[1], world[2],
                    current.getYaw(),    // keep the direction the player is looking
                    current.getPitch());
            player.teleport(target);

            JsonObject result = new JsonObject();
            result.addProperty("player", player.getName());
            result.addProperty("world", target.getWorld().getName());
            result.addProperty("x", x);
            result.addProperty("y", y);
            result.addProperty("z", z);
            return result;
        });
    }
}
