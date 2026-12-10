package dev.codingschool.mcide.config;

import java.util.Set;
import org.bukkit.NamespacedKey;

/**
 * What one request of a student may do. The API checks the same limits first ({@code Limits} in
 * {@code app/core/config.py}); both read them from the same environment variables.
 *
 * @param maxFillBlocks       most blocks {@code world.fill} may change in one request
 * @param maxPlaceManyBlocks  most blocks {@code world.place_many} takes in one request
 * @param maxMessageLength    longest text {@code player.message} accepts
 * @param maxEntityNameLength longest mob name {@code world.spawn_entity} accepts
 * @param forbiddenEntities   entity ids {@code world.spawn_entity} refuses, as {@code minecraft:wither}
 * @param maxItemCount        most items {@code player.give} and {@code world.drop_item} hand out in one request
 * @param forbiddenItems      item ids no command hands out, as {@code minecraft:command_block}
 * @param maxParticles        most particles {@code world.spawn_particle} shows in one request
 * @param maxXpLevels         most experience levels {@code player.add_xp} adds or takes away in one request
 * @param maxEffectSeconds    longest potion effect of {@code player.effect}, in seconds
 * @param maxEffectLevel      highest level of a potion effect of {@code player.effect}
 * @param forbiddenEffects    effect ids {@code player.effect} refuses, as {@code minecraft:bad_omen}
 * @param maxEntityRadius     largest radius of {@code world.entity_nearby}, in blocks
 */
public record Limits(
        int maxFillBlocks,
        int maxPlaceManyBlocks,
        int maxMessageLength,
        int maxEntityNameLength,
        Set<NamespacedKey> forbiddenEntities,
        int maxItemCount,
        Set<NamespacedKey> forbiddenItems,
        int maxParticles,
        int maxXpLevels,
        int maxEffectSeconds,
        int maxEffectLevel,
        Set<NamespacedKey> forbiddenEffects,
        int maxEntityRadius) {
}
