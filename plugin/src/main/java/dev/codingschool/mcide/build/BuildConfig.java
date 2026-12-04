package dev.codingschool.mcide.build;

import java.util.EnumSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.logging.Logger;
import org.bukkit.Bukkit;
import org.bukkit.Material;
import org.bukkit.NamespacedKey;
import org.bukkit.Tag;
import org.bukkit.configuration.ConfigurationSection;

/**
 * The building-by-hand settings from {@code config.yml}. Unlike {@code McIdeConfig} a wrong value
 * does not stop anything: it is reported to the log and replaced by a safe one, so the guard
 * works even when the rest of the plugin does not start.
 *
 * @param defaultMode   the mode of players without their own {@code /build} flag
 * @param alwaysAllowed blocks anyone may place by hand even under {@code deny}
 */
public record BuildConfig(BuildMode defaultMode, Set<Material> alwaysAllowed) {
    static final String DEFAULT_KEY = "manual-build-default";
    static final String ALWAYS_ALLOWED_KEY = "manual-build-always-allowed";

    public BuildConfig {
        alwaysAllowed = Set.copyOf(alwaysAllowed);
    }

    /** Reads the settings; a wrong default becomes {@code deny}, unknown blocks are left out. */
    public static BuildConfig load(ConfigurationSection yml, Logger log) {
        String defaultText = yml.getString(DEFAULT_KEY);
        BuildMode defaultMode = BuildMode.parse(defaultText).orElseGet(() -> {
            log.warning("'" + DEFAULT_KEY + "' must be allow or deny, got '" + defaultText + "'; using deny");
            return BuildMode.DENY;
        });
        return new BuildConfig(defaultMode, blocks(yml.getStringList(ALWAYS_ALLOWED_KEY), log));
    }

    /** Block ids ({@code chest}, {@code minecraft:chest}) and block tags ({@code #doors}) as a set of blocks. */
    static Set<Material> blocks(List<String> entries, Logger log) {
        Set<Material> blocks = EnumSet.noneOf(Material.class);
        for (String raw : entries) {
            String entry = raw.strip().toLowerCase(Locale.ROOT);
            if (entry.startsWith("#")) {
                NamespacedKey key = NamespacedKey.fromString(entry.substring(1));
                Tag<Material> tag = key == null ? null : Bukkit.getTag(Tag.REGISTRY_BLOCKS, key, Material.class);
                if (tag == null) {
                    log.warning("'" + ALWAYS_ALLOWED_KEY + "': no block tag '" + raw + "', skipped");
                } else {
                    blocks.addAll(tag.getValues());
                }
            } else {
                Material material = Material.matchMaterial(entry);
                if (material == null || !material.isBlock()) {
                    log.warning("'" + ALWAYS_ALLOWED_KEY + "': no block '" + raw + "', skipped");
                } else {
                    blocks.add(material);
                }
            }
        }
        return blocks;
    }
}
