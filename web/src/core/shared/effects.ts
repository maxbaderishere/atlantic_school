// Potion effects for the "effect" dropdown of McConstructor (player.effect). Add one here only.
//
// `id` is what `effect` takes: the effect id without "minecraft:". The plugin's test checks every
// id here is an effect of the server and not one of FORBIDDEN_EFFECTS.

import type { Locale } from "./locale.ts";

export interface EffectType {
  /** Minecraft effect id, such as "speed". */
  id: string;
  /** What the student reads. */
  name: Record<Locale, string>;
}

/** Most fun first: the dropdown keeps this order. */
export const EFFECTS: readonly EffectType[] = Object.freeze([
  { id: "speed", name: { ru: "скорость", "pt-br": "velocidade" } },
  { id: "jump_boost", name: { ru: "прыгучесть", "pt-br": "super pulo" } },
  { id: "levitation", name: { ru: "левитация", "pt-br": "levitação" } },
  { id: "slow_falling", name: { ru: "плавное падение", "pt-br": "queda lenta" } },
  { id: "invisibility", name: { ru: "невидимость", "pt-br": "invisibilidade" } },
  { id: "night_vision", name: { ru: "ночное зрение", "pt-br": "visão noturna" } },
  { id: "glowing", name: { ru: "свечение", "pt-br": "brilho" } },
  { id: "water_breathing", name: { ru: "подводное дыхание", "pt-br": "respiração aquática" } },
  { id: "dolphins_grace", name: { ru: "грация дельфина", "pt-br": "graça de golfinho" } },
  { id: "fire_resistance", name: { ru: "огнестойкость", "pt-br": "resistência ao fogo" } },
  { id: "regeneration", name: { ru: "регенерация", "pt-br": "regeneração" } },
  { id: "strength", name: { ru: "сила", "pt-br": "força" } },
  { id: "haste", name: { ru: "спешка", "pt-br": "pressa" } },
  { id: "resistance", name: { ru: "сопротивление", "pt-br": "resistência" } },
  { id: "saturation", name: { ru: "сытость", "pt-br": "saturação" } },
  { id: "luck", name: { ru: "удача", "pt-br": "sorte" } },
  { id: "slowness", name: { ru: "медлительность", "pt-br": "lentidão" } },
  { id: "nausea", name: { ru: "тошнота", "pt-br": "náusea" } },
  { id: "darkness", name: { ru: "тьма", "pt-br": "escuridão" } },
  { id: "blindness", name: { ru: "слепота", "pt-br": "cegueira" } },
]);
