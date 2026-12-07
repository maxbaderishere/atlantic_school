package dev.codingschool.core;

import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.mockbukkit.mockbukkit.MockBukkit;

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
}
