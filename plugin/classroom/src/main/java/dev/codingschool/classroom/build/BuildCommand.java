package dev.codingschool.classroom.build;

import dev.codingschool.api.audit.AuditEntry;
import dev.codingschool.api.audit.AuditLog;
import dev.codingschool.classroom.ClassroomAudit;
import java.time.Clock;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.stream.Stream;
import net.kyori.adventure.text.Component;
import org.bukkit.command.Command;
import org.bukkit.command.CommandSender;
import org.bukkit.command.TabExecutor;
import org.bukkit.entity.Entity;
import org.bukkit.entity.Player;

/**
 * {@code /build}: whether a player may place blocks by hand.
 *
 * <pre>
 * /build                         own mode (classroom.build)
 * /build allow|deny [target]     set the flag, oneself without a target (classroom.build.manage)
 * /build reset [target]          remove the flag, back to the default (classroom.build.manage)
 * /build status [target]         a player's mode (classroom.build.manage for others)
 * </pre>
 *
 * A target is an online player's name or a selector ({@code @a}, {@code @a[distance=..20]}).
 * The console must name a target. Every change goes to the {@link AuditLog}.
 */
public final class BuildCommand implements TabExecutor {
    /** Using {@code /build} to see one's own mode. */
    public static final String PERMISSION = "classroom.build";
    /** Changing anyone's mode and seeing other players' modes. */
    public static final String MANAGE_PERMISSION = "classroom.build.manage";

    private static final List<String> SUBCOMMANDS = List.of("allow", "deny", "reset", "status");
    private static final List<String> SELECTORS = List.of("@a", "@p", "@s");

    private final BuildSettings settings;
    private final AuditLog audit;
    private final Clock clock;

    public BuildCommand(BuildSettings settings, AuditLog audit, Clock clock) {
        this.settings = settings;
        this.audit = audit;
        this.clock = clock;
    }

    @Override
    public boolean onCommand(CommandSender sender, Command command, String label, String[] args) {
        Locale locale = locale(sender);
        if (args.length == 0) {
            if (sender instanceof Player player) {
                player.sendMessage(status(null, player, locale));
            } else {
                sender.sendMessage(BuildText.needTarget(locale));
            }
            return true;
        }
        if (args.length > 2) {
            return false;
        }
        String subcommand = args[0].toLowerCase(Locale.ROOT);
        if (!SUBCOMMANDS.contains(subcommand)) {
            return false;
        }

        List<Player> targets = targets(sender, args.length == 2 ? args[1] : null, locale);
        if (targets == null) {
            return true;
        }
        boolean onlyOneself = targets.size() == 1 && targets.getFirst() == sender;
        if (!onlyOneself || !subcommand.equals("status")) {
            if (!sender.hasPermission(MANAGE_PERMISSION)) {
                sender.sendMessage(BuildText.noPermission(locale));
                return true;
            }
        }

        for (Player target : targets) {
            if (subcommand.equals("status")) {
                sender.sendMessage(status(target == sender ? null : target.getName(), target, locale));
            } else {
                change(sender, subcommand, target, locale);
            }
        }
        return true;
    }

    private void change(CommandSender sender, String subcommand, Player target, Locale locale) {
        if (subcommand.equals("reset")) {
            settings.reset(target);
        } else {
            settings.set(target, BuildMode.parse(subcommand).orElseThrow());
        }
        audit.record(new AuditEntry(clock.instant(), ClassroomAudit.SOURCE, AuditEntry.Party.of(sender), "build." + subcommand,
                AuditEntry.Party.of(target)));

        target.sendMessage(BuildText.changed(settings.mode(target), target.locale()));
        if (target != sender) {
            sender.sendMessage(status(target.getName(), target, locale));
        }
    }

    /**
     * The players a command is about; null after telling the sender why there are none.
     *
     * @param arg a name or a selector; null for the sender themself
     */
    private List<Player> targets(CommandSender sender, String arg, Locale locale) {
        if (arg == null) {
            if (sender instanceof Player player) {
                return List.of(player);
            }
            sender.sendMessage(BuildText.needTarget(locale));
            return null;
        }
        if (!arg.startsWith("@")) {
            Player player = sender.getServer().getPlayerExact(arg);
            if (player == null) {
                sender.sendMessage(BuildText.notOnline(arg, locale));
                return null;
            }
            return List.of(player);
        }

        List<Entity> entities;
        try {
            entities = sender.getServer().selectEntities(sender, arg);
        } catch (IllegalArgumentException e) {
            sender.sendMessage(BuildText.badSelector(arg, locale));
            return null;
        }
        List<Player> players = new ArrayList<>();
        for (Entity entity : entities) {
            if (entity instanceof Player player) {
                players.add(player);
            }
        }
        if (players.isEmpty()) {
            sender.sendMessage(BuildText.nobodyMatched(locale));
            return null;
        }
        return players;
    }

    private Component status(String name, Player player, Locale locale) {
        return BuildText.status(name, settings.mode(player), settings.flag(player).isEmpty(), locale);
    }

    private static Locale locale(CommandSender sender) {
        return sender instanceof Player player ? player.locale() : Locale.ENGLISH;
    }

    @Override
    public List<String> onTabComplete(CommandSender sender, Command command, String alias, String[] args) {
        if (!sender.hasPermission(MANAGE_PERMISSION)) {
            return List.of();
        }
        String typed = args[args.length - 1].toLowerCase(Locale.ROOT);
        Stream<String> options = switch (args.length) {
            case 1 -> SUBCOMMANDS.stream();
            case 2 -> Stream.concat(SELECTORS.stream(),
                    sender.getServer().getOnlinePlayers().stream().map(Player::getName));
            default -> Stream.empty();
        };
        return options.filter(option -> option.toLowerCase(Locale.ROOT).startsWith(typed)).toList();
    }
}
