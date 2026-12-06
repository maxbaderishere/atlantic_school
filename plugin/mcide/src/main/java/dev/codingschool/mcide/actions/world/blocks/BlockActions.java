package dev.codingschool.mcide.actions.world.blocks;

import dev.codingschool.mcide.McIdeConfig;
import dev.codingschool.mcide.actions.ActionRegistry;

/** The block actions, the plugin's side of the API's {@code BLOCK_COMMANDS}. */
public final class BlockActions {
    private BlockActions() {
    }

    public static void register(ActionRegistry.Builder actions, McIdeConfig config) {
        actions.add("world.place", new PlaceAction())
                .add("world.fill", new FillAction(config.maxFillBlocks()))
                .add("world.get_block", new GetBlockAction());
    }
}
