package dev.codingschool.mcide.actions.world.blocks;

import dev.codingschool.mcide.actions.ActionRegistry;
import dev.codingschool.mcide.config.Limits;

/** The block actions, the plugin's side of the API's {@code BLOCK_COMMANDS}. */
public final class BlockActions {
    private BlockActions() {
    }

    public static void register(ActionRegistry.Builder actions, Limits limits) {
        actions.add("world.place", new PlaceAction())
                .add("world.fill", new FillAction(limits.maxFillBlocks()))
                .add("world.place_many", new PlaceManyAction(limits.maxPlaceManyBlocks()))
                .add("world.get_block", new GetBlockAction());
    }
}
