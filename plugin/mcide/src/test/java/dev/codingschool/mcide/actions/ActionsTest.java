package dev.codingschool.mcide.actions;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import dev.codingschool.mcide.actions.player.PlayerAddXpAction;
import dev.codingschool.mcide.actions.player.PlayerClearEffectsAction;
import dev.codingschool.mcide.actions.player.PlayerClearInventoryAction;
import dev.codingschool.mcide.actions.player.PlayerEffectAction;
import dev.codingschool.mcide.actions.player.PlayerGetInventoryAction;
import dev.codingschool.mcide.actions.player.PlayerGetXpAction;
import dev.codingschool.mcide.actions.player.PlayerGiveAction;
import dev.codingschool.mcide.actions.player.PlayerMessageAction;
import dev.codingschool.mcide.actions.player.PlayerPositionAction;
import dev.codingschool.mcide.actions.player.PlayerSetTimeAction;
import dev.codingschool.mcide.actions.player.PlayerSetWeatherAction;
import dev.codingschool.mcide.actions.player.PlayerTeleportAction;
import dev.codingschool.mcide.actions.world.effects.DropItemAction;
import dev.codingschool.mcide.actions.world.blocks.FillAction;
import dev.codingschool.mcide.actions.world.blocks.GetBlockAction;
import dev.codingschool.mcide.actions.world.blocks.PlaceAction;
import dev.codingschool.mcide.actions.world.blocks.PlaceManyAction;
import dev.codingschool.mcide.actions.world.effects.PlaySoundAction;
import dev.codingschool.mcide.actions.world.entities.SpawnEntityAction;
import dev.codingschool.mcide.actions.world.effects.SpawnParticleAction;
import dev.codingschool.mcide.protocol.ActionException;
import dev.codingschool.mcide.protocol.ErrorCode;
import dev.codingschool.mcide.tasks.Budget;
import dev.codingschool.mcide.tasks.Task;
import dev.codingschool.mcide.workspace.Area;
import dev.codingschool.mcide.workspace.WholeWorld;
import dev.codingschool.mcide.workspace.Workspace;
import java.util.Set;
import org.bukkit.Location;
import org.bukkit.Material;
import org.bukkit.NamespacedKey;
import org.bukkit.WeatherType;
import org.bukkit.World;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockbukkit.mockbukkit.MockBukkit;
import org.mockbukkit.mockbukkit.ServerMock;
import org.mockbukkit.mockbukkit.entity.PlayerMock;

/** The actions against a mocked server: what they change in the world and what they answer. */
class ActionsTest {
    private ServerMock server;
    private World world;

    @BeforeEach
    void setUp() {
        server = MockBukkit.mock();
        world = server.addSimpleWorld("world");
    }

    @AfterEach
    void tearDown() {
        MockBukkit.unmock();
    }

    private static Args args(String json) {
        return args(json, WholeWorld.INSTANCE);
    }

    private static Args args(String json, Workspace workspace) {
        return new Args(JsonParser.parseString(json).getAsJsonObject(), workspace);
    }

    /** Starts the action and steps its task until it finishes, as the scheduler would. */
    private static JsonObject run(Action action, Args args) throws ActionException {
        Task task = action.start(args);
        while (!task.step(new Budget(1_000_000))) {
            // a big budget finishes any task in one step; the loop is only a guard
        }
        return task.result();
    }

    private static ErrorCode failure(Action action, Args args) {
        return assertThrows(ActionException.class, () -> run(action, args)).code();
    }

    @Test
    void placeSetsTheBlock() throws ActionException {
        JsonObject result = run(new PlaceAction(), args("{\"x\": 1, \"y\": 10, \"z\": 2, \"block\": \"stone\"}"));

        assertTrue(result.get("changed").getAsBoolean());
        assertEquals(Material.STONE, world.getBlockAt(1, 10, 2).getType());
    }

    @Test
    void placeAnswersUnchangedForTheSameBlock() throws ActionException {
        run(new PlaceAction(), args("{\"x\": 0, \"y\": 10, \"z\": 0, \"block\": \"stone\"}"));
        JsonObject again = run(new PlaceAction(), args("{\"x\": 0, \"y\": 10, \"z\": 0, \"block\": \"stone\"}"));

        assertFalse(again.get("changed").getAsBoolean());
    }

