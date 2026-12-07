// Explanations of errors: every one in every language, the right one for each kind of error.

import assert from "node:assert/strict";
import { test } from "vitest";

import { EXPLANATIONS, FALLBACK, explainError, locateError } from "../../../src/core/constructor/errors.ts";
import type { ErrorDetails } from "../../../src/core/protocol.ts";
import { LOCALES } from "../../../src/core/shared/locale.ts";

const details = (fields: Partial<ErrorDetails>): ErrorDetails => ({
  type: "MCError",
  message: "",
  code: null,
  field: null,
  name: null,
  line: null,
  ...fields,
});

test("every explanation has a text in every language", () => {
  for (const entry of [...EXPLANATIONS, { id: "fallback", text: FALLBACK }]) {
    for (const locale of LOCALES) {
      assert.ok(entry.text[locale]?.trim(), `${entry.id}: no text in ${locale}`);
    }
  }
  const ids = EXPLANATIONS.map((entry) => entry.id);
  assert.equal(new Set(ids).size, ids.length, "duplicate ids");
});

test("the argument is named as the block's docs name it, in the student's language", () => {
  const error = details({ code: "not_a_number", field: "x" });

  assert.equal(
    explainError(error, "ru", { arg: "координата x" }),
    "Здесь (координата x) нужно число, а пришло что-то другое. Наверное, в переменной лежит текст.",
  );
  assert.equal(
    explainError(error, "pt-br", { arg: "coordenada x" }),
    "Aqui (coordenada x) precisa de um número, mas veio outra coisa. Talvez a variável tenha um texto.",
  );
  assert.match(explainError(error, "ru"), /^Здесь \(x\)/, "without docs the argument's own name");
});

test("a server code wins over the exception type", () => {
  assert.match(explainError(details({ code: "queue_full" }), "ru"), /ждать/);
  assert.match(explainError(details({ code: "out_of_world" }), "pt-br"), /−129 a 254/);
});

test("entity errors have their own explanations, one per reason a walk fails", () => {
  const explain = (code: ErrorDetails["code"]) => explainError(details({ code }), "ru");

  const walk = [
    "no_path",
    "entity_stuck",
    "too_far",
    "target_blocked",
    "target_in_air",
    "cannot_walk",
    "entity_frozen",
  ] as const;
  for (const code of ["not_your_entity", "entity_gone", ...walk] as const) {
    assert.notEqual(explain(code), explainError(details({ code: null }), "ru"), `${code}: fallback text`);
  }
  assert.equal(new Set(walk.map(explain)).size, walk.length, "each reason has its own text");
  assert.match(explain("target_blocked"), /y на один больше/);
});

test("Python exceptions by type", () => {
  assert.match(
    explainError(details({ type: "NameError", name: "pontos" }), "pt-br"),
    /«pontos» ainda está vazia/,
  );
  assert.match(explainError(details({ type: "TypeError" }), "ru"), /смешаны число и текст/);
  assert.match(explainError(details({ type: "ZeroDivisionError" }), "ru"), /на ноль/);
  assert.match(
    explainError(details({ type: "TypeError", message: "this is not a list: int" }), "ru"),
    /нужен список/,
  );
  assert.match(
    explainError(details({ type: "IndexError", message: "the list has no item number 0: it has 3" }), "ru"),
    /нет элемента с таким номером/,
  );
  assert.match(
    explainError(details({ type: "ValueError", message: "the list has no item 5" }), "ru"),
    /нет такого элемента/,
  );
});

test("other ValueErrors and exceptions get the fallback with the exception type", () => {
  assert.equal(
    explainError(details({ type: "ValueError", message: "math domain error" }), "ru"),
    "Программа остановилась с ошибкой (ValueError).",
  );
  assert.equal(
    explainError(details({ type: "KeyError" }), "ru"),
    "Программа остановилась с ошибкой (KeyError).",
  );
});

test("locateError maps the line to its block and the argument to its input", () => {
  const program = { code: "a\nb\n", blockIds: ["first", "second"] };

  assert.deepEqual(locateError(program, details({ line: 2, field: "x1" })), {
    blockId: "second",
    input: "X1",
  });
  assert.deepEqual(locateError(program, details({ line: null })), { blockId: null, input: null });
  assert.deepEqual(locateError(program, details({ line: 9 })), { blockId: null, input: null });
});
