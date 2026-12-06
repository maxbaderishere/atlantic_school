package dev.codingschool.mcide.actions.player;

import com.google.gson.JsonObject;
import dev.codingschool.mcide.actions.Action;
import dev.codingschool.mcide.actions.Args;
import dev.codingschool.mcide.actions.Call;
import dev.codingschool.mcide.actions.Items;
import dev.codingschool.mcide.protocol.ActionException;
import dev.codingschool.mcide.tasks.Task;
import java.util.Optional;
import org.bukkit.Material;
import org.bukkit.entity.Player;
import org.bukkit.inventory.ItemStack;
import org.bukkit.inventory.PlayerInventory;

/**
 * {@code player.clear_inventory}: takes items out of the player's inventory, armour and off hand
 * included, like {@code /clear}. With {@code item} only that item, otherwise everything. Any item
 * may be taken away, forbidden ones too.
 */
public final class PlayerClearInventoryAction implements Action {

    @Override
    public Task start(Call call) throws ActionException {
        Args args = call.args();
        Player player = Players.find(args);
        Optional<String> id = args.optString("item");
        Optional<Material> only = id.isPresent() ? Optional.of(Items.parse(id.get())) : Optional.empty();

        return Task.instant(() -> {
            PlayerInventory inventory = player.getInventory();
            int removed = 0;
            for (int slot = 0; slot < inventory.getSize(); slot++) {
                ItemStack stack = inventory.getItem(slot);
                if (stack == null || stack.getType().isAir()) {
                    continue;
                }
                if (only.isEmpty() || stack.getType() == only.get()) {
                    removed += stack.getAmount();
                    inventory.setItem(slot, null);
                }
            }

            JsonObject result = new JsonObject();
            result.addProperty("player", player.getName());
            result.addProperty("removed", removed);
            return result;
        });
    }
}
