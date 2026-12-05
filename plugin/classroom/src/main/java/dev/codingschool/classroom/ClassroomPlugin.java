package dev.codingschool.classroom;

import dev.codingschool.api.audit.AuditLog;
import dev.codingschool.classroom.build.BuildCommand;
import dev.codingschool.classroom.build.BuildConfig;
import dev.codingschool.classroom.build.BuildGuard;
import dev.codingschool.classroom.build.BuildSettings;
import java.time.Clock;
import org.bukkit.NamespacedKey;
import org.bukkit.command.PluginCommand;
import org.bukkit.plugin.java.JavaPlugin;

/**
 * Classroom: the school's rules in the game. Now {@code /build}, the rule of building by hand;
 * lessons come later.
 *
 * <p>Talks to McIde through the services of the shared api ({@code ServicesManager}): the audit
 * log now, the block owners next. Never through McIde's classes. Not final: MockBukkit loads the
 * plugin in tests through a subclass.
 */
public class ClassroomPlugin extends JavaPlugin {

    @Override
    public void onEnable() {
        saveDefaultConfig();
        startBuild(auditLog());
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

    private void startBuild(AuditLog audit) {
        BuildConfig config = BuildConfig.load(getConfig(), getLogger());
        BuildSettings settings = new BuildSettings(new NamespacedKey(this, "build"), BuildSettings.LEGACY_KEY,
                config.defaultMode());
        getServer().getPluginManager().registerEvents(
                new BuildGuard(settings, config.alwaysAllowed(), System::currentTimeMillis), this);
        PluginCommand command = getCommand("build");
        if (command != null) {
            BuildCommand executor = new BuildCommand(settings, audit, Clock.systemUTC());
            command.setExecutor(executor);
            command.setTabCompleter(executor);
        }
    }
}
