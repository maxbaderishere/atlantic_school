// Particles for the "particle" dropdown of McConstructor (world.spawn_particle). Add one here only.
//
// `id` is what `spawn_particle` takes: the short id, without "minecraft:". Only particles that need
// no data (no colour, no block): the plugin's test checks every id here can be shown.

import type { Locale } from "./locale.ts";

export interface ParticleType {
  /** Short Minecraft id, such as "heart". */
  id: string;
  /** What the student reads. */
  name: Record<Locale, string>;
}

/** Most fun first: the dropdown keeps this order. */
export const PARTICLES: readonly ParticleType[] = Object.freeze([
  { id: "heart", name: { ru: "сердечки", "pt-br": "corações" } },
  { id: "flame", name: { ru: "огонь", "pt-br": "chamas" } },
  { id: "happy_villager", name: { ru: "зелёные искры", "pt-br": "brilhos verdes" } },
  { id: "angry_villager", name: { ru: "злые тучки", "pt-br": "nuvens bravas" } },
  { id: "note", name: { ru: "ноты", "pt-br": "notas musicais" } },
  { id: "cloud", name: { ru: "облачка", "pt-br": "nuvens" } },
  { id: "smoke", name: { ru: "дым", "pt-br": "fumaça" } },
  { id: "explosion", name: { ru: "взрыв", "pt-br": "explosão" } },
  { id: "totem_of_undying", name: { ru: "тотем", "pt-br": "totem" } },
  { id: "portal", name: { ru: "портал", "pt-br": "portal" } },
  { id: "enchant", name: { ru: "буквы чар", "pt-br": "letras mágicas" } },
  { id: "end_rod", name: { ru: "белые искры", "pt-br": "faíscas brancas" } },
  { id: "firework", name: { ru: "фейерверк", "pt-br": "fogos de artifício" } },
  { id: "snowflake", name: { ru: "снежинки", "pt-br": "flocos de neve" } },
  { id: "bubble_pop", name: { ru: "пузырьки", "pt-br": "bolhas" } },
  { id: "crit", name: { ru: "звёздочки удара", "pt-br": "estrelas de golpe" } },
  { id: "witch", name: { ru: "фиолетовые искры", "pt-br": "faíscas roxas" } },
  { id: "lava", name: { ru: "брызги лавы", "pt-br": "gotas de lava" } },
  { id: "soul_fire_flame", name: { ru: "синий огонь", "pt-br": "fogo azul" } },
  { id: "glow", name: { ru: "свечение", "pt-br": "brilho" } },
]);