    @Test
    void placeRefusesBadInput() {
        assertEquals(ErrorCode.UNKNOWN_BLOCK,
                failure(new PlaceAction(), args("{\"x\": 0, \"y\": 10, \"z\": 0, \"block\": \"not_a_block\"}")));
        assertEquals(ErrorCode.OUT_OF_WORLD,
                failure(new PlaceAction(), args("{\"x\": 0, \"y\": 100000, \"z\": 0, \"block\": \"stone\"}")));
        assertEquals(ErrorCode.BAD_REQUEST,
                failure(new PlaceAction(), args("{\"x\": 0.5, \"y\": 10, \"z\": 0, \"block\": \"stone\"}")));
        assertEquals(ErrorCode.WORLD_NOT_FOUND, failure(new PlaceAction(),
                args("{\"x\": 0, \"y\": 10, \"z\": 0, \"block\": \"stone\", \"world\": \"nowhere\"}")));
    }

    @Test
    void placeUsesTheWorkspaceCoordinates() throws ActionException {
        Area plot = new Area(256, 128, 128, 128);
        run(new PlaceAction(), args("{\"x\": 1, \"y\": 10, \"z\": 2, \"block\": \"stone\"}", plot));

        assertEquals(Material.STONE, world.getBlockAt(257, 10, 130).getType());
        assertEquals(ErrorCode.OUT_OF_WORKSPACE,
                failure(new PlaceAction(), args("{\"x\": 128, \"y\": 10, \"z\": 0, \"block\": \"stone\"}", plot)));
    }

    @Test
    void placeManySetsEveryBlockOfTheList() throws ActionException {
        run(new PlaceAction(), args("{\"x\": 2, \"y\": 10, \"z\": 0, \"block\": \"glass\"}"));

        JsonObject result = run(new PlaceManyAction(100), args(
                "{\"blocks\": [[0, 10, 0, \"stone\"], [1, 10, 0, \"oak_planks\"], [2, 10, 0, \"glass\"]]}"));

        assertEquals(3, result.get("count").getAsInt());
        assertEquals(2, result.get("changed").getAsInt());  // the glass was already there
        assertEquals(Material.STONE, world.getBlockAt(0, 10, 0).getType());
        assertEquals(Material.OAK_PLANKS, world.getBlockAt(1, 10, 0).getType());
    }

    @Test
    void placeManyKeepsWhatIsThereInKeepMode() throws ActionException {
        world.getBlockAt(0, 10, 0).setType(Material.DIRT);

        run(new PlaceManyAction(100), args(
                "{\"blocks\": [[0, 10, 0, \"stone\"], [1, 10, 0, \"stone\"]], \"mode\": \"keep\"}"));

        assertEquals(Material.DIRT, world.getBlockAt(0, 10, 0).getType());
        assertEquals(Material.STONE, world.getBlockAt(1, 10, 0).getType());
    }

    @Test
    void placeManyWorksOverSeveralStepsWithinTheBudget() throws ActionException {
        Task task = new PlaceManyAction(100).start(args("{\"blocks\": ["
                + "[0, 10, 0, \"stone\"], [1, 10, 0, \"stone\"], [2, 10, 0, \"stone\"], [3, 10, 0, \"stone\"], "
                + "[4, 10, 0, \"stone\"]]}"));

        int steps = 0;
        boolean done = false;
        while (!done) {
            Budget budget = new Budget(2);
            done = task.step(budget);
            assertTrue(budget.used() <= 2, "a step stays within its budget");
            steps++;
        }

        assertEquals(3, steps);  // 5 blocks, 2 per step
        assertEquals(5, task.result().get("changed").getAsInt());
    }

    @Test
    void placeManyAcceptsAnEmptyList() throws ActionException {
        JsonObject result = run(new PlaceManyAction(100), args("{\"blocks\": []}"));

        assertEquals(0, result.get("count").getAsInt());
    }

    @Test
    void placeManyChecksTheWholeListBeforeChangingAnything() {
        ActionException error = assertThrows(ActionException.class, () -> run(new PlaceManyAction(100), args(
                "{\"blocks\": [[0, 10, 0, \"stone\"], [1, 10, 0, \"not_a_block\"]]}")));

        assertEquals(ErrorCode.UNKNOWN_BLOCK, error.code());
        assertTrue(error.getMessage().startsWith("blocks[1]: "), error.getMessage());
        assertTrue(world.getBlockAt(0, 10, 0).getType().isAir(), "the good entry before it is not set");
    }

