package dev.codingschool.mcide.actions.player;

import com.google.gson.JsonArray;
import com.google.gson.JsonObject;
import dev.codingschool.mcide.actions.Action;
import dev.codingschool.mcide.actions.Call;
import dev.codingschool.mcide.protocol.ActionException;
import dev.codingschool.mcide.tasks.Task;
import org.bukkit.entity.Player;
import org.bukkit.inventory.ItemStack;
import org.bukkit.inventory.PlayerInventory;

/**
 * {@code player.get_inventory}: what lies in the player's inventory, slot by slot, armour and off
 * hand included. Empty slots are left out. The {@code mc} module sums it up as item → count.
 */
public final class PlayerGetInventoryAction implements Action {

    @Override
    public Task start(Call call) throws ActionException {
        Player player = Players.find(call.args());

        return Task.instant(() -> {
            PlayerInventory inventory = player.getInventory();
            JsonArray slots = new JsonArray();
            for (int slot = 0; slot < inventory.getSize(); slot++) {
                ItemStack stack = inventory.getItem(slot);
                if (stack == null || stack.getType().isAir()) {
                    continue;
                }
                JsonObject entry = new JsonObject();
                entry.addProperty("slot", slot);
                entry.addProperty("item", stack.getType().getKey().toString());
                entry.addProperty("count", stack.getAmount());
                slots.add(entry);
            }

            JsonObject result = new JsonObject();
            result.addProperty("player", player.getName());
            result.add("slots", slots);
            return result;
        });
    }
}
