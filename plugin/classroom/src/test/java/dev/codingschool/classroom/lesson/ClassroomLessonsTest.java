package dev.codingschool.classroom.lesson;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import dev.codingschool.api.audit.AuditEntry;
import dev.codingschool.api.plots.PlotBounds;
import dev.codingschool.api.plots.PlotCell;
import dev.codingschool.api.plots.Plots;
import dev.codingschool.classroom.ClassroomPlugin;
import io.papermc.paper.event.player.AsyncChatEvent;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.stream.Collectors;
import net.kyori.adventure.audience.Audience;
import net.kyori.adventure.chat.SignedMessage;
import net.kyori.adventure.text.Component;
import org.bukkit.Location;
import org.bukkit.World;
import org.bukkit.command.Command;
import org.bukkit.command.CommandSender;
import org.bukkit.entity.Player;
import org.bukkit.event.EventHandler;
import org.bukkit.event.Listener;
import org.bukkit.event.player.PlayerMoveEvent;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockbukkit.mockbukkit.MockBukkit;
import org.mockbukkit.mockbukkit.ServerMock;
import org.mockbukkit.mockbukkit.entity.PlayerMock;

/** {@code /lesson} against a mocked server: what the teacher, the student and everyone else can do. */
class ClassroomLessonsTest {
    private static final String STEVE_OWNER = "owner-steve";

    private ServerMock server;
    private ClassroomPlugin plugin;
    private World world;
    private PlayerMock anna;
    private PlayerMock steve;
    private PlayerMock stranger;
    private PlayerMock methodist;
    private final FakeApi api = new FakeApi();
    private final FakePlots plots = new FakePlots();
    private final List<AuditEntry> audit = new ArrayList<>();
    private final List<Long> ended = new ArrayList<>();
    private ClassroomLessons lessons;

    @BeforeEach
    void setUp() {
        server = MockBukkit.mock();
        plugin = MockBukkit.load(ClassroomPlugin.class);
        world = server.addSimpleWorld("plots");
        anna = player("Anna");
        steve = player("Steve");
        stranger = player("Stranger");
        methodist = player("Methodist");
        anna.addAttachment(plugin, "classroom.lesson.manage", true);
        methodist.addAttachment(plugin, "classroom.lesson.observe", true);
        plots.owners.put(STEVE_OWNER, new PlotCell("plots", 1, 0));
        lessons = new ClassroomLessons(plugin, audit::add, plots, api);
        server.getPluginManager().registerEvents(lessons, plugin);
        server.getPluginManager().registerEvents(new Listener() {
            @EventHandler
            public void onEnd(LessonEndEvent event) {
                ended.add(event.lessonId());
            }
        }, plugin);
    }

    @AfterEach
    void tearDown() {
        MockBukkit.unmock();
    }

    @Test
    void aLessonDeniesItsStudentsToBuildUntilItEnds() {
        start();

        assertEquals("Урок начался.", anna.nextMessage());
        assertTrue(lessons.isStudent(steve));
        assertFalse(lessons.isStudent(anna));
        assertFalse(lessons.isStudent(stranger));

        run(anna, "end");

        assertEquals("Урок завершён.", anna.nextMessage());
        assertFalse(lessons.isStudent(steve));
        assertEquals(List.of(7L), ended);
        assertEquals(List.of("7 Anna"), api.finished);
        assertEquals(List.of("lesson.start", "lesson.end"), audit.stream().map(AuditEntry::action).toList());
    }

    @Test
    void aForgottenLessonEndsByItself() throws Exception {
        api.slot = CompletableFuture.completedFuture(slot(Duration.ofMillis(300)));
        start();
        assertTrue(lessons.isStudent(steve));

        Thread.sleep(350);
        lessons.tick();

        assertFalse(lessons.isStudent(steve));
        assertEquals(List.of("7 Anna"), api.finished);
        assertEquals("true", audit.getLast().details().get("automatic"));
    }

    @Test
    void theTeacherIsToldWhyALessonDoesNotStart() {
        api.slot = CompletableFuture.failedFuture(new LessonApi.Rejected(404));
        start();
        assertEquals("Нет урока с началом в пределах 15 минут.", anna.nextMessage());

        api.slot = CompletableFuture.failedFuture(new LessonApi.Rejected(403));
        start();
        assertEquals("Проверь доступ аккаунта преподавателя.", anna.nextMessage());

        api.slot = CompletableFuture.failedFuture(new LessonApi.Rejected(500));
        start();
        assertEquals("Расписание недоступно. Попробуй ещё раз.", anna.nextMessage());

        run(anna, "end");
        assertEquals("У тебя нет активного урока.", anna.nextMessage());
        assertTrue(audit.isEmpty());
    }

    @Test
    void aSecondStartDoesNotOpenAnotherLesson() {
        start();
        anna.nextMessage();

        start();

        assertEquals("Урок уже идёт или запускается.", anna.nextMessage());
        assertEquals(1, audit.size());
    }

    @Test
    void aStudentCannotStartALesson() {
        run(steve, "start");
        server.getScheduler().performOneTick();

        assertFalse(lessons.isStudent(steve));
        assertTrue(audit.isEmpty());
    }

    @Test
    void theEndIsSentAgainWhenTheSchoolDoesNotAnswer() {
        start();
        api.finish = CompletableFuture.failedFuture(new LessonApi.Rejected(502));
        run(anna, "end");
        server.getScheduler().performOneTick();
        api.finish = CompletableFuture.completedFuture("");

        server.getScheduler().performTicks(250);

        assertEquals(List.of("7 Anna", "7 Anna"), api.finished);
        start();
        assertTrue(lessons.isStudent(steve));
    }

