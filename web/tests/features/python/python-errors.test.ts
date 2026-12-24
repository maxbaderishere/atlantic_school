import { describe, expect, it } from "vitest";

import { EXPLANATIONS } from "../../../src/core/constructor/errors.ts";
import type { ErrorDetails } from "../../../src/core/protocol.ts";
import { LOCALES } from "../../../src/core/shared/locale.ts";
import { PYTHON_EXPLANATIONS, explainPythonError } from "../../../src/features/python/python-errors.ts";

function details(partial: Partial<ErrorDetails>): ErrorDetails {
  return { type: "Error", message: "", code: null, field: null, name: null, line: null, ...partial };
}

describe("python-errors", () => {
  it("each Python explanation replaces one of McConstructor's and has every language", () => {
    const known = new Set(EXPLANATIONS.map((entry) => entry.id));
    const ids = PYTHON_EXPLANATIONS.map((entry) => entry.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const entry of PYTHON_EXPLANATIONS) {
      expect(known.has(entry.id)).toBe(true);
      for (const locale of LOCALES) {
        expect(entry.text[locale].length).toBeGreaterThan(0);
      }
    }
  });

  it("an mc error is explained with the argument as the code names it", () => {
    expect(
      explainPythonError(
        details({ type: "WrongTypeError", message: "bad", code: "not_a_number", field: "x" }),
        "ru",
      ),
    ).toBe("Здесь (x) нужно число, а пришло что-то другое. Наверное, в переменной лежит текст.");
  });

  it("a NameError names the name in words of Python", () => {
    expect(
      explainPythonError(
        details({ type: "NameError", message: "name 'pirnt' is not defined", name: "pirnt" }),
        "ru",
      ),
    ).toBe("Python не знает имя «pirnt». Проверь, нет ли опечатки и дал ли ты ему значение раньше.");
  });

  it("an IndexError counts from 0", () => {
    expect(
      explainPythonError(details({ type: "IndexError", message: "list index out of range" }), "ru"),
    ).toBe(
      "В списке нет элемента с таким номером. В Python номера идут с 0, последний — на 1 меньше длины списка.",
    );
  });

  it("a TypeError of a call is not taken for a number and a text", () => {
    expect(
      explainPythonError(
        details({ type: "TypeError", message: "place() missing 1 required positional argument: 'block'" }),
        "ru",
      ),
    ).toBe("Программа остановилась с ошибкой (TypeError).");
    expect(
      explainPythonError(
        details({ type: "TypeError", message: "unsupported operand type(s) for +: 'int' and 'str'" }),
        "ru",
      ),
    ).toBe("Здесь смешаны число и текст. Считать и сравнивать по размеру можно только числа.");
  });

  it("a full queue asks for mc.wait, in Portuguese too", () => {
    expect(
      explainPythonError(details({ type: "MinecraftError", message: "busy", code: "queue_full" }), "pt-br"),
    ).toBe("Comandos demais seguidos. Coloque mc.wait(1) no laço.");
  });

  it("a closed module is named in the explanation", () => {
    expect(
      explainPythonError(
        details({ type: "ForbiddenModuleError", message: "closed", code: "forbidden_module", field: "os" }),
        "ru",
      ),
    ).toContain("Модуль os в этой IDE закрыт");
  });
});
