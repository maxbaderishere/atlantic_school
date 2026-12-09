package dev.codingschool.core.command;

import dev.codingschool.api.audit.AuditEntry;
import dev.codingschool.api.audit.AuditLog;
import dev.codingschool.api.plots.PlotBounds;
import dev.codingschool.api.plots.PlotCell;
import dev.codingschool.core.plots.PlotGrid;
import dev.codingschool.core.plots.PlotInvites;
import dev.codingschool.core.plots.PlotRegistry;
import java.time.Clock;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Supplier;
import java.util.stream.Stream;
import org.bukkit.Location;
import org.bukkit.OfflinePlayer;
import org.bukkit.Server;
import org.bukkit.World;
import org.bukkit.command.Command;
import org.bukkit.command.CommandSender;
import org.bukkit.command.TabExecutor;
import org.bukkit.entity.Player;
import org.bukkit.event.player.PlayerTeleportEvent;

/**
 * {@code /plot}: getting to plots and sharing one's own.
 *
 * <pre>
 * /plot                 the list of subcommands
 * /plot home            to one's own plot
 * /plot tp|visit &lt;name&gt; to a player's plot: if it is open, if one is in its union, or with core.plot.tp.any
 * /plot list            the online players' plots one may visit, as buttons
 * /plot spawn           to the spawn of the plots world
 * /plot info            whose plot is under one's feet
 * /plot open|close      let visitors onto one's plot or not; closing sends the visitors to the spawn
 * /plot union [name]    invite an online player into one's union; without a name, who builds with whom
 * /plot accept|deny &lt;name&gt;  answer an invitation
 * /plot kick &lt;name&gt;     remove a member from one's union
 * /plot leave &lt;name&gt;    leave the union of that player's plot
 * </pre>
 *
 * A teleport puts the player in the centre of the plot (a student's local {@code (0, 0)}), on top of
 * whatever stands there. A union's members work on the plot by hand and with code, and may visit it
 * when it is closed. Changes of a union and of a plot's openness go to the {@link AuditLog}.
 */
public final class PlotCommand implements TabExecutor {
    /** Using {@code /plot}. */
    public static final String PERMISSION = "core.plot";
    /** Visiting any plot, closed ones too: teachers. */
    public static final String TP_ANY_PERMISSION = "core.plot.tp.any";
    /** The {@code source} of Core's audit entries. */
    public static final String AUDIT_SOURCE = "core";

    private static final List<String> SUBCOMMANDS = List.of(
            "home", "tp", "visit", "list", "spawn", "info", "open", "close", "union", "accept", "deny", "kick", "leave");

    private final Server server;
    private final PlotRegistry plots;
    private final PlotInvites invites;
    private final Supplier<AuditLog> audit;
    private final Clock clock;

    /**
     * @param server  the server, for players and worlds
     * @param plots   Core's plot registry
     * @param invites the invitations into unions waiting for an answer
     * @param audit   the shared audit log; looked up on use, since McIde, which offers it, starts after Core
     * @param clock   the time of the audit entries
     */
    public PlotCommand(Server server, PlotRegistry plots, PlotInvites invites, Supplier<AuditLog> audit,
                       Clock clock) {
        this.server = server;
        this.plots = plots;
        this.invites = invites;
        this.audit = audit;
        this.clock = clock;
    }

    @Override
    public boolean onCommand(CommandSender sender, Command command, String label, String[] args) {
        Locale locale = sender instanceof Player p ? p.locale() : Locale.ENGLISH;
        if (args.length == 0) {
            sender.sendMessage(PlotText.help(locale));
            return true;
        }
        String subcommand = args[0].toLowerCase(Locale.ROOT);
        if (!SUBCOMMANDS.contains(subcommand)) {
            sender.sendMessage(PlotText.help(locale));
            return true;
        }
        if (!(sender instanceof Player player)) {
            sender.sendMessage(PlotText.playersOnly(locale));
            return true;
        }
        String name = args.length > 1 ? args[1] : null;
        boolean needsName = switch (subcommand) {
            case "tp", "visit", "accept", "deny", "kick", "leave" -> true;
            default -> false;
        };
        if (needsName && name == null || args.length > 2) {
            return false;
        }
        switch (subcommand) {
            case "home" -> home(player);
            case "tp", "visit" -> visit(player, name);
            case "list" -> list(player);
            case "spawn" -> spawn(player);
            case "info" -> info(player);
            case "open" -> setClosed(player, false);
            case "close" -> setClosed(player, true);
            case "union" -> union(player, name);
            case "accept" -> answer(player, name, true);
            case "deny" -> answer(player, name, false);
            case "kick" -> kick(player, name);
            case "leave" -> leave(player, name);
            default -> throw new IllegalStateException(subcommand);
        }
        return true;
    }