    @Test
    void strangersAreKeptOffThePlotsOfTheLesson() {
        Location plot = new Location(world, 150, 5, 10);
        Location road = new Location(world, 100, 5, 10);
        assertFalse(enters(stranger, road, plot));

        start();

        assertTrue(enters(stranger, road, plot));
        assertFalse(enters(stranger, plot, road));
        assertFalse(enters(steve, road, plot));
        assertFalse(enters(anna, road, plot));
        assertFalse(enters(methodist, road, plot));

        run(anna, "end");
        assertFalse(enters(stranger, road, plot));
    }

    @Test
    void aStrangerStandingOnThePlotIsMovedAway() {
        stranger.setLocation(new Location(world, 150, 5, 10));

        start();

        assertTrue(plots.cellAt("plots", stranger.getLocation().getBlockX(), stranger.getLocation().getBlockZ())
                .filter(new PlotCell("plots", 1, 0)::equals).isEmpty());
    }

    @Test
    void theLessonChatIsItsOwnAndTheMethodistIsInIt() {
        assertEquals(Set.of("Anna", "Steve", "Stranger", "Methodist"), hearers(steve));

        start();

        assertEquals(Set.of("Anna", "Steve", "Methodist"), hearers(steve));
        assertEquals(Set.of("Anna", "Steve", "Methodist"), hearers(anna));
        assertEquals(Set.of("Stranger", "Methodist"), hearers(stranger));
        assertEquals(Set.of("Anna", "Steve", "Stranger", "Methodist"), hearers(methodist));

        run(anna, "end");
        assertEquals(Set.of("Anna", "Steve", "Stranger", "Methodist"), hearers(stranger));
    }

    @Test
    void tabOffersTheSubcommandsToTeachersOnly() {
        assertEquals(List.of("start", "end"), lessons.onTabComplete(anna, command(), "lesson", new String[] {""}));
        assertEquals(List.of("end"), lessons.onTabComplete(anna, command(), "lesson", new String[] {"e"}));
        assertEquals(List.of(), lessons.onTabComplete(steve, command(), "lesson", new String[] {""}));
        assertNull(steve.nextMessage());
    }

    private PlayerMock player(String name) {
        PlayerMock player = server.addPlayer(name);
        player.setLocale(Locale.forLanguageTag("ru-RU"));
        return player;
    }

    private void start() {
        run(anna, "start");
        server.getScheduler().performOneTick();
    }

    private void run(CommandSender sender, String subcommand) {
        lessons.onCommand(sender, command(), "lesson", new String[] {subcommand});
    }

    private Command command() {
        return plugin.getCommand("lesson");
    }

    /** Whether the step is cancelled. */
    private boolean enters(Player player, Location from, Location to) {
        var event = new PlayerMoveEvent(player, from, to);
        lessons.move(event);
        return event.isCancelled();
    }

    private Set<String> hearers(Player speaker) {
        Set<Audience> viewers = new HashSet<>(server.getOnlinePlayers());
        Component text = Component.text("hi");
        lessons.chat(new AsyncChatEvent(false, speaker, viewers, (source, name, message, viewer) -> message,
                text, text, SignedMessage.system("hi", text)));
        return viewers.stream().map(viewer -> ((Player) viewer).getName()).collect(Collectors.toSet());
    }

    private static LessonApi.Slot slot(Duration left) {
        return new LessonApi.Slot(7, Instant.now().plus(left), Map.of("steve", STEVE_OWNER));
    }

    /** The school's answers, set by the test. */
    private static final class FakeApi extends LessonApi {
        private CompletableFuture<Slot> slot = CompletableFuture.completedFuture(slot(Duration.ofHours(1)));
        private CompletableFuture<String> finish = CompletableFuture.completedFuture("");
        private final List<String> finished = new ArrayList<>();

        private FakeApi() {
            super("http://localhost", "secret");
        }

        @Override
        CompletableFuture<Slot> start(String nick) {
            return slot;
        }

        @Override
        CompletableFuture<String> end(long lessonId, String nick) {
            finished.add(lessonId + " " + nick);
            return finish;
        }
    }

    /** Cells of 128 blocks side by side, with no roads but the spawn cell. */
    private static final class FakePlots implements Plots {
        private final Map<String, PlotCell> owners = new HashMap<>();

        @Override
        public PlotBounds bounds(PlotCell cell) {
            return new PlotBounds(cell.world(), cell.gx() * 128, cell.gz() * 128, 128, 0);
        }

        @Override
        public Optional<PlotCell> cellAt(String world, int x, int z) {
            return world.equals("plots")
                    ? Optional.of(new PlotCell(world, Math.floorDiv(x, 128), Math.floorDiv(z, 128)))
                    : Optional.empty();
        }

        @Override
        public boolean isSpawn(PlotCell cell) {
            return cell.gx() == 0 && cell.gz() == 0;
        }

        @Override
        public Optional<PlotCell> ofOwner(String owner) {
            return Optional.ofNullable(owners.get(owner));
        }

        @Override
        public Optional<PlotCell> ofPlayer(UUID player) {
            return Optional.empty();
        }

        @Override
        public void assign(String owner, UUID player, PlotCell cell) {
            owners.put(owner, cell);
        }

        @Override
        public boolean mayWork(UUID player, PlotCell cell) {
            return false;
        }

        @Override
        public Set<UUID> crewOf(UUID player) {
            return Set.of(player);
        }
    }
}
