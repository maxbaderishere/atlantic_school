package dev.codingschool.mcide.actions.world.blocks;

import com.google.gson.JsonArray;
import com.google.gson.JsonElement;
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
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.bukkit.World;
import org.bukkit.block.data.BlockData;

/**
 * {@code world.place_many}: sets many blocks in one request, each {@code [x, y, z, block]}.
 * The whole list is checked before the first block is set, so a bad entry changes nothing;
 * its error message starts with the entry's index, as {@code blocks[3]: ...}.
 */
public final class PlaceManyAction implements Action {
    private static final Set<String> MODES = Set.of("replace", "destroy", "keep");

    private final int maxBlocks;

    public PlaceManyAction(int maxBlocks) {
        this.maxBlocks = maxBlocks;
    }

    @Override
    public Task start(Call call) throws ActionException {
        Args args = call.args();
        World world = call.world();
        String mode = args.optChoice("mode", "replace", MODES);
        JsonArray list = blocks(args);
        if (list.size() > maxBlocks) {
            throw new ActionException(ErrorCode.TOO_MANY_BLOCKS,
                    "The list has " + list.size() + " blocks, the limit is " + maxBlocks);
        }

        // Many entries usually share a few ids: each is parsed once
        Map<String, BlockData> parsed = new HashMap<>();
        List<Entry> entries = new ArrayList<>(list.size());
        for (int i = 0; i < list.size(); i++) {
            try {
                entries.add(entry(list.get(i), call, world, parsed));
            } catch (ActionException e) {
                throw new ActionException(e.code(), "blocks[" + i + "]: " + e.getMessage());
            }
        }
        return new PlaceManyTask(world, entries, mode, call.marker());
    }

    private static JsonArray blocks(Args args) throws ActionException {
        JsonElement value = args.raw("blocks");
        if (value == null || !value.isJsonArray()) {
            throw new ActionException(ErrorCode.BAD_REQUEST, "'blocks' must be a list of [x, y, z, block]");
        }
        return value.getAsJsonArray();
    }

    /** Reads one {@code [x, y, z, block]} through {@link Call}, so it is checked like the arguments of {@code place}. */
    private static Entry entry(JsonElement element, Call call, World world, Map<String, BlockData> parsed)
            throws ActionException {
        if (!element.isJsonArray() || element.getAsJsonArray().size() != 4) {
            throw new ActionException(ErrorCode.BAD_REQUEST, "must be [x, y, z, block]");
        }
        JsonArray array = element.getAsJsonArray();
        JsonObject named = new JsonObject();
        named.add("x", array.get(0));
        named.add("y", array.get(1));
        named.add("z", array.get(2));
        named.add("block", array.get(3));
        Call one = new Call(new Args(named), call.owner(), call.workspace(), call.marker());

        BlockPos pos = one.blockPos("x", "y", "z");
        Heights.check(world, one.workspace(), pos.y());
        String id = one.args().getString("block");
        BlockData data = parsed.get(id);
        if (data == null) {
            data = Blocks.parse(id);
            parsed.put(id, data);
        }
        return new Entry(pos, data);
    }

    private record Entry(BlockPos pos, BlockData data) {
    }

    /** Sets the blocks in list order, as far as each step's budget goes. */
    private static final class PlaceManyTask implements Task {
        private final World world;
        private final List<Entry> entries;
        private final String mode;
        private final BlockMarker marker;
        private int next;
        private int changed;

        PlaceManyTask(World world, List<Entry> entries, String mode, BlockMarker marker) {
            this.world = world;
            this.entries = entries;
            this.mode = mode;
            this.marker = marker;
        }

        @Override
        public boolean step(Budget budget) {
            // An empty list still spends a unit: every step must
            if (entries.isEmpty()) {
                budget.spend(1);
                return true;
            }
            while (next < entries.size() && !budget.exhausted()) {
                Entry entry = entries.get(next++);
                budget.spend(1);
                // No block updates, as in fill: a large build with physics could set off chains of falling blocks
                var block = world.getBlockAt(entry.pos().x(), entry.pos().y(), entry.pos().z());
                if (Blocks.set(block, entry.data(), mode, false, marker)) {
                    changed++;
                }
            }
            return next >= entries.size();
        }

        @Override
        public JsonObject result() {
            JsonObject result = new JsonObject();
            result.addProperty("changed", changed);
            result.addProperty("count", entries.size());
            return result;
        }
    }
}
