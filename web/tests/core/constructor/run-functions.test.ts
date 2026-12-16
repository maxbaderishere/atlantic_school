// @vitest-environment node
// McConstructor functions end to end: blocks -> generated Python -> the real `mc` module with a fake server
// (run-harness.ts). Scenarios of functions: parameters, values, shared variables, errors, recursion, names.

import assert from "node:assert/strict";
import { describe, test } from "vitest";

import { plug, shadowNumber, shadowText } from "../../../src/core/constructor/define.ts";
import {
  SKIP,
  add,
  callFunction,
  callValue,
  defineFunction,
  defineValueFunction,
  filledList,
  placeAt,
  repeat,
  runWorkspace,
  say,
  said,
  setVariable,
  variable,
  whenRun,
  workspaceOf,
} from "./run-harness.ts";

describe.skipIf(SKIP)("functions", { timeout: 30_000 }, () => {
  test("a function with a parameter builds a tower of that height", () => {
    const tower = defineFunction(
      "башня",
      ["высота"],
      [
        {
          type: "controls_for",
          fields: { VAR: { name: "i" } },
          inputs: {
            FROM: shadowNumber(1),
            TO: variable("высота"),
            BY: shadowNumber(1),
            DO: plug(placeAt("p", shadowNumber(0), add(shadowNumber(63), variable("i")), shadowNumber(0))),
          },
        },
      ],
    );
    const result = runWorkspace(
      workspaceOf(tower, whenRun([callFunction("башня", { высота: shadowNumber(3) })])),
    );

    assert.equal(result.error, null);
    assert.deepEqual(
      result.requests,
      [64, 65, 66].map((y) => ({ type: "world", name: "place", args: { x: 0, y, z: 0, block: "stone" } })),
    );
  });

  test("a function with a value gives it back", () => {
    const double = defineValueFunction(
      "удвоить",
      ["n"],
      [],
      plug({ type: "mc_math_multiply", inputs: { A: variable("n"), B: shadowNumber(2) } }),
    );
    const result = runWorkspace(
      workspaceOf(
        double,
        whenRun([
          say(callValue("удвоить", { n: shadowNumber(4) })),
          say(callValue("удвоить", { n: callValue("удвоить", { n: shadowNumber(1) }) })),
        ]),
      ),
    );

    assert.equal(result.error, null);
    assert.deepEqual(said(result), ["8", "4"]);
  });

  test("a call with a value inside the argument of a command call", () => {
    const double = defineValueFunction(
      "удвоить",
      ["n"],
      [],
      plug({ type: "mc_math_multiply", inputs: { A: variable("n"), B: shadowNumber(2) } }),
    );
    const speak = defineFunction("сказать", ["что"], [say(variable("что"))]);
    const result = runWorkspace(
      workspaceOf(
        double,
        speak,
        whenRun([callFunction("сказать", { что: callValue("удвоить", { n: shadowNumber(2) }) })]),
      ),
    );

    assert.equal(result.error, null);
    assert.deepEqual(said(result), ["4"]);
  });

  test("a function changes a variable of the whole program", () => {
    const addOne = defineFunction(
      "добавить",
      [],
      [{ type: "math_change", fields: { VAR: { name: "счёт" } }, inputs: { DELTA: shadowNumber(1) } }],
    );
    const result = runWorkspace(
      workspaceOf(
        addOne,
        whenRun([
          setVariable("счёт", shadowNumber(0)),
          callFunction("добавить"),
          callFunction("добавить"),
          say(variable("счёт")),
        ]),
      ),
    );

    assert.equal(result.error, null);
    assert.deepEqual(said(result), ["2"]);
  });

  test("an mc error inside a function points at the block inside it", () => {
    const build = defineFunction(
      "поставить камень",
      ["где"],
      [placeAt("inner", variable("где", "var-get"), shadowNumber(64), shadowNumber(0))],
    );
    const result = runWorkspace(
      workspaceOf(build, whenRun([callFunction("поставить камень", { где: shadowText("abc") }, "call")])),
    );

    assert.equal(result.error!.code, "not_a_number");
    assert.deepEqual([result.blockId, result.input, result.pluggedId], ["inner", "X", "var-get"]);
    assert.equal(result.requests.length, 0);
    assert.match(result.message, /^Здесь \(координата x\) нужно число/);
  });

  test("a function that calls itself counts down while another script takes turns", () => {
    const countdown = defineFunction(
      "отсчёт",
      ["n"],
      [
        {
          type: "controls_if",
          inputs: {
            IF0: plug({ type: "mc_logic_gt", inputs: { A: variable("n"), B: shadowNumber(0) } }),
            DO0: plug({
              ...say(variable("n")),
              next: {
                block: callFunction("отсчёт", {
                  n: plug({ type: "mc_math_subtract", inputs: { A: variable("n"), B: shadowNumber(1) } }),
                }),
              },
            }),
          },
        },
      ],
    );
    const result = runWorkspace(
      workspaceOf(
        countdown,
        whenRun([callFunction("отсчёт", { n: shadowNumber(3) })]),
        whenRun([repeat(3, say(shadowText("b")))]),
      ),
    );

    assert.equal(result.error, null);
    assert.deepEqual(said(result), ["3", "b", "2", "b", "1", "b"]);
  });

  test("functions and parameters named like mc and Python names do not break the program", () => {
    const placeFn = defineFunction("place", ["len"], [say(variable("len"))]);
    const pauseFn = defineFunction("pause", [], [say(shadowText("пауза"))]);
    const result = runWorkspace(
      workspaceOf(
        placeFn,
        pauseFn,
        whenRun([
          callFunction("place", { len: shadowText("a") }),
          callFunction("pause"),
          placeAt("p", shadowNumber(0), shadowNumber(64), shadowNumber(0)),
        ]),
      ),
    );

    assert.equal(result.error, null);
    assert.deepEqual(result.requests, [
      { type: "player", name: "message", args: { text: "a" } },
      { type: "player", name: "message", args: { text: "пауза" } },
      { type: "world", name: "place", args: { x: 0, y: 64, z: 0, block: "stone" } },
    ]);
  });

  test("a function with a value inside turn each item", () => {
    const square = defineValueFunction(
      "квадрат",
      ["n"],
      [],
      plug({ type: "mc_math_multiply", inputs: { A: variable("n"), B: variable("n") } }),
    );
    const result = runWorkspace(
      workspaceOf(
        square,
        whenRun([
          ...filledList("список", 1, 2, 3),
          say(
            plug({
              type: "mc_list_map",
              fields: { VAR: { name: "элемент" } },
              inputs: { LIST: variable("список"), EXPR: callValue("квадрат", { n: variable("элемент") }) },
            }),
          ),
        ]),
      ),
    );

    assert.equal(result.error, null);
    assert.deepEqual(said(result), ["[1, 4, 9]"]);
  });
});
