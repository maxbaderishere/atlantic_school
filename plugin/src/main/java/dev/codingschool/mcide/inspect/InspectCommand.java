package dev.codingschool.mcide.inspect;

import java.util.List;
import java.util.Locale;
import org.bukkit.command.Command;
import org.bukkit.command.CommandSender;
import org.bukkit.command.TabExecutor;
import org.bukkit.entity.Player;

/** {@code /inspect [on|off]}: turns the block inspector on or off for oneself; with no argument, toggles it. */
public final class InspectCommand implements TabExecutor {
    private static final List<String> MODES = List.of("on", "off");

    private final InspectorSettings settings;

    public InspectCommand(InspectorSettings settings) {
        this.settings = settings;
    }

    @Override
    public boolean onCommand(CommandSender sender, Command command, String label, String[] args) {
        if (!(sender instanceof Player player)) {
            sender.sendMessage("Only a player can use /" + label);
            return true;
        }
        if (args.length > 1) {
            return false;
        }

        boolean on;
        if (args.length == 0) {
            on = !settings.isOn(player);
        } else {
            String mode = args[0].toLowerCase(Locale.ROOT);
            if (!MODES.contains(mode)) {
                return false;
            }
            on = mode.equals("on");
        }
        settings.setOn(player, on);
        player.sendMessage(InspectorText.toggled(on, player.locale()));
        return true;
    }

    @Override
    public List<String> onTabComplete(CommandSender sender, Command command, String alias, String[] args) {
        if (args.length != 1) {
            return List.of();
        }
        String typed = args[0].toLowerCase(Locale.ROOT);
        return MODES.stream().filter(mode -> mode.startsWith(typed)).toList();
    }
}
