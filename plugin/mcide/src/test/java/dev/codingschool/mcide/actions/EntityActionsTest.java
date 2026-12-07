package dev.codingschool.mcide.actions;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.destroystokyo.paper.event.entity.EntityPathfindEvent;
import com.google.gson.JsonArray;
import com.google.gson.JsonObject;
import dev.codingschool.mcide.actions.world.entities.CommandedWalkListener;
import dev.codingschool.mcide.actions.world.entities.EntityFreezeAction;
import dev.codingschool.mcide.actions.world.entities.EntityGlowAction;
import dev.codingschool.mcide.actions.world.entities.EntityMoveToAction;
import dev.codingschool.mcide.actions.world.entities.EntityNearbyAction;
import dev.codingschool.mcide.actions.world.entities.EntityPositionAction;
import dev.codingschool.mcide.actions.world.entities.EntityRemoveAction;
import dev.codingschool.mcide.actions.world.entities.EntitySetNameAction;
import dev.codingschool.mcide.actions.world.entities.EntityStatusAction;
import dev.codingschool.mcide.actions.world.entities.EntityTeleportAction;
import dev.codingschool.mcide.actions.world.entities.Navigator;
import dev.codingschool.mcide.actions.world.entities.OwnedEntities;
import dev.codingschool.mcide.actions.world.entities.SpawnEntityAction;
import dev.codingschool.mcide.marks.BlockMarker;
import dev.codingschool.mcide.protocol.ActionException;
import dev.codingschool.mcide.protocol.ErrorCode;
import dev.codingschool.mcide.tasks.Budget;
import dev.codingschool.mcide.tasks.Task;
import dev.codingschool.mcide.workspace.Area;
import dev.codingschool.mcide.workspace.WholeWorld;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import net.kyori.adventure.text.Component;
import org.bukkit.Bukkit;
import org.bukkit.Location;
import org.bukkit.Material;
import org.bukkit.World;
import org.bukkit.entity.ArmorStand;
import org.bukkit.entity.Entity;
import org.bukkit.entity.EntityType;
import org.bukkit.entity.LivingEntity;
import org.bukkit.entity.Mob;
import org.bukkit.persistence.PersistentDataType;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockbukkit.mockbukkit.MockBukkit;
import org.mockbukkit.mockbukkit.ServerMock;

/** Entity ownership against a mocked server: who may reach an entity spawned by code. */
class EntityActionsTest {
    /** Finds the entity named in {@code uuid} and answers its UUID. */
    private static final Action FIND = call -> {
        Entity found = OwnedEntities.find(call);
        return Task.instant(() -> {
            JsonObject result = new JsonObject();
            result.addProperty("uuid", found.getUniqueId().toString());
            return result;
        });
    };

    @BeforeEach
    void setUp() {
        ServerMock server = MockBukkit.mock();
        server.addSimpleWorld("world");
    }

    @AfterEach
    void tearDown() {
        MockBukkit.unmock();
    }

    private static Call owned(String json, String owner) {
        return Calls.call(json, owner, WholeWorld.INSTANCE, BlockMarker.NONE);
    }

    private static JsonObject run(Action action, Call call) throws ActionException {
        Task task = action.start(call);
        while (!task.step(new Budget(1_000_000))) {
            // a big budget finishes any task in one step; the loop is only a guard
        }
        return task.result();
    }

    private static ErrorCode failure(Call call) {
        return assertThrows(ActionException.class, () -> run(FIND, call)).code();
    }

    /** Spawns a pig by code for {@code owner}. */
    private Entity spawnAs(String owner) throws ActionException {
        JsonObject result = run(new SpawnEntityAction(50, Set.of()),
                owned("{\"x\": 0, \"y\": 64, \"z\": 0, \"entity\": \"pig\"}", owner));
        return Bukkit.getEntity(UUID.fromString(result.get("uuid").getAsString()));
    }

    /** Spawns a pig past the code, as the world does: it has no owner. */
    private Entity spawnWild() {
        World world = Bukkit.getWorlds().get(0);
        return world.spawnEntity(new Location(world, 0.5, 64, 0.5), EntityType.PIG);
    }

    private static String uuidOf(Entity entity) {
        return "{\"uuid\": \"" + entity.getUniqueId() + "\"}";
    }

    @Test
    void aSpawnedEntityRecordsItsOwner() throws ActionException {
        Entity pig = spawnAs("7");

        assertEquals("7", pig.getPersistentDataContainer().get(OwnedEntities.OWNER, PersistentDataType.STRING));
    }

