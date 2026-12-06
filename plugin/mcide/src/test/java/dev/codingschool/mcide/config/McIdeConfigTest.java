package dev.codingschool.mcide.config;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.io.IOException;
import java.io.InputStreamReader;
import java.io.Reader;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import org.bukkit.NamespacedKey;
import org.bukkit.configuration.InvalidConfigurationException;
import org.bukkit.configuration.file.YamlConfiguration;
import org.junit.jupiter.api.Test;

/** Settings come from the environment, then the server's config.yml, then the jar's. */
class McIdeConfigTest {

    /** A server's config.yml with these lines over the jar's file, as the plugin sees it. */
    private static YamlConfiguration file(String yaml) throws IOException, InvalidConfigurationException {
        YamlConfiguration jar;
        try (Reader reader = new InputStreamReader(
                McIdeConfigTest.class.getResourceAsStream("/config.yml"), StandardCharsets.UTF_8)) {
            jar = YamlConfiguration.loadConfiguration(reader);
        }
        YamlConfiguration server = new YamlConfiguration();
        server.loadFromString(yaml);
        server.setDefaults(jar);
        return server;
    }

    private static McIdeConfig load(String yaml, Map<String, String> env) throws Exception {
        return McIdeConfig.load(file(yaml), env::get);
    }

    private static String refusal(String yaml, Map<String, String> env) {
        return assertThrows(IllegalArgumentException.class, () -> load(yaml, env)).getMessage();
    }

    private static Set<NamespacedKey> keys(String... ids) {
        return Arrays.stream(ids).map(NamespacedKey::minecraft).collect(Collectors.toSet());
    }

    @Test
    void theJarsFileGivesEverySetting() throws Exception {
        McIdeConfig config = load("", Map.of());

        assertEquals(new ServerSettings("0.0.0.0", 8765, ""), config.server());
        Limits limits = config.limits();
        assertEquals(32768, limits.maxFillBlocks());
        assertEquals(256, limits.maxMessageLength());
        assertEquals(50, limits.maxEntityNameLength());
        assertEquals(keys("wither", "ender_dragon"), limits.forbiddenEntities());
        assertEquals(64, limits.maxItemCount());
        assertTrue(limits.forbiddenItems().containsAll(keys("command_block", "bedrock", "spawner")));
        assertEquals(100, limits.maxParticles());
        assertEquals(100, limits.maxXpLevels());
        assertEquals(300, limits.maxEffectSeconds());
        assertEquals(5, limits.maxEffectLevel());
        assertEquals(keys("bad_omen", "raid_omen", "trial_omen"), limits.forbiddenEffects());
        assertEquals(new QueueSettings(8, 4096, 512), config.queue());
    }

    @Test
    void theServersFileWinsOverTheJars() throws Exception {
        McIdeConfig config = load("max-fill-blocks: 1000\nforbidden-entities: [creeper]", Map.of());

        assertEquals(1000, config.limits().maxFillBlocks());
        assertEquals(keys("creeper"), config.limits().forbiddenEntities());
    }

    @Test
    void aVariableWinsOverTheFile() throws Exception {
        McIdeConfig config = load("max-fill-blocks: 1000\ntoken: from-file",
                Map.of("MAX_FILL_BLOCKS", "200", "PLUGIN_TOKEN", " secret ", "PLUGIN_PORT", "9000"));

        assertEquals(200, config.limits().maxFillBlocks());
        assertEquals(new ServerSettings("0.0.0.0", 9000, "secret"), config.server());
    }

    @Test
    void aBlankVariableLeavesTheFile() throws Exception {
        McIdeConfig config = load("max-fill-blocks: 1000", Map.of("MAX_FILL_BLOCKS", "  ", "FORBIDDEN_EFFECTS", ""));

        assertEquals(1000, config.limits().maxFillBlocks());
        assertEquals(keys("bad_omen", "raid_omen", "trial_omen"), config.limits().forbiddenEffects());
    }

    @Test
    void aListInAVariableIsCommaSeparatedAndNoneEmptiesIt() throws Exception {
        McIdeConfig config = load("", Map.of("FORBIDDEN_ITEMS", "Bedrock, minecraft:barrier,,", "FORBIDDEN_ENTITIES", " None "));

        assertEquals(keys("bedrock", "barrier"), config.limits().forbiddenItems());
        assertEquals(Set.of(), config.limits().forbiddenEntities());
    }

    @Test
    void aWrongSettingNamesItsKeyAndVariable() {
        assertEquals("'max-particles' (MAX_PARTICLES) must be a positive integer, got '0'",
                refusal("", Map.of("MAX_PARTICLES", "0")));
        assertEquals("'max-particles' (MAX_PARTICLES) must be a positive integer, got 'many'",
                refusal("", Map.of("MAX_PARTICLES", "many")));
        assertEquals("'port' (PLUGIN_PORT) must be a positive integer, got '-1'", refusal("port: -1", Map.of()));
        assertEquals("'forbidden-effects' (FORBIDDEN_EFFECTS): bad id 'bad id!'",
                refusal("", Map.of("FORBIDDEN_EFFECTS", "speed,bad id!")));
    }
}
