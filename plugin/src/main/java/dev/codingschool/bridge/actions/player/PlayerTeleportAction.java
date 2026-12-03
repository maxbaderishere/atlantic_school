package dev.codingschool.bridge.actions.player;

import com.google.gson.JsonObject;
import dev.codingschool.bridge.actions.Action;
import dev.codingschool.bridge.actions.Args;
import dev.codingschool.bridge.protocol.ActionException;
import dev.codingschool.bridge.protocol.ErrorCode;
import org.bukkit.Bukkit;
import org.bukkit.Location;
import org.bukkit.entity.Player;

/** {@code player.teleport}: moves an online player to the given coordinates in the world they are in. */
public final class PlayerTeleportAction implements Action {

    @Override
    public JsonObject run(Args args) throws ActionException {
        String name = args.getString("player");
        Player player = Bukkit.getPlayerExact(name);
        if (player == null) {
            throw new ActionException(ErrorCode.PLAYER_NOT_FOUND, "Player '" + name + "' is not online");
        }

        Location current = player.getLocation();
        Location target = new Location(
                current.getWorld(),  // stay in the world the player is in
                args.getDouble("x"),
                args.getDouble("y"),
                args.getDouble("z"),
                current.getYaw(),    // keep the direction the player is looking
                current.getPitch()
        );
        player.teleport(target);

        JsonObject result = new JsonObject();
        result.addProperty("player", player.getName());
        result.addProperty("world", target.getWorld().getName());
        result.addProperty("x", target.getX());
        result.addProperty("y", target.getY());
        result.addProperty("z", target.getZ());
        return result;
    }
}