    @Test
    void placeManyRefusesBadInput() {
        PlaceManyAction action = new PlaceManyAction(2);

        assertEquals(ErrorCode.TOO_MANY_BLOCKS, failure(action,
                args("{\"blocks\": [[0, 10, 0, \"stone\"], [1, 10, 0, \"stone\"], [2, 10, 0, \"stone\"]]}")));
        assertEquals(ErrorCode.BAD_REQUEST, failure(action, args("{\"blocks\": \"stone\"}")));
        assertEquals(ErrorCode.BAD_REQUEST, failure(action, args("{\"blocks\": [[0, 10, 0]]}")));
        assertEquals(ErrorCode.BAD_REQUEST, failure(action, args("{\"blocks\": [[0.5, 10, 0, \"stone\"]]}")));
        assertEquals(ErrorCode.OUT_OF_WORLD, failure(action, args("{\"blocks\": [[0, 100000, 0, \"stone\"]]}")));
    }

    @Test
    void placeManyUsesTheWorkspaceCoordinates() throws ActionException {
        Area plot = new Area(256, 128, 128, 128);
        run(new PlaceManyAction(100), args("{\"blocks\": [[1, 10, 2, \"stone\"]]}", plot));

        assertEquals(Material.STONE, world.getBlockAt(257, 10, 130).getType());
        assertEquals(ErrorCode.OUT_OF_WORKSPACE,
                failure(new PlaceManyAction(100), args("{\"blocks\": [[128, 10, 0, \"stone\"]]}", plot)));
    }

    @Test
    void getBlockDescribesTheBlockInLocalCoordinates() throws ActionException {
        world.getBlockAt(130, 10, 5).setType(Material.GLASS);

        JsonObject result = run(new GetBlockAction(), args("{\"x\": 2, \"y\": 10, \"z\": 5}", new Area(128, 0, 128, 128)));

        assertEquals("minecraft:glass", result.get("block").getAsString());
        assertEquals(2, result.get("x").getAsInt());
        assertEquals(5, result.get("z").getAsInt());
    }

    @Test
    void fillFillsTheBox() throws ActionException {
        JsonObject result = run(new FillAction(1000),
                args("{\"x1\": 0, \"y1\": 10, \"z1\": 0, \"x2\": 2, \"y2\": 12, \"z2\": 2, \"block\": \"stone\"}"));

        assertEquals(27, result.get("volume").getAsInt());
        assertEquals(27, result.get("changed").getAsInt());
        assertEquals(Material.STONE, world.getBlockAt(1, 11, 1).getType());
    }

    @Test
    void fillHollowClearsTheInside() throws ActionException {
        run(new FillAction(1000),
                args("{\"x1\": 0, \"y1\": 10, \"z1\": 0, \"x2\": 2, \"y2\": 12, \"z2\": 2, \"block\": \"stone\", \"mode\": \"hollow\"}"));

        assertEquals(Material.STONE, world.getBlockAt(0, 10, 0).getType());
        assertTrue(world.getBlockAt(1, 11, 1).getType().isAir());
    }

    @Test
    void fillWorksOverSeveralStepsWithinTheBudget() throws ActionException {
        Task task = new FillAction(1000).start(
                args("{\"x1\": 0, \"y1\": 10, \"z1\": 0, \"x2\": 2, \"y2\": 12, \"z2\": 2, \"block\": \"stone\"}"));

        int steps = 0;
        boolean done = false;
        while (!done) {
            Budget budget = new Budget(10);
            done = task.step(budget);
            assertTrue(budget.used() <= 10, "a step stays within its budget");
            steps++;
        }

        assertEquals(3, steps);  // 27 blocks, 10 per step
        assertEquals(27, task.result().get("changed").getAsInt());
    }

    @Test
    void fillRefusesTooLargeRegions() {
        assertEquals(ErrorCode.TOO_MANY_BLOCKS, failure(new FillAction(8),
                args("{\"x1\": 0, \"y1\": 10, \"z1\": 0, \"x2\": 2, \"y2\": 12, \"z2\": 2, \"block\": \"stone\"}")));
    }

    // A named mob is not tested here: MockBukkit 4.45 does not implement setRemoveWhenFarAway.
    // The name is cleaned by Texts.plain, see TextsTest.
    @Test
    void spawnEntitySpawnsAMobInTheCentreOfTheBlock() throws ActionException {
        JsonObject result = run(new SpawnEntityAction(50, Set.of()),
                args("{\"x\": 3, \"y\": 10, \"z\": 4, \"entity\": \"pig\"}"));

        assertEquals("minecraft:pig", result.get("entity").getAsString());
        assertTrue(result.get("name").isJsonNull());
        assertEquals(3.5, result.get("x").getAsDouble());
        assertEquals(4.5, result.get("z").getAsDouble());
        assertEquals(1, world.getEntities().size());
    }

    @Test
    void spawnEntityRefusesAnInvisibleName() {
        assertEquals(ErrorCode.BAD_REQUEST, failure(new SpawnEntityAction(50, Set.of()),
                args("{\"x\": 3, \"y\": 10, \"z\": 4, \"entity\": \"pig\", \"name\": \"§c\"}")));
    }

