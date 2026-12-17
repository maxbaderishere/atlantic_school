// Blockly of the McConstructor page, from npm: the core with Blockly's blocks, the Python generator
// and Blockly's own texts in every language. Imported only by the blocks page, so Blockly stays in
// the lazy chunk of /blocks. Was blockly-loader.js (scripts from the CDN).
import * as Blockly from "blockly";
import * as ptBrMessages from "blockly/msg/pt-br";
import * as ruMessages from "blockly/msg/ru";
import { Order, pythonGenerator } from "blockly/python";

import { installBlocks } from "../../core/constructor/registry.ts";
import type { BlocklyKit } from "../../core/constructor/registry.ts";
import type { Locale } from "../../core/shared/locale.ts";

/** A message module is the messages themselves or has them as `default`, depending on the bundler. */
function messagesOf(module: unknown): Record<string, string> {
  const wrapped = module as { default?: Record<string, string> };
  return wrapped.default ?? (module as Record<string, string>);
}

export const KIT: BlocklyKit = { Blockly, generator: pythonGenerator, Order };

export const BLOCKLY_MESSAGES: Record<Locale, Record<string, string>> = {
  // RENAME_VARIABLE_TITLE: Blockly's own is half a sentence ("Rename all ... to:"), here it is a dialog's title
  ru: { ...messagesOf(ruMessages), RENAME_VARIABLE_TITLE: "Новое имя переменной '%1'" },
  "pt-br": { ...messagesOf(ptBrMessages), RENAME_VARIABLE_TITLE: "Novo nome da variável '%1'" },
};

/** Blockly's texts in the language, then the blocks of McConstructor in it (installBlocks: once, then localizeBlocks). */
export function applyLocale(kit: BlocklyKit, locale: Locale): void {
  kit.Blockly.setLocale(BLOCKLY_MESSAGES[locale]);
  installBlocks(kit, locale);
}