    private void home(Player player) {
        Optional<PlotCell> cell = plots.ofPlayer(player.getUniqueId());
        if (cell.isEmpty()) {
            player.sendMessage(PlotText.noPlot(player.locale()));
            return;
        }
        if (teleport(player, cell.get())) {
            player.sendMessage(PlotText.home(player.locale()));
        }
    }

    private void visit(Player player, String name) {
        Locale locale = player.locale();
        Optional<UUID> target = uuidOf(name);
        if (target.isEmpty()) {
            player.sendMessage(PlotText.unknownPlayer(name, locale));
            return;
        }
        if (target.get().equals(player.getUniqueId())) {
            home(player);
            return;
        }
        Optional<PlotCell> cell = plots.ofPlayer(target.get());
        String owner = nameOf(target.get());
        if (cell.isEmpty()) {
            player.sendMessage(PlotText.playerHasNoPlot(owner, locale));
            return;
        }
        if (!mayVisit(player, cell.get())) {
            player.sendMessage(PlotText.closed(owner, locale));
            return;
        }
        if (teleport(player, cell.get())) {
            player.sendMessage(PlotText.visiting(owner, locale));
        }
    }

    private boolean mayVisit(Player player, PlotCell cell) {
        return !plots.isClosed(cell) || plots.mayWork(player.getUniqueId(), cell)
                || player.hasPermission(TP_ANY_PERMISSION);
    }

    private void list(Player player) {
        List<String> names = new ArrayList<>();
        for (Player other : server.getOnlinePlayers()) {
            if (other.equals(player)) {
                continue;
            }
            plots.ofPlayer(other.getUniqueId())
                    .filter(cell -> mayVisit(player, cell))
                    .ifPresent(cell -> names.add(other.getName()));
        }
        names.sort(String.CASE_INSENSITIVE_ORDER);
        player.sendMessage(PlotText.list(names, player.locale()));
    }

    private void spawn(Player player) {
        World world = server.getWorld(PlotGrid.WORLD);
        if (world == null) {
            player.sendMessage(PlotText.noWorld(player.locale()));
            return;
        }
        player.teleport(world.getSpawnLocation().toCenterLocation().subtract(0, 0.5, 0),
                PlayerTeleportEvent.TeleportCause.COMMAND);
        player.sendMessage(PlotText.spawn(player.locale()));
    }

    private void info(Player player) {
        Locale locale = player.locale();
        Location at = player.getLocation();
        Optional<PlotCell> cell = plots.cellAt(at.getWorld().getName(), at.getBlockX(), at.getBlockZ());
        if (cell.isEmpty()) {
            player.sendMessage(PlotText.notOnPlot(locale));
            return;
        }
        PlotCell here = cell.get();
        if (plots.isSpawn(here)) {
            player.sendMessage(PlotText.spawnCell(locale));
            return;
        }
        Optional<UUID> owner = plots.playerOf(here);
        if (owner.isEmpty()) {
            player.sendMessage(PlotText.freeCell(here.gx(), here.gz(), locale));
            return;
        }
        player.sendMessage(PlotText.plotInfo(here.gx(), here.gz(), nameOf(owner.get()), plots.isClosed(here),
                names(plots.membersOf(here)), locale));
    }

    private void setClosed(Player player, boolean closed) {
        Locale locale = player.locale();
        Optional<PlotCell> cell = plots.ofPlayer(player.getUniqueId());
        if (cell.isEmpty()) {
            player.sendMessage(PlotText.noPlot(locale));
            return;
        }
        if (!plots.setClosed(cell.get(), closed)) {
            player.sendMessage(PlotText.alreadyClosed(closed, locale));
            return;
        }
        record(player, closed ? "plot.close" : "plot.open", null, cell.get());
        player.sendMessage(PlotText.setClosed(closed, locale));
        if (closed) {
            sendVisitorsAway(player, cell.get());
        }
    }