    @Test
    void spawnEntityRefusesForbiddenAndNonLivingEntities() {
        SpawnEntityAction action = new SpawnEntityAction(50, Set.of(NamespacedKey.minecraft("wither")));

        assertEquals(ErrorCode.UNKNOWN_ENTITY, failure(action, args("{\"x\": 0, \"y\": 10, \"z\": 0, \"entity\": \"wither\"}")));
        assertEquals(ErrorCode.UNKNOWN_ENTITY, failure(action, args("{\"x\": 0, \"y\": 10, \"z\": 0, \"entity\": \"tnt\"}")));
        assertEquals(ErrorCode.UNKNOWN_ENTITY, failure(action, args("{\"x\": 0, \"y\": 10, \"z\": 0, \"entity\": \"no_such\"}")));
    }

    @Test
    void positionReportsWhereThePlayerIs() throws ActionException {
        PlayerMock steve = server.addPlayer("Steve");
        steve.teleport(new Location(world, 140.5, 20.0, -3.25, 90f, 0f));

        JsonObject result = run(new PlayerPositionAction(), args("{\"player\": \"Steve\"}", new Area(128, -128, 128, 128)));

        assertEquals(12.5, result.get("x").getAsDouble());
        assertEquals(124.75, result.get("z").getAsDouble());
        assertEquals(12, result.get("block_x").getAsInt());
        assertEquals(124, result.get("block_z").getAsInt());
        assertEquals(90.0, result.get("yaw").getAsDouble());
    }

    @Test
    void playerActionsNeedAnOnlinePlayer() {
        assertEquals(ErrorCode.PLAYER_NOT_FOUND, failure(new PlayerPositionAction(), args("{\"player\": \"Ghost\"}")));
    }

    @Test
    void teleportMovesThePlayerInsideTheWorkspace() throws ActionException {
        PlayerMock steve = server.addPlayer("Steve");
        steve.teleport(new Location(world, 0, 10, 0));

        run(new PlayerTeleportAction(), args("{\"player\": \"Steve\", \"x\": 5, \"y\": 20, \"z\": 6}", new Area(100, 0, 128, 128)));

        assertEquals(105.0, steve.getLocation().getX());
        assertEquals(20.0, steve.getLocation().getY());
        assertEquals(ErrorCode.OUT_OF_WORKSPACE, failure(new PlayerTeleportAction(),
                args("{\"player\": \"Steve\", \"x\": -5, \"y\": 20, \"z\": 6}", new Area(100, 0, 128, 128))));
    }

    @Test
    void messageReachesOnlyThePlayerAsPlainText() throws ActionException {
        PlayerMock steve = server.addPlayer("Steve");

        run(new PlayerMessageAction(256), args("{\"player\": \"Steve\", \"text\": \"§4Hi\\nthere\"}"));

        assertEquals("Hi there", steve.nextMessage());
    }

    @Test
    void messageRefusesTooLongOrInvisibleText() {
        server.addPlayer("Steve");

        assertEquals(ErrorCode.BAD_REQUEST,
                failure(new PlayerMessageAction(3), args("{\"player\": \"Steve\", \"text\": \"long\"}")));
        assertEquals(ErrorCode.BAD_REQUEST,
                failure(new PlayerMessageAction(256), args("{\"player\": \"Steve\", \"text\": \"§c\"}")));
    }

    @Test
    void setTimeChangesOnlyThePlayersSkyAndResets() throws ActionException {
        PlayerMock steve = server.addPlayer("Steve");
        PlayerMock alex = server.addPlayer("Alex");

        JsonObject result = run(new PlayerSetTimeAction(), args("{\"player\": \"Steve\", \"time\": 18000}"));

        assertEquals(18000, result.get("time").getAsInt());
        assertEquals(18000, steve.getPlayerTimeOffset());
        assertFalse(steve.isPlayerTimeRelative());
        assertTrue(alex.isPlayerTimeRelative());
        assertEquals(0, alex.getPlayerTimeOffset());

        result = run(new PlayerSetTimeAction(), args("{\"player\": \"Steve\"}"));

        assertTrue(result.get("time").isJsonNull());
        assertTrue(steve.isPlayerTimeRelative());
        assertEquals(0, steve.getPlayerTimeOffset());
    }

