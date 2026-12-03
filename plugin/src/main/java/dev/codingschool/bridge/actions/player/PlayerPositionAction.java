package dev.codingschool.bridge.actions.player;

import com.google.gson.JsonObject;
import dev.codingschool.bridge.actions.Action;
import dev.codingschool.bridge.actions.Args;
import dev.codingschool.bridge.protocol.ActionException;
import dev.codingschool.bridge.protocol.ErrorCode;
import org.bukkit.Bukkit;
import org.bukkit.Location;
import org.bukkit.entity.Player;

/** {@code player.position}: reports where an online player stands and looks. */
public final class PlayerPositionAction implements Action {

    @Override
    public JsonObject run(Args args) throws ActionException {
        String name = args.getString("player");
        Player player = Bukkit.getPlayerExact(name);
        if (player == null) {
            throw new ActionException(ErrorCode.PLAYER_NOT_FOUND, "Player '" + name + "' is not online");
        }
        Location location = player.getLocation();

        JsonObject result = new JsonObject();
        result.addProperty("player", player.getName());
        result.addProperty("world", location.getWorld().getName());
        result.addProperty("x", location.getX());
        result.addProperty("y", location.getY());
        result.addProperty("z", location.getZ());
        result.addProperty("yaw", location.getYaw());
        result.addProperty("pitch", location.getPitch());
        result.addProperty("block_x", location.getBlockX());
        result.addProperty("block_y", location.getBlockY());
        result.addProperty("block_z", location.getBlockZ());
        return result;
    }
}
