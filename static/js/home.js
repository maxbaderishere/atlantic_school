// The page that leads to McConstructor or to the Python IDE: its texts and the language switcher.

import { readLocale } from "./shared/locale.js";
import { mountLocaleSwitcher } from "./shared/locale-switcher.js";
import { applyPageTexts } from "./shared/ui-text.js";

const locale = readLocale();
applyPageTexts(document, locale);
mountLocaleSwitcher(document.getElementById("locale"), locale);
