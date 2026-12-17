package dev.codingschool.classroom.lesson;

import static dev.codingschool.api.Locales.pick;

import dev.codingschool.api.audit.AuditEntry;
import dev.codingschool.api.audit.AuditLog;
import dev.codingschool.api.plots.PlotCell;
import dev.codingschool.api.plots.Plots;
import dev.codingschool.classroom.ClassroomAudit;
import io.papermc.paper.event.player.AsyncChatEvent;
import java.time.Instant;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.CompletionException;
import net.kyori.adventure.text.Component;
import org.bukkit.Location;
import org.bukkit.command.Command;
import org.bukkit.command.CommandSender;
import org.bukkit.command.TabExecutor;
import org.bukkit.entity.Player;
import org.bukkit.event.EventHandler;
import org.bukkit.event.EventPriority;
import org.bukkit.event.Listener;
import org.bukkit.event.player.PlayerMoveEvent;
import org.bukkit.event.player.PlayerTeleportEvent;
import org.bukkit.plugin.java.JavaPlugin;

/** Active lessons live on the server thread. Chat reads an immutable membership snapshot. */
public final class ClassroomLessons implements Listener, TabExecutor {
    private static final String MANAGE = "classroom.lesson.manage";
    private static final String OBSERVE = "classroom.lesson.observe";
    private static final List<String> SUBCOMMANDS = List.of("start", "end");
    private static final int FINISH_ATTEMPTS = 6;

    private record Live(LessonApi.Slot slot, AuditEntry.Party teacher, UUID teacherUuid) {}

    private final JavaPlugin plugin;
    private final AuditLog audit;
    private final Plots plots;
    private final LessonApi api;
    private final Map<String, Live> active = new HashMap<>();
    private final Set<String> starting = new HashSet<>();
    private final Set<String> finishing = new HashSet<>();
    private volatile Map<String, Long> chatMembership = Map.of();

    /** @param plots the plots of Core; null without them, and then no plot is closed */
    public ClassroomLessons(JavaPlugin plugin, AuditLog audit, Plots plots) {
        this(plugin, audit, plots, LessonApi.fromEnvironment());
    }

    ClassroomLessons(JavaPlugin plugin, AuditLog audit, Plots plots, LessonApi api) {
        this.plugin = plugin;
        this.audit = audit;
        this.plots = plots;
        this.api = api;
    }

    /** A lesson's temporary deny takes precedence over the student's personal build flag. */
    public boolean isStudent(Player player) {
        String playerName = name(player);
        return active.values().stream().anyMatch(lesson -> lesson.slot().students().containsKey(playerName));
    }

    @Override
    public boolean onCommand(CommandSender sender, Command command, String label, String[] args) {
        if (!(sender instanceof Player player)) {
            sender.sendMessage("Run this command as a player.");
            return true;
        }
        if (!player.hasPermission(MANAGE)) {
            return true;
        }
        if (args.length != 1) {
            return false;
        }
        switch (args[0].toLowerCase(Locale.ROOT)) {
            case "start" -> start(player);
            case "end" -> end(player);
            default -> { return false; }
        }
        return true;
    }

    @Override
    public List<String> onTabComplete(CommandSender sender, Command command, String alias, String[] args) {
        if (!(sender instanceof Player) || !sender.hasPermission(MANAGE) || args.length != 1) {
            return List.of();
        }
        String prefix = args[0].toLowerCase(Locale.ROOT);
        return SUBCOMMANDS.stream().filter(option -> option.startsWith(prefix)).toList();
    }

