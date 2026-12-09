package dev.codingschool.core;

import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import dev.codingschool.api.plots.PlotReset;
import dev.codingschool.api.plots.Plots;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.mockbukkit.mockbukkit.MockBukkit;
import org.mockbukkit.mockbukkit.ServerMock;

class CorePluginTest {

    @AfterEach
    void tearDown() {
        MockBukkit.unmock();
    }

    @Test
    void thePluginEnables() {
        MockBukkit.mock();
        CorePlugin plugin = MockBukkit.load(CorePlugin.class);

        assertTrue(plugin.isEnabled());
    }

    @Test
    void offersThePlotsServiceAndCreatesTheWorld() {
        ServerMock server = MockBukkit.mock();
        MockBukkit.load(CorePlugin.class);

        assertNotNull(server.getServicesManager().load(Plots.class));
        assertNotNull(server.getWorld("plots"));
    }

    @Test
    void withoutFastAsyncWorldEditThereIsNoPlotReset() {
        ServerMock server = MockBukkit.mock();
        CorePlugin plugin = MockBukkit.load(CorePlugin.class);

        assertTrue(plugin.isEnabled());
        assertNull(server.getServicesManager().load(PlotReset.class));
    }
}
