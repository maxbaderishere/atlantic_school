// @vitest-environment node
// McConstructor end to end, without a browser: blocks -> generated Python -> the real `mc` module
// (pylib/atlantic_school) with a fake server -> the commands it would send, or the error it would show and the
// block the arrow would point at.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { describe, test } from "vitest";

import { plug, shadowMaterial, shadowNumber, shadowText } from "../../../src/core/constructor/define.ts";
import type { BlocklyJson } from "../../../src/core/constructor/define.ts";
import { shadowItem } from "../../../src/core/constructor/blocks/world/item.ts";
import { shadowEntity } from "../../../src/core/constructor/blocks/entities/entity.ts";
import { shadowTimeOfDay } from "../../../src/core/constructor/blocks/player/time-of-day.ts";
import { explainError, locateError } from "../../../src/core/constructor/errors.ts";
import { BLOCK_BY_TYPE } from "../../../src/core/constructor/registry.ts";
import type { ErrorDetails } from "../../../src/core/protocol.ts";
import { ROOT } from "../../paths.ts";
import { openWorkspace, underWhenRun } from "./harness.ts";

const PYLIB = path.join(ROOT, "pylib");
const RUNNER = path.join(import.meta.dirname, "run_program.py");

const probe = spawnSync("python", ["-I", "-c", "import sys; print(sys.version_info >= (3, 12))"], {
  encoding: "utf-8",
});
const SKIP = probe.error || probe.stdout.trim() !== "True" ? "needs python 3.12+ on PATH" : false;

/** What a program run reports (see run_program.py). */
interface RunResult {
  requests: { type: string; name: string; args: Record<string, unknown> }[];
  output: string;
  error: ErrorDetails | null;
  stopped: boolean;
  slept: number[];
}

/**
 * Runs a program with the real mc module.
 * @param code
 * @param responses See run_program.py.
 * @param options maxRequests: stop the program after so many commands.
 */
function runPython(
  code: string,
  responses: Record<string, object> = {},
  { maxRequests }: { maxRequests?: number } = {},
): RunResult {
  const run = spawnSync("python", ["-I", RUNNER, PYLIB], {
    input: JSON.stringify({ code, responses, max_requests: maxRequests }),
    encoding: "utf-8",
  });
  assert.equal(run.status, 0, run.stderr);
  return JSON.parse(run.stdout) as RunResult;
}

/**
 * Blocks -> Python -> run; also where the error points and what the student reads.
 * @param blocks Stacked under "when run".
 * @param responses
 */
function runBlocks(blocks: BlocklyJson[], responses?: Record<string, object>) {
  const { workspace, program, dispose } = openWorkspace(underWhenRun(blocks));
  try {
    const result = runPython(program.code, responses);
    if (!result.error) {
      return { ...result, code: program.code, blockId: null, input: null, pluggedId: null, message: "" };
    }
    const { blockId, input } = locateError(program, result.error);
    const block = blockId ? workspace.getBlockById(blockId) : null;
    const descriptor = block ? BLOCK_BY_TYPE.get(block.type) : undefined;
    const arg = input ? descriptor?.docs.ru.args?.[input] : null;
    const plugged = input && block?.getInput(input) ? block.getInputTargetBlock(input) : null;
    return {
      ...result,
      code: program.code,
      blockId,
      input,
      pluggedId: plugged && !plugged.isShadow() ? plugged.id : null,
      message: explainError(result.error, "ru", { arg }),
    };
  } finally {
    dispose();
  }
}

const variable = (name: string, id?: string) =>
  plug({ type: "variables_get", id, fields: { VAR: { name } } });
const setVariable = (name: string, value: BlocklyJson, id?: string) => ({
  type: "variables_set",
  id,
  fields: { VAR: { name } },
  inputs: { VALUE: value },
});
const add = (a: BlocklyJson, b: BlocklyJson) => plug({ type: "mc_math_add", inputs: { A: a, B: b } });
const placeAt = (
  id: string,
  x: BlocklyJson,
  y: BlocklyJson,
  z: BlocklyJson,
  block: BlocklyJson = shadowMaterial("stone"),
) => ({
  type: "mc_place",
  id,
  inputs: { BLOCK: block, X: x, Y: y, Z: z },
});
const POSITION = { data: { x: 10.7, y: 64, z: -3.2, yaw: 90, pitch: 0 } };

