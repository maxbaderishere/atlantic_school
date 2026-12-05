package dev.codingschool.classroom.build;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.logging.Handler;
import java.util.logging.LogRecord;
import java.util.logging.Logger;
import org.bukkit.Material;
import org.bukkit.configuration.file.YamlConfiguration;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockbukkit.mockbukkit.MockBukkit;

class BuildConfigTest {
    private final List<String> warnings = new ArrayList<>();
    private Logger log;

    @BeforeEach
    void setUp() {
        MockBukkit.mock();
        log = Logger.getAnonymousLogger();
        log.setUseParentHandlers(false);
        log.addHandler(new Handler() {
            @Override
            public void publish(LogRecord record) {
                warnings.add(record.getMessage());
            }

            @Override
            public void flush() {
            }

            @Override
            public void close() {
            }
        });
    }

    @AfterEach
    void tearDown() {
        MockBukkit.unmock();
    }

    private BuildConfig load(String yaml) throws Exception {
        YamlConfiguration yml = new YamlConfiguration();
        yml.loadFromString(yaml);
        return BuildConfig.load(yml, log);
    }

    @Test
    void readsTheDefaultMode() throws Exception {
        assertEquals(BuildMode.ALLOW, load("manual-build-default: allow").defaultMode());
        assertEquals(BuildMode.DENY, load("manual-build-default: deny").defaultMode());
        assertTrue(warnings.isEmpty());
    }

    @Test
    void aWrongOrMissingDefaultMeansDenyWithAWarning() throws Exception {
        assertEquals(BuildMode.DENY, load("manual-build-default: sometimes").defaultMode());
        assertEquals(BuildMode.DENY, load("other: 1").defaultMode());
        assertEquals(2, warnings.size());
    }

    @Test
    void readsBlockIdsAndTags() throws Exception {
        BuildConfig config = load("""
                manual-build-default: deny
                manual-build-always-allowed:
                  - "#doors"
                  - chest
                  - minecraft:trapped_chest
                """);

        assertTrue(config.alwaysAllowed().contains(Material.OAK_DOOR));
        assertTrue(config.alwaysAllowed().contains(Material.IRON_DOOR));
        assertTrue(config.alwaysAllowed().contains(Material.CHEST));
        assertTrue(config.alwaysAllowed().contains(Material.TRAPPED_CHEST));
        assertFalse(config.alwaysAllowed().contains(Material.STONE));
        assertTrue(warnings.isEmpty());
    }

    @Test
    void unknownBlocksAndTagsAreSkippedWithAWarning() throws Exception {
        BuildConfig config = load("""
                manual-build-default: deny
                manual-build-always-allowed: ["#no_such_tag", "no_such_block", diamond, chest]
                """);

        assertEquals(Set.of(Material.CHEST), config.alwaysAllowed());
        assertEquals(3, warnings.size());
    }
}
