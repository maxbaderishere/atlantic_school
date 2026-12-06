// Entities for the "entity" dropdown of McConstructor (world.spawn_entity). Add one here only.
//
// `id` is what `spawn_entity` takes: the short id, without "minecraft:". Only plain mobs: none of
// the plugin's default FORBIDDEN_ENTITIES.

import type { Locale } from "./locale.ts";

export interface EntityType {
  /** Short Minecraft id, such as "pig". */
  id: string;
  /** What the student reads. */
  name: Record<Locale, string>;
}

/** Friendly mobs first: the dropdown keeps this order. */
export const ENTITIES: readonly EntityType[] = Object.freeze([
  { id: "pig", name: { ru: "свинья", "pt-br": "porco" } },
  { id: "cow", name: { ru: "корова", "pt-br": "vaca" } },
  { id: "sheep", name: { ru: "овца", "pt-br": "ovelha" } },
  { id: "chicken", name: { ru: "курица", "pt-br": "galinha" } },
  { id: "horse", name: { ru: "лошадь", "pt-br": "cavalo" } },
  { id: "wolf", name: { ru: "волк", "pt-br": "lobo" } },
  { id: "cat", name: { ru: "кошка", "pt-br": "gato" } },
  { id: "fox", name: { ru: "лиса", "pt-br": "raposa" } },
  { id: "rabbit", name: { ru: "кролик", "pt-br": "coelho" } },
  { id: "parrot", name: { ru: "попугай", "pt-br": "papagaio" } },
  { id: "villager", name: { ru: "житель", "pt-br": "aldeão" } },
  { id: "iron_golem", name: { ru: "железный голем", "pt-br": "golem de ferro" } },
  { id: "zombie", name: { ru: "зомби", "pt-br": "zumbi" } },
  { id: "skeleton", name: { ru: "скелет", "pt-br": "esqueleto" } },
  { id: "creeper", name: { ru: "крипер", "pt-br": "creeper" } },
]);