    @Test
    void findReturnsTheOwnEntity() throws ActionException {
        Entity pig = spawnAs("7");

        JsonObject result = run(FIND, owned(uuidOf(pig), "7"));

        assertSame(pig, Bukkit.getEntity(UUID.fromString(result.get("uuid").getAsString())));
    }

    @Test
    void findRefusesAnEntityOfSomeoneElse() throws ActionException {
        Entity pig = spawnAs("7");

        assertEquals(ErrorCode.NOT_YOUR_ENTITY, failure(owned(uuidOf(pig), "8")));
    }

    @Test
    void findRefusesAnEntityWithoutAnOwner() {
        Entity pig = spawnWild();

        assertEquals(ErrorCode.NOT_YOUR_ENTITY, failure(owned(uuidOf(pig), "7")));
    }

    @Test
    void findRefusesAnUnknownEntity() {
        assertEquals(ErrorCode.ENTITY_GONE,
                failure(owned("{\"uuid\": \"" + UUID.randomUUID() + "\"}", "7")));
    }

    @Test
    void findRefusesAMalformedUuid() {
        assertEquals(ErrorCode.BAD_REQUEST, failure(owned("{\"uuid\": \"abc\"}", "7")));
    }

    @Test
    void anEntityOfAnotherStudentIsNotYours() throws ActionException {
        Entity pig = spawnAs("7");

        ActionException error = assertThrows(ActionException.class,
                () -> run(FIND, owned(uuidOf(pig), "8")));

        assertEquals(ErrorCode.NOT_YOUR_ENTITY, error.code());
        assertTrue(pig.isValid());
    }

    @Test
    void positionReportsWhereTheOwnEntityIs() throws ActionException {
        Entity pig = spawnAs("7");

        JsonObject result = run(new EntityPositionAction(), owned(uuidOf(pig), "7"));

        assertEquals(0.5, result.get("x").getAsDouble());
        assertEquals(64.0, result.get("y").getAsDouble());
        assertEquals(0.5, result.get("z").getAsDouble());
        assertEquals(0.0, result.get("yaw").getAsDouble());
        assertEquals(0.0, result.get("pitch").getAsDouble());
        assertEquals("world", result.get("world").getAsString());
    }

    @Test
    void positionRefusesAnEntityOfSomeoneElse() throws ActionException {
        Entity pig = spawnAs("7");

        ActionException error = assertThrows(ActionException.class,
                () -> run(new EntityPositionAction(), owned(uuidOf(pig), "8")));

        assertEquals(ErrorCode.NOT_YOUR_ENTITY, error.code());
    }

    @Test
    void teleportMovesTheEntityToTheCentreOfTheBlockAndKeepsItsLook() throws ActionException {
        Entity pig = spawnAs("7");
        Location start = pig.getLocation();
        start.setYaw(90);
        start.setPitch(15);
        pig.teleport(start);

        JsonObject result = run(new EntityTeleportAction(),
                owned("{\"uuid\": \"" + pig.getUniqueId() + "\", \"x\": 5, \"y\": 70, \"z\": -3}", "7"));

        Location now = pig.getLocation();
        assertEquals(0, result.size());
        assertEquals(5.5, now.getX());
        assertEquals(70.0, now.getY());
        assertEquals(-2.5, now.getZ());
        assertEquals(90.0f, now.getYaw());
        assertEquals(15.0f, now.getPitch());
    }

    @Test
    void teleportAboveTheWorldIsOutOfWorld() throws ActionException {
        Entity pig = spawnAs("7");
        Call call = owned("{\"uuid\": \"" + pig.getUniqueId() + "\", \"x\": 0, \"y\": 100000, \"z\": 0}", "7");

        ActionException error = assertThrows(ActionException.class, () -> run(new EntityTeleportAction(), call));

        assertEquals(ErrorCode.OUT_OF_WORLD, error.code());
        assertEquals(64.0, pig.getLocation().getY());
    }