    @Test
    void setTimeRefusesTimeOutsideTheDay() {
        server.addPlayer("Steve");

        assertEquals(ErrorCode.BAD_REQUEST,
                failure(new PlayerSetTimeAction(), args("{\"player\": \"Steve\", \"time\": 24000}")));
        assertEquals(ErrorCode.BAD_REQUEST,
                failure(new PlayerSetTimeAction(), args("{\"player\": \"Steve\", \"time\": -1}")));
        assertEquals(ErrorCode.BAD_REQUEST,
                failure(new PlayerSetTimeAction(), args("{\"player\": \"Steve\", \"time\": 0.5}")));
    }

    @Test
    void setWeatherChangesOnlyThePlayersWeatherAndResets() throws ActionException {
        PlayerMock steve = server.addPlayer("Steve");
        PlayerMock alex = server.addPlayer("Alex");

        JsonObject result = run(new PlayerSetWeatherAction(), args("{\"player\": \"Steve\", \"weather\": \"rain\"}"));

        assertEquals("rain", result.get("weather").getAsString());
        assertEquals(WeatherType.DOWNFALL, steve.getPlayerWeather());
        assertEquals(null, alex.getPlayerWeather());

        result = run(new PlayerSetWeatherAction(), args("{\"player\": \"Steve\"}"));

        assertTrue(result.get("weather").isJsonNull());
        assertEquals(null, steve.getPlayerWeather());
    }

    @Test
    void setWeatherRefusesThunderForOnePlayer() {
        server.addPlayer("Steve");

        assertEquals(ErrorCode.BAD_REQUEST,
                failure(new PlayerSetWeatherAction(), args("{\"player\": \"Steve\", \"weather\": \"thunder\"}")));
    }

    private static Items items() {
        return new Items(Set.of(NamespacedKey.minecraft("command_block")), 64);
    }

    @Test
    void giveFillsTheInventoryInStacksOfTheItemsOwnSize() throws ActionException {
        PlayerMock steve = server.addPlayer("Steve");

        JsonObject result = run(new PlayerGiveAction(items()),
                args("{\"player\": \"Steve\", \"item\": \"Minecraft:Ender_Pearl\", \"count\": 40}"));

        assertEquals("minecraft:ender_pearl", result.get("item").getAsString());
        assertEquals(40, result.get("count").getAsInt());
        assertEquals(0, result.get("dropped").getAsInt());
        assertTrue(steve.getInventory().contains(Material.ENDER_PEARL, 40));
        assertEquals(16, steve.getInventory().getItem(0).getAmount());
    }

    @Test
    void giveDropsWhatDoesNotFitAtThePlayersFeet() throws ActionException {
        PlayerMock steve = server.addPlayer("Steve");
        steve.teleport(new Location(world, 0, 10, 0));
        for (int slot = 0; slot < steve.getInventory().getSize(); slot++) {
            steve.getInventory().setItem(slot, new org.bukkit.inventory.ItemStack(Material.STONE, 64));
        }

        JsonObject result = run(new PlayerGiveAction(items()), args("{\"player\": \"Steve\", \"item\": \"diamond\", \"count\": 3}"));

        assertEquals(3, result.get("dropped").getAsInt());
        assertEquals(1, world.getEntitiesByClass(org.bukkit.entity.Item.class).size());
    }

    @Test
    void giveRefusesUnknownForbiddenAndTooManyItems() {
        server.addPlayer("Steve");
        PlayerGiveAction give = new PlayerGiveAction(items());

        assertEquals(ErrorCode.UNKNOWN_ITEM, failure(give, args("{\"player\": \"Steve\", \"item\": \"diamnod\"}")));
        assertEquals(ErrorCode.UNKNOWN_ITEM, failure(give, args("{\"player\": \"Steve\", \"item\": \"water\"}")));
        assertEquals(ErrorCode.UNKNOWN_ITEM, failure(give, args("{\"player\": \"Steve\", \"item\": \"air\"}")));
        assertEquals(ErrorCode.FORBIDDEN_ITEM, failure(give, args("{\"player\": \"Steve\", \"item\": \"command_block\"}")));
        assertEquals(ErrorCode.FORBIDDEN_ITEM, failure(give, args("{\"player\": \"Steve\", \"item\": \"zombie_spawn_egg\"}")));
        assertEquals(ErrorCode.BAD_REQUEST, failure(give, args("{\"player\": \"Steve\", \"item\": \"stone\", \"count\": 65}")));
        assertEquals(ErrorCode.BAD_REQUEST, failure(give, args("{\"player\": \"Steve\", \"item\": \"stone\", \"count\": 0}")));
    }

