package dev.codingschool.classroom;

import dev.codingschool.api.audit.AuditLog;
import dev.codingschool.api.blocks.BlockOwners;
import dev.codingschool.classroom.build.BreakGuard;
import dev.codingschool.classroom.build.BuildArea;
import dev.codingschool.classroom.build.BuildCommand;
import dev.codingschool.classroom.build.BuildConfig;
import dev.codingschool.classroom.build.BuildGuard;
import dev.codingschool.classroom.build.BuildSettings;
import dev.codingschool.classroom.build.Crew;
import dev.codingschool.classroom.build.HandPlacements;
import dev.codingschool.classroom.build.Hints;
import java.util.Optional;
import java.util.UUID;
import java.time.Clock;
import org.bukkit.NamespacedKey;
import org.bukkit.block.Block;
import org.bukkit.command.PluginCommand;
import org.bukkit.plugin.java.JavaPlugin;

/**
 * Classroom: the school's rules in the game. Now {@code /build}, the rule of building by hand;
 * lessons come later.
 *
 * <p>Talks to McIde through the services of the shared api ({@code ServicesManager}): the audit
 * log and who placed which block. Never through McIde's classes. Not final: MockBukkit loads the
 * plugin in tests through a subclass.
 */
public class ClassroomPlugin extends JavaPlugin {

    @Override
    public void onEnable() {
        saveDefaultConfig();
        startBuild(auditLog(), blockOwners());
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
     * {@code /build} and its guards. Until plots and unions exist, a player builds everywhere and
     * counts only their own blocks as theirs ({@link BuildArea#EVERYWHERE}, {@link Crew#ALONE}).
     */
    private void startBuild(AuditLog audit, BlockOwners owners) {
        BuildConfig config = BuildConfig.load(getConfig(), getLogger());
        BuildSettings settings = new BuildSettings(new NamespacedKey(this, "build"), BuildSettings.LEGACY_KEY,
                config.defaultMode());
        Hints hints = new Hints(System::currentTimeMillis);
        var events = getServer().getPluginManager();
        events.registerEvents(hints, this);
        events.registerEvents(new BuildGuard(settings, BuildArea.EVERYWHERE, config.alwaysAllowed(), hints), this);
        events.registerEvents(new BreakGuard(settings, BuildArea.EVERYWHERE, Crew.ALONE, owners, hints), this);
        events.registerEvents(new HandPlacements(owners), this);
        PluginCommand command = getCommand("build");
        if (command != null) {
            BuildCommand executor = new BuildCommand(settings, audit, Clock.systemUTC());
            command.setExecutor(executor);
            command.setTabCompleter(executor);
        }
    }
}
