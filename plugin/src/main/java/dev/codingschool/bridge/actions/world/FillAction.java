package dev.codingschool.bridge.actions.world;

import com.google.gson.JsonObject;
import dev.codingschool.bridge.actions.Action;
import dev.codingschool.bridge.actions.Args;
import dev.codingschool.bridge.protocol.ActionException;
import dev.codingschool.bridge.protocol.ErrorCode;
import java.util.Set;
import org.bukkit.Material;
import org.bukkit.World;
import org.bukkit.block.data.BlockData;

/** {@code world.fill}: fills a cuboid, like {@code /fill}. */
public final class FillAction implements Action {
    private static final Set<String> MODES = Set.of("replace", "destroy", "keep", "hollow", "outline");

    private final int maxBlocks;

    public FillAction(int maxBlocks) {
        this.maxBlocks = maxBlocks;
    }

    @Override
    public JsonObject run(Args args) throws ActionException {
        World world = args.world();
        int x1 = args.getInt("x1");
        int y1 = args.getInt("y1");
        int z1 = args.getInt("z1");
        int x2 = args.getInt("x2");
        int y2 = args.getInt("y2");
        int z2 = args.getInt("z2");
        BlockData data = Blocks.parse(args.getString("block"));
        String mode = args.optChoice("mode", "replace", MODES);

        int minX = Math.min(x1, x2), maxX = Math.max(x1, x2);
        int minY = Math.min(y1, y2), maxY = Math.max(y1, y2);
        int minZ = Math.min(z1, z2), maxZ = Math.max(z1, z2);
        Blocks.checkHeight(world, minY);
        Blocks.checkHeight(world, maxY);

        long volume = (long) (maxX - minX + 1) * (maxY - minY + 1) * (maxZ - minZ + 1);
        if (volume > maxBlocks) {
            throw new ActionException(ErrorCode.TOO_MANY_BLOCKS,
                    "Region has " + volume + " blocks, the limit is " + maxBlocks);
        }

        BlockData air = Material.AIR.createBlockData();
        boolean shell = mode.equals("hollow") || mode.equals("outline");
        int changed = 0;
        for (int x = minX; x <= maxX; x++) {
            for (int y = minY; y <= maxY; y++) {
                for (int z = minZ; z <= maxZ; z++) {
                    boolean edge = x == minX || x == maxX || y == minY || y == maxY || z == minZ || z == maxZ;
                    // No block updates: a large fill with physics could set off chains of falling blocks
                    var block = world.getBlockAt(x, y, z);
                    boolean set;
                    if (!shell) {
                        set = Blocks.set(block, data, mode, false);
                    } else if (edge) {
                        set = Blocks.set(block, data, "replace", false);
                    } else if (mode.equals("hollow")) {
                        set = Blocks.set(block, air, "replace", false);
                    } else {
                        set = false;
                    }
                    if (set) {
                        changed++;
                    }
                }
            }
        }

        JsonObject result = new JsonObject();
        result.addProperty("changed", changed);
        result.addProperty("volume", volume);
        return result;
    }
}