    private void start(Player player) {
        String teacher = name(player);
        if (finishing.contains(teacher)) {
            reply(player, "Завершение урока ещё сохраняется.", "O fim da aula ainda está sendo salvo.",
                    "The lesson ending is still being saved.");
            return;
        }
        if (active.containsKey(teacher) || !starting.add(teacher)) {
            reply(player, "Урок уже идёт или запускается.", "A aula já está ativa ou iniciando.", "A lesson is active or starting.");
            return;
        }
        api.start(player.getName()).whenComplete((slot, failure) -> onMain(() -> {
            starting.remove(teacher);
            if (!player.isOnline() || !player.hasPermission(MANAGE)) {
                return;
            }
            if (failure != null) {
                startFailed(player, failure);
                return;
            }
            if (!slot.endsAt().isAfter(Instant.now())) {
                noSlot(player);
                return;
            }
            if (chatMembership.containsKey(teacher) || slot.students().keySet().stream().anyMatch(chatMembership::containsKey)) {
                reply(player, "Участник уже на другом уроке.", "Um participante já está em outra aula.",
                        "A participant is already in another lesson.");
                return;
            }
            var lesson = new Live(slot, AuditEntry.Party.of(player), player.getUniqueId());
            active.put(teacher, lesson);
            updateChatMembership();
            record("lesson.start", lesson, false);
            reply(player, "Урок начался.", "A aula começou.", "Lesson started.");
            evictVisitors();
        }));
    }

    private void end(Player player) {
        Live lesson = active.get(name(player));
        if (lesson != null) {
            close(name(player), lesson, false);
        } else if (starting.contains(name(player))) {
            reply(player, "Урок ещё запускается.", "A aula ainda está iniciando.", "The lesson is still starting.");
        } else {
            reply(player, "У тебя нет активного урока.", "Você não tem uma aula ativa.", "You have no active lesson.");
        }
    }

    /** Ends overdue lessons and moves visitors who joined or respawned inside a protected plot. */
    public void tick() {
        Instant now = Instant.now();
        for (var entry : Map.copyOf(active).entrySet()) {
            if (!entry.getValue().slot().endsAt().isAfter(now)) {
                close(entry.getKey(), entry.getValue(), true);
            }
        }
        evictVisitors();
    }

    private void close(String teacher, Live lesson, boolean automatic) {
        active.remove(teacher);
        finishing.add(teacher);
        updateChatMembership();
        record("lesson.end", lesson, automatic);
        plugin.getServer().getPluginManager().callEvent(new LessonEndEvent(lesson.slot().id()));
        var player = plugin.getServer().getPlayer(lesson.teacherUuid());
        if (player != null) {
            reply(player, "Урок завершён.", "A aula terminou.", "Lesson ended.");
        }
        saveFinish(teacher, lesson, FINISH_ATTEMPTS);
    }

    private void saveFinish(String teacher, Live lesson, int attempts) {
        api.end(lesson.slot().id(), lesson.teacher().name()).whenComplete((body, failure) -> {
            onMain(() -> {
                if (failure == null) {
                    finishing.remove(teacher);
                    return;
                }
                int status = status(failure);
                if (attempts > 1 && (status == 0 || status >= 500)) {
                    plugin.getServer().getScheduler().runTaskLater(plugin, () -> saveFinish(teacher, lesson, attempts - 1), 200);
                    return;
                }
                finishing.remove(teacher);
                plugin.getLogger().warning("Could not record the end of lesson " + lesson.slot().id() + ": " + cause(failure));
                var player = plugin.getServer().getPlayer(lesson.teacherUuid());
                if (player != null) {
                    reply(player, "Расписание не сохранило завершение урока.", "O horário não registrou o fim da aula.",
                            "The schedule could not record the end of the lesson.");
                }
            });
        });
    }

    private void updateChatMembership() {
        Map<String, Long> members = new HashMap<>();
        active.forEach((teacher, lesson) -> {
            members.put(teacher, lesson.slot().id());
            lesson.slot().students().keySet().forEach(student -> members.put(student, lesson.slot().id()));
        });
        chatMembership = Map.copyOf(members);
    }

    @EventHandler(priority = EventPriority.HIGHEST, ignoreCancelled = true)
    public void chat(AsyncChatEvent event) {
        var members = chatMembership;
        if (!members.isEmpty()) {
            Player speaker = event.getPlayer();
            Long lesson = members.get(name(speaker));
            if (lesson == null && speaker.hasPermission(OBSERVE)) {
                return;
            }
            event.viewers().removeIf(viewer -> viewer instanceof Player player
                    && !hears(player, members.get(name(player)), lesson));
        }
    }

