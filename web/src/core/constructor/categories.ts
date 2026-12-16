// Toolbox categories, in the order the student sees them. Blocks name their category by `id`
// (see define.js); toolbox.js puts each block into its category, sorted by the block's `order`.
//
// `colour` is also the colour of the category's own blocks. The built-in categories use Blockly's
// hues, so the student's blocks match Blockly's blocks of the same category.
// `custom` makes Blockly fill the category itself (the variables flyout): its blocks are not listed.

import type { Locale } from "../shared/locale.ts";

export interface Category {
  id: string;
  order: number;
  /** A CSS colour, a hue, or a "%{BKY_...}" reference. */
  colour: string;
  name: Record<Locale, string>;
  /** Blockly's dynamic category: "VARIABLE" or "PROCEDURE". */
  custom?: string;
  /**
   * Blocks Blockly's dynamic flyout (`custom`) would show and McConstructor does not offer:
   * registry.ts removes their definitions.
   */
  hide?: readonly string[];
}

export const CATEGORIES: readonly Category[] = Object.freeze([
  { id: "events", order: 10, colour: "#d99a00", name: { ru: "События", "pt-br": "Eventos" } },
  { id: "player", order: 20, colour: "#9966ff", name: { ru: "Игрок", "pt-br": "Jogador" } },
  { id: "world", order: 25, colour: "#4c97ff", name: { ru: "Мир", "pt-br": "Mundo" } },
  { id: "entities", order: 26, colour: "#ff8c1a", name: { ru: "Существа", "pt-br": "Criaturas" } },
  { id: "other", order: 28, colour: "#0fbd8c", name: { ru: "Прочее", "pt-br": "Outros" } },
  { id: "logic", order: 30, colour: "%{BKY_LOGIC_HUE}", name: { ru: "Логика", "pt-br": "Lógica" } },
  { id: "loops", order: 40, colour: "%{BKY_LOOPS_HUE}", name: { ru: "Циклы", "pt-br": "Repetição" } },
  { id: "math", order: 50, colour: "%{BKY_MATH_HUE}", name: { ru: "Математика", "pt-br": "Matemática" } },
  { id: "lists", order: 55, colour: "#ff7878", name: { ru: "Списки", "pt-br": "Listas" } },
  {
    id: "variables",
    order: 60,
    colour: "%{BKY_VARIABLES_HUE}",
    custom: "VARIABLE",
    name: { ru: "Переменные", "pt-br": "Variáveis" },
  },
  {
    id: "functions",
    order: 70,
    colour: "rgb(16, 112, 130)",
    custom: "PROCEDURE",
    hide: ["procedures_ifreturn"],
    name: { ru: "Функции", "pt-br": "Funções" },
  },
]);
