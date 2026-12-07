package dev.codingschool.mcide.actions.world.blocks;

import dev.codingschool.mcide.actions.Action;
import dev.codingschool.mcide.actions.Call;
import dev.codingschool.mcide.protocol.ActionException;
import dev.codingschool.mcide.rules.Heights;
import dev.codingschool.mcide.tasks.Task;
import dev.codingschool.mcide.workspace.BlockPos;
import org.bukkit.World;

/** {@code world.get_block}: reports which block is at the coordinates. */
public final class GetBlockAction implements Action {

    @Override
    public Task start(Call call) throws ActionException {
        World world = call.world();
        BlockPos pos = call.blockPos("x", "y", "z");
        Heights.check(world, call.workspace(), pos.y());
        return Task.instant(() -> Blocks.describe(world.getBlockAt(pos.x(), pos.y(), pos.z()), call.workspace()));
    }
}