describe.skipIf(SKIP)("programs from blocks send the right commands", () => {
  test("a tower next to the player: position, rounded coordinates, a chat message", () => {
    const { requests, error } = runBlocks(
      [
        { type: "mc_where_am_i" },
        {
          type: "controls_repeat_ext",
          inputs: {
            TIMES: shadowNumber(2),
            DO: plug({
              type: "mc_place",
              inputs: {
                BLOCK: shadowMaterial("bricks"),
                X: add(variable("x"), shadowNumber(2)),
                Y: variable("y"),
                Z: variable("z"),
              },
              next: {
                block: {
                  type: "math_change",
                  fields: { VAR: { name: "y" } },
                  inputs: { DELTA: shadowNumber(1) },
                },
              },
            }),
          },
        },
        { type: "mc_message", inputs: { TEXT: shadowText("Готово!") } },
      ],
      { "player.position": POSITION },
    );

    assert.equal(error, null);
    assert.deepEqual(requests, [
      { type: "player", name: "position", args: {} },
      { type: "world", name: "place", args: { x: 12, y: 64, z: -4, block: "bricks" } },
      { type: "world", name: "place", args: { x: 12, y: 65, z: -4, block: "bricks" } },
      { type: "player", name: "message", args: { text: "Готово!" } },
    ]);
  });

  test("a fraction from ÷ is rounded down by the module, and // gives a whole number", () => {
    const divide = (op: string, a: number, b: number) =>
      plug({
        type: op === "//" ? "mc_int_divide" : "mc_math_divide",
        inputs: { A: shadowNumber(a), B: shadowNumber(b) },
      });
    const { requests, error } = runBlocks([
      placeAt("p", divide("/", 7, 2), shadowNumber(64), divide("//", -7, 2)),
      { type: "mc_wait", inputs: { SECONDS: divide("/", 1, 4) } },
    ]);

    assert.equal(error, null);
    assert.deepEqual(requests, [
      { type: "world", name: "place", args: { x: 3, y: 64, z: -4, block: "stone" } },
    ]);
  });

  test("get_block gives a short id that equals the block from the list", () => {
    const { requests } = runBlocks(
      [
        {
          type: "controls_if",
          inputs: {
            IF0: plug({
              type: "mc_logic_eq",
              inputs: {
                A: plug({
                  type: "mc_get_block",
                  inputs: { X: shadowNumber(0), Y: shadowNumber(63), Z: shadowNumber(0) },
                }),
                B: shadowMaterial("grass_block"),
              },
            }),
            DO0: plug(
              placeAt("p", shadowNumber(0), shadowNumber(64), shadowNumber(0), shadowMaterial("torch")),
            ),
          },
        },
      ],
      { "world.get_block": { data: { block: "minecraft:grass_block" } } },
    );

    assert.deepEqual(
      requests.map((r) => r.name),
      ["get_block", "place"],
    );
    assert.equal(requests[1]!.args.block, "torch");
  });

  test("fill sends both corners and the block by id", () => {
    const { requests } = runBlocks([
      {
        type: "mc_fill",
        inputs: {
          BLOCK: plug({ type: "mc_material_id", fields: { ID: "amethyst_block" } }),
          X1: shadowNumber(0),
          Y1: shadowNumber(64),
          Z1: shadowNumber(0),
          X2: shadowNumber(2.9),
          Y2: shadowNumber(65),
          Z2: shadowNumber(-0.5),
        },
      },
    ]);

    assert.deepEqual(requests, [
      {
        type: "world",
        name: "fill",
        args: { x1: 0, y1: 64, z1: 0, x2: 2, y2: 65, z2: -1, block: "amethyst_block" },
      },
    ]);
  });

  test("my time of day: a name from the list, ticks, then the world's time again", () => {
    const { requests, error } = runBlocks([
      {
        type: "mc_set_time",
        inputs: { TIME: shadowTimeOfDay("night") },
      },
      { type: "mc_set_time", inputs: { TIME: shadowNumber(30000) } },
      { type: "mc_reset_time" },
    ]);

    assert.equal(error, null);
    assert.deepEqual(
      requests.map((request) => request.args),
      [{ time: 13000 }, { time: 6000 }, {}],
    );
    assert.ok(requests.every((request) => request.type === "player" && request.name === "set_time"));
  });

  test("drop items: coordinates and count rounded down by the module", () => {
    const { requests, error } = runBlocks([
      {
        type: "mc_drop_item",
        inputs: {
          COUNT: plug({
            type: "mc_math_divide",
            inputs: { A: shadowNumber(7), B: shadowNumber(2) },
          }),
          ITEM: shadowItem("apple"),
          X: shadowNumber(1.5),
          Y: shadowNumber(64),
          Z: shadowNumber(-0.5),
        },
      },
    ]);

    assert.equal(error, null);
    assert.deepEqual(requests, [
      { type: "world", name: "drop_item", args: { x: 1, y: 64, z: -1, item: "apple", count: 3 } },
    ]);
  });

  test("clear the inventory, then only one item", () => {
    const { requests, error } = runBlocks(
      [{ type: "mc_clear_inventory" }, { type: "mc_remove_item", inputs: { ITEM: shadowMaterial("dirt") } }],
      { "player.clear_inventory": { data: { player: "Steve", removed: 0 } } },
    );

    assert.equal(error, null);
    assert.deepEqual(requests, [
      { type: "player", name: "clear_inventory", args: {} },
      { type: "player", name: "clear_inventory", args: { item: "dirt" } },
    ]);
  });

  test("particles: the spread is mc's default, an unknown one is explained", () => {
    const blocks = [
      {
        type: "mc_spawn_particle",
        id: "fx",
        inputs: {
          PARTICLE: plug({ type: "text", fields: { TEXT: "hart" } }),
          COUNT: shadowNumber(5),
          X: shadowNumber(0.5),
          Y: shadowNumber(64),
          Z: shadowNumber(0),
        },
      },
    ];
    const result = runBlocks(blocks, {
      "world.spawn_particle": { status: 400, error: "Unknown particle 'hart'", code: "unknown_particle" },
    });

    assert.deepEqual(result.requests, [
      {
        type: "world",
        name: "spawn_particle",
        args: { x: 0, y: 64, z: 0, particle: "hart", count: 5, spread: 0.5 },
      },
    ]);
    assert.equal(result.error!.type, "UnknownParticleError");
    assert.equal(result.blockId, "fx");
    assert.match(result.message, /не знает такие частицы/);
  });

  test("spawning a pig: the request, and the entity kept in a variable", () => {
    const { requests, error, code } = runBlocks(
      [
        {
          type: "mc_spawn_entity",
          inputs: {
            ENTITY: shadowEntity("pig"),
            X: shadowNumber(5.5),
            Y: shadowNumber(64),
            Z: shadowNumber(-3),
          },
        },
      ],
      { "world.spawn_entity": { data: { uuid: "123e4567-e89b-42d3-a456-426614174000" } } },
    );

    assert.equal(error, null);
    assert.deepEqual(requests, [
      { type: "world", name: "spawn_entity", args: { x: 5, y: 64, z: -3, entity: "pig" } },
    ]);
    assert.match(code, /существо = spawn_entity\(5\.5, 64, -3, "pig"\)/);
  });

  test("walk to and wait: the walk starts, the status is asked, no wait=True in the code", () => {
    const spawn = {
      type: "mc_spawn_entity",
      inputs: { ENTITY: shadowEntity("pig"), X: shadowNumber(0), Y: shadowNumber(64), Z: shadowNumber(0) },
    };
    const walk = (type: string) => ({
      type,
      inputs: {
        ENTITY: variable("существо"),
        X: shadowNumber(5.5),
        Y: shadowNumber(64),
        Z: shadowNumber(-3),
      },
    });
    const { requests, error, code } = runBlocks(
      [spawn, walk("mc_entity_move_to"), walk("mc_entity_walk_to")],
      {
        "world.spawn_entity": { data: { uuid: "123e4567-e89b-42d3-a456-426614174000" } },
        "world.entity_status": { data: { movement: "arrived" } },
      },
    );

    assert.equal(error, null);
    assert.deepEqual(
      requests.map((request) => request.name),
      ["spawn_entity", "entity_move_to", "entity_move_to", "entity_status"],
    );
    assert.deepEqual(requests[2]?.args, { uuid: "123e4567-e89b-42d3-a456-426614174000", x: 5, y: 64, z: -3 });
    assert.match(code, /существо\.move_to\(5\.5, 64, -3\)/);
    assert.match(code, /yield from walk_to\(существо, 5\.5, 64, -3\)/);
    assert.doesNotMatch(code, /wait=True/);
  });

  test("walk to and wait: a stuck entity is an entity_stuck error at that block", () => {
    const result = runBlocks(
      [
        {
          type: "mc_spawn_entity",
          inputs: {
            ENTITY: shadowEntity("pig"),
            X: shadowNumber(0),
            Y: shadowNumber(64),
            Z: shadowNumber(0),
          },
        },
        {
          type: "mc_entity_walk_to",
          id: "walk",
          inputs: {
            ENTITY: variable("существо"),
            X: shadowNumber(5),
            Y: shadowNumber(64),
            Z: shadowNumber(5),
          },
        },
      ],
      {
        "world.spawn_entity": { data: { uuid: "123e4567-e89b-42d3-a456-426614174000" } },
        "world.entity_status": { data: { movement: "stuck" } },
      },
    );

    assert.equal(result.error?.code, "entity_stuck");
    assert.equal(result.blockId, "walk");
  });

  test("teleport, then remove: one request each with the entity's uuid", () => {
    const { requests, error, code } = runBlocks(
      [
        {
          type: "mc_spawn_entity",
          inputs: {
            ENTITY: shadowEntity("pig"),
            X: shadowNumber(0),
            Y: shadowNumber(64),
            Z: shadowNumber(0),
          },
        },
        {
          type: "mc_entity_teleport",
          inputs: {
            ENTITY: variable("существо"),
            X: shadowNumber(5.5),
            Y: shadowNumber(65),
            Z: shadowNumber(-3),
          },
        },
        { type: "mc_entity_remove", inputs: { ENTITY: variable("существо") } },
      ],
      { "world.spawn_entity": { data: { uuid: "123e4567-e89b-42d3-a456-426614174000" } } },
    );

    assert.equal(error, null);
    assert.deepEqual(requests.slice(1), [
      {
        type: "world",
        name: "entity_teleport",
        args: { uuid: "123e4567-e89b-42d3-a456-426614174000", x: 5, y: 65, z: -3 },
      },
      { type: "world", name: "entity_remove", args: { uuid: "123e4567-e89b-42d3-a456-426614174000" } },
    ]);
    assert.match(code, /существо\.teleport\(5\.5, 65, -3\)/);
    assert.match(code, /существо\.remove\(\)/);
  });

  test("entity alive?: a position makes it true, entity_gone makes it false without an error", () => {
    const program = () => [
      {
        type: "mc_spawn_entity",
        inputs: {
          ENTITY: shadowEntity("pig"),
          X: shadowNumber(0),
          Y: shadowNumber(64),
          Z: shadowNumber(0),
        },
      },
      {
        type: "controls_if",
        inputs: {
          IF0: plug({ type: "mc_entity_alive", inputs: { ENTITY: variable("существо") } }),
          DO0: plug({ type: "mc_message", inputs: { TEXT: shadowText("alive") } }),
        },
      },
    ];
    const spawn = { "world.spawn_entity": { data: { uuid: "123e4567-e89b-42d3-a456-426614174000" } } };

    const alive = runBlocks(program(), {
      ...spawn,
      "world.entity_position": { data: { x: 1, y: 64, z: 1, yaw: 0, pitch: 0, world: "world" } },
    });
    assert.equal(alive.error, null);
    assert.deepEqual(
      alive.requests.map((r) => r.name),
      ["spawn_entity", "entity_position", "message"],
    );
    assert.deepEqual(alive.requests[1]?.args, { uuid: "123e4567-e89b-42d3-a456-426614174000" });
    assert.match(alive.code, /существо\.is_alive\(\)/);

    const gone = runBlocks(program(), {
      ...spawn,
      "world.entity_position": { status: 404, code: "entity_gone", error: "Entity is gone" },
    });
    assert.equal(gone.error, null);
    assert.deepEqual(
      gone.requests.map((r) => r.name),
      ["spawn_entity", "entity_position"],
    );
  });

  test("entity glow and freeze: the dropdown gives True or False, one request each", () => {
    const UUID = "123e4567-e89b-42d3-a456-426614174000";
    const { error, requests, code } = runBlocks(
      [
        {
          type: "mc_spawn_entity",
          inputs: {
            ENTITY: shadowEntity("pig"),
            X: shadowNumber(0),
            Y: shadowNumber(64),
            Z: shadowNumber(0),
          },
        },
        { type: "mc_entity_glow", fields: { ON: "TRUE" }, inputs: { ENTITY: variable("существо") } },
        { type: "mc_entity_freeze", fields: { ON: "FALSE" }, inputs: { ENTITY: variable("существо") } },
      ],
      { "world.spawn_entity": { data: { uuid: UUID } } },
    );

    assert.equal(error, null);
    assert.deepEqual(requests.slice(1), [
      { type: "world", name: "entity_glow", args: { uuid: UUID, on: true } },
      { type: "world", name: "entity_freeze", args: { uuid: UUID, on: false } },
    ]);
    assert.match(code, /существо\.glow\(True\)/);
    assert.match(code, /существо\.freeze\(False\)/);
  });

  test("entity name: set_name with the text of the block", () => {
    const UUID = "123e4567-e89b-42d3-a456-426614174000";
    const { error, requests, code } = runBlocks(
      [
        {
          type: "mc_spawn_entity",
          inputs: {
            ENTITY: shadowEntity("pig"),
            X: shadowNumber(0),
            Y: shadowNumber(64),
            Z: shadowNumber(0),
          },
        },
        { type: "mc_entity_name", inputs: { ENTITY: variable("существо"), NAME: shadowText("Хрюша") } },
      ],
      { "world.spawn_entity": { data: { uuid: UUID } } },
    );

    assert.equal(error, null);
    assert.deepEqual(requests.slice(1), [
      { type: "world", name: "entity_set_name", args: { uuid: UUID, name: "Хрюша" } },
    ]);
    assert.match(code, /существо\.set_name\("Хрюша"\)/);
  });

  test("a sound with a pitch, then an unknown one explained at its block", () => {
    const sound = (id: string, blockId: string) => ({
      type: "mc_play_sound",
      id: blockId,
      inputs: {
        SOUND: plug({ type: "text", fields: { TEXT: id } }),
        PITCH: shadowNumber(1.5),
        X: shadowNumber(0),
        Y: shadowNumber(64.5),
        Z: shadowNumber(0),
      },
    });
    const ok = runBlocks([sound("block.note_block.harp", "harp")]);
    assert.equal(ok.error, null);
    assert.deepEqual(ok.requests, [
      {
        type: "world",
        name: "play_sound",
        args: { x: 0, y: 64, z: 0, sound: "block.note_block.harp", volume: 1, pitch: 1.5 },
      },
    ]);

    const result = runBlocks([sound("cat", "meow")], {
      "world.play_sound": { status: 400, error: "Unknown sound 'cat'", code: "unknown_sound" },
    });
    assert.equal(result.error!.type, "UnknownSoundError");
    assert.equal(result.blockId, "meow");
    assert.match(result.message, /не знает такой звук/);
  });

  test("how many I have: the slots summed, nothing is 0", () => {
    const count = (id: string) => ({ type: "mc_item_count", inputs: { ITEM: shadowItem(id) } });
    const slots = [
      { slot: 0, item: "minecraft:torch", count: 64 },
      { slot: 5, item: "minecraft:torch", count: 6 },
    ];
    const { requests, error, code } = runBlocks(
      [
        { type: "mc_message", inputs: { TEXT: plug(count("torch")) } },
        { type: "mc_message", inputs: { TEXT: plug(count("diamond")) } },
      ],
      { "player.get_inventory": { data: { player: "Steve", slots } } },
    );

    assert.equal(error, null);
    assert.match(code, /get_inventory\(\)\.get\("torch", 0\)/);
    assert.match(code, /get_inventory\(\)\.get\("diamond", 0\)/);
    assert.deepEqual(
      requests.filter((r) => r.name === "message").map((r) => r.args.text),
      ["70", "0"],
    );
  });

  test("add levels, then say my level", () => {
    const { requests, error } = runBlocks(
      [
        { type: "mc_add_xp", inputs: { LEVELS: shadowNumber(5.5) } },
        { type: "mc_message", inputs: { TEXT: plug({ type: "mc_xp_level" }) } },
      ],
      { "player.get_xp": { data: { player: "Steve", level: 5, progress: 0, total: 55 } } },
    );

    assert.equal(error, null);
    assert.deepEqual(
      requests.filter((r) => r.name !== "get_xp"),
      [
        { type: "player", name: "add_xp", args: { levels: 5 } },
        { type: "player", name: "message", args: { text: "5" } },
      ],
    );
  });

  test("an effect for some seconds, all effects off, then a forbidden one explained at its block", () => {
    const effect = (id: string, blockId: string) => ({
      type: "mc_add_effect",
      id: blockId,
      inputs: {
        EFFECT: plug({ type: "text", fields: { TEXT: id } }),
        SECONDS: shadowNumber(10.5),
        LEVEL: shadowNumber(2),
      },
    });
    const ok = runBlocks([effect("speed", "fast"), { type: "mc_clear_effects" }], {
      "player.clear_effects": { data: { player: "Steve", removed: 1 } },
    });
    assert.equal(ok.error, null);
    assert.deepEqual(ok.requests, [
      { type: "player", name: "effect", args: { effect: "speed", seconds: 10, level: 2 } },
      { type: "player", name: "clear_effects", args: {} },
    ]);

    const result = runBlocks([effect("bad_omen", "omen")], {
      "player.effect": {
        status: 400,
        error: "Effect 'bad_omen' cannot be given by code",
        code: "forbidden_effect",
      },
    });
    assert.equal(result.error!.type, "ForbiddenEffectError");
    assert.equal(result.blockId, "omen");
    assert.match(result.message, /нельзя наложить кодом/);
  });

  test("my weather, then the world's weather again", () => {
    const { requests, error } = runBlocks([
      { type: "mc_set_weather", fields: { WEATHER: "rain" } },
      { type: "mc_reset_weather" },
    ]);

    assert.equal(error, null);
    assert.deepEqual(requests, [
      { type: "player", name: "set_weather", args: { weather: "rain" } },
      { type: "player", name: "set_weather", args: {} },
    ]);
  });

  test("list blocks: numbers from 1, append, insert, replace, remove", () => {
    const list = () => variable("список");
    const { requests, error } = runBlocks([
      setVariable(
        "список",
        plug({
          type: "lists_create_with",
          extraState: { itemCount: 3 },
          inputs: { ADD0: shadowNumber(1), ADD1: shadowNumber(2), ADD2: shadowNumber(3) },
        }),
      ),
      { type: "mc_list_append", inputs: { ITEM: shadowNumber(4), LIST: list() } },
      { type: "mc_list_insert", inputs: { ITEM: shadowNumber(0), LIST: list(), INDEX: shadowNumber(1) } },
      { type: "mc_list_set", inputs: { LIST: list(), INDEX: shadowNumber(2), ITEM: shadowNumber(9) } },
      { type: "mc_list_remove", fields: { BY: "NUMBER" }, inputs: { LIST: list(), ITEM: shadowNumber(5) } },
      { type: "mc_list_remove", fields: { BY: "VALUE" }, inputs: { LIST: list(), ITEM: shadowNumber(3) } },
      { type: "mc_message", inputs: { TEXT: list() } },
      {
        type: "mc_message",
        inputs: { TEXT: plug({ type: "mc_list_item", inputs: { INDEX: shadowNumber(2), LIST: list() } }) },
      },
      { type: "mc_message", inputs: { TEXT: plug({ type: "mc_list_length", inputs: { LIST: list() } }) } },
      {
        type: "mc_message",
        inputs: { TEXT: plug({ type: "mc_list_contains", inputs: { LIST: list(), ITEM: shadowNumber(9) } }) },
      },
    ]);

    assert.equal(error, null);
    assert.deepEqual(
      requests.map((r) => r.args.text),
      ["[0, 9, 2]", "9", "3", "True"],
    );
  });

  test("for each item: the loop goes through the list in order", () => {
    const list = plug({
      type: "lists_create_with",
      extraState: { itemCount: 3 },
      inputs: { ADD0: shadowNumber(5), ADD1: shadowNumber(7), ADD2: shadowNumber(9) },
    });
    const { requests, error } = runBlocks([
      setVariable("список", list),
      {
        type: "mc_list_for_each",
        fields: { VAR: { name: "элемент" } },
        inputs: {
          LIST: variable("список"),
          DO: plug({ type: "mc_message", inputs: { TEXT: variable("элемент") } }),
        },
      },
    ]);

    assert.equal(error, null);
    assert.deepEqual(
      requests.map((request) => request.args.text),
      ["5", "7", "9"],
    );
  });

  test("map: a new list, the old one stays", () => {
    const { requests, error } = runBlocks([
      setVariable(
        "список",
        plug({
          type: "lists_create_with",
          extraState: { itemCount: 3 },
          inputs: { ADD0: shadowNumber(1), ADD1: shadowNumber(2), ADD2: shadowNumber(3) },
        }),
      ),
      setVariable(
        "удвоенный",
        plug({
          type: "mc_list_map",
          fields: { VAR: { name: "элемент" } },
          inputs: {
            LIST: variable("список"),
            EXPR: plug({ type: "mc_math_multiply", inputs: { A: variable("элемент"), B: shadowNumber(2) } }),
          },
        }),
      ),
      { type: "mc_message", inputs: { TEXT: variable("удвоенный") } },
      { type: "mc_message", inputs: { TEXT: variable("список") } },
    ]);

    assert.equal(error, null);
    assert.deepEqual(
      requests.map((request) => request.args.text),
      ["[2, 4, 6]", "[1, 2, 3]"],
    );
  });

  test("abs, square root and minus: whole numbers stay whole, math is imported", () => {
    const { requests, error } = runBlocks([
      {
        type: "mc_message",
        inputs: { TEXT: plug({ type: "mc_math_abs", inputs: { NUM: shadowNumber(-5) } }) },
      },
      {
        type: "mc_message",
        inputs: { TEXT: plug({ type: "mc_math_sqrt", inputs: { NUM: shadowNumber(9) } }) },
      },
      {
        type: "mc_message",
        inputs: { TEXT: plug({ type: "mc_math_negate", inputs: { NUM: shadowNumber(2) } }) },
      },
    ]);

    assert.equal(error, null);
    assert.deepEqual(
      requests.map((request) => request.args.text),
      ["5", "3.0", "-2"],
    );
  });

  test("round: halves go up, the result is whole", () => {
    const { requests, error } = runBlocks([
      {
        type: "mc_message",
        inputs: { TEXT: plug({ type: "mc_math_round", inputs: { NUM: shadowNumber(2.5) } }) },
      },
      {
        type: "mc_message",
        inputs: { TEXT: plug({ type: "mc_math_round", inputs: { NUM: shadowNumber(2.4) } }) },
      },
      {
        type: "mc_message",
        inputs: { TEXT: plug({ type: "mc_math_round", inputs: { NUM: shadowNumber(-2.5) } }) },
      },
    ]);

    assert.equal(error, null);
    assert.deepEqual(
      requests.map((request) => request.args.text),
      ["3", "2", "-2"],
    );
  });

  test("and / or: an empty input is the neutral value, both empty are False", () => {
    const bool = (value: string) => plug({ type: "logic_boolean", fields: { BOOL: value } });
    const show = (type: string, inputs: Record<string, unknown>) => ({
      type: "mc_message",
      inputs: { TEXT: plug({ type, inputs }) },
    });
    const { requests, error } = runBlocks([
      show("mc_logic_and", { B: bool("TRUE") }),
      show("mc_logic_and", {}),
      show("mc_logic_or", { B: bool("FALSE") }),
      show("mc_logic_or", {}),
    ]);

    assert.equal(error, null);
    assert.deepEqual(
      requests.map((request) => request.args.text),
      ["True", "False", "False", "False"],
    );
  });

  test("repeat until: the loop stops once the condition is true", () => {
    const { requests, error } = runBlocks([
      setVariable("счёт", shadowNumber(0)),
      {
        type: "mc_repeat_until",
        inputs: {
          BOOL: plug({
            type: "mc_logic_eq",
            inputs: { A: variable("счёт"), B: shadowNumber(3) },
          }),
          DO: plug({
            type: "mc_message",
            inputs: { TEXT: variable("счёт") },
            next: {
              block: {
                type: "math_change",
                fields: { VAR: { name: "счёт" } },
                inputs: { DELTA: shadowNumber(1) },
              },
            },
          }),
        },
      },
    ]);

    assert.equal(error, null);
    assert.deepEqual(
      requests.map((request) => request.args.text),
      ["0", "1", "2"],
    );
  });
});