    @Test
    void dropItemDropsStacksInTheCentreOfTheBlockInLocalCoordinates() throws ActionException {
        JsonObject result = run(new DropItemAction(items()),
                args("{\"x\": 3, \"y\": 10, \"z\": 4, \"item\": \"ender_pearl\", \"count\": 20}", new Area(100, 0, 128, 128)));

        assertEquals(3, result.get("x").getAsInt());
        assertEquals(20, result.get("count").getAsInt());
        var dropped = world.getEntitiesByClass(org.bukkit.entity.Item.class);
        assertEquals(2, dropped.size());  // 16 + 4: ender pearls stack by 16
        for (org.bukkit.entity.Item item : dropped) {
            assertEquals(103.5, item.getLocation().getX());
            assertEquals(4.5, item.getLocation().getZ());
        }
    }

    @Test
    void dropItemRefusesForbiddenItemsAndPlacesOutsideTheWorld() {
        DropItemAction drop = new DropItemAction(items());

        assertEquals(ErrorCode.FORBIDDEN_ITEM, failure(drop, args("{\"x\": 0, \"y\": 10, \"z\": 0, \"item\": \"command_block\"}")));
        assertEquals(ErrorCode.UNKNOWN_ITEM, failure(drop, args("{\"x\": 0, \"y\": 10, \"z\": 0, \"item\": \"lava\"}")));
        assertEquals(ErrorCode.OUT_OF_WORLD, failure(drop, args("{\"x\": 0, \"y\": 9999, \"z\": 0, \"item\": \"diamond\"}")));
        assertEquals(ErrorCode.OUT_OF_WORKSPACE, failure(drop,
                args("{\"x\": -1, \"y\": 10, \"z\": 0, \"item\": \"diamond\"}", new Area(100, 0, 128, 128))));
        assertTrue(world.getEntities().isEmpty());
    }

    @Test
    void clearInventoryTakesOneItemOrEverythingArmourIncluded() throws ActionException {
        PlayerMock steve = server.addPlayer("Steve");
        steve.getInventory().setItem(0, new org.bukkit.inventory.ItemStack(Material.DIAMOND, 5));
        steve.getInventory().setItem(7, new org.bukkit.inventory.ItemStack(Material.DIAMOND, 2));
        steve.getInventory().setItem(3, new org.bukkit.inventory.ItemStack(Material.COMMAND_BLOCK, 1));
        steve.getInventory().setHelmet(new org.bukkit.inventory.ItemStack(Material.IRON_HELMET));

        JsonObject result = run(new PlayerClearInventoryAction(), args("{\"player\": \"Steve\", \"item\": \"diamond\"}"));

        assertEquals(7, result.get("removed").getAsInt());
        assertFalse(steve.getInventory().contains(Material.DIAMOND));
        assertTrue(steve.getInventory().contains(Material.COMMAND_BLOCK));

        result = run(new PlayerClearInventoryAction(), args("{\"player\": \"Steve\"}"));

        assertEquals(2, result.get("removed").getAsInt());  // the command block and the helmet
        assertTrue(steve.getInventory().isEmpty());
    }

    @Test
    void clearInventoryRefusesAnUnknownItem() {
        server.addPlayer("Steve");

        assertEquals(ErrorCode.UNKNOWN_ITEM,
                failure(new PlayerClearInventoryAction(), args("{\"player\": \"Steve\", \"item\": \"diamnod\"}")));
    }

    @Test
    void getInventoryListsTheFilledSlotsArmourIncluded() throws ActionException {
        PlayerMock steve = server.addPlayer("Steve");
        steve.getInventory().setItem(0, new org.bukkit.inventory.ItemStack(Material.DIAMOND, 5));
        steve.getInventory().setItem(7, new org.bukkit.inventory.ItemStack(Material.DIAMOND, 2));
        steve.getInventory().setHelmet(new org.bukkit.inventory.ItemStack(Material.IRON_HELMET));

        JsonObject result = run(new PlayerGetInventoryAction(), args("{\"player\": \"Steve\"}"));

        var slots = result.getAsJsonArray("slots");
        assertEquals(3, slots.size());
        JsonObject first = slots.get(0).getAsJsonObject();
        assertEquals(0, first.get("slot").getAsInt());
        assertEquals("minecraft:diamond", first.get("item").getAsString());
        assertEquals(5, first.get("count").getAsInt());
        assertEquals("minecraft:iron_helmet", slots.get(2).getAsJsonObject().get("item").getAsString());
    }

    @Test
    void getInventoryOfAnEmptyPlayerHasNoSlots() throws ActionException {
        server.addPlayer("Steve");

        assertTrue(run(new PlayerGetInventoryAction(), args("{\"player\": \"Steve\"}")).getAsJsonArray("slots").isEmpty());
    }