    @Test
    void teleportOfAnEntityInAnotherWorldIsOutOfWorkspace() throws ActionException {
        World nether = MockBukkit.getMock().addSimpleWorld("world_nether");
        Entity pig = spawnAs("7");
        pig.teleport(new Location(nether, 0.5, 64, 0.5));
        Call call = Calls.call("{\"uuid\": \"" + pig.getUniqueId() + "\", \"x\": 5, \"y\": 70, \"z\": -3}", "7",
                new Area("world", -64, -64, 128, 128), BlockMarker.NONE);

        ActionException error = assertThrows(ActionException.class, () -> run(new EntityTeleportAction(), call));

        assertEquals(ErrorCode.OUT_OF_WORKSPACE, error.code());
        assertEquals(nether, pig.getWorld());
        assertEquals(0.5, pig.getLocation().getX());
    }

    private static String withUuid(Entity entity, String rest) {
        return "{\"uuid\": \"" + entity.getUniqueId() + "\"" + rest + "}";
    }

    @Test
    void setNameShowsThePlainNameAboveTheEntityAndNullRemovesIt() throws ActionException {
        Entity pig = spawnAs("7");
        Action action = new EntitySetNameAction(50);

        JsonObject named = run(action, owned(withUuid(pig, ", \"name\": \"§cRex\""), "7"));

        assertEquals("Rex", named.get("name").getAsString());
        assertEquals(Component.text("Rex"), pig.customName());
        assertTrue(pig.isCustomNameVisible());

        JsonObject cleared = run(action, owned(withUuid(pig, ", \"name\": null"), "7"));

        assertTrue(cleared.get("name").isJsonNull());
        assertNull(pig.customName());
        assertFalse(pig.isCustomNameVisible());
    }

    @Test
    void setNameRefusesATooLongNameAndAnEntityOfSomeoneElse() throws ActionException {
        Entity pig = spawnAs("7");
        Action action = new EntitySetNameAction(3);

        ActionException tooLong = assertThrows(ActionException.class,
                () -> run(action, owned(withUuid(pig, ", \"name\": \"Rexy\""), "7")));
        ActionException foreign = assertThrows(ActionException.class,
                () -> run(action, owned(withUuid(pig, ", \"name\": \"Rex\""), "8")));

        assertEquals(ErrorCode.BAD_REQUEST, tooLong.code());
        assertEquals(ErrorCode.NOT_YOUR_ENTITY, foreign.code());
        assertNull(pig.customName());
    }

    @Test
    void glowSwitchesTheOutlineOnAndOff() throws ActionException {
        Entity pig = spawnAs("7");

        assertEquals(0, run(new EntityGlowAction(), owned(uuidOf(pig), "7")).size());
        assertTrue(pig.isGlowing());

        run(new EntityGlowAction(), owned(withUuid(pig, ", \"on\": false"), "7"));
        assertFalse(pig.isGlowing());
    }

    @Test
    void freezeSwitchesTheAiOffAndOn() throws ActionException {
        Entity pig = spawnAs("7");
        LivingEntity living = (LivingEntity) pig;

        run(new EntityFreezeAction(), owned(uuidOf(pig), "7"));
        assertFalse(living.hasAI());

        run(new EntityFreezeAction(), owned(withUuid(pig, ", \"on\": false"), "7"));
        assertTrue(living.hasAI());
    }

    @Test
    void freezeRefusesAnEntityOfSomeoneElse() throws ActionException {
        Entity pig = spawnAs("7");

        ActionException error = assertThrows(ActionException.class,
                () -> run(new EntityFreezeAction(), owned(uuidOf(pig), "8")));

        assertEquals(ErrorCode.NOT_YOUR_ENTITY, error.code());
        assertTrue(((LivingEntity) pig).hasAI());
    }

    /** A navigator that answers from its fields and remembers where it was sent. */
    private static final class FakeNavigator implements Navigator {
        boolean reachable = true;
        boolean walking = false;
        final List<Location> targets = new ArrayList<>();
        /** The target in the mob's data at each start: null if the old one was forgotten first. */
        final List<String> remembered = new ArrayList<>();

        @Override
        public boolean start(Mob mob, Location target) {
            targets.add(target);
            remembered.add(target(mob));
            return reachable;
        }

        @Override
        public boolean walking(Mob mob) {
            return walking;
        }

        @Override
        public double range(Mob mob) {
            return 16;
        }
    }

    private static String target(Entity entity) {
        return entity.getPersistentDataContainer().get(OwnedEntities.TARGET, PersistentDataType.STRING);
    }

    private static String movement(Entity entity, FakeNavigator navigator) throws ActionException {
        return run(new EntityStatusAction(navigator), owned(uuidOf(entity), "7")).get("movement").getAsString();
    }

