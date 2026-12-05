package dev.codingschool.mcide.actions;

import dev.codingschool.mcide.protocol.ActionException;
import dev.codingschool.mcide.protocol.ErrorCode;
import java.util.Locale;
import java.util.Set;
import org.bukkit.NamespacedKey;
import org.bukkit.Registry;
import org.bukkit.potion.PotionEffectType;

/**
 * Potion effects for {@code player.effect} and {@code player.clear_effects}. Effects in
 * {@code FORBIDDEN_EFFECTS} (bad omen and the like, which start raids and trials for everyone
 * around) cannot be put on a player; any effect may be taken off.
 */
public final class Effects {
    private final Set<NamespacedKey> forbidden;
    private final int maxSeconds;
    private final int maxLevel;

    /**
     * @param forbidden  effects code may not put on a player ({@code FORBIDDEN_EFFECTS})
     * @param maxSeconds longest effect in seconds ({@code MAX_EFFECT_SECONDS}); the API checks the same
     * @param maxLevel   highest level ({@code MAX_EFFECT_LEVEL}); the API checks the same
     */
    public Effects(Set<NamespacedKey> forbidden, int maxSeconds, int maxLevel) {
        this.forbidden = Set.copyOf(forbidden);
        this.maxSeconds = maxSeconds;
        this.maxLevel = maxLevel;
    }

    /**
     * Reads {@code effect}: an effect that may be put on a player.
     *
     * @throws ActionException {@code unknown_effect} or {@code forbidden_effect}
     */
    public PotionEffectType effect(Args args) throws ActionException {
        String id = args.getString("effect");
        PotionEffectType type = parse(id);
        if (forbidden.contains(type.getKey())) {
            throw new ActionException(ErrorCode.FORBIDDEN_EFFECT, "Effect '" + id + "' cannot be given by code");
        }
        return type;
    }

    /**
     * Parses an effect id, {@code speed} or {@code minecraft:speed}, without the forbidden check:
     * for {@code player.clear_effects}.
     *
     * @throws ActionException {@code unknown_effect} if there is no such effect
     */
    public static PotionEffectType parse(String id) throws ActionException {
        NamespacedKey key = NamespacedKey.fromString(id.strip().toLowerCase(Locale.ROOT));
        PotionEffectType type = key == null ? null : Registry.EFFECT.get(key);
        if (type == null) {
            throw new ActionException(ErrorCode.UNKNOWN_EFFECT, "Unknown effect '" + id + "'");
        }
        return type;
    }

    /** Reads {@code seconds}: from 1 to {@code MAX_EFFECT_SECONDS}. */
    public int seconds(Args args) throws ActionException {
        int seconds = args.getInt("seconds");
        if (seconds < 1 || seconds > maxSeconds) {
            throw new ActionException(ErrorCode.BAD_REQUEST, "'seconds' must be from 1 to " + maxSeconds);
        }
        return seconds;
    }

    /** Reads {@code level}: 1 if absent, at most {@code MAX_EFFECT_LEVEL}. */
    public int level(Args args) throws ActionException {
        int level = args.optInt("level").orElse(1);
        if (level < 1 || level > maxLevel) {
            throw new ActionException(ErrorCode.BAD_REQUEST, "'level' must be from 1 to " + maxLevel);
        }
        return level;
    }
}
