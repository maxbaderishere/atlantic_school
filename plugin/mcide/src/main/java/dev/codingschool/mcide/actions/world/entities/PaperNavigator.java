package dev.codingschool.mcide.actions.world.entities;

import com.destroystokyo.paper.entity.Pathfinder;
import org.bukkit.Location;
import org.bukkit.attribute.Attribute;
import org.bukkit.attribute.AttributeInstance;
import org.bukkit.entity.Mob;

/** {@link Navigator} on the path finder of Paper: the mob walks by the game's own navigation. */
public final class PaperNavigator implements Navigator {
    /** Follow range of a mob without the attribute, as the game's default. */
    private static final double DEFAULT_RANGE = 16;

    @Override
    public boolean start(Mob mob, Location target) {
        Pathfinder pathfinder = mob.getPathfinder();
        Pathfinder.PathResult path = pathfinder.findPath(target);
        if (path == null || !path.canReachFinalPoint()) {
            return false;
        }
        return pathfinder.moveTo(path);
    }

    @Override
    public boolean walking(Mob mob) {
        return mob.getPathfinder().hasPath();
    }

    @Override
    public double range(Mob mob) {
        // The game's path finder walks at most the follow range of the mob from where it stands
        AttributeInstance attribute = mob.getAttribute(Attribute.FOLLOW_RANGE);
        return attribute == null ? DEFAULT_RANGE : attribute.getValue();
    }
}