    @Test
    void moveToStartsWalkingToTheCentreOfTheBlockAndRemembersTheTarget() throws ActionException {
        Entity pig = spawnAs("7");
        FakeNavigator navigator = new FakeNavigator();

        JsonObject result = run(new EntityMoveToAction(navigator),
                owned(withUuid(pig, ", \"x\": 5, \"y\": 64, \"z\": -3"), "7"));

        assertEquals(0, result.size());
        assertEquals(1, navigator.targets.size());
        assertEquals(5.5, navigator.targets.get(0).getX());
        assertEquals(64.0, navigator.targets.get(0).getY());
        assertEquals(-2.5, navigator.targets.get(0).getZ());
        assertEquals("5.5,64.0,-2.5", target(pig));
    }

    /** Puts {@code feet} at (x, 64, z) and {@code ground} under it. */
    private static void place(int x, int z, Material feet, Material ground) {
        World world = Bukkit.getWorld("world");
        world.getBlockAt(x, 64, z).setType(feet);
        world.getBlockAt(x, 63, z).setType(ground);
    }

    /** Sends the pig to (x, 64, z) with a navigator that finds no way, and answers the error code. */
    private static ErrorCode unreachable(Entity pig, int x, int z) {
        FakeNavigator navigator = new FakeNavigator();
        navigator.reachable = false;
        String args = ", \"x\": " + x + ", \"y\": 64, \"z\": " + z;
        return assertThrows(ActionException.class,
                () -> run(new EntityMoveToAction(navigator), owned(withUuid(pig, args), "7"))).code();
    }

    @Test
    void moveToWithoutAWayIsNoPathAndRemembersNothing() throws ActionException {
        Entity pig = spawnAs("7");
        place(5, 5, Material.AIR, Material.STONE);

        assertEquals(ErrorCode.NO_PATH, unreachable(pig, 5, 5));
        assertNull(target(pig));
    }

    @Test
    void moveToInsideABlockIsTargetBlocked() throws ActionException {
        Entity pig = spawnAs("7");
        place(5, 5, Material.STONE, Material.STONE);

        assertEquals(ErrorCode.TARGET_BLOCKED, unreachable(pig, 5, 5));
    }

    @Test
    void moveToThinAirIsTargetInAir() throws ActionException {
        Entity pig = spawnAs("7");
        place(5, 5, Material.AIR, Material.AIR);

        assertEquals(ErrorCode.TARGET_IN_AIR, unreachable(pig, 5, 5));
    }

    @Test
    void moveIntoWaterIsNotTargetInAir() throws ActionException {
        Entity pig = spawnAs("7");
        place(5, 5, Material.WATER, Material.WATER);

        assertEquals(ErrorCode.NO_PATH, unreachable(pig, 5, 5));
    }

    @Test
    void moveToBeyondTheFollowRangeIsTooFar() throws ActionException {
        Entity pig = spawnAs("7");
        place(200, 0, Material.AIR, Material.STONE);

        assertEquals(ErrorCode.TOO_FAR, unreachable(pig, 200, 0));
    }

    @Test
    void moveToAnEntityThatCannotWalkIsCannotWalk() throws ActionException {
        ArmorStand stand = Bukkit.getWorld("world").spawn(new Location(Bukkit.getWorld("world"), 0, 64, 0),
                ArmorStand.class);
        stand.getPersistentDataContainer().set(OwnedEntities.OWNER, PersistentDataType.STRING, "7");
        FakeNavigator navigator = new FakeNavigator();

        ActionException error = assertThrows(ActionException.class, () -> run(new EntityMoveToAction(navigator),
                owned(withUuid(stand, ", \"x\": 5, \"y\": 64, \"z\": 5"), "7")));

        assertEquals(ErrorCode.CANNOT_WALK, error.code());
        assertTrue(navigator.targets.isEmpty());
    }

    @Test
    void moveToAFrozenEntityIsEntityFrozen() throws ActionException {
        Entity pig = spawnAs("7");
        ((LivingEntity) pig).setAI(false);
        FakeNavigator navigator = new FakeNavigator();

        ActionException error = assertThrows(ActionException.class, () -> run(new EntityMoveToAction(navigator),
                owned(withUuid(pig, ", \"x\": 5, \"y\": 64, \"z\": 5"), "7")));

        assertEquals(ErrorCode.ENTITY_FROZEN, error.code());
        assertTrue(navigator.targets.isEmpty());
    }