    /** Sends the players who may not visit the closed plot to the spawn. */
    private void sendVisitorsAway(Player owner, PlotCell cell) {
        PlotBounds bounds = plots.bounds(cell);
        World world = server.getWorld(bounds.world());
        if (world == null) {
            return;
        }
        for (Player other : world.getPlayers()) {
            Location at = other.getLocation();
            if (bounds.contains(world.getName(), at.getBlockX(), at.getBlockZ()) && !mayVisit(other, cell)) {
                other.teleport(world.getSpawnLocation().toCenterLocation().subtract(0, 0.5, 0),
                        PlayerTeleportEvent.TeleportCause.PLUGIN);
                other.sendMessage(PlotText.sentAway(owner.getName(), other.locale()));
            }
        }
    }

    private void union(Player player, String name) {
        Locale locale = player.locale();
        Optional<PlotCell> cell = plots.ofPlayer(player.getUniqueId());
        if (name == null) {
            List<String> hosts = new ArrayList<>();
            for (PlotCell plot : plots.memberOf(player.getUniqueId())) {
                plots.playerOf(plot).ifPresent(host -> hosts.add(nameOf(host)));
            }
            List<String> members = cell.map(plot -> names(plots.membersOf(plot))).orElse(List.of());
            player.sendMessage(PlotText.unions(members, hosts, locale));
            return;
        }
        if (cell.isEmpty()) {
            player.sendMessage(PlotText.noPlot(locale));
            return;
        }
        Player guest = server.getPlayerExact(name);
        if (guest == null) {
            player.sendMessage(PlotText.notOnline(name, locale));
            return;
        }
        if (guest.equals(player)) {
            player.sendMessage(PlotText.notYourself(locale));
            return;
        }
        if (plots.membersOf(cell.get()).contains(guest.getUniqueId())) {
            player.sendMessage(PlotText.alreadyMember(guest.getName(), locale));
            return;
        }
        invites.invite(player.getUniqueId(), guest.getUniqueId());
        player.sendMessage(PlotText.invited(guest.getName(), locale));
        guest.sendMessage(PlotText.invitation(player.getName(), guest.locale()));
    }

    private void answer(Player guest, String name, boolean accept) {
        Locale locale = guest.locale();
        Optional<UUID> host = uuidOf(name);
        if (host.isEmpty() || !invites.take(host.get(), guest.getUniqueId())) {
            guest.sendMessage(PlotText.noInvitation(name, locale));
            return;
        }
        String hostName = nameOf(host.get());
        Player online = server.getPlayer(host.get());
        if (!accept) {
            guest.sendMessage(PlotText.youDeclined(hostName, locale));
            if (online != null) {
                online.sendMessage(PlotText.declined(guest.getName(), online.locale()));
            }
            return;
        }
        Optional<PlotCell> cell = plots.ofPlayer(host.get());
        if (cell.isEmpty()) {
            guest.sendMessage(PlotText.playerHasNoPlot(hostName, locale));
            return;
        }
        plots.addMember(cell.get(), guest.getUniqueId());
        record(guest, "plot.union.join", new AuditEntry.Party(host.get().toString(), hostName), cell.get());
        guest.sendMessage(PlotText.joined(hostName, locale));
        if (online != null) {
            online.sendMessage(PlotText.accepted(guest.getName(), online.locale()));
        }
    }

    private void kick(Player host, String name) {
        Locale locale = host.locale();
        Optional<PlotCell> cell = plots.ofPlayer(host.getUniqueId());
        if (cell.isEmpty()) {
            host.sendMessage(PlotText.noPlot(locale));
            return;
        }
        Optional<UUID> guest = uuidOf(name);
        if (guest.isEmpty() || !plots.removeMember(cell.get(), guest.get())) {
            host.sendMessage(PlotText.notMember(name, locale));
            return;
        }
        String guestName = nameOf(guest.get());
        record(host, "plot.union.kick", new AuditEntry.Party(guest.get().toString(), guestName), cell.get());
        host.sendMessage(PlotText.kicked(guestName, locale));
        Player online = server.getPlayer(guest.get());
        if (online != null) {
            online.sendMessage(PlotText.wasKicked(host.getName(), online.locale()));
        }
    }

