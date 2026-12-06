package dev.codingschool.mcide.rules;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;

import dev.codingschool.mcide.protocol.ActionException;
import dev.codingschool.mcide.protocol.ErrorCode;
import org.bukkit.Material;
import org.bukkit.NamespacedKey;
import org.bukkit.Registry;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockbukkit.mockbukkit.MockBukkit;

class IdsTest {

    @BeforeEach
    void setUp() {
        MockBukkit.mock();
    }

    @AfterEach
    void tearDown() {
        MockBukkit.unmock();
    }

    @Test
    void anIdIsAKeyWithoutSpacesInLowerCase() {
        assertEquals(NamespacedKey.minecraft("oak_log"), Ids.key(" Oak_Log "));
        assertEquals(NamespacedKey.minecraft("oak_log"), Ids.key("Minecraft:oak_log"));
        assertNull(Ids.key("not an id"));
    }

    @Test
    void findReturnsWhatTheIdNames() throws ActionException {
        assertEquals(Material.DIAMOND, Ids.find(Registry.MATERIAL, " Diamond", ErrorCode.UNKNOWN_ITEM, "item"));
    }

    @Test
    void anExactIdIsInLowerCaseWithoutSpaces() throws ActionException {
        assertEquals(Material.DIAMOND, Ids.findExact(Registry.MATERIAL, "minecraft:diamond", ErrorCode.UNKNOWN_ITEM, "item"));

        ActionException capitals = assertThrows(ActionException.class,
                () -> Ids.findExact(Registry.MATERIAL, "Diamond", ErrorCode.UNKNOWN_ITEM, "item"));
        ActionException spaces = assertThrows(ActionException.class,
                () -> Ids.findExact(Registry.MATERIAL, " diamond", ErrorCode.UNKNOWN_ITEM, "item"));
        ActionException unknown = assertThrows(ActionException.class,
                () -> Ids.findExact(Registry.MATERIAL, "diamnd", ErrorCode.UNKNOWN_ITEM, "item"));

        assertEquals(ErrorCode.UNKNOWN_ITEM, capitals.code());
        assertEquals("Write the item id in lower case without spaces: 'diamond', not 'Diamond'", capitals.getMessage());
        assertEquals("Write the item id in lower case without spaces: 'diamond', not ' diamond'", spaces.getMessage());
        assertEquals("Unknown item 'diamnd'", unknown.getMessage());
    }

    @Test
    void anIdThatNamesNothingIsUnknown() {
        ActionException error = assertThrows(ActionException.class,
                () -> Ids.find(Registry.MATERIAL, "diamnd", ErrorCode.UNKNOWN_ITEM, "item"));

        assertEquals(ErrorCode.UNKNOWN_ITEM, error.code());
        assertEquals("Unknown item 'diamnd'", error.getMessage());
        assertEquals(ErrorCode.UNKNOWN_ITEM, assertThrows(ActionException.class,
                () -> Ids.keyOf(Registry.MATERIAL, "not an id", ErrorCode.UNKNOWN_ITEM, "item")).code());
    }
}
