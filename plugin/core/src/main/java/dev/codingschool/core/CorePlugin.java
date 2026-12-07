package dev.codingschool.core;

import org.bukkit.plugin.java.JavaPlugin;

/**
 * Core: the base of the school's world. It will own the plot grid and who has which plot, and its
 * jar carries the shared api that McIde and Classroom load their interfaces from.
 *
 * <p>Not final: MockBukkit loads the plugin in tests through a subclass.
 */
public class CorePlugin extends JavaPlugin {

    @Override
    public void onEnable() {
        // Plots arrive in the next tasks of the plots plan
    }
}
