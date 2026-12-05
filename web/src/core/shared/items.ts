// Popular Minecraft items, for every list where the student picks an item: the "item" dropdown of
// McConstructor (player.give, later world.drop_item). Add an item here only.
//
// `id` is what `give` takes: the short id, without "minecraft:". Any other item can still be used
// by its id (the "item by id" block, or a string), and blocks are items too ("block type ▼" fits).
// None of them may be forbidden by FORBIDDEN_ITEMS (plugin/src/main/resources/config.yml).

import type { Locale } from "./locale.ts";

export interface Item {
  /** Short Minecraft id, such as "diamond". */
  id: string;
  /** What the student reads. */
  name: Record<Locale, string>;
}

/** Most used first: the dropdown keeps this order. */
export const ITEMS: readonly Item[] = Object.freeze([
  { id: "diamond", name: { ru: "алмаз", "pt-br": "diamante" } },
  { id: "emerald", name: { ru: "изумруд", "pt-br": "esmeralda" } },
  { id: "gold_ingot", name: { ru: "золотой слиток", "pt-br": "barra de ouro" } },
  { id: "iron_ingot", name: { ru: "железный слиток", "pt-br": "barra de ferro" } },
  { id: "coal", name: { ru: "уголь", "pt-br": "carvão" } },
  { id: "apple", name: { ru: "яблоко", "pt-br": "maçã" } },
  { id: "golden_apple", name: { ru: "золотое яблоко", "pt-br": "maçã dourada" } },
  { id: "bread", name: { ru: "хлеб", "pt-br": "pão" } },
  { id: "cookie", name: { ru: "печенье", "pt-br": "biscoito" } },
  { id: "cake", name: { ru: "торт", "pt-br": "bolo" } },
  { id: "cooked_beef", name: { ru: "стейк", "pt-br": "bife" } },
  { id: "carrot", name: { ru: "морковь", "pt-br": "cenoura" } },
  { id: "torch", name: { ru: "факел", "pt-br": "tocha" } },
  { id: "diamond_sword", name: { ru: "алмазный меч", "pt-br": "espada de diamante" } },
  { id: "diamond_pickaxe", name: { ru: "алмазная кирка", "pt-br": "picareta de diamante" } },
  { id: "diamond_axe", name: { ru: "алмазный топор", "pt-br": "machado de diamante" } },
  { id: "diamond_shovel", name: { ru: "алмазная лопата", "pt-br": "pá de diamante" } },
  { id: "bow", name: { ru: "лук", "pt-br": "arco" } },
  { id: "arrow", name: { ru: "стрела", "pt-br": "flecha" } },
  { id: "shield", name: { ru: "щит", "pt-br": "escudo" } },
  { id: "fishing_rod", name: { ru: "удочка", "pt-br": "vara de pesca" } },
  { id: "bucket", name: { ru: "ведро", "pt-br": "balde" } },
  { id: "water_bucket", name: { ru: "ведро воды", "pt-br": "balde de água" } },
  { id: "snowball", name: { ru: "снежок", "pt-br": "bola de neve" } },
  { id: "egg", name: { ru: "яйцо", "pt-br": "ovo" } },
  { id: "ender_pearl", name: { ru: "жемчуг Края", "pt-br": "pérola do End" } },
  { id: "bone", name: { ru: "кость", "pt-br": "osso" } },
  { id: "firework_rocket", name: { ru: "фейерверк", "pt-br": "foguete de fogos" } },
  { id: "saddle", name: { ru: "седло", "pt-br": "sela" } },
  { id: "name_tag", name: { ru: "бирка", "pt-br": "etiqueta" } },
  { id: "lead", name: { ru: "поводок", "pt-br": "laço" } },
  { id: "oak_boat", name: { ru: "лодка", "pt-br": "barco" } },
]);
