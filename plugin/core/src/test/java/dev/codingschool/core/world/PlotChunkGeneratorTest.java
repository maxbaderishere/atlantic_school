package dev.codingschool.core.world;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;

import java.lang.reflect.Proxy;
import java.util.HashMap;
import java.util.Map;
import java.util.Random;

import org.bukkit.Location;
import org.bukkit.Material;
import org.bukkit.generator.ChunkGenerator;
import org.bukkit.generator.WorldInfo;
import org.junit.jupiter.api.Test;

class PlotChunkGeneratorTest {

    private static Map<String, Material> generate() {
        Map<String, Material> blocks = new HashMap<>();
        WorldInfo info = (WorldInfo) Proxy.newProxyInstance(
                WorldInfo.class.getClassLoader(), new Class<?>[] {WorldInfo.class}, (proxy, method, args) ->
                        switch (method.getName()) {
                            case "getMinHeight" -> -64;
                            case "getMaxHeight" -> 320;
                            default -> null;
                        });
        ChunkGenerator.ChunkData data = (ChunkGenerator.ChunkData) Proxy.newProxyInstance(
                ChunkGenerator.ChunkData.class.getClassLoader(),
                new Class<?>[] {ChunkGenerator.ChunkData.class},
                (proxy, method, args) -> {
                    if (method.getName().equals("setBlock")) {
                        if (args.length < 4 || !(args[3] instanceof Material material)) {
                            throw new AssertionError("Unexpected setBlock overload");
                        }
                        blocks.put(args[0] + "," + args[1] + "," + args[2], material);
                        return null;
                    }
                    Class<?> type = method.getReturnType();
                    return type == int.class ? 0 : null;
                });
        new PlotChunkGenerator().generateSurface(info, new Random(0), 0, 0, data);
        return blocks;
    }

    @Test
    void generatesRoadBorderPlotAndLayers() {
        Map<String, Material> blocks = generate();

        assertEquals(Material.STONE, blocks.get("0,64,0"));
        assertEquals(Material.SMOOTH_STONE_SLAB, blocks.get("5,65,10"));
        assertEquals(Material.GRASS_BLOCK, blocks.get("10,64,10"));
        assertFalse(blocks.containsKey("10,65,10"));
        assertEquals(Material.BEDROCK, blocks.get("10,-64,10"));
        assertEquals(Material.DIRT, blocks.get("10,62,10"));
    }

    @Test
    void spawnsInTheMiddleOfTheFirstPlot() {
        Location spawn = new PlotChunkGenerator().getFixedSpawnLocation(null, new Random(0));

        assertEquals(70.5, spawn.getX());
        assertEquals(65.0, spawn.getY());
        assertEquals(70.5, spawn.getZ());
    }
}
