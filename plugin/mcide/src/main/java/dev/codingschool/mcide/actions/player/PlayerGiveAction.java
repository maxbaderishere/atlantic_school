package dev.codingschool.mcide.actions.player;

import com.google.gson.JsonObject;
import dev.codingschool.mcide.actions.Action;
import dev.codingschool.mcide.actions.Args;
import dev.codingschool.mcide.actions.Call;
import dev.codingschool.mcide.actions.Items;
import dev.codingschool.mcide.protocol.ActionException;
import dev.codingschool.mcide.tasks.Task;
import org.bukkit.Location;
import org.bukkit.Material;
import org.bukkit.entity.Player;
import org.bukkit.inventory.ItemStack;

/**
 * {@code player.give}: puts items into the player's inventory, like {@code /give}. What does not
 * fit drops at the player's feet. Forbidden items are refused, see {@link Items}.
 */
public final class PlayerGiveAction implements Action {
    private final Items items;

    public PlayerGiveAction(Items items) {
        this.items = items;
    }

    @Override
    public Task start(Call call) throws ActionException {
        Args args = call.args();
        Player player = Players.find(args);
        Material material = items.item(args);
        int count = items.count(args);

        return Task.instant(() -> {
            int dropped = 0;
            Location feet = player.getLocation();
            for (ItemStack stack : Items.stacks(material, count)) {
                for (ItemStack left : player.getInventory().addItem(stack).values()) {
                    dropped += left.getAmount();
                    feet.getWorld().dropItem(feet, left);
                }
            }

            JsonObject result = new JsonObject();
            result.addProperty("player", player.getName());
            result.addProperty("item", material.getKey().toString());
            result.addProperty("count", count);
            result.addProperty("dropped", dropped);
            return result;
        });
    }
}
