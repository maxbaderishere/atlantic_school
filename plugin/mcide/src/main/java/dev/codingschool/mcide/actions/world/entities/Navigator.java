package dev.codingschool.mcide.actions.world.entities;

import org.bukkit.Location;
import org.bukkit.entity.Mob;

/**
 * Path finding for walking mobs. It is a seam so that tests do not depend on the path finding of
 * MockBukkit: the real one is {@link PaperNavigator}.
 */
public interface Navigator {

    /**
     * Sends the mob walking to the target.
     *
     * @param mob    the mob that walks
     * @param target where it should stand, in world coordinates
     * @return false if there is no way to the target, true if the mob started walking
     */
    boolean start(Mob mob, Location target);

    /**
     * Tells whether the mob is still walking along a path.
     *
     * @param mob the mob to ask about
     * @return true while the mob has a path to follow
     */
    boolean walking(Mob mob);

    /**
     * Tells how far the mob can find a way at a time: the path finder gives up on longer ways.
     *
     * @param mob the mob to ask about
     * @return the longest way, in blocks
     */
    double range(Mob mob);
}
