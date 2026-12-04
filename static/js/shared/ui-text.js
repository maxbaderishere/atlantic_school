// Texts of the page interface (buttons, console messages), per language.
// An element with data-text="<key>" gets its text from here when the page starts
// (applyPageTexts); scripts take theirs with uiText(locale).<key> and fillIn().
// Pages are written in Russian in HTML, so a Russian page does not change on load.

/** @typedef {import("./locale.js").Locale} Locale */

export const UI_TEXT = Object.freeze({
  ru: {
    titleHome: "Coding School",
    titleBlocks: "McConstructor — Coding School",
    titleIde: "Coding School IDE",
    homeQuestion: "Где будем программировать?",
    blocksHint: "Собирай программу из блоков, как в Scratch",
    ideHint: "Пиши программу на Python",
    run: "Запустить",
    stop: "Стоп",
    logout: "Выйти",
    showCode: "Python",
    language: "Язык",
    loadingPython: "Загрузка Python…",
    pythonReady: "Python готов. Нажми «Запустить» или Ctrl+Enter.",
    runUnavailable: "Запуск программ недоступен: обнови страницу или сообщи учителю.",
    pythonFailed: "Python не запустился: {error}",
    errorTitle: "Ошибка",
    editorFailed: "Редактор не загрузился: {error}",
    stopping: "Остановка…",
    stopped: "Программа остановлена.",
    pythonDetails: "Python: {error}",
    emptyProgram: "# Пока пусто: прицепи блоки под «когда нажали «Запустить»»",
  },
  "pt-br": {
    titleHome: "Coding School",
    titleBlocks: "McConstructor — Coding School",
    titleIde: "Coding School IDE",
    homeQuestion: "Onde vamos programar?",
    blocksHint: "Monte o programa com blocos, como no Scratch",
    ideHint: "Escreva o programa em Python",
    run: "Executar",
    stop: "Parar",
    logout: "Sair",
    showCode: "Python",
    language: "Idioma",
    loadingPython: "Carregando o Python…",
    pythonReady: "Python pronto. Clique em «Executar» ou Ctrl+Enter.",
    runUnavailable: "Não dá para executar programas: recarregue a página ou avise o professor.",
    pythonFailed: "O Python não iniciou: {error}",
    errorTitle: "Erro",
    editorFailed: "O editor não carregou: {error}",
    stopping: "Parando…",
    stopped: "Programa parado.",
    pythonDetails: "Python: {error}",
    emptyProgram: "# Vazio por enquanto: encaixe blocos embaixo de «quando clicar em «Executar»»",
  },
});

/**
 * @param {Locale} locale
 * @returns {Readonly<Record<string, string>>}
 */
export function uiText(locale) {
  return UI_TEXT[locale];
}

/**
 * Puts values into a text: fillIn("Hi, {name}", { name: "Max" }) -> "Hi, Max".
 * An unknown {key} stays as it is.
 * @param {string} template
 * @param {Record<string, unknown>} values
 * @returns {string}
 */
export function fillIn(template, values) {
  return template.replace(/\{(\w+)\}/g, (match, key) => (values[key] ?? match).toString());
}

/**
 * Translates the page: text of every [data-text] element, aria-label of every [data-label]
 * element, and <html lang>.
 * @param {Document} document
 * @param {Locale} locale
 */
export function applyPageTexts(document, locale) {
  const texts = uiText(locale);
  document.documentElement.lang = locale;
  for (const element of document.querySelectorAll("[data-text]")) {
    element.textContent = texts[element.dataset.text] ?? element.textContent;
  }
  for (const element of document.querySelectorAll("[data-label]")) {
    element.setAttribute("aria-label", texts[element.dataset.label] ?? "");
  }
}