    @Test
    void addXpAddsLevelsAndTakesThemAwayDownToZero() throws ActionException {
        PlayerMock steve = server.addPlayer("Steve");
        steve.setLevel(3);

        JsonObject result = run(new PlayerAddXpAction(100), args("{\"player\": \"Steve\", \"levels\": 5}"));

        assertEquals(8, result.get("level").getAsInt());
        assertEquals(8, steve.getLevel());
        assertEquals(8, run(new PlayerGetXpAction(), args("{\"player\": \"Steve\"}")).get("level").getAsInt());

        result = run(new PlayerAddXpAction(100), args("{\"player\": \"Steve\", \"levels\": -20}"));

        assertEquals(0, result.get("level").getAsInt());
        assertEquals(0, steve.getLevel());
    }

    @Test
    void addXpRefusesTooManyLevels() {
        server.addPlayer("Steve");

        assertEquals(ErrorCode.BAD_REQUEST,
                failure(new PlayerAddXpAction(100), args("{\"player\": \"Steve\", \"levels\": 101}")));
        assertEquals(ErrorCode.BAD_REQUEST,
                failure(new PlayerAddXpAction(100), args("{\"player\": \"Steve\", \"levels\": -101}")));
    }

    private static Effects effects() {
        return new Effects(Set.of(NamespacedKey.minecraft("bad_omen")), 300, 5);
    }

    @Test
    void effectPutsThePotionEffectOnForItsSecondsAndLevel() throws ActionException {
        PlayerMock steve = server.addPlayer("Steve");

        JsonObject result = run(new PlayerEffectAction(effects()),
                args("{\"player\": \"Steve\", \"effect\": \"Speed\", \"seconds\": 30, \"level\": 2}"));

        assertEquals("minecraft:speed", result.get("effect").getAsString());
        var speed = steve.getPotionEffect(org.bukkit.potion.PotionEffectType.SPEED);
        assertEquals(600, speed.getDuration());
        assertEquals(1, speed.getAmplifier());
    }

    @Test
    void effectRefusesUnknownAndForbiddenEffectsAndWrongSecondsOrLevel() {
        server.addPlayer("Steve");
        PlayerEffectAction effect = new PlayerEffectAction(effects());

        assertEquals(ErrorCode.UNKNOWN_EFFECT,
                failure(effect, args("{\"player\": \"Steve\", \"effect\": \"sped\", \"seconds\": 5}")));
        assertEquals(ErrorCode.FORBIDDEN_EFFECT,
                failure(effect, args("{\"player\": \"Steve\", \"effect\": \"bad_omen\", \"seconds\": 5}")));
        assertEquals(ErrorCode.BAD_REQUEST,
                failure(effect, args("{\"player\": \"Steve\", \"effect\": \"speed\", \"seconds\": 301}")));
        assertEquals(ErrorCode.BAD_REQUEST,
                failure(effect, args("{\"player\": \"Steve\", \"effect\": \"speed\", \"seconds\": 5, \"level\": 6}")));
    }

    @Test
    void clearEffectsTakesOneEffectOffOrAll() throws ActionException {
        PlayerMock steve = server.addPlayer("Steve");
        PlayerEffectAction effect = new PlayerEffectAction(effects());
        run(effect, args("{\"player\": \"Steve\", \"effect\": \"speed\", \"seconds\": 30}"));
        run(effect, args("{\"player\": \"Steve\", \"effect\": \"levitation\", \"seconds\": 30}"));
        run(effect, args("{\"player\": \"Steve\", \"effect\": \"glowing\", \"seconds\": 30}"));

        JsonObject result = run(new PlayerClearEffectsAction(), args("{\"player\": \"Steve\", \"effect\": \"levitation\"}"));

        assertEquals(1, result.get("removed").getAsInt());
        assertFalse(steve.hasPotionEffect(org.bukkit.potion.PotionEffectType.LEVITATION));
        assertTrue(steve.hasPotionEffect(org.bukkit.potion.PotionEffectType.SPEED));

        result = run(new PlayerClearEffectsAction(), args("{\"player\": \"Steve\"}"));

        assertEquals(2, result.get("removed").getAsInt());
        assertTrue(steve.getActivePotionEffects().isEmpty());
        assertEquals(ErrorCode.UNKNOWN_EFFECT,
                failure(new PlayerClearEffectsAction(), args("{\"player\": \"Steve\", \"effect\": \"sped\"}")));
    }

