package dev.codingschool.bridge.actions.world;

import com.google.gson.JsonObject;
import dev.codingschool.bridge.actions.Action;
import dev.codingschool.bridge.actions.Args;
import dev.codingschool.bridge.protocol.ActionException;
import org.bukkit.World;

/** {@code world.get_block}: reports which block is at the coordinates. */
public final class GetBlockAction implements Action {

    @Override
    public JsonObject run(Args args) throws ActionException {
        World world = args.world();
        int x = args.getInt("x");
        int y = args.getInt("y");
        int z = args.getInt("z");
        Blocks.checkHeight(world, y);
        return Blocks.describe(world.getBlockAt(x, y, z));
    }
}
