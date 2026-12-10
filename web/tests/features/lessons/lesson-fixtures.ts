// Fixture lessons of the lesson-mode tests: the same file keys as import.meta.glob gives.
import { buildCatalog, type LessonFiles } from "../../../src/core/lessons/catalog.ts";
import type { Lesson } from "../../../src/core/lessons/format.ts";

const DIR = "../../lessons";

export const FIXTURE_FILES: LessonFiles = {
  lessons: {
    [`${DIR}/first-steps/lesson.json`]: {
      format: "lesson",
      version: 1,
      id: "first-steps",
      order: 1,
      language: "python",
      title: { ru: "Первые шаги", "pt-br": "Primeiros passos" },
      summary: {
        ru: "Пишем первую программу",
        "pt-br": "Escrevemos o primeiro programa",
      },
      steps: [
        {
          id: "intro",
          kind: "theory",
          title: { ru: "Что такое программа", "pt-br": "O que é um programa" },
        },
        {
          id: "hello",
          kind: "task",
          title: { ru: "Скажи привет", "pt-br": "Diga olá" },
          check: { type: "run-ok" },
        },
        {
          id: "own",
          kind: "task",
          title: { ru: "Своя программа", "pt-br": "Seu programa" },
          check: { type: "none" },
        },
      ],
    },
    [`${DIR}/loops/lesson.json`]: {
      format: "lesson",
      version: 1,
      id: "loops",
      order: 2,
      language: "python",
      title: { ru: "Циклы", "pt-br": "Laços" },
      summary: { ru: "Повторяем команды", "pt-br": "Repetimos comandos" },
      steps: [
        {
          id: "about",
          kind: "theory",
          title: { ru: "Что такое цикл", "pt-br": "O que é um laço" },
        },
      ],
    },
  },
  texts: {
    [`${DIR}/first-steps/intro.ru.md`]:
      "Программа — это **команды** по порядку.\n\n![Башня](images/tower.png)\n\n<b>жирный</b>\n",
    [`${DIR}/first-steps/intro.pt-br.md`]:
      "Um programa são **comandos** em ordem.\n\n![Torre](images/tower.png)\n\n<b>negrito</b>\n",
    [`${DIR}/first-steps/hello.ru.md`]:
      'Напиши программу, которая пишет «Привет».\n\n:::hint\nИспользуй команду print.\n:::\n\n:::hint\nНапиши print("Привет").\n:::\n',
    [`${DIR}/first-steps/hello.pt-br.md`]:
      'Escreva um programa que escreve «Olá».\n\n:::hint\nUse o comando print.\n:::\n\n:::hint\nEscreva print("Olá").\n:::\n',
    [`${DIR}/first-steps/own.ru.md`]: "Напиши любую программу и отметь задание сам.\n",
    [`${DIR}/first-steps/own.pt-br.md`]: "Escreva qualquer programa e marque a tarefa você mesmo.\n",
    [`${DIR}/loops/about.ru.md`]: "Цикл повторяет команды.\n",
    [`${DIR}/loops/about.pt-br.md`]: "Um laço repete comandos.\n",
  },
  images: {
    [`${DIR}/first-steps/images/tower.png`]: "/assets/tower.png",
  },
  starters: {
    [`${DIR}/loops/starter.json`]: {
      format: "python",
      version: 1,
      files: { "main.py": "# loops" },
    },
  },
};

/** The fixture lessons, read as the app reads its own. */
export function fixtureLessons(): Lesson[] {
  return buildCatalog(FIXTURE_FILES);
}
