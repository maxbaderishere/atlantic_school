// Every block of McConstructor: one line per block module (or per list of built-in blocks).
// The toolbox order comes from each block's `category` and `order`, not from the order here.
// The contract test fails when a module under blocks/ is missing from this list.

export { default as whenRun } from "./events/when-run.js";

export { default as place } from "./world/place.js";
export { default as fill } from "./world/fill.js";
export { default as getBlock } from "./world/get-block.js";
export { default as teleport } from "./world/teleport.js";
export { default as whereAmI } from "./world/where-am-i.js";
export { default as message } from "./world/message.js";
export { default as wait } from "./world/wait.js";
export { default as material } from "./world/material.js";
export { default as materialId } from "./world/material-id.js";

export { default as logicBuiltins } from "./logic/builtins.js";
export { default as loopBuiltins } from "./loops/builtins.js";
export { default as mathBuiltins } from "./math/builtins.js";
export { default as intDivide } from "./math/int-divide.js";
export { default as variableBuiltins } from "./variables/builtins.js";
