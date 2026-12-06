package dev.codingschool.mcide.actions;

import java.util.ArrayList;
import java.util.List;
import org.bukkit.Location;
import org.bukkit.Particle;
import org.mockbukkit.mockbukkit.world.WorldMock;

/** A mocked world that records the particles shown in it: MockBukkit does not implement {@code spawnParticle}. */
final class RecordingWorld extends WorldMock {
    /** One {@code spawnParticle} call: where, how many, the spread along each axis and the speed. */
    record Particles(Particle particle, Location location, int count,
                     double spreadX, double spreadY, double spreadZ, double speed) {
    }

    /** The particles shown so far, in order. */
    final List<Particles> particles = new ArrayList<>();

    RecordingWorld(String name) {
        setName(name);
    }

    @Override
    public void spawnParticle(Particle particle, Location location, int count,
                              double offsetX, double offsetY, double offsetZ, double extra) {
        particles.add(new Particles(particle, location, count, offsetX, offsetY, offsetZ, extra));
    }
}
