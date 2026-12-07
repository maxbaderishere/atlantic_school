package dev.codingschool.core.world;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

import dev.codingschool.core.plots.PlotGrid;
import dev.codingschool.core.plots.PlotGrid.Part;

import org.bukkit.Material;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockbukkit.mockbukkit.MockBukkit;

class PlotTerrainTest {

    @BeforeEach
    void setUp() {
        MockBukkit.mock();
    }

    @AfterEach
    void tearDown() {
        MockBukkit.unmock();
    }

    @Test
    void bedrockAtTheBottomForEveryPart() {
        for (Part part : Part.values()) {
            assertEquals(Material.BEDROCK, PlotTerrain.blockAt(part, -64));
        }
    }

    @Test
    void deepslateBelowZero() {
        for (Part part : Part.values()) {
            assertEquals(Material.DEEPSLATE, PlotTerrain.blockAt(part, -63));
            assertEquals(Material.DEEPSLATE, PlotTerrain.blockAt(part, -1));
        }
    }

    @Test
    void stoneFromZeroToSixty() {
        for (Part part : Part.values()) {
            assertEquals(Material.STONE, PlotTerrain.blockAt(part, 0));
            assertEquals(Material.STONE, PlotTerrain.blockAt(part, 60));
        }
    }

    @Test
    void dirtFromSixtyOneToSixtyThree() {
        for (Part part : Part.values()) {
            assertEquals(Material.DIRT, PlotTerrain.blockAt(part, 61));
            assertEquals(Material.DIRT, PlotTerrain.blockAt(part, 63));
        }
    }

    @Test
    void theSurfaceDependsOnThePart() {
        assertEquals(Material.GRASS_BLOCK, PlotTerrain.blockAt(Part.PLOT, 64));
        assertEquals(Material.STONE, PlotTerrain.blockAt(Part.ROAD, 64));
        assertEquals(Material.STONE, PlotTerrain.blockAt(Part.BORDER, 64));
    }

    @Test
    void onlyTheBorderHasASlabAbove() {
        assertEquals(Material.SMOOTH_STONE_SLAB, PlotTerrain.blockAt(Part.BORDER, 65));
        assertNull(PlotTerrain.blockAt(Part.PLOT, 65));
        assertNull(PlotTerrain.blockAt(Part.ROAD, 65));
    }

    @Test
    void theFloorIsTheFirstAirAboveTheGrass() {
        assertEquals(PlotTerrain.SURFACE_Y + 1, PlotGrid.FLOOR_Y);
        assertEquals(Material.GRASS_BLOCK, PlotTerrain.blockAt(Part.PLOT, PlotGrid.FLOOR_Y - 1));
        assertNull(PlotTerrain.blockAt(Part.PLOT, PlotGrid.FLOOR_Y));
    }

    @Test
    void outsideTheLayersIsAir() {
        for (Part part : Part.values()) {
            assertNull(PlotTerrain.blockAt(part, -65));
            assertNull(PlotTerrain.blockAt(part, 66));
            assertNull(PlotTerrain.blockAt(part, 320));
        }
    }
}
