package dev.codingschool.mcide.actions;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.google.gson.JsonObject;
import dev.codingschool.mcide.actions.world.entities.EntityPositionAction;
import dev.codingschool.mcide.actions.world.entities.EntityTeleportAction;
import dev.codingschool.mcide.actions.world.entities.OwnedEntities;
import dev.codingschool.mcide.actions.world.entities.SpawnEntityAction;
import dev.codingschool.mcide.marks.BlockMarker;
import dev.codingschool.mcide.protocol.ActionException;
import dev.codingschool.mcide.protocol.ErrorCode;
import dev.codingschool.mcide.tasks.Budget;
import dev.codingschool.mcide.tasks.Task;
import dev.codingschool.mcide.workspace.WholeWorld;
import java.util.Set;
import java.util.UUID;
import org.bukkit.Bukkit;
import org.bukkit.Location;
import org.bukkit.World;
import org.bukkit.entity.Entity;
import org.bukkit.entity.EntityType;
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
}
