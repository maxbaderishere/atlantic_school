// Sounds for the "sound" dropdown of McConstructor (world.play_sound). Add one here only.
//
// `id` is what `play_sound` takes: the sound id without "minecraft:", with dots. The plugin's test
// checks every id here is a sound of the server.

import type { Locale } from "./locale.ts";

export interface SoundType {
  /** Minecraft sound id, such as "entity.cat.ambient". */
  id: string;
  /** What the student reads. */
  name: Record<Locale, string>;
}

/** Most fun first: the dropdown keeps this order. */
export const SOUNDS: readonly SoundType[] = Object.freeze([
  { id: "entity.cat.ambient", name: { ru: "мяу", "pt-br": "miau" } },
  { id: "entity.wolf.ambient", name: { ru: "гав", "pt-br": "au-au" } },
  { id: "entity.cow.ambient", name: { ru: "му", "pt-br": "mu" } },
  { id: "entity.pig.ambient", name: { ru: "хрю", "pt-br": "oinc" } },
  { id: "entity.chicken.ambient", name: { ru: "кудах", "pt-br": "có-có" } },
  { id: "entity.sheep.ambient", name: { ru: "бе", "pt-br": "bé" } },
  { id: "entity.villager.ambient", name: { ru: "житель: хм", "pt-br": "aldeão: hum" } },
  { id: "entity.player.levelup", name: { ru: "новый уровень", "pt-br": "subiu de nível" } },
  { id: "entity.experience_orb.pickup", name: { ru: "дзынь опыта", "pt-br": "plim de experiência" } },
  { id: "entity.item.pickup", name: { ru: "подобрать предмет", "pt-br": "pegar item" } },
  { id: "block.note_block.harp", name: { ru: "нота: арфа", "pt-br": "nota: harpa" } },
  { id: "block.note_block.bell", name: { ru: "нота: колокольчик", "pt-br": "nota: sino" } },
  { id: "block.note_block.pling", name: { ru: "нота: плинг", "pt-br": "nota: pling" } },
  { id: "block.bell.use", name: { ru: "колокол", "pt-br": "sino" } },
  { id: "ui.button.click", name: { ru: "щелчок", "pt-br": "clique" } },
  { id: "block.chest.open", name: { ru: "открыть сундук", "pt-br": "abrir baú" } },
  { id: "entity.firework_rocket.launch", name: { ru: "запуск фейерверка", "pt-br": "lançar fogos" } },
  { id: "entity.generic.explode", name: { ru: "взрыв", "pt-br": "explosão" } },
  { id: "entity.creeper.primed", name: { ru: "шипение крипера", "pt-br": "chiado do creeper" } },
  { id: "entity.lightning_bolt.thunder", name: { ru: "гром", "pt-br": "trovão" } },
  { id: "entity.enderman.teleport", name: { ru: "телепорт эндермена", "pt-br": "teleporte do enderman" } },
  { id: "block.anvil.land", name: { ru: "наковальня", "pt-br": "bigorna" } },
  { id: "entity.player.burp", name: { ru: "отрыжка", "pt-br": "arroto" } },
]);
