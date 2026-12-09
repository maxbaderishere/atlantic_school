package dev.codingschool.mcide.protocol;

import java.util.Locale;

/** Machine-readable error codes sent to the API in {@code error.code}. */
public enum ErrorCode {
    /** The message is not valid JSON or an argument is missing or has the wrong type. */
    BAD_REQUEST,
    /** The connection has not sent a valid token yet. */
    UNAUTHORIZED,
    /** No action with this name. */
    UNKNOWN_ACTION,
    /** The block id cannot be parsed. */
    UNKNOWN_BLOCK,
    /** The entity id cannot be parsed or the entity may not be spawned. */
    UNKNOWN_ENTITY,
    /** The item id cannot be parsed or names something that is not an item, such as {@code water}. */
    UNKNOWN_ITEM,
    /** The item may not be given to a student or dropped by code ({@code FORBIDDEN_ITEMS}, spawn eggs). */
    FORBIDDEN_ITEM,
    /** The particle id cannot be parsed or the particle needs data, such as a colour. */
    UNKNOWN_PARTICLE,
    /** The sound id cannot be parsed. */
    UNKNOWN_SOUND,
    /** The potion effect id cannot be parsed. */
    UNKNOWN_EFFECT,
    /** The potion effect may not be put on a player by code ({@code FORBIDDEN_EFFECTS}). */
    FORBIDDEN_EFFECT,
    /** No world with this name. */
    WORLD_NOT_FOUND,
    /** The y coordinate is outside the world's height limits. */
    OUT_OF_WORLD,
    /** No online player with this name. */
    PLAYER_NOT_FOUND,
    /** A fill region is larger than {@code max-fill-blocks}, or a place_many list longer than {@code max-place-many-blocks}. */
    TOO_MANY_BLOCKS,
    /** The coordinates are outside the area the user may work in. */
    OUT_OF_WORKSPACE,
    /** The entity was spawned by another user, or before entities had owners. */
    NOT_YOUR_ENTITY,
    /** The entity died, was removed or is not loaded any more. */
    ENTITY_GONE,
    /** No way to the target: walls, water or a drop are in the way, or the way around is too long. */
    NO_PATH,
    /** The entity is not a mob that walks, for example an armor stand. */
    CANNOT_WALK,
    /** The entity is frozen ({@code entity_freeze}), so it cannot walk. */
    ENTITY_FROZEN,
    /** The target is farther than the entity's follow range: it can walk there only in shorter steps. */
    TOO_FAR,
    /** The target block is solid: the entity cannot stand inside it. */
    TARGET_BLOCKED,
    /** Nothing to stand on at the target: it is in the air. */
    TARGET_IN_AIR,
    /** The user's plot was reset: the requests their code sent before were cancelled. */
    PLOT_RESET,
    /** The user already has {@code max-queue-size} requests waiting or running. */
    QUEUE_FULL,
    /** The plugin failed; details are in the server log. */
    INTERNAL_ERROR;

    /** Returns the code as sent over the wire, for example {@code unknown_block}. */
    public String wireName() {
        return name().toLowerCase(Locale.ROOT);
    }
}