    /** People of one lesson hear each other; an observer who is in no lesson hears and is heard everywhere. */
    private static boolean hears(Player viewer, Long viewerLesson, Long speakerLesson) {
        return Objects.equals(viewerLesson, speakerLesson)
                || (viewerLesson == null && viewer.hasPermission(OBSERVE));
    }

    @EventHandler(priority = EventPriority.HIGH, ignoreCancelled = true)
    public void move(PlayerMoveEvent event) {
        if (event.hasChangedBlock() && blocked(event.getPlayer(), event.getTo())) {
            event.setCancelled(true);
        }
    }

    @EventHandler(priority = EventPriority.HIGH, ignoreCancelled = true)
    public void teleport(PlayerTeleportEvent event) {
        if (blocked(event.getPlayer(), event.getTo())) {
            event.setCancelled(true);
            reply(event.getPlayer(), "Этот участок занят уроком.", "Este terreno está reservado para uma aula.",
                    "This plot is in use by a lesson.");
        }
    }

    private boolean blocked(Player player, Location destination) {
        if (destination == null || destination.getWorld() == null || plots == null || active.isEmpty()
                || player.hasPermission(OBSERVE)) {
            return false;
        }
        var cell = plots.cellAt(destination.getWorld().getName(), destination.getBlockX(), destination.getBlockZ());
        if (cell.isEmpty() || plots.isSpawn(cell.get())) {
            return false;
        }
        String visitor = name(player);
        for (var entry : active.entrySet()) {
            Live lesson = entry.getValue();
            if (!entry.getKey().equals(visitor) && !lesson.slot().students().containsKey(visitor)
                    && usesPlot(lesson, cell.get())) {
                return true;
            }
        }
        return false;
    }

    private boolean usesPlot(Live lesson, PlotCell cell) {
        return plots.ofPlayer(lesson.teacherUuid()).filter(cell::equals).isPresent()
                || lesson.slot().students().values().stream().anyMatch(owner -> plots.ofOwner(owner).filter(cell::equals).isPresent());
    }

    private void evictVisitors() {
        if (active.isEmpty()) {
            return;
        }
        for (Player player : plugin.getServer().getOnlinePlayers()) {
            if (blocked(player, player.getLocation())) {
                player.teleport(player.getWorld().getSpawnLocation());
            }
        }
    }

    private void record(String action, Live lesson, boolean automatic) {
        audit.record(new AuditEntry(Instant.now(), ClassroomAudit.SOURCE, lesson.teacher(), action, null,
                Map.of("lesson_id", Long.toString(lesson.slot().id()), "automatic", Boolean.toString(automatic))));
    }

    private void onMain(Runnable action) {
        if (plugin.isEnabled()) {
            plugin.getServer().getScheduler().runTask(plugin, action);
        }
    }

    private void startFailed(Player player, Throwable failure) {
        switch (status(failure)) {
            case 404 -> noSlot(player);
            case 403 -> reply(player, "Проверь доступ аккаунта преподавателя.", "Confira o acesso da conta de professor.",
                    "Check your school staff account access.");
            default -> {
                plugin.getLogger().warning("Could not start a classroom lesson: " + cause(failure));
                reply(player, "Расписание недоступно. Попробуй ещё раз.", "O horário está indisponível. Tente de novo.",
                        "The schedule is unavailable. Try again.");
            }
        }
    }

    private static void noSlot(Player player) {
        reply(player, "Нет урока с началом в пределах 15 минут.", "Não há aula com início no intervalo de 15 minutos.",
                "No lesson starts within 15 minutes.");
    }

    private static int status(Throwable failure) {
        return cause(failure) instanceof LessonApi.Rejected rejected ? rejected.status : 0;
    }

    private static Throwable cause(Throwable failure) {
        return failure instanceof CompletionException ? failure.getCause() : failure;
    }

    private static String name(Player player) {
        return player.getName().toLowerCase(Locale.ROOT);
    }

    private static void reply(Player player, String ru, String pt, String en) {
        player.sendMessage(Component.text(pick(player.locale(), ru, pt, en)));
    }
}
