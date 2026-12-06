package dev.codingschool.mcide.actions.world.entities;

import com.destroystokyo.paper.entity.Pathfinder;
import org.bukkit.Location;
import org.bukkit.entity.Mob;

/** {@link Navigator} on the path finder of Paper: the mob walks by the game's own navigation. */
public final class PaperNavigator implements Navigator {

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
}
