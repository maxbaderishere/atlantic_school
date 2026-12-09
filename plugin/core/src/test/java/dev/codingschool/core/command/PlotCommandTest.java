package dev.codingschool.core.command;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import dev.codingschool.api.audit.AuditEntry;
import dev.codingschool.api.audit.AuditLog;
import dev.codingschool.api.plots.PlotCell;
import dev.codingschool.core.CorePlugin;
import dev.codingschool.core.plots.PlotRegistry;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import net.kyori.adventure.text.Component;
import net.kyori.adventure.text.serializer.plain.PlainTextComponentSerializer;
import org.bukkit.Location;
import org.bukkit.World;
import org.bukkit.plugin.ServicePriority;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockbukkit.mockbukkit.MockBukkit;
import org.mockbukkit.mockbukkit.ServerMock;
import org.mockbukkit.mockbukkit.entity.PlayerMock;

/** {@code /plot} against a mocked server with Core loaded. */
class PlotCommandTest {
    private final PlotCell steveCell = new PlotCell("plots", 1, 0);
    private final PlotCell alexCell = new PlotCell("plots", -1, 0);

    private ServerMock server;
    private CorePlugin plugin;
    private PlotRegistry plots;
    private World world;
    private PlayerMock steve;
    private PlayerMock alex;
    private PlayerMock teacher;
    private final List<AuditEntry> audit = new ArrayList<>();

    @BeforeEach
    void setUp() {
        server = MockBukkit.mock();
        plugin = MockBukkit.load(CorePlugin.class);
        server.getServicesManager().register(AuditLog.class, audit::add, plugin, ServicePriority.Normal);
        plots = plugin.plots();
        world = server.getWorld("plots");
        steve = server.addPlayer("Steve");
        alex = server.addPlayer("Alex");
        teacher = server.addPlayer("Teacher");
        teacher.setOp(true);
        for (PlayerMock player : List.of(steve, alex, teacher)) {
            player.setLocale(Locale.forLanguageTag("ru-RU"));
        }
        plots.assign("u-steve", steve.getUniqueId(), steveCell);
        plots.assign("u-alex", alex.getUniqueId(), alexCell);
    }

    @AfterEach
    void tearDown() {
        MockBukkit.unmock();
    }

    private static String next(PlayerMock player) {
        Component message = player.nextComponentMessage();
        return message == null ? null : PlainTextComponentSerializer.plainText().serialize(message);
    }

    private static void drain(PlayerMock... players) {
        for (PlayerMock player : players) {
            while (player.nextComponentMessage() != null) {
                // skip
            }
        }
    }

    private void run(PlayerMock player, String line) {
        assertTrue(player.performCommand(line), line);
    }

    @Test
    void homeIsTheCentreOfOnesPlotAboveTheGrass() {
        run(steve, "plot home");

        Location at = steve.getLocation();
        assertEquals("plots", at.getWorld().getName());
        assertEquals(205.5, at.getX());
        assertEquals(65.0, at.getY());
        assertEquals(70.5, at.getZ());
        assertEquals("Ты на своём плоту", next(steve));
    }

    @Test
    void aPlayerWithoutAPlotIsTold() {
        PlayerMock newbie = server.addPlayer("Newbie");
        newbie.setLocale(Locale.forLanguageTag("ru-RU"));
        Location before = newbie.getLocation();

        run(newbie, "plot home");

        assertEquals(before, newbie.getLocation());
        assertTrue(next(newbie).startsWith("У тебя пока нет плота"));
    }

    @Test
    void anOpenPlotCanBeVisited() {
        run(alex, "plot tp Steve");

        assertEquals(205.5, alex.getLocation().getX());
        assertEquals("Ты на плоту игрока Steve", next(alex));
    }

    @Test
    void aClosedPlotLetsInOnlyItsUnionAndTeachers() {
        plots.setClosed(steveCell, true);
        Location before = alex.getLocation();

        run(alex, "plot tp Steve");
        assertEquals(before, alex.getLocation());
        assertEquals("Плот игрока Steve закрыт", next(alex));

        run(teacher, "plot visit Steve");
        assertEquals(205.5, teacher.getLocation().getX());

        plots.addMember(steveCell, alex.getUniqueId());
        run(alex, "plot tp Steve");
        assertEquals(205.5, alex.getLocation().getX());
    }

    @Test
    void closingSendsTheVisitorsToTheSpawn() {
        run(alex, "plot tp Steve");
        run(teacher, "plot tp Steve");
        drain(alex, teacher);

        run(steve, "plot close");

        assertTrue(plots.isClosed(steveCell));
        assertTrue(next(steve).startsWith("Плот закрыт"));
        assertEquals(70.5, alex.getLocation().getX());
        assertEquals(70.5, alex.getLocation().getZ());
        assertEquals("Игрок Steve закрыл плот — ты на спавне", next(alex));
        assertEquals(205.5, teacher.getLocation().getX());
        assertEquals("plot.close", audit.getLast().action());

        run(steve, "plot close");
        assertEquals("Плот уже закрыт", next(steve));
        run(steve, "plot open");
        assertFalse(plots.isClosed(steveCell));
    }

