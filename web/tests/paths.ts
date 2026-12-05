// Where the tests find files outside web/, such as pylib/.
import path from "node:path";

/** The repository root. */
export const ROOT = path.resolve(import.meta.dirname, "../..");
