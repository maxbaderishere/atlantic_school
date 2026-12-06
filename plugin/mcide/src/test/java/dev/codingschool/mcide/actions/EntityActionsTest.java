package dev.codingschool.mcide.actions;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import dev.codingschool.mcide.actions.world.entities.EntityFreezeAction;
import dev.codingschool.mcide.actions.world.entities.EntityGlowAction;
import dev.codingschool.mcide.actions.world.entities.EntityPositionAction;
import dev.codingschool.mcide.actions.world.entities.EntitySetNameAction;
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
import net.kyori.adventure.text.Component;
import org.bukkit.Bukkit;
import org.bukkit.Location;
import org.bukkit.entity.Entity;
import org.bukkit.entity.LivingEntity;
import org.bukkit.persistence.PersistentDataType;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockbukkit.mockbukkit.MockBukkit;
import org.mockbukkit.mockbukkit.ServerMock;

/** Entity ownership against a mocked server: who may reach an entity spawned by code. */
class EntityActionsTest {
    /** Finds the entity named in {@code uuid} and answers its UUID. */
    private static final Action FIND = args -> {
        Entity found = OwnedEntities.find(args);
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

    private static Args owned(String json, String owner) {
        return new Args(JsonParser.parseString(json).getAsJsonObject(), WholeWorld.INSTANCE, BlockMarker.NONE, owner);
    }

    private static JsonObject run(Action action, Args args) throws ActionException {
        Task task = action.start(args);
        while (!task.step(new Budget(1_000_000))) {
            // a big budget finishes any task in one step; the loop is only a guard
        }
        return task.result();
    }

    private static ErrorCode failure(Args args) {
        return assertThrows(ActionException.class, () -> run(FIND, args)).code();
    }

    /** Spawns a pig for {@code owner}; a null owner spawns one without an owner. */
    private Entity spawnAs(String owner) throws ActionException {
        JsonObject result = run(new SpawnEntityAction(50, Set.of()),
                owned("{\"x\": 0, \"y\": 64, \"z\": 0, \"entity\": \"pig\"}", owner));
        return Bukkit.getEntity(UUID.fromString(result.get("uuid").getAsString()));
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
    void anEntitySpawnedWithoutAnOwnerHasNone() throws ActionException {
        Entity pig = spawnAs(null);

        assertNull(pig.getPersistentDataContainer().get(OwnedEntities.OWNER, PersistentDataType.STRING));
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
    void findRefusesAnEntityWithoutAnOwner() throws ActionException {
        Entity pig = spawnAs(null);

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
        Args args = owned("{\"uuid\": \"" + pig.getUniqueId() + "\", \"x\": 0, \"y\": 100000, \"z\": 0}", "7");

        ActionException error = assertThrows(ActionException.class, () -> run(new EntityTeleportAction(), args));

        assertEquals(ErrorCode.OUT_OF_WORLD, error.code());
        assertEquals(64.0, pig.getLocation().getY());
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
}