    @Test
    void everyEffectOfTheStudentsListIsKnownAndAllowed() throws Exception {
        java.util.List<String> ids = idsIn("effects.js");
        assertFalse(ids.isEmpty());
        Set<NamespacedKey> forbidden = Set.of(
                NamespacedKey.minecraft("bad_omen"), NamespacedKey.minecraft("raid_omen"), NamespacedKey.minecraft("trial_omen"));
        for (String id : ids) {
            assertFalse(forbidden.contains(Effects.parse(id).getKey()), id);  // parse throws for an unknown effect
        }
    }

    @Test
    void spawnParticleAnswersTheParticleInLocalCoordinates() throws ActionException {
        JsonObject result = run(new SpawnParticleAction(100),
                args("{\"x\": 3, \"y\": 10, \"z\": 4, \"particle\": \"Heart\", \"count\": 20}", new Area(100, 0, 128, 128)));

        assertEquals("minecraft:heart", result.get("particle").getAsString());
        assertEquals(20, result.get("count").getAsInt());
        assertEquals(3, result.get("x").getAsInt());
    }

    @Test
    void spawnParticleRefusesUnknownParticlesOnesWithDataAndTooMany() {
        SpawnParticleAction particles = new SpawnParticleAction(100);

        assertEquals(ErrorCode.UNKNOWN_PARTICLE, failure(particles, args("{\"x\": 0, \"y\": 10, \"z\": 0, \"particle\": \"hart\"}")));
        assertEquals(ErrorCode.UNKNOWN_PARTICLE, failure(particles, args("{\"x\": 0, \"y\": 10, \"z\": 0, \"particle\": \"dust\"}")));
        assertEquals(ErrorCode.BAD_REQUEST,
                failure(particles, args("{\"x\": 0, \"y\": 10, \"z\": 0, \"particle\": \"heart\", \"count\": 101}")));
        assertEquals(ErrorCode.BAD_REQUEST,
                failure(particles, args("{\"x\": 0, \"y\": 10, \"z\": 0, \"particle\": \"heart\", \"spread\": 6}")));
        assertEquals(ErrorCode.OUT_OF_WORLD,
                failure(particles, args("{\"x\": 0, \"y\": 9999, \"z\": 0, \"particle\": \"heart\"}")));
    }

    /** Ids of the student's dropdown lists in static/js/shared/, as written there. */
    private static java.util.List<String> idsIn(String file) throws java.io.IOException {
        String source = java.nio.file.Files.readString(java.nio.file.Path.of("../../static/js/shared", file));
        return java.util.regex.Pattern.compile("\\{ id: \"([a-z0-9_.]+)\"").matcher(source).results()
                .map(match -> match.group(1)).toList();
    }

    @Test
    void everyParticleOfTheStudentsListCanBeShown() throws Exception {
        java.util.List<String> ids = idsIn("particles.js");
        assertFalse(ids.isEmpty());
        for (String id : ids) {
            SpawnParticleAction.parse(id);  // throws for an unknown particle or one that needs data
        }
    }

    @Test
    void playSoundIsHeardNearTheBlock() throws ActionException {
        PlayerMock steve = server.addPlayer("Steve");
        steve.teleport(new Location(world, 3, 10, 4));

        JsonObject result = run(new PlaySoundAction(),
                args("{\"x\": 3, \"y\": 10, \"z\": 4, \"sound\": \"Entity.Cat.Ambient\", \"pitch\": 2}"));

        assertEquals("minecraft:entity.cat.ambient", result.get("sound").getAsString());
        var heard = steve.getHeardSounds();
        assertEquals(1, heard.size());
        assertEquals("minecraft:entity.cat.ambient", heard.get(0).getSound());
        assertEquals(2.0f, heard.get(0).getPitch());
    }

    @Test
    void playSoundRefusesUnknownSoundsAndWrongVolumeOrPitch() {
        PlaySoundAction sound = new PlaySoundAction();

        assertEquals(ErrorCode.UNKNOWN_SOUND, failure(sound, args("{\"x\": 0, \"y\": 10, \"z\": 0, \"sound\": \"cat\"}")));
        assertEquals(ErrorCode.BAD_REQUEST,
                failure(sound, args("{\"x\": 0, \"y\": 10, \"z\": 0, \"sound\": \"entity.cat.ambient\", \"volume\": 2}")));
        assertEquals(ErrorCode.BAD_REQUEST,
                failure(sound, args("{\"x\": 0, \"y\": 10, \"z\": 0, \"sound\": \"entity.cat.ambient\", \"pitch\": 0.1}")));
    }

    @Test
    void everySoundOfTheStudentsListIsKnown() throws Exception {
        java.util.List<String> ids = idsIn("sounds.js");
        assertFalse(ids.isEmpty());
        for (String id : ids) {
            PlaySoundAction.parse(id);  // throws for an unknown sound
        }
    }
}
