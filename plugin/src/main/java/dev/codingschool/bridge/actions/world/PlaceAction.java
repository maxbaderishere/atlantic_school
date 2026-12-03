package dev.codingschool.bridge.actions.world;

import com.google.gson.JsonObject;
import dev.codingschool.bridge.actions.Action;
import dev.codingschool.bridge.actions.Args;
import dev.codingschool.bridge.protocol.ActionException;
import java.util.Set;
import org.bukkit.World;
import org.bukkit.block.data.BlockData;

/** {@code world.place}: sets one block, like {@code /setblock}. */
public final class PlaceAction implements Action {
    private static final Set<String> MODES = Set.of("replace", "destroy", "keep");

    @Override
    public JsonObject run(Args args) throws ActionException {
        World world = args.world();
        int x = args.getInt("x");
        int y = args.getInt("y");
        int z = args.getInt("z");
        Blocks.checkHeight(world, y);
        BlockData data = Blocks.parse(args.getString("block"));
        String mode = args.optChoice("mode", "replace", MODES);

        boolean changed = Blocks.set(world.getBlockAt(x, y, z), data, mode, true);

        JsonObject result = new JsonObject();
        result.addProperty("changed", changed);
        return result;
    }
}
