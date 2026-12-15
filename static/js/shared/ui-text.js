// Texts of the page interface (buttons, console messages), per language.
// An element with data-text="<key>" gets its text from here when the page starts
// (applyPageTexts); scripts take theirs with uiText(locale).<key> and fillIn().
// Pages are written in Russian in HTML, so a Russian page does not change on load.

/** @typedef {import("./locale.js").Locale} Locale */

export const UI_TEXT = Object.freeze({
  ru: {
    titleHome: "Atlantic School",
    titleBlocks: "McConstructor — Atlantic School",
    titleIde: "Atlantic School IDE",
    homeQuestion: "Где будем программировать?",
    blocksHint: "Учимся алгоритмическому мышлению с помощью блоков",
    ideHint: "Пиши программу на Python",
    run: "Старт",
    stop: "Стоп",
    logout: "Выйти",
    language: "Язык",
    loadingPython: "Загрузка Python…",
    pythonReady: "Python готов. Нажми «Старт» или Ctrl+Enter.",
    runUnavailable: "Запуск программ недоступен: обнови страницу или сообщи учителю.",
    pythonFailed: "Python не запустился: {error}",
    errorTitle: "Ошибка",
    editorFailed: "Редактор не загрузился: {error}",
    stopping: "Остановка…",
    stopped: "Программа остановлена.",
    pythonDetails: "Python: {error}",
    save: "Сохранить",
    saving: "Сохранение…",
    saved: "Сохранено",
    saveFailed: "Не сохранилось: {error}",
    newProject: "Новый проект",
    myProjects: "Мои проекты",
    projectName: "Название",
    noProjects: "Пока нет сохранённых проектов.",
    rename: "Переименовать",
    delete: "Удалить",
    cancel: "Отмена",
    close: "Закрыть",
    docs: "Документация",
    untitled: "Без названия",
    changed: "Есть изменения",
    notSaved: "Не сохранено",
    account: "Аккаунт",
    docsTitle: "Что умеет mc",
    docsLoading: "Загрузка…",
    docsFailed: "Документация не загрузилась: {error}",
    confirmDelete: "Удалить проект «{name}»? Вернуть его не получится.",
    confirmDiscard: "Эта программа не сохранена и пропадёт. Продолжить?",
    nameTaken: "Проект с таким названием уже есть.",
    tooManyProjects: "Слишком много проектов: удали какой-нибудь старый.",
    projectNotFound: "Проект не найден: может, его удалили.",
    projectChanged: "Проект уже сохранили в другой вкладке. Открой его заново в «Мои проекты».",
    newFile: "Новый файл",
    renameFile: "Переименовать файл",
    deleteFile: "Удалить файл",
    entryFile: "Главный файл: его нельзя удалить. «Старт» запускает тот файл, который открыт.",
    fileNamePlaceholder: "имя_файла",
    confirmDeleteFile: "Удалить файл «{name}»? Вернуть его не получится.",
    fileNameBad: "Имя файла: латинские буквы, цифры и _, не с цифры. Например, house.py",
    fileNameReserved: "Так называется модуль Python «{module}», он перестанет работать. Выбери другое имя.",
    fileExists: "Такой файл уже есть.",
    tooManyFiles: "В проекте может быть не больше {max} файлов.",
    entryFileFixed: "main.py нельзя переименовать или удалить.",
    projectBroken: "Проект не открылся: {error}",
    networkError: "Нет связи с сервером.",
    serverError: "Ошибка сервера (HTTP {status}).",
  },
  "pt-br": {
    titleHome: "Atlantic School",
    titleBlocks: "McConstructor — Atlantic School",
    titleIde: "Atlantic School IDE",
    homeQuestion: "Onde vamos programar?",
    blocksHint: "Aprendemos a pensar em algoritmos com blocos",
    ideHint: "Escreva o programa em Python",
    run: "Executar",
    stop: "Parar",
    logout: "Sair",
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
    save: "Salvar",
    saving: "Salvando…",
    saved: "Salvo",
    saveFailed: "Não foi salvo: {error}",
    newProject: "Novo projeto",
    myProjects: "Meus projetos",
    projectName: "Nome",
    noProjects: "Ainda não há projetos salvos.",
    rename: "Renomear",
    delete: "Excluir",
    cancel: "Cancelar",
    close: "Fechar",
    docs: "Documentação",
    untitled: "Sem nome",
    changed: "Há alterações",
    notSaved: "Não salvo",
    account: "Conta",
    docsTitle: "O que o mc sabe fazer",
    docsLoading: "Carregando…",
    docsFailed: "A documentação não carregou: {error}",
    confirmDelete: "Excluir o projeto «{name}»? Não dá para desfazer.",
    confirmDiscard: "Este programa não foi salvo e será perdido. Continuar?",
    nameTaken: "Já existe um projeto com esse nome.",
    tooManyProjects: "Projetos demais: exclua algum antigo.",
    projectNotFound: "Projeto não encontrado: talvez tenha sido excluído.",
    projectChanged: "O projeto já foi salvo em outra aba. Abra-o de novo em «Meus projetos».",
    newFile: "Novo arquivo",
    renameFile: "Renomear arquivo",
    deleteFile: "Excluir arquivo",
    entryFile: "Arquivo principal: não pode ser excluído. «Executar» roda o arquivo que está aberto.",
    fileNamePlaceholder: "nome_do_arquivo",
    confirmDeleteFile: "Excluir o arquivo «{name}»? Não será possível recuperá-lo.",
    fileNameBad: "Nome do arquivo: letras latinas, números e _, sem começar com número. Por exemplo, house.py",
    fileNameReserved: "Esse é o nome do módulo Python «{module}», que pararia de funcionar. Escolha outro nome.",
    fileExists: "Esse arquivo já existe.",
    tooManyFiles: "O projeto pode ter no máximo {max} arquivos.",
    entryFileFixed: "main.py não pode ser renomeado nem excluído.",
    projectBroken: "O projeto não abriu: {error}",
    networkError: "Sem conexão com o servidor.",
    serverError: "Erro do servidor (HTTP {status}).",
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
