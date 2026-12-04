package dev.codingschool.classroom;

import org.bukkit.plugin.java.JavaPlugin;

/**
 * Classroom: the school's rules in the game. Now empty; {@code /build} moves here from McIde, and
 * lessons come later.
 *
 * <p>Talks to McIde through the services of the shared api ({@code ServicesManager}), never
 * through McIde's classes. Not final: MockBukkit loads the plugin in tests through a subclass.
 */
public class ClassroomPlugin extends JavaPlugin {
}
