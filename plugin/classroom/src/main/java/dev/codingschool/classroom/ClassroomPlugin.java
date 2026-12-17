package dev.codingschool.classroom;

import dev.codingschool.api.audit.AuditLog;
import dev.codingschool.api.blocks.BlockOwners;
import dev.codingschool.api.plots.Plots;
import dev.codingschool.classroom.build.BreakGuard;
import dev.codingschool.classroom.build.BuildArea;
import dev.codingschool.classroom.build.BuildCommand;
import dev.codingschool.classroom.build.BuildConfig;
import dev.codingschool.classroom.build.BuildGuard;
import dev.codingschool.classroom.build.BuildPolicy;
import dev.codingschool.classroom.build.BuildSettings;
import dev.codingschool.classroom.build.Crew;
import dev.codingschool.classroom.build.HandPlacements;
import dev.codingschool.classroom.build.Hints;
import dev.codingschool.classroom.lesson.ClassroomLessons;
import java.util.Optional;
import java.util.UUID;
import java.time.Clock;
import org.bukkit.NamespacedKey;
import org.bukkit.block.Block;
import org.bukkit.command.PluginCommand;
import org.bukkit.plugin.java.JavaPlugin;

/**
 * Classroom: the school's rules for building by hand and running scheduled lessons.
 *
 * <p>Talks to McIde through the services of the shared api ({@code ServicesManager}): the audit
 * log and who placed which block. Never through McIde's classes. Not final: MockBukkit loads the
 * plugin in tests through a subclass.
 */
public class ClassroomPlugin extends JavaPlugin {

    @Override
    public void onEnable() {
        saveDefaultConfig();
        AuditLog audit = auditLog();
        var lessons = new ClassroomLessons(this, audit, getServer().getServicesManager().load(Plots.class));
        var command = getCommand("lesson");
        if (command != null) {
            command.setExecutor(lessons);
            command.setTabCompleter(lessons);
        }
        getServer().getPluginManager().registerEvents(lessons, this);
        getServer().getScheduler().runTaskTimer(this, lessons::tick, 20, 20);
        startBuild(audit, blockOwners(), lessons);
    }

    /** McIde's shared audit log; only the server log if it is missing, which {@code depend} rules out. */
    private AuditLog auditLog() {
        AuditLog audit = getServer().getServicesManager().load(AuditLog.class);
        if (audit != null) {
            return audit;
        }
        getLogger().warning("No shared audit log (is McIde enabled?): audit entries go only to the server log");
        return entry -> getLogger().info("[audit] " + entry);
    }

    /** McIde's marks of who placed which block; none if missing, so under deny nothing breaks. */
    private BlockOwners blockOwners() {
        BlockOwners owners = getServer().getServicesManager().load(BlockOwners.class);
        if (owners != null) {
            return owners;
        }
        getLogger().warning("No block owners (is McIde enabled?): under deny no block can be broken by hand");
        return new BlockOwners() {
            @Override
            public Optional<UUID> placedBy(Block block) {
                return Optional.empty();
            }

            @Override
            public void markPlaced(Block block, UUID player) {
            }
        };
    }

    /**
     * {@code /build} and its guards. A player builds everywhere until the plot area is done
     * ({@link BuildArea#EVERYWHERE}) and counts as theirs the blocks of everyone they share a plot with
     * ({@code /plot union} in Core); without Core's plots, only their own ({@link Crew#ALONE}).
     */
    private void startBuild(AuditLog audit, BlockOwners owners, ClassroomLessons lessons) {
        BuildConfig config = BuildConfig.load(getConfig(), getLogger());
        BuildSettings settings = new BuildSettings(new NamespacedKey(this, "build"), BuildSettings.LEGACY_KEY,
                config.defaultMode());
        Hints hints = new Hints(System::currentTimeMillis);
        var events = getServer().getPluginManager();
        events.registerEvents(hints, this);
        BuildPolicy policy = player -> !lessons.isStudent(player) && settings.canBuildByHand(player);
        events.registerEvents(new BuildGuard(policy, BuildArea.EVERYWHERE, config.alwaysAllowed(), hints), this);
        events.registerEvents(new BreakGuard(policy, BuildArea.EVERYWHERE, crew(), owners, hints), this);
        events.registerEvents(new HandPlacements(owners), this);
        PluginCommand command = getCommand("build");
        if (command != null) {
            BuildCommand executor = new BuildCommand(settings, audit, Clock.systemUTC());
            command.setExecutor(executor);
            command.setTabCompleter(executor);
        }
    }

    /** The players whose blocks count as one's own: the union of Core's plots, or only oneself without Core. */
    private Crew crew() {
        Plots plots = getServer().getServicesManager().load(Plots.class);
        if (plots == null) {
            getLogger().warning("No Plots service from Core: under deny a player breaks only their own blocks");
            return Crew.ALONE;
        }
        return player -> plots.crewOf(player.getUniqueId());
    }
}
