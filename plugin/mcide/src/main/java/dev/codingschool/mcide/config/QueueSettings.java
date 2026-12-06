package dev.codingschool.mcide.config;

/**
 * How the students' requests are queued and served, see {@code TaskScheduler}.
 *
 * @param maxQueueSize     most requests of one user waiting or running at once
 * @param maxBlocksPerTick blocks all users' tasks together may read or change in one tick
 * @param blocksPerTurn    blocks one user's task may use before the next user's turn
 */
public record QueueSettings(int maxQueueSize, int maxBlocksPerTick, int blocksPerTurn) {
}
