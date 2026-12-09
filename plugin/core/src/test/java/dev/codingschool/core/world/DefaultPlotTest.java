package dev.codingschool.core.world;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import dev.codingschool.core.plots.PlotGrid;

import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;
import org.bukkit.Material;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockbukkit.mockbukkit.MockBukkit;

class DefaultPlotTest {

    private final Map<Integer, Material> layers = new HashMap<>();
    private final Map<Integer, Integer> perLayer = new HashMap<>();
    private final Set<Integer> xs = new HashSet<>();
    private final Set<Integer> zs = new HashSet<>();

    @BeforeEach
    void setUp() {
        MockBukkit.mock();
        DefaultPlot.write((x, y, z, block) -> {
            Material before = layers.put(y, block);
            assertTrue(before == null || before == block, "one block per layer, y " + y);
            perLayer.merge(y, 1, Integer::sum);
            xs.add(x);
            zs.add(z);
        });
    }

    @AfterEach
    void tearDown() {
        MockBukkit.unmock();
    }

    @Test
    void theLayersAreThePlotGroundOfTheGenerator() {
        for (int y = DefaultPlot.MIN_Y; y <= DefaultPlot.MAX_Y; y++) {
            assertEquals(PlotTerrain.blockAt(PlotGrid.Part.PLOT, y), layers.get(y), "y " + y);
        }
    }

    @Test
    void everyLayerCoversTheWholeSquareAndNothingElse() {
        for (int count : perLayer.values()) {
            assertEquals(PlotGrid.PLOT * PlotGrid.PLOT, count);
        }
        assertEquals(PlotGrid.PLOT, xs.size());
        assertEquals(0, xs.stream().mapToInt(Integer::intValue).min().orElseThrow());
        assertEquals(PlotGrid.PLOT - 1, zs.stream().mapToInt(Integer::intValue).max().orElseThrow());
    }

    @Test
    void grassOnTopAirAbove() {
        assertEquals(Material.GRASS_BLOCK, layers.get(PlotGrid.FLOOR_Y - 1));
        assertTrue(layers.keySet().stream().allMatch(y -> y < PlotGrid.FLOOR_Y));
    }
}
