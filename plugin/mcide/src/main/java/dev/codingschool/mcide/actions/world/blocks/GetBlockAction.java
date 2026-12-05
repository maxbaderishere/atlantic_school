package dev.codingschool.mcide.actions.world.blocks;

import dev.codingschool.mcide.actions.world.Blocks;
import dev.codingschool.mcide.actions.Action;
import dev.codingschool.mcide.actions.Args;
import dev.codingschool.mcide.protocol.ActionException;
import dev.codingschool.mcide.tasks.Task;
import dev.codingschool.mcide.workspace.BlockPos;
import org.bukkit.World;

/** {@code world.get_block}: reports which block is at the coordinates. */
public final class GetBlockAction implements Action {

    @Override
    public Task start(Args args) throws ActionException {
        World world = args.world();
        BlockPos pos = args.blockPos("x", "y", "z");
        Blocks.checkHeight(world, pos.y());
        return Task.instant(() -> Blocks.describe(world.getBlockAt(pos.x(), pos.y(), pos.z()), args.workspace()));
    }
}
