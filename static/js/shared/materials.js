// Popular Minecraft blocks, for every list where the student picks a block type: the "block type"
// dropdown of McConstructor and, later, the block menu of the Python IDE. Add a block here only.
//
// `id` is what `place` and `fill` take and what `get_block` returns: the short id, without
// "minecraft:". Any other block can still be used by its id (the "block by id" block, or a string).

/**
 * @typedef {object} Material
 * @property {string} id Short Minecraft id, such as "oak_planks".
 * @property {Record<import("../constructor/i18n.js").Locale, string>} name What the student reads.
 */

/** @type {readonly Material[]} Most used first: the dropdown keeps this order. */
export const MATERIALS = Object.freeze([
  { id: "stone", name: { ru: "камень", "pt-br": "pedra" } },
  { id: "cobblestone", name: { ru: "булыжник", "pt-br": "pedregulho" } },
  { id: "dirt", name: { ru: "земля", "pt-br": "terra" } },
  { id: "grass_block", name: { ru: "блок травы", "pt-br": "bloco de grama" } },
  { id: "sand", name: { ru: "песок", "pt-br": "areia" } },
  { id: "gravel", name: { ru: "гравий", "pt-br": "cascalho" } },
  { id: "oak_planks", name: { ru: "дубовые доски", "pt-br": "tábuas de carvalho" } },
  { id: "oak_log", name: { ru: "дубовое бревно", "pt-br": "tronco de carvalho" } },
  { id: "oak_leaves", name: { ru: "дубовая листва", "pt-br": "folhas de carvalho" } },
  { id: "glass", name: { ru: "стекло", "pt-br": "vidro" } },
  { id: "bricks", name: { ru: "кирпичи", "pt-br": "tijolos" } },
  { id: "stone_bricks", name: { ru: "каменные кирпичи", "pt-br": "tijolos de pedra" } },
  { id: "sandstone", name: { ru: "песчаник", "pt-br": "arenito" } },
  { id: "white_wool", name: { ru: "белая шерсть", "pt-br": "lã branca" } },
  { id: "red_wool", name: { ru: "красная шерсть", "pt-br": "lã vermelha" } },
  { id: "yellow_wool", name: { ru: "жёлтая шерсть", "pt-br": "lã amarela" } },
  { id: "green_wool", name: { ru: "зелёная шерсть", "pt-br": "lã verde" } },
  { id: "blue_wool", name: { ru: "синяя шерсть", "pt-br": "lã azul" } },
  { id: "black_wool", name: { ru: "чёрная шерсть", "pt-br": "lã preta" } },
  { id: "obsidian", name: { ru: "обсидиан", "pt-br": "obsidiana" } },
  { id: "ice", name: { ru: "лёд", "pt-br": "gelo" } },
  { id: "snow_block", name: { ru: "снег", "pt-br": "bloco de neve" } },
  { id: "glowstone", name: { ru: "светокамень", "pt-br": "pedra luminosa" } },
  { id: "torch", name: { ru: "факел", "pt-br": "tocha" } },
  { id: "gold_block", name: { ru: "золотой блок", "pt-br": "bloco de ouro" } },
  { id: "iron_block", name: { ru: "железный блок", "pt-br": "bloco de ferro" } },
  { id: "diamond_block", name: { ru: "алмазный блок", "pt-br": "bloco de diamante" } },
  { id: "emerald_block", name: { ru: "изумрудный блок", "pt-br": "bloco de esmeralda" } },
  { id: "tnt", name: { ru: "динамит", "pt-br": "dinamite" } },
  { id: "water", name: { ru: "вода", "pt-br": "água" } },
  { id: "lava", name: { ru: "лава", "pt-br": "lava" } },
  { id: "air", name: { ru: "воздух (убрать блок)", "pt-br": "ar (remover bloco)" } },
]);