    @Test
    void statusIsFrozenWhenFrozenOnTheWayAndForgetsTheTarget() throws ActionException {
        Entity pig = spawnAs("7");
        FakeNavigator navigator = new FakeNavigator();
        run(new EntityMoveToAction(navigator), owned(withUuid(pig, ", \"x\": 5, \"y\": 64, \"z\": 5"), "7"));
        ((LivingEntity) pig).setAI(false);
        navigator.walking = true;

        assertEquals("frozen", movement(pig, navigator));
        assertNull(target(pig));
    }

    @Test
    void moveToRefusesAnEntityOfSomeoneElse() throws ActionException {
        Entity pig = spawnAs("7");
        FakeNavigator navigator = new FakeNavigator();

        ActionException error = assertThrows(ActionException.class, () -> run(new EntityMoveToAction(navigator),
                owned(withUuid(pig, ", \"x\": 5, \"y\": 64, \"z\": 5"), "8")));

        assertEquals(ErrorCode.NOT_YOUR_ENTITY, error.code());
        assertTrue(navigator.targets.isEmpty());
    }

    @Test
    void moveToForgetsTheOldTargetBeforeFindingTheNewPath() throws ActionException {
        Entity pig = spawnAs("7");
        FakeNavigator navigator = new FakeNavigator();
        run(new EntityMoveToAction(navigator), owned(withUuid(pig, ", \"x\": 5, \"y\": 64, \"z\": 5"), "7"));

        run(new EntityMoveToAction(navigator), owned(withUuid(pig, ", \"x\": 8, \"y\": 64, \"z\": 8"), "7"));

        assertEquals(java.util.Arrays.asList(null, null), navigator.remembered);
        assertEquals("8.5,64.0,8.5", target(pig));
    }

    /** Whether the listener cancels the pig's own path finding. */
    private static boolean ownPathCancelled(Entity pig, FakeNavigator navigator) {
        EntityPathfindEvent event = new EntityPathfindEvent(pig, pig.getLocation().add(3, 0, 0), null);
        new CommandedWalkListener(navigator).onPathfind(event);
        return event.isCancelled();
    }

    @Test
    void aMobWalkingForTheStudentKeepsToTheWalk() throws ActionException {
        Entity pig = spawnAs("7");
        FakeNavigator navigator = new FakeNavigator();
        run(new EntityMoveToAction(navigator), owned(withUuid(pig, ", \"x\": 5, \"y\": 64, \"z\": 5"), "7"));
        navigator.walking = true;

        assertTrue(ownPathCancelled(pig, navigator));
    }

    @Test
    void aMobIsFreeOnceTheWalkIsOver() throws ActionException {
        Entity pig = spawnAs("7");
        FakeNavigator navigator = new FakeNavigator();
        run(new EntityMoveToAction(navigator), owned(withUuid(pig, ", \"x\": 5, \"y\": 64, \"z\": 5"), "7"));

        assertFalse(ownPathCancelled(pig, navigator));
    }

    @Test
    void aMobNotSentWalkingIsFree() throws ActionException {
        Entity pig = spawnAs("7");
        FakeNavigator navigator = new FakeNavigator();
        navigator.walking = true;

        assertFalse(ownPathCancelled(pig, navigator));
    }

    @Test
    void statusIsWalkingWhileThePathIsFollowed() throws ActionException {
        Entity pig = spawnAs("7");
        FakeNavigator navigator = new FakeNavigator();
        navigator.walking = true;

        assertEquals("walking", movement(pig, navigator));
    }

    @Test
    void statusIsArrivedNearTheTargetAndForgetsIt() throws ActionException {
        Entity pig = spawnAs("7");
        FakeNavigator navigator = new FakeNavigator();
        run(new EntityMoveToAction(navigator), owned(withUuid(pig, ", \"x\": 5, \"y\": 64, \"z\": 5"), "7"));
        pig.teleport(new Location(pig.getWorld(), 6.5, 65, 5.5));

        assertEquals("arrived", movement(pig, navigator));
        assertNull(target(pig));
        assertEquals("idle", movement(pig, navigator));
    }

    @Test
    void statusIsStuckAwayFromTheTargetAndForgetsIt() throws ActionException {
        Entity pig = spawnAs("7");
        FakeNavigator navigator = new FakeNavigator();
        run(new EntityMoveToAction(navigator), owned(withUuid(pig, ", \"x\": 5, \"y\": 64, \"z\": 5"), "7"));

        assertEquals("stuck", movement(pig, navigator));
        assertNull(target(pig));
    }

