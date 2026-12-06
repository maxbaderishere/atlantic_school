package dev.codingschool.mcide.actions.player;

import com.google.gson.JsonObject;
import dev.codingschool.mcide.actions.Action;
import dev.codingschool.mcide.actions.Args;
import dev.codingschool.mcide.actions.Call;
import dev.codingschool.mcide.actions.world.Blocks;
import dev.codingschool.mcide.protocol.ActionException;
import dev.codingschool.mcide.tasks.Task;
import dev.codingschool.mcide.workspace.Vec3;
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
        Vec3 target = call.workspace().toWorld(new Vec3(x, y, z));
        Blocks.checkHeight(player.getWorld(), (int) Math.floor(y));

        return Task.instant(() -> {
            Location current = player.getLocation();
            Location destination = new Location(
                    current.getWorld(),  // stay in the world the player is in
                    target.x(), target.y(), target.z(),
                    current.getYaw(),    // keep the direction the player is looking
                    current.getPitch());
            player.teleport(destination);

            JsonObject result = new JsonObject();
            result.addProperty("player", player.getName());
            result.addProperty("world", destination.getWorld().getName());
            result.addProperty("x", x);
            result.addProperty("y", y);
            result.addProperty("z", z);
            return result;
        });
    }
}
