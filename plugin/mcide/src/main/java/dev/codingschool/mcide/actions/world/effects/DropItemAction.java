package dev.codingschool.mcide.actions.world.effects;

import dev.codingschool.mcide.actions.world.Blocks;
import com.google.gson.JsonObject;
import dev.codingschool.mcide.actions.Action;
import dev.codingschool.mcide.actions.Args;
import dev.codingschool.mcide.actions.Call;
import dev.codingschool.mcide.actions.Items;
import dev.codingschool.mcide.protocol.ActionException;
import dev.codingschool.mcide.tasks.Task;
import dev.codingschool.mcide.workspace.BlockPos;
import org.bukkit.Location;
import org.bukkit.Material;
import org.bukkit.World;
import org.bukkit.inventory.ItemStack;

/**
 * {@code world.drop_item}: drops items in the centre of a block, as if a player threw them there.
 * They lie still, without the random toss of {@code dropItemNaturally}. Forbidden items are
 * refused, see {@link Items}.
 */
public final class DropItemAction implements Action {
    private final Items items;

    public DropItemAction(Items items) {
        this.items = items;
    }

    @Override
    public Task start(Call call) throws ActionException {
        Args args = call.args();
        World world = call.world();
        BlockPos pos = call.blockPos("x", "y", "z");
        Blocks.checkHeight(world, pos.y());
        Material material = items.item(args);
        int count = items.count(args);

        return Task.instant(() -> {
            Location centre = new Location(world, pos.x() + 0.5, pos.y(), pos.z() + 0.5);
            for (ItemStack stack : Items.stacks(material, count)) {
                world.dropItem(centre, stack);
            }

            JsonObject result = new JsonObject();
            result.addProperty("world", world.getName());
            BlockPos local = call.workspace().toLocal(pos);
            result.addProperty("x", local.x());
            result.addProperty("y", local.y());
            result.addProperty("z", local.z());
            result.addProperty("item", material.getKey().toString());
            result.addProperty("count", count);
            return result;
        });
    }
}