describe.skipIf(SKIP)("errors are explained and point at their block", () => {
  test("text in a variable used as a coordinate: arrow at the variable in the x input", () => {
    const result = runBlocks([
      setVariable("где", shadowText("abc")),
      placeAt("place", variable("где", "var-get"), shadowNumber(64), shadowNumber(0)),
    ]);

    assert.equal(result.error!.code, "not_a_number");
    assert.deepEqual([result.blockId, result.input, result.pluggedId], ["place", "X", "var-get"]);
    assert.equal(result.requests.length, 0, "nothing reaches the server");
    assert.match(result.message, /^Здесь \(координата x\) нужно число/);
  });

  test("a number as the block type (Blockly only lets it in through a variable)", () => {
    const result = runBlocks([
      setVariable("тип", shadowNumber(5)),
      placeAt("place", shadowNumber(0), shadowNumber(64), shadowNumber(0), variable("тип", "var-get")),
    ]);

    assert.equal(result.error!.code, "not_a_text");
    assert.deepEqual([result.blockId, result.input, result.pluggedId], ["place", "BLOCK", "var-get"]);
    assert.match(result.message, /какой блок поставить/);
  });

  test("a block the server does not know: its code reaches the explanation", () => {
    const result = runBlocks(
      [
        placeAt(
          "place",
          shadowNumber(0),
          shadowNumber(64),
          shadowNumber(0),
          plug({ type: "mc_material_id", fields: { ID: "dirtt" } }),
        ),
      ],
      { "world.place": { status: 400, error: "Unknown block 'dirtt'", code: "unknown_block" } },
    );

    assert.equal(result.blockId, "place");
    assert.match(result.message, /Minecraft не знает такой блок/);
  });

  test("a forbidden item: the error the student can catch, explained at the give block", () => {
    const result = runBlocks(
      [
        {
          type: "mc_give",
          id: "give",
          inputs: {
            COUNT: shadowNumber(1),
            ITEM: plug({ type: "mc_item_id", fields: { ID: "command_block" } }),
          },
        },
      ],
      {
        "player.give": {
          status: 400,
          error: "Item 'command_block' cannot be given by code",
          code: "forbidden_item",
        },
      },
    );

    assert.deepEqual(result.requests, [
      { type: "player", name: "give", args: { item: "command_block", count: 1 } },
    ]);
    assert.equal(result.error!.type, "ForbiddenItemError");
    assert.equal(result.blockId, "give");
    assert.match(result.message, /Этот предмет нельзя получить кодом/);
  });

  test("the player is not in the game", () => {
    const result = runBlocks(
      [
        {
          type: "mc_teleport",
          id: "tp",
          inputs: { X: shadowNumber(0), Y: shadowNumber(70), Z: shadowNumber(0) },
        },
      ],
      { "player.teleport": { status: 404, error: "Player 'Steve' is not online", code: "player_not_found" } },
    );

    assert.equal(result.blockId, "tp");
    assert.match(result.message, /Зайди в игру/);
  });

  test("a variable read before it has a value, inside a loop", () => {
    const result = runBlocks([
      {
        type: "controls_repeat_ext",
        id: "loop",
        inputs: {
          TIMES: shadowNumber(3),
          DO: plug({ type: "mc_message", id: "say", inputs: { TEXT: variable("счёт") } }),
        },
      },
    ]);

    assert.equal(result.error!.name, "счёт");
    assert.equal(result.blockId, "say");
    assert.equal(
      result.message,
      "В переменной «счёт» ещё ничего нет. Сначала положи в неё значение блоком из «Переменных».",
    );
  });

  test("text plus a number, in the else branch", () => {
    const result = runBlocks([
      setVariable("имя", shadowText("Steve")),
      {
        type: "controls_if",
        id: "if",
        extraState: { elseIfCount: 1, hasElse: true },
        inputs: {
          IF0: plug({ type: "logic_boolean", fields: { BOOL: "FALSE" } }),
          DO0: plug({ type: "mc_wait", id: "w0", inputs: { SECONDS: shadowNumber(0) } }),
          IF1: plug({ type: "logic_boolean", fields: { BOOL: "FALSE" } }),
          DO1: plug({ type: "mc_wait", id: "w1", inputs: { SECONDS: shadowNumber(0) } }),
          ELSE: plug({
            type: "mc_message",
            id: "say",
            inputs: { TEXT: add(variable("имя"), shadowNumber(1)) },
          }),
        },
      },
    ]);

    assert.equal(result.error!.type, "TypeError");
    assert.equal(result.blockId, "say");
    assert.match(result.message, /смешаны число и текст/);
  });

  test("division by zero in whole-number division", () => {
    const result = runBlocks([
      {
        type: "mc_teleport",
        id: "tp",
        inputs: {
          X: plug({ type: "mc_int_divide", inputs: { A: shadowNumber(1), B: shadowNumber(0) } }),
          Y: shadowNumber(70),
          Z: shadowNumber(0),
        },
      },
    ]);

    assert.equal(result.error!.type, "ZeroDivisionError");
    assert.equal(result.blockId, "tp");
    assert.equal(result.message, "Делить на ноль нельзя. Проверь, что делитель не равен 0.");
  });

  test("item number 0: lists count from 1, explained at the block", () => {
    const list = plug({
      type: "lists_create_with",
      extraState: { itemCount: 3 },
      inputs: { ADD0: shadowNumber(1), ADD1: shadowNumber(2), ADD2: shadowNumber(3) },
    });
    const result = runBlocks([
      {
        type: "mc_message",
        id: "say",
        inputs: { TEXT: plug({ type: "mc_list_item", inputs: { LIST: list, INDEX: shadowNumber(0) } }) },
      },
    ]);

    assert.equal(result.error!.type, "IndexError");
    assert.equal(result.blockId, "say");
    assert.equal(result.message, "В списке нет элемента с таким номером. Номера идут от 1 до длины списка.");
    assert.deepEqual(result.requests, []);
  });
});