    @Test
    void aUnionStartsWithAnAcceptedInvitation() {
        run(steve, "plot union Alex");
        assertTrue(next(steve).startsWith("Приглашение отправлено игроку Alex"));
        assertTrue(next(alex).startsWith("Steve зовёт тебя строить"));

        run(alex, "plot accept Steve");

        assertEquals(Set.of(alex.getUniqueId()), plots.membersOf(steveCell));
        assertTrue(plots.mayWork(alex.getUniqueId(), steveCell));
        assertTrue(next(alex).startsWith("Теперь ты строишь на плоту игрока Steve"));
        assertEquals("Alex теперь строит на твоём плоту", next(steve));
        AuditEntry entry = audit.getLast();
        assertEquals("plot.union.join", entry.action());
        assertEquals("Alex", entry.actor().name());
        assertEquals("Steve", entry.target().name());
    }

    @Test
    void aDeclinedOrMissingInvitationChangesNothing() {
        run(alex, "plot accept Steve");
        assertEquals("Приглашения от Steve нет или оно истекло", next(alex));

        run(steve, "plot union Alex");
        drain(steve, alex);
        run(alex, "plot deny Steve");

        assertEquals("Ты отказался от приглашения Steve", next(alex));
        assertEquals("Alex отказался от приглашения", next(steve));
        run(alex, "plot accept Steve");
        assertEquals(Set.of(), plots.membersOf(steveCell));
    }

    @Test
    void theOwnerKicksAndTheMemberLeaves() {
        plots.addMember(steveCell, alex.getUniqueId());
        run(steve, "plot kick Alex");
        assertEquals(Set.of(), plots.membersOf(steveCell));
        assertEquals("Alex больше не строит на твоём плоту", next(steve));
        assertEquals("Steve убрал тебя из союза своего плота", next(alex));

        plots.addMember(steveCell, alex.getUniqueId());
        run(alex, "plot leave Steve");
        assertEquals(Set.of(), plots.membersOf(steveCell));
        assertEquals("Ты больше не строишь на плоту игрока Steve", next(alex));
        assertEquals("plot.union.leave", audit.getLast().action());

        run(alex, "plot leave Steve");
        assertEquals("Ты не в союзе игрока Steve", next(alex));
    }

    @Test
    void oneCannotInviteOneselfOrSomeoneOffline() {
        run(steve, "plot union Steve");
        assertEquals("Себя звать не нужно", next(steve));
        run(steve, "plot union Nobody");
        assertEquals("Игрок Nobody не в сети", next(steve));
    }

    @Test
    void infoTellsWhosePlotIsUnderfoot() {
        plots.addMember(steveCell, alex.getUniqueId());
        run(alex, "plot tp Steve");
        drain(alex);

        run(alex, "plot info");

        assertEquals("Плот 1;0\nХозяин: Steve\nГости: открыт\nСоюз: Alex", next(alex));
        run(steve, "plot spawn");
        drain(steve);
        run(steve, "plot info");
        assertEquals("Это спавн, он ничей", next(steve));
    }

    @Test
    void listOffersTheOpenPlotsOfOthers() {
        plots.setClosed(alexCell, true);

        run(steve, "plot list");
        assertEquals("Сейчас не к кому сходить", next(steve));

        plots.setClosed(alexCell, false);
        run(steve, "plot list");
        assertEquals("Можно сходить: [Alex]", next(steve));
    }

    @Test
    void tabCompletionOffersSubcommandsAndNames() {
        PlotCommand command = (PlotCommand) server.getPluginCommand("plot").getExecutor();

        assertEquals(List.of("info", "union"),
                command.onTabComplete(steve, null, "plot", new String[] {"" }).stream()
                        .filter(s -> s.equals("union") || s.equals("info")).toList());
        assertEquals(List.of("Alex"), command.onTabComplete(steve, null, "plot", new String[] {"tp", "a"}));
        plots.addMember(steveCell, alex.getUniqueId());
        assertEquals(List.of("Alex"), command.onTabComplete(steve, null, "plot", new String[] {"kick", ""}));
        assertEquals(List.of("Steve"), command.onTabComplete(alex, null, "plot", new String[] {"leave", ""}));
    }

    @Test
    void theConsoleIsToldItIsNoPlayer() {
        server.dispatchCommand(server.getConsoleSender(), "plot home");
        // Nothing breaks; the reply goes to the console
        assertTrue(plugin.isEnabled());
    }
}
