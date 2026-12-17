// Every block of McConstructor: one line per block module (or per list of built-in blocks).
// The toolbox order comes from each block's `category` and `order`, not from the order here.
// The contract test fails when a module under blocks/ is missing from this list.

export { default as whenRun } from "./events/when-run.ts";
export { default as gameEvents } from "./events/game.ts";
export { default as wait } from "./events/wait.ts";
export { default as waitUntil } from "./events/wait-until.ts";

export { default as teleport } from "./player/teleport.ts";
export { default as whereAmI } from "./player/where-am-i.ts";
export { default as setTime } from "./player/set-time.ts";
export { default as timeOfDay } from "./player/time-of-day.ts";
export { default as resetTime } from "./player/reset-time.ts";
export { default as setWeather } from "./player/set-weather.ts";
export { default as resetWeather } from "./player/reset-weather.ts";
export { default as give } from "./player/give.ts";
export { default as clearInventory } from "./player/clear-inventory.ts";
export { default as removeItem } from "./player/remove-item.ts";
export { default as itemCount } from "./player/item-count.ts";
export { default as xpLevel } from "./player/xp-level.ts";
export { default as addXp } from "./player/add-xp.ts";
export { default as addEffect } from "./player/add-effect.ts";
export { default as effect } from "./player/effect.ts";
export { default as clearEffects } from "./player/clear-effects.ts";

export { default as place } from "./world/place.ts";
export { default as fill } from "./world/fill.ts";
export { default as getBlock } from "./world/get-block.ts";
export { default as dropItem } from "./world/drop-item.ts";
export { default as material } from "./world/material.ts";
export { default as materialId } from "./world/material-id.ts";
export { default as item } from "./world/item.ts";
export { default as itemId } from "./world/item-id.ts";
export { default as spawnParticle } from "./world/spawn-particle.ts";
export { default as particle } from "./world/particle.ts";
export { default as playSound } from "./world/play-sound.ts";
export { default as sound } from "./world/sound.ts";

export { default as entity } from "./entities/entity.ts";
export { default as spawnEntity } from "./entities/spawn-entity.ts";
export { default as entityMoveTo } from "./entities/entity-move-to.ts";
export { default as entityWalkTo } from "./entities/entity-walk-to.ts";
export { default as entityTeleport } from "./entities/entity-teleport.ts";
export { default as entityRemove } from "./entities/entity-remove.ts";
export { default as entityAlive } from "./entities/entity-alive.ts";

export { default as message } from "./other/message.ts";

export { default as logicBuiltins } from "./logic/builtins.ts";
export { default as logicEq } from "./logic/eq.ts";
export { default as logicNeq } from "./logic/neq.ts";
export { default as logicLt } from "./logic/lt.ts";
export { default as logicLte } from "./logic/lte.ts";
export { default as logicGt } from "./logic/gt.ts";
export { default as logicGte } from "./logic/gte.ts";
export { default as logicAnd } from "./logic/and.ts";
export { default as logicOr } from "./logic/or.ts";
export { default as loopBuiltins } from "./loops/builtins.ts";
export { default as forever } from "./loops/forever.ts";
export { default as repeatWhile } from "./loops/repeat-while.ts";
export { default as repeatUntil } from "./loops/repeat-until.ts";
export { default as mathBuiltins } from "./math/builtins.ts";
export { default as mathAdd } from "./math/add.ts";
export { default as mathSubtract } from "./math/subtract.ts";
export { default as mathMultiply } from "./math/multiply.ts";
export { default as mathDivide } from "./math/divide.ts";
export { default as mathPower } from "./math/power.ts";
export { default as mathAbs } from "./math/abs.ts";
export { default as mathSqrt } from "./math/sqrt.ts";
export { default as mathNegate } from "./math/negate.ts";
export { default as mathRound } from "./math/round.ts";
export { default as intDivide } from "./math/int-divide.ts";
export { default as variableBuiltins } from "./variables/builtins.ts";
export { default as entityGlow } from "./entities/entity-glow.ts";
export { default as entityFreeze } from "./entities/entity-freeze.ts";
export { default as entityName } from "./entities/entity-name.ts";
export { default as listEmpty } from "./lists/empty.ts";
export { default as listItem } from "./lists/item.ts";
export { default as listLength } from "./lists/length.ts";
export { default as listContains } from "./lists/contains.ts";
export { default as listAppend } from "./lists/append.ts";
export { default as listInsert } from "./lists/insert.ts";
export { default as listSet } from "./lists/set.ts";
export { default as listRemove } from "./lists/remove.ts";
export { default as listForEach } from "./lists/for-each.ts";
export { default as listMap } from "./lists/map.ts";
export { default as functionBuiltins } from "./functions/builtins.ts";