    private void leave(Player guest, String name) {
        Locale locale = guest.locale();
        Optional<UUID> host = uuidOf(name);
        Optional<PlotCell> cell = host.flatMap(plots::ofPlayer);
        if (cell.isEmpty() || !plots.removeMember(cell.get(), guest.getUniqueId())) {
            guest.sendMessage(PlotText.notInUnionOf(name, locale));
            return;
        }
        String hostName = nameOf(host.get());
        record(guest, "plot.union.leave", new AuditEntry.Party(host.get().toString(), hostName), cell.get());
        guest.sendMessage(PlotText.left(hostName, locale));
        Player online = server.getPlayer(host.get());
        if (online != null) {
            online.sendMessage(PlotText.memberLeft(guest.getName(), online.locale()));
        }
    }

    /**
     * Puts the player in the centre of the plot, on top of what stands there.
     *
     * @return false after telling the player the world is missing
     */
    private boolean teleport(Player player, PlotCell cell) {
        PlotBounds bounds = plots.bounds(cell);
        World world = server.getWorld(bounds.world());
        if (world == null) {
            player.sendMessage(PlotText.noWorld(player.locale()));
            return false;
        }
        int x = bounds.centerX();
        int z = bounds.centerZ();
        int y = Math.max(bounds.floorY(), world.getHighestBlockYAt(x, z) + 1);
        Location target = new Location(world, x + 0.5, y, z + 0.5, player.getLocation().getYaw(), 0);
        player.teleport(target, PlayerTeleportEvent.TeleportCause.COMMAND);
        return true;
    }

    private void record(Player actor, String action, AuditEntry.Party target, PlotCell cell) {
        AuditLog log = audit.get();
        if (log == null) {
            return;
        }
        log.record(new AuditEntry(clock.instant(), AUDIT_SOURCE, AuditEntry.Party.of(actor), action, target,
                Map.of("world", cell.world(), "gx", String.valueOf(cell.gx()), "gz", String.valueOf(cell.gz()))));
    }

    /** The UUID of a player who is online or has been on the server. */
    private Optional<UUID> uuidOf(String name) {
        Player online = server.getPlayerExact(name);
        if (online != null) {
            return Optional.of(online.getUniqueId());
        }
        OfflinePlayer cached = server.getOfflinePlayerIfCached(name);
        return cached == null ? Optional.empty() : Optional.of(cached.getUniqueId());
    }

    private String nameOf(UUID player) {
        Player online = server.getPlayer(player);
        if (online != null) {
            return online.getName();
        }
        String name = server.getOfflinePlayer(player).getName();
        return name != null ? name : player.toString();
    }

    private List<String> names(Iterable<UUID> players) {
        List<String> names = new ArrayList<>();
        for (UUID player : players) {
            names.add(nameOf(player));
        }
        names.sort(String.CASE_INSENSITIVE_ORDER);
        return names;
    }

    @Override
    public List<String> onTabComplete(CommandSender sender, Command command, String alias, String[] args) {
        if (!(sender instanceof Player player)) {
            return List.of();
        }
        String typed = args[args.length - 1].toLowerCase(Locale.ROOT);
        Stream<String> options = switch (args.length) {
            case 1 -> SUBCOMMANDS.stream();
            case 2 -> switch (args[0].toLowerCase(Locale.ROOT)) {
                case "tp", "visit", "union" -> server.getOnlinePlayers().stream()
                        .filter(other -> !other.equals(player)).map(Player::getName);
                case "accept", "deny" -> invites.hostsInviting(player.getUniqueId()).stream().map(this::nameOf);
                case "kick" -> plots.ofPlayer(player.getUniqueId())
                        .map(cell -> names(plots.membersOf(cell)).stream()).orElse(Stream.empty());
                case "leave" -> plots.memberOf(player.getUniqueId()).stream()
                        .flatMap(cell -> plots.playerOf(cell).stream()).map(this::nameOf);
                default -> Stream.empty();
            };
            default -> Stream.empty();
        };
        return options.filter(option -> option.toLowerCase(Locale.ROOT).startsWith(typed)).toList();
    }
}