describe.skipIf(SKIP)('several "when run" scripts run side by side', () => {
  /** A workspace of scripts: each list of blocks under its own "when run", left to right. */
  const scripts = (...stacks: BlocklyJson[][]) => ({
    blocks: {
      languageVersion: 0,
      blocks: stacks.map((blocks, n) => ({
        ...(underWhenRun(blocks).blocks as { blocks: BlocklyJson[] }).blocks[0],
        x: n * 300,
      })),
    },
  });
  /** Runs the scripts; also the block an error points at. */
  const runScripts = (state: BlocklyJson, options?: { maxRequests?: number }) => {
    const { program, dispose } = openWorkspace(state);
    try {
      const result = runPython(program.code, {}, options);
      return { ...result, blockId: result.error ? locateError(program, result.error).blockId : null };
    } finally {
      dispose();
    }
  };
  const say = (text: BlocklyJson) => ({ type: "mc_message", inputs: { TEXT: text } });
  const repeat = (times: number, body: BlocklyJson) => ({
    type: "controls_repeat_ext",
    inputs: { TIMES: shadowNumber(times), DO: plug(body) },
  });
  const forever = (body: BlocklyJson) => ({ type: "mc_forever", inputs: { DO: plug(body) } });
  const pause = (seconds: number) => ({ type: "mc_wait", inputs: { SECONDS: shadowNumber(seconds) } });
  const said = (result: RunResult) => result.requests.map((request) => request.args.text);

  test("two scripts take turns, a command each", () => {
    const result = runScripts(scripts([repeat(3, say(shadowText("a")))], [repeat(2, say(shadowText("b")))]));

    assert.equal(result.error, null);
    assert.deepEqual(said(result), ["a", "b", "a", "b", "a"]);
  });

  test("a forever loop does not hold up the other script", () => {
    const result = runScripts(
      scripts([forever(say(shadowText("loop")))], [say(shadowText("one")), say(shadowText("two"))]),
      { maxRequests: 6 },
    );

    assert.equal(result.stopped, true);
    // a loop lets the others go first at the start of each pass
    assert.deepEqual(said(result), ["one", "loop", "two", "loop", "loop", "loop"]);
  });

  test("a wait pauses only its own script; when all wait, the program sleeps", () => {
    const result = runScripts(
      scripts(
        [say(shadowText("slow starts")), pause(1), say(shadowText("slow ends"))],
        [say(shadowText("fast 1")), say(shadowText("fast 2")), pause(0.25), say(shadowText("fast ends"))],
      ),
    );

    assert.equal(result.error, null);
    assert.deepEqual(said(result), ["slow starts", "fast 1", "fast 2", "fast ends", "slow ends"]);
    assert.deepEqual(result.slept, [0.25, 0.75]);
  });

  test("variables are shared by the scripts", () => {
    const result = runScripts(
      scripts(
        [setVariable("счёт", shadowNumber(5)), pause(1), say(variable("счёт"))],
        [
          pause(0.5),
          { type: "math_change", fields: { VAR: { name: "счёт" } }, inputs: { DELTA: shadowNumber(1) } },
        ],
      ),
    );

    assert.equal(result.error, null);
    assert.deepEqual(said(result), ["6"]); // the second script added 1 while the first waited
  });

  test("wait until lets the other script go on and goes on once the condition is true", () => {
    const counter = () => variable("счёт");
    const result = runScripts(
      scripts(
        [
          setVariable("счёт", shadowNumber(0)),
          {
            type: "mc_wait_until",
            inputs: {
              CONDITION: plug({
                type: "mc_logic_gte",
                inputs: { A: counter(), B: shadowNumber(3) },
              }),
            },
          },
          say(shadowText("done")),
        ],
        [
          repeat(3, {
            type: "math_change",
            fields: { VAR: { name: "счёт" } },
            inputs: { DELTA: shadowNumber(1) },
            next: plug(say(counter())),
          }),
        ],
      ),
    );

    assert.equal(result.error, null);
    assert.deepEqual(said(result), ["1", "2", "3", "done"]);
    assert.deepEqual(result.slept, [0.05]); // one check after the other script ended, no spinning
  });

  test("an error in one script stops them all and points at its block", () => {
    const divideByZero = plug({ type: "mc_int_divide", inputs: { A: shadowNumber(1), B: shadowNumber(0) } });
    const result = runScripts(
      scripts(
        [
          say(shadowText("before")),
          {
            type: "mc_teleport",
            id: "tp",
            inputs: { X: divideByZero, Y: shadowNumber(70), Z: shadowNumber(0) },
          },
        ],
        [repeat(5, say(shadowText("other")))],
      ),
    );

    assert.equal(result.error!.type, "ZeroDivisionError");
    assert.equal(result.blockId, "tp");
    assert.deepEqual(said(result), ["before"]);
  });

  test("a wait that is not a number points at the wait block's input", () => {
    const result = runScripts(
      scripts([
        setVariable("сколько", shadowText("долго")),
        { type: "mc_wait", id: "w", inputs: { SECONDS: variable("сколько") } },
      ]),
    );

    assert.equal(result.error!.code, "not_a_number");
    assert.equal(result.error!.field, "seconds");
    assert.equal(result.blockId, "w");
  });
});
