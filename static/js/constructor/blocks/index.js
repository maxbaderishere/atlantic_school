// Every block of McConstructor: one line per block module (or per list of built-in blocks).
// The toolbox order comes from each block's `category` and `order`, not from the order here.
// The contract test fails when a module under blocks/ is missing from this list.

export { default as whenRun } from "./events/when-run.js";
export { default as wait } from "./events/wait.js";
export { default as waitUntil } from "./events/wait-until.js";

export { default as teleport } from "./player/teleport.js";
export { default as whereAmI } from "./player/where-am-i.js";
export { default as setTime } from "./player/set-time.js";
export { default as timeOfDay } from "./player/time-of-day.js";
export { default as resetTime } from "./player/reset-time.js";
export { default as setWeather } from "./player/set-weather.js";
export { default as resetWeather } from "./player/reset-weather.js";
export { default as give } from "./player/give.js";
export { default as clearInventory } from "./player/clear-inventory.js";
export { default as removeItem } from "./player/remove-item.js";
export { default as itemCount } from "./player/item-count.js";
export { default as xpLevel } from "./player/xp-level.js";
export { default as addXp } from "./player/add-xp.js";
export { default as addEffect } from "./player/add-effect.js";
export { default as effect } from "./player/effect.js";
export { default as clearEffects } from "./player/clear-effects.js";

export { default as place } from "./world/place.js";
export { default as fill } from "./world/fill.js";
export { default as getBlock } from "./world/get-block.js";
export { default as dropItem } from "./world/drop-item.js";
export { default as material } from "./world/material.js";
export { default as materialId } from "./world/material-id.js";
export { default as item } from "./world/item.js";
export { default as itemId } from "./world/item-id.js";
export { default as spawnParticle } from "./world/spawn-particle.js";
export { default as particle } from "./world/particle.js";
export { default as playSound } from "./world/play-sound.js";
export { default as sound } from "./world/sound.js";

export { default as entity } from "./entities/entity.js";
export { default as spawnEntity } from "./entities/spawn-entity.js";
export { default as entityMoveTo } from "./entities/entity-move-to.js";
export { default as entityWalkTo } from "./entities/entity-walk-to.js";
export { default as entityTeleport } from "./entities/entity-teleport.js";
export { default as entityRemove } from "./entities/entity-remove.js";
export { default as entityAlive } from "./entities/entity-alive.js";

export { default as message } from "./other/message.js";

export { default as logicBuiltins } from "./logic/builtins.js";
export { default as logicEq } from "./logic/eq.js";
export { default as logicNeq } from "./logic/neq.js";
export { default as logicLt } from "./logic/lt.js";
export { default as logicLte } from "./logic/lte.js";
export { default as logicGt } from "./logic/gt.js";
export { default as logicGte } from "./logic/gte.js";
export { default as logicAnd } from "./logic/and.js";
export { default as logicOr } from "./logic/or.js";
export { default as loopBuiltins } from "./loops/builtins.js";
export { default as forever } from "./loops/forever.js";
export { default as repeatWhile } from "./loops/repeat-while.js";
export { default as repeatUntil } from "./loops/repeat-until.js";
export { default as mathBuiltins } from "./math/builtins.js";
export { default as mathAdd } from "./math/add.js";
export { default as mathSubtract } from "./math/subtract.js";
export { default as mathMultiply } from "./math/multiply.js";
export { default as mathDivide } from "./math/divide.js";
export { default as mathPower } from "./math/power.js";
export { default as mathAbs } from "./math/abs.js";
export { default as mathSqrt } from "./math/sqrt.js";
export { default as mathNegate } from "./math/negate.js";
export { default as mathRound } from "./math/round.js";
export { default as intDivide } from "./math/int-divide.js";
export { default as variableBuiltins } from "./variables/builtins.js";
export { default as entityGlow } from "./entities/entity-glow.js";
export { default as entityFreeze } from "./entities/entity-freeze.js";
export { default as entityName } from "./entities/entity-name.js";
export { default as listBuiltins } from "./lists/builtins.js";
export { default as listItem } from "./lists/item.js";
export { default as listLength } from "./lists/length.js";
export { default as listContains } from "./lists/contains.js";
export { default as listAppend } from "./lists/append.js";
export { default as listInsert } from "./lists/insert.js";
export { default as listSet } from "./lists/set.js";
export { default as listRemove } from "./lists/remove.js";
export { default as listForEach } from "./lists/for-each.js";
export { default as listMap } from "./lists/map.js";