    @Test
    void statusIsIdleWithoutATarget() throws ActionException {
        Entity pig = spawnAs("7");

        assertEquals("idle", movement(pig, new FakeNavigator()));
    }

    @Test
    void statusRefusesAnEntityOfSomeoneElse() throws ActionException {
        Entity pig = spawnAs("7");

        ActionException error = assertThrows(ActionException.class,
                () -> run(new EntityStatusAction(new FakeNavigator()), owned(uuidOf(pig), "8")));

        assertEquals(ErrorCode.NOT_YOUR_ENTITY, error.code());
    }

    @Test
    void removeTakesTheEntityOutOfTheWorld() throws ActionException {
        Entity pig = spawnAs("7");

        assertEquals(0, run(new EntityRemoveAction(), owned(uuidOf(pig), "7")).size());

        assertFalse(pig.isValid());
        ActionException again = assertThrows(ActionException.class,
                () -> run(new EntityRemoveAction(), owned(uuidOf(pig), "7")));
        assertEquals(ErrorCode.ENTITY_GONE, again.code());
    }

    @Test
    void removeRefusesAnEntityOfSomeoneElse() throws ActionException {
        Entity pig = spawnAs("7");

        ActionException error = assertThrows(ActionException.class,
                () -> run(new EntityRemoveAction(), owned(uuidOf(pig), "8")));

        assertEquals(ErrorCode.NOT_YOUR_ENTITY, error.code());
        assertTrue(pig.isValid());
    }

    /** Spawns a pig for {@code owner} and moves it to (x, 64, z). */
    /** A pig at the point; {@code owner} {@code null} for one nobody owns. */
    private Entity pigAt(String owner, double x, double z) throws ActionException {
        Entity pig = spawnAs(owner == null ? "nobody" : owner);
        if (owner == null) {
            pig.getPersistentDataContainer().remove(OwnedEntities.OWNER);
        }
        pig.teleport(new Location(Bukkit.getWorld("world"), x, 64, z));
        return pig;
    }

    private static Call nearby(String owner, int radius) {
        return owned("{\"x\": 0, \"y\": 64, \"z\": 0, \"radius\": " + radius + "}", owner);
    }

    @Test
    void nearbyListsOnlyTheOwnEntitiesInRadiusNearestFirst() throws ActionException {
        Entity far = pigAt("7", 8.5, 0.5);
        Entity near = pigAt("7", 2.5, 0.5);
        pigAt("8", 1.5, 0.5);
        pigAt(null, 1.5, 0.5);
        pigAt("7", 20.5, 0.5);

        JsonArray found = run(new EntityNearbyAction(32), nearby("7", 10)).getAsJsonArray("entities");

        assertEquals(2, found.size());
        assertEquals(near.getUniqueId().toString(), found.get(0).getAsJsonObject().get("uuid").getAsString());
        assertEquals(far.getUniqueId().toString(), found.get(1).getAsJsonObject().get("uuid").getAsString());
        JsonObject first = found.get(0).getAsJsonObject();
        assertEquals("minecraft:pig", first.get("entity").getAsString());
        assertEquals(2.5, first.get("x").getAsDouble());
        assertEquals(64.0, first.get("y").getAsDouble());
    }

    @Test
    void nearbyUsesASphereNotABox() throws ActionException {
        pigAt("7", 5.5, 5.5);

        assertEquals(0, run(new EntityNearbyAction(32), nearby("7", 6)).getAsJsonArray("entities").size());
        assertEquals(1, run(new EntityNearbyAction(32), nearby("7", 8)).getAsJsonArray("entities").size());
    }

    @Test
    void nearbyAnswersNothingToAStudentWithoutEntities() throws ActionException {
        pigAt("7", 1.5, 0.5);
        pigAt(null, 1.5, 0.5);

        assertEquals(0, run(new EntityNearbyAction(32), nearby("9", 10)).getAsJsonArray("entities").size());
    }

    @Test
    void nearbyRefusesARadiusOutOfRange() {
        for (int radius : new int[] {0, 33}) {
            ActionException error = assertThrows(ActionException.class,
                    () -> run(new EntityNearbyAction(32), nearby("7", radius)));
            assertEquals(ErrorCode.BAD_REQUEST, error.code());
        }
    }
}
