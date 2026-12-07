package dev.codingschool.mcide.actions.world.blocks;

import com.google.gson.JsonObject;
import dev.codingschool.mcide.actions.Action;
import dev.codingschool.mcide.actions.Call;
import dev.codingschool.mcide.marks.BlockMarker;
import dev.codingschool.mcide.protocol.ActionException;
import dev.codingschool.mcide.protocol.Args;
import dev.codingschool.mcide.protocol.ErrorCode;
import dev.codingschool.mcide.rules.Heights;
import dev.codingschool.mcide.tasks.Budget;
import dev.codingschool.mcide.tasks.Task;
import dev.codingschool.mcide.workspace.BlockPos;
import java.util.Set;
import org.bukkit.Material;
import org.bukkit.World;
import org.bukkit.block.data.BlockData;

/**
 * {@code world.fill}: fills a cuboid, like {@code /fill}. A large region is filled over several turns:
 * each block costs one unit of the budget, whether it changes or not.
 */
public final class FillAction implements Action {
    private static final Set<String> MODES = Set.of("replace", "destroy", "keep", "hollow", "outline");

    private final int maxBlocks;

    public FillAction(int maxBlocks) {
        this.maxBlocks = maxBlocks;
    }

    @Override
    public Task start(Call call) throws ActionException {
        Args args = call.args();
        World world = call.world();
        // Both corners must be in the workspace; it is a rectangle, so the whole box then is
        BlockPos a = call.blockPos("x1", "y1", "z1");
        BlockPos b = call.blockPos("x2", "y2", "z2");
        BlockData data = Blocks.parse(args.getString("block"));
        String mode = args.optChoice("mode", "replace", MODES);

        BlockPos min = new BlockPos(Math.min(a.x(), b.x()), Math.min(a.y(), b.y()), Math.min(a.z(), b.z()));
        BlockPos max = new BlockPos(Math.max(a.x(), b.x()), Math.max(a.y(), b.y()), Math.max(a.z(), b.z()));
        Heights.check(world, call.workspace(), min.y());
        Heights.check(world, call.workspace(), max.y());

        long volume = (long) (max.x() - min.x() + 1) * (max.y() - min.y() + 1) * (max.z() - min.z() + 1);
        if (volume > maxBlocks) {
            throw new ActionException(ErrorCode.TOO_MANY_BLOCKS,
                    "Region has " + volume + " blocks, the limit is " + maxBlocks);
        }
        return new FillTask(world, min, max, volume, data, mode, call.marker());
    }

    /** Walks the box block by block, as far as each step's budget goes. */
    private static final class FillTask implements Task {
        private final World world;
        private final BlockPos min;
        private final BlockPos max;
        private final int sizeY;
        private final int sizeZ;
        private final long volume;
        private final BlockData data;
        private final BlockData air = Material.AIR.createBlockData();
        private final String mode;
        private final boolean shell;
        private final BlockMarker marker;
        private long next;
        private int changed;

        FillTask(World world, BlockPos min, BlockPos max, long volume, BlockData data, String mode,
                 BlockMarker marker) {
            this.world = world;
            this.min = min;
            this.max = max;
            this.sizeY = max.y() - min.y() + 1;
            this.sizeZ = max.z() - min.z() + 1;
            this.volume = volume;
            this.data = data;
            this.mode = mode;
            this.shell = mode.equals("hollow") || mode.equals("outline");
            this.marker = marker;
        }

        @Override
        public boolean step(Budget budget) {
            while (next < volume && !budget.exhausted()) {
                int x = min.x() + (int) (next / ((long) sizeY * sizeZ));
                int y = min.y() + (int) (next / sizeZ % sizeY);
                int z = min.z() + (int) (next % sizeZ);
                next++;
                budget.spend(1);
                if (fill(x, y, z)) {
                    changed++;
                }
            }
            return next >= volume;
        }

        private boolean fill(int x, int y, int z) {
            boolean edge = x == min.x() || x == max.x() || y == min.y() || y == max.y()
                    || z == min.z() || z == max.z();
            // No block updates: a large fill with physics could set off chains of falling blocks
            var block = world.getBlockAt(x, y, z);
            if (!shell) {
                return Blocks.set(block, data, mode, false, marker);
            }
            if (edge) {
                return Blocks.set(block, data, "replace", false, marker);
            }
            if (mode.equals("hollow")) {
                return Blocks.set(block, air, "replace", false, marker);
            }
            return false;
        }

        @Override
        public JsonObject result() {
            JsonObject result = new JsonObject();
            result.addProperty("changed", changed);
            result.addProperty("volume", volume);
            return result;
        }
    }
}
