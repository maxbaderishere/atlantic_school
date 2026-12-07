package dev.codingschool.mcide.actions.world.blocks;

import com.google.gson.JsonObject;
import dev.codingschool.mcide.actions.Action;
import dev.codingschool.mcide.actions.Call;
import dev.codingschool.mcide.protocol.ActionException;
import dev.codingschool.mcide.protocol.Args;
import dev.codingschool.mcide.rules.Heights;
import dev.codingschool.mcide.tasks.Task;
import dev.codingschool.mcide.workspace.BlockPos;
import java.util.Set;
import org.bukkit.World;
import org.bukkit.block.data.BlockData;

/** {@code world.place}: sets one block, like {@code /setblock}. */
public final class PlaceAction implements Action {
    private static final Set<String> MODES = Set.of("replace", "destroy", "keep");

    @Override
    public Task start(Call call) throws ActionException {
        Args args = call.args();
        World world = call.world();
        BlockPos pos = call.blockPos("x", "y", "z");
        Heights.check(world, call.workspace(), pos.y());
        BlockData data = Blocks.parse(args.getString("block"));
        String mode = args.optChoice("mode", "replace", MODES);

        return Task.instant(() -> {
            boolean changed = Blocks.set(world.getBlockAt(pos.x(), pos.y(), pos.z()), data, mode, true, call.marker());
            JsonObject result = new JsonObject();
            result.addProperty("changed", changed);
            return result;
        });
    }
}
