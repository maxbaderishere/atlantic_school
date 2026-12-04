// Names for the generated API types (schema.ts), so the code does not spell the paths into the schema.
import type { components } from "./schema.ts";

type Schemas = components["schemas"];

/** Every code an error answer may carry in `data.code` (app/schemas/errors.py). */
export type ErrorCode = NonNullable<Schemas["ErrorData"]["code"]>;
/** The body of every 4xx and 5xx answer. */
export type ErrorResult = Schemas["ErrorResult"];
