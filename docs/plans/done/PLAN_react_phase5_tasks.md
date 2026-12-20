# Фаза 5 по заданиям: Python IDE на `/next/ide`

Общий план — `docs/PLAN_react_migration.md`, фаза 5. Одно задание = один коммит. Задания одной группы идут по порядку номеров, если в «Зависит от» не сказано иначе. План составлен на коммите `a65fd58`.

**Образец — фаза 6** (`docs/PLAN_react_phase6_tasks.md`): там уже сделаны ленивый маршрут редактора под `RequireSession`, разбиение сборки, `EditorPage.dispose`. Python IDE повторяет это по образцу `/blocks`:
- логика страницы без React — как `features/blocks/blocks-editor.ts`;
- настоящий импорт тяжёлой библиотеки только в одном модуле — как `features/blocks/blockly-kit.ts`;
- страница — как `features/blocks/BlocksPage.tsx`: общий `Ide`, внутри свой холст.

**Что получится.** На `/next/ide` (после входа) работает Python IDE:
- рамка — общий `Ide` (`features/ide/Ide.tsx`): «Старт»/«Стоп», «Очистить плот», проект, консоль снизу, карточка загрузки;
- внутри — Monaco из npm: своя модель на каждый файл (у каждого файла своя история отмены), воркер Monaco собирает Vite, Monaco — в отдельном чанке;
- вкладки файлов: новый файл, переименовать, удалить; имена проверяются по правилам `GET /api/projects/python-rules`;
- подсказки (статический слой + Jedi) и подчёркивание ошибок до запуска на языковом воркере;
- панель «Документация» — справочник `mc` из манифеста;
- запуск открытого файла, вывод и трейсбек в консоли;
- проекты Python сохраняются и открываются через готовые `ProjectPanel` и `core/shared/project-session.ts`;
- язык меняется без перезагрузки: подсказки, подчёркивания, документация и тексты переключаются, файлы остаются.

Карточка Python IDE на главной `/next/` ведёт сюда.

## Что уже есть (проверено на `a65fd58`)

- **Ядро (фаза 3), `web/src/core/`:**
  - `ide/`: `completion.ts` (`useMcApi`, `suggest`, `staticKnows`…), `hints.ts` (`registerHints(monacoApi, { locale, sources, jedi })` → `{ dispose() }`; язык задаётся один раз при регистрации), `diagnostics.ts` (`watchMistakes(monaco, editor, { jedi, locale, delay })` → `{ dispose() }`, `MARKER_OWNER = "mcide-check"`, `explain`, `toMarker`), `jedi-hints.ts`, `lang-client.ts` (`startLangClient()` → `LangClient`: `isReady`, `whenReady`, `setFiles`, `ask`, `dispose`), `mc-api.ts` (`loadMcApi`, `McApi`, `NO_MC_API`), `mc-docs.ts` (`MC_DOCS`, `MC_MODULE_DOCS`);
  - **нет** `ide/reference.ts`: справочник для панели «Документация» (`static/js/ide/reference.js`, коммит `6914b86`) появился после фазы 3 и не перенесён — его переносит A1;
  - `python-project.ts`: `PYTHON_FORMAT`, `toPythonProject`, `readPythonProject`, `PythonRules`, `FALLBACK_RULES`, `loadPythonRules(fetchFn?)` (ручка без входа; при ошибке — `FALLBACK_RULES`), `checkFileName(typed, existing, rules, renaming)` → `FileNameCheck`;
  - `protocol.ts`: `ENTRY_FILE = "main.py"`, `ErrorDetails`; `worker/lang-worker.ts`, `runner.ts`.
  - `hints.ts` и `diagnostics.ts` типизированы через `import type * as monaco from "monaco-editor"` (модуль со всеми языками). Тесты `web/tests/core/ide/*.test.ts` подменяют Monaco своими объектами (`fakeMonaco as unknown as typeof monaco`); `mc-api-fixture.ts` строит манифест из `pylib/atlantic_school` (нужен `python` в PATH) и сразу вызывает `useMcApi(MC_API)`.
- **Общий IDE (фазы 4, 6 и уроки):** `features/ide/Ide.tsx` (`IdeProps`: `page`, `titleKey`, `hasConsole`, `children`, `aside`, `runner`, `createApi`, …), `use-ide-session.ts` (`EditorPage`: `load({ onRun })`, `getFiles`, `getEntry?`, `onRunStart?`, `explainError?`, `project?`, `dispose?`), `run-session.ts` (`RunnerLike`).
- **Страница блоков (фаза 6):** `features/blocks/{BlocksPage.tsx, blocks-editor.ts, blockly-kit.ts}`; маршрут `/blocks` — `lazy` в `src/routes.tsx`; группы чанков `react`, `astryx`, `blockly` и `chunkSizeWarningLimit: 1200` в `web/vite.config.ts`.
- **Главная:** карточка Python IDE — `href={serverPage("/ide")}` (старая страница сервера); тесты `web/tests/features/home/HomePage.test.tsx` проверяют полный URL `${location.origin}/ide` (тест 1 и тест «the Python IDE card is a full URL…»).
- **Тексты интерфейса** уже есть в `web/src/core/shared/ui-text.ts` (ru, pt-br): `titleIde`, `docs`, `docsTitle`, `docsLoading`, `docsFailed`, `close`, `newFile`, `renameFile`, `deleteFile`, `entryFile`, `fileNamePlaceholder`, `confirmDeleteFile`, `fileNameBad`, `fileNameReserved`, `fileExists`, `tooManyFiles`, `entryFileFixed`. **Новых ключей фаза 5 не добавляет.**
- **Обвязка тестов:** `web/tests/render.tsx` (`renderRoutes`, `testSession()` — `user-1`, ник `Steve`; чистит `localStorage`), `web/tests/features/ide/fake-runner.ts` (`fakeRunner`), `web/tests/components/fake-projects.ts` (`fakeApi`). Образцы страничных тестов — `web/tests/features/blocks/BlocksPage.test.tsx`, `web/tests/features/ide/Ide.test.tsx`.
- **`monaco-editor` 0.58.0** — в `devDependencies` `web/package.json` (фаза 3 брала только типы). ESM-раскладка 0.58 (проверено в `node_modules`): `exports` `"./*.js": "./esm/vs/*.js"`, поэтому:
  - `monaco-editor/editor/editor.api.js` — API без языков и без возможностей редактора;
  - `monaco-editor/features/register.all.js` — все возможности редактора (подсказки, наведение, подсказка аргументов, поиск, сворачивание…);
  - `monaco-editor/languages/definitions/python/register.js` — подсветка Python;
  - `monaco-editor/editor/editor.worker.js` — воркер редактора (для Python другие воркеры не нужны).
- **Старая страница** — образец поведения: `static/ide.html`, `static/js/main.js`, `static/js/editor.js`, `static/js/ide/docs-panel.js`, `static/js/ide/reference.js`. **У старой Python IDE нет объяснения ошибок и перехода к строке**: `main.js` не даёт `explainError`, ошибка — трейсбек в консоли (см. группу E и вопросы).
- **Параллельная работа:** по `docs/PLAN_lessons_tasks.md` идут группы C–F уроков. Они меняют `features/ide/Ide.tsx`, `IdeHeader.tsx`, `use-ide-session.ts`, `ui-text.ts`, возможно `vite.config.ts`. Фаза 5 эти файлы не трогает (кроме `vite.config.ts` в A2 и B2).

## Решения

Предложены planner; Максим подтвердил 2026-12-10. Ответы на вопросы: объяснение ошибки + переход к строке `main.py` (группа E); `loadPythonRules()` без TanStack Query; тема редактора — тёмная; JetBrains Mono из npm; код в `features/python/`; кнопки файлов — для открытого файла; «Документация» — слева от редактора.

| Вопрос | Решение |
|---|---|
| Где код страницы | `web/src/features/python/` (как `features/blocks/`): `PythonPage.tsx`, `python-editor.ts`, `monaco-kit.ts`, `FileTabs.tsx`, `DocsPanel.tsx`. В целевой структуре плана было `features/ide/IdePage`, но `features/ide/` теперь — общий IDE обеих страниц |
| Monaco | Из npm (`monaco-editor` переезжает в `dependencies`). Только API + все возможности редактора + Python: `editor.api.js`, `features/register.all.js`, `languages/definitions/python/register.js`; остальные языки и их воркеры не попадают в сборку. Воркер редактора — `import EditorWorker from "monaco-editor/editor/editor.worker.js?worker"`, `self.MonacoEnvironment = { getWorker: () => new EditorWorker() }`. Настоящий импорт Monaco — только в `features/python/monaco-kit.ts`; `python-editor.ts` грузит его через `import()` |
| Тип Monaco | `typeof import("monaco-editor/editor/editor.api.js")` (тип `Monaco` из `monaco-kit.ts`). `hints.ts` и `diagnostics.ts` переходят на тот же модуль типов (A2): у `typeof import("monaco-editor")` ещё `lsp`, `css`, `json`…, и `editor.api` ему не присваивается |
| Сборка | Группа чанков `monaco` (`/node_modules[\\/]monaco-editor[\\/]/`). Если чанк `monaco` больше 1200 kB, `chunkSizeWarningLimit` поднимается до его размера, округлённого вверх до 100 kB, с комментарием (B2) |
| Тема редактора | Тема `school` из `static/js/editor.js` 1-в-1 (тёмная, литералы цветов — Monaco не понимает `var()`). Светлую тему не добавляем (Максим 2026-12-10: оставить тёмную) |
| Шрифт редактора | JetBrains Mono из npm (Максим 2026-12-10): `@fontsource-variable/jetbrains-mono` в `dependencies`, импорт в `monaco-kit.ts` (A2), шрифт попадает в чанк `/ide`, не с CDN (COEP). `fontFamily` редактора — `'"JetBrains Mono Variable", ui-monospace, Consolas, "Cascadia Mono", monospace'` (константа `EDITOR_FONT` из `monaco-kit.ts`). Размер, высота строки и прочие опции — как в `editor.js` |
| Правила имён файлов | `loadPythonRules()` из ядра, один раз при создании редактора, как в старом `main.js`. TanStack Query из плана не ставим: его нет в `web/package.json`, а запрос один и без входа (вопрос 2) |
| Вкладки файлов | `TabList role="tablist"` + `Tab` на файл (кнопки внутри `Tab` нельзя: `Tab` сам кнопка). «Новый файл», «Переименовать файл», «Удалить файл» — `IconButton` в той же строке; переименовать и удалить действуют на **открытый** файл и не показываются, пока открыт `main.py` (в старом — кнопки на каждой вкладке, кроме `main.py`). Имя набирается в `TextInput` на месте кнопок: Enter — применить, Escape — отменить, ошибка — `status` поля. Подсказка `entryFile` на вкладке `main.py` не переносится: у `Tab` нет подсказки |
| Панель «Документация» | Слева от столбца «вкладки + редактор», внутри холста `Ide` (не `aside`: его занимает урок). Открывает `IconButton` «Документация» в строке вкладок; панель помнит, открыта ли (`localStorage` `mcide.docsOpen`, как в старом). Манифест грузится при первом открытии, при ошибке — снова при следующем. Модули и функции — `Collapsible`, закрытые по умолчанию |
| Смена языка | Редактор не пересоздаётся. `setLocale`: снять подсказки и наблюдатель ошибок и зарегистрировать заново на новом языке; файлы, модели, курсор и история отмены остаются. Панель и вкладки — React, переключаются сами |
| Ошибки запуска | Как в старой странице: трейсбек в консоли, `explainError` нет. Объяснение и переход к строке `main.py` — группа E (Максим 2026-12-10); переход в другие файлы — не сейчас |
| Ширина панели «Документация» | `LayoutPanel width="min(360px, 40vw)"` (F1, 2026-12-11): в узком окне панель не шире 40%, как `min(380px, 40vw)` в старом `static/css/ide.css`. Исключение из «без сырых значений»: токена ширины боковой панели нет, `LayoutPanel` принимает CSS-значение |
| Контейнер Monaco | `<main ref={…} style={{ height: "100%" }} />`, как у Blockly (исключение из «без `<div>`»: Monaco нужен DOM-элемент) |
| Маршрут | `/ide` под `RequireSession`, `React.lazy` + `Suspense fallback={null}`, рядом с `/blocks` |

## Правила (читать перед каждым заданием)

1. **Поведение — 1-в-1 со старой страницей `/ide`, вид — новый.** Образцы: `static/js/editor.js`, `main.js`, `ide/docs-panel.js`, `ide/reference.js`, `static/ide.html`. Исключения — только из таблицы «Решения» и из заданий.
2. **Где что лежит.**
   - `web/src/core/**` — без React и без настоящего импорта Monaco (только `import type`). Меняется только там, где сказано в задании (A1, A2).
   - Настоящий импорт `monaco-editor` во время выполнения — **только** в `web/src/features/python/monaco-kit.ts`. `python-editor.ts` берёт его через `import("./monaco-kit.ts")`, остальные — `import type`.
   - Тесты — в `web/tests/` по тому же пути, что код в `web/src/`.
3. **Astryx** (блок в `CLAUDE.md`; CLI — `cd web && npx @astryxdesign/cli@0.7.21 <команда>`):
   - перед первым использованием компонента — `component <Name>` (здесь: `TabList`, `Tab`, `IconButton`, `Icon`, `TextInput`, `Collapsible`, `Code`, `Badge`, `Text`, `Heading`, `Stack`, `StackItem`, `VStack`, `HStack`) и `docs layout` перед раскладкой холста;
   - никаких `<div>`/`<span>`, своих `.css`, hex и px в компонентах React. Исключения фазы — только из «Решений»: `<main ref>` для Monaco, литералы темы Monaco в `python-editor.ts`;
   - иконки — `@heroicons/react/24/outline` через `Icon`, как в `components/ProjectsDialog.tsx`.
4. **Что не трогать:**
   - `static/`, `tests/js/`, `app/`, `pylib/`, `plugin/`, корневой `package.json`, `web/src/api/*` (API не меняется, `npm run gen` не нужен);
   - `web/src/features/ide/*`, `web/src/core/shared/ui-text.ts`, `web/src/features/lessons/*`, `web/src/core/lessons/*` — там идёт работа по урокам. Если заданию без них не обойтись — остановись (правило 7);
   - чужие незакоммиченные файлы в рабочей копии (сейчас `web/tests/core/constructor/run-functions.test.ts`, `web/tests/features/lessons/lesson-panel.test.tsx`) — не добавлять в индекс, не править, не откатывать.
5. **Сначала тесты** (`docs/orchestration.md`). Сценарии страницы — группа C (`haiku`, `it.fails(...)`), логика — группа D, она снимает `.fails` только с тестов из своего «Сделать» и не меняет их ожиданий. Группы A и B — перенос модулей и обвязка: модуля ещё нет, тест не может его импортировать, поэтому тесты идут вместе с кодом, как B1 фазы 6.
6. **Задания `haiku`** (группа C):
   - добавить один `it.fails("<имя>", async () => { … })` в конец `describe("PythonPage")` в `web/tests/features/python/PythonPage.test.tsx` (C15 — в `HomePage.test.tsx`); обвязку (`setup`, помощники, фейки) не менять; недостающие имена — дописать в импорты, лишних не оставлять (иначе упадёт `npm run lint`);
   - **проверка причины падения:** временно `it` вместо `it.fails`, запустить один тест, убедиться, что он падает на **ожидании из задания** (не найден элемент, неверное значение), а не на опечатке, импорте или типе. Вернуть `it.fails`, запустить снова — зелёный. Строку причины — в отчёт;
   - запуск одного теста: `cd web && npm test -- tests/features/python/PythonPage.test.tsx -t "<имя теста>" --reporter=verbose`.
7. **Не получается** (API Monaco или Astryx не такой, как в задании; в jsdom падает то, что задание считает рабочим; поведение не выражается без смены логики) — остановись, ничего не коммить, опиши в отчёте, что и где.
8. **Нашёл баг** в старом поведении — перенеси как есть и допиши строку в `docs/bugs-found.md` (формат таблицы там). Тогда этот файл входит в коммит.
9. **Зависимости:** новых npm-пакетов нет. A2 только переносит `monaco-editor` из `devDependencies` в `dependencies`.
10. **Проверка перед коммитом** («общая проверка», всё зелёное, иначе не коммитить):
    ```sh
    cd web && npm run typecheck && npm run lint && npm run format:check && npm test && npm run build
    ```
    Упал `format:check` — `npm run format` и проверить снова (форматировать только свои файлы: `npx prettier --write <пути>`). Тест упал по таймауту — перезапустить один раз только этот файл; снова — блокер.
11. **Коммит.** `git add` только путей задания (никогда `-A` или `.`), затем `git commit -m "..." -- <пути>`. Сообщение на английском, в конце пустая строка и `Co-Authored-By:` модели исполнителя (`docs/orchestration.md`).
12. **Отчёт:** что сделано, sha, причина падения теста (для `haiku`), записи в `bugs-found.md`, вопросы.

## Что откуда

| Старое | Новое (`web/src/`) | Задание |
|---|---|---|
| `static/js/ide/reference.js` | `core/ide/reference.ts` | A1 |
| `editor.js` `loadMonaco` (CDN, AMD) | `features/python/monaco-kit.ts` (npm, ESM, воркер через Vite), группа чанков `monaco` | A2, B2 |
| `editor.js`: модели, редактор, тема, Ctrl+Enter, `getFiles`, `getOpenFile`, `openFiles`, `resetFiles`, `onFilesChange`; `main.js`: `ProjectAdapter` | `features/python/python-editor.ts` (`createPythonEditor`) | B1 |
| `ide.html` + `main.js` | `features/python/PythonPage.tsx`, маршрут `/ide` в `routes.tsx` | B2 |
| `editor.js` `renderTabs`, `fileTab` | `features/python/FileTabs.tsx` (вкладки) | B2 |
| `editor.js` `commitName`, `renameFile`, `deleteFile`, `nameField` | `python-editor.ts` (`addFile`, `renameFile`, `deleteFile`) + `FileTabs.tsx` | D1 |
| `ide/docs-panel.js` | `features/python/DocsPanel.tsx` | D2 |
| `editor.js` `registerHints`, `watchMistakes` (язык — до перезагрузки) | `python-editor.ts` + `setLocale` | D3 |
| карточка главной → старая `/ide` | `href="/ide"` (путь роутера) | D4 |

**Не в фазе 5:** уроки в Python IDE (их нет, план уроков — блоки); удаление `static/` — фаза 7; объяснение ошибок Python и переход к строке — группа E по решению Максима.

---

## Группа A. Основа

A1, A2, A3 не зависят друг от друга, файлы не пересекаются: можно параллельно.

### A1. Справочник `mc` в ядре: `reference.ts` ✅
- **Исполнитель:** sonnet
- **Зависит от:** —
- **Файлы:** `web/src/core/ide/reference.ts` (новый), `web/tests/core/ide/reference.test.ts` (новый)
- **Сделать:**
  1. Перенести `static/js/ide/reference.js` 1-в-1. JSDoc-типы → TS: `export interface RefMember`, `RefEntry`, `RefSection` (поля и комментарии из `@typedef`), `export function mcReference(api: McApi, locale: Locale): RefSection[]`. `callLabel` — внутренняя функция. Импорты: `MC_DOCS`, `MC_MODULE_DOCS` из `./mc-docs.ts`, `import type { McApi, McParam } from "./mc-api.ts"`, `import type { Locale } from "../shared/locale.ts"`. Шапку файла — как в старом, `mc-api.js`/`docs-panel.js` → `mc-api.ts`/`features/python/DocsPanel.tsx`.
  2. Перенести `tests/js/ide/reference.test.js` → `reference.test.ts`: те же 5 тестов с теми же `assert` (стиль файлов рядом: `import assert from "node:assert/strict"`, `import { test } from "vitest"`). `MC_API` — из `./mc-api-fixture.ts`, `MC_DOCS`/`MC_MODULE_DOCS` — из `../../../src/core/ide/mc-docs.ts`, `LOCALES` — из `../../../src/core/shared/locale.ts`.
- **Готово, когда:** 5 тестов прошли, число `assert` в каждом совпадает со старым файлом; общая проверка зелёная.
- **Проверка:** общая + `cd web && npm test -- tests/core/ide/reference.test.ts --reporter=verbose`
- **Коммит:** `Port the reference of mc for the Documentation panel to web/src/core`

### A2. Monaco из npm: `monaco-kit.ts`, воркер через Vite, чанк `monaco` ✅
- **Исполнитель:** sonnet
- **Зависит от:** —
- **Файлы:** `web/src/features/python/monaco-kit.ts` (новый), `web/vite.config.ts`, `web/package.json`, `web/package-lock.json`, `web/src/core/ide/hints.ts`, `web/src/core/ide/diagnostics.ts`
- **Сделать:**
  1. `web/package.json`: `monaco-editor` (`^0.58.0`) — из `devDependencies` в `dependencies`; `cd web && npm install` обновит `package-lock.json` (версия в `node_modules` не меняется).
  2. `monaco-kit.ts`:
     ```ts
     // Monaco of the Python IDE, from npm: the editor's API, all of its features (hints, hover,
     // signature help, find…) and Python's colouring; no other language and no other worker. Its
     // one worker comes from Vite (?worker): a file of our own origin, so COEP lets it run. Imported
     // only by python-editor.ts through import(), so Monaco stays in the lazy chunk of /ide. Was
     // loadMonaco() in static/js/editor.js (the AMD build from the CDN).
     import * as monaco from "monaco-editor/editor/editor.api.js";
     import "monaco-editor/features/register.all.js";
     import "monaco-editor/languages/definitions/python/register.js";
     import EditorWorker from "monaco-editor/editor/editor.worker.js?worker";

     /** The type of the Monaco the IDE uses: the API module, without the other languages. */
     export type Monaco = typeof monaco;

     self.MonacoEnvironment = { getWorker: () => new EditorWorker() };

     export const MONACO: Monaco = monaco;
     ```
     Плюс шрифт (Максим 2026-12-10): `cd web && npm install @fontsource-variable/jetbrains-mono` (в `dependencies`), в `monaco-kit.ts` — `import "@fontsource-variable/jetbrains-mono";` и
     `export const EDITOR_FONT = '"JetBrains Mono Variable", ui-monospace, Consolas, "Cascadia Mono", monospace';` с комментарием (шрифт из npm, не с CDN: COEP; только в чанке `/ide`).
     Если TypeScript не находит какой-то из модулей или `MonacoEnvironment` не принимает такой объект — остановиться (правило 7) и показать ошибку.
  3. `hints.ts`, `diagnostics.ts`: только типы. `import type * as monaco from "monaco-editor"` → `import type * as monaco from "monaco-editor/editor/editor.api.js"`; в `diagnostics.ts` параметр `monaco: typeof import("monaco-editor")` → `typeof import("monaco-editor/editor/editor.api.js")`. Логику не трогать. Тесты `web/tests/core/ide/*` не менять: их подмены приводятся к полному типу `monaco-editor`, а он присваивается более узкому.
  4. `vite.config.ts`, в `codeSplitting.groups` после `blockly`: `{ name: "monaco", test: /node_modules[\\/]monaco-editor[\\/]/ }`. В комментарии над `chunkSizeWarningLimit` дописать: «Monaco is only in the chunk of the lazy /ide route.» Лимит не трогать: Monaco попадёт в сборку только с маршрутом (B2).
- **Готово, когда:** общая проверка зелёная; `monaco-editor` в `dependencies`; `web/src/core/ide/*` отличаются от прежних только строками типов.
- **Проверка:** общая + `git diff --stat` (только файлы задания)
- **Коммит:** `Load Monaco from npm with its worker built by Vite`

### A3. Обвязка тестов: поддельные Monaco и Jedi ✅
- **Исполнитель:** sonnet
- **Зависит от:** —
- **Файлы:** `web/tests/features/python/fake-monaco.ts` (новый), `web/tests/features/python/fake-monaco.test.ts` (новый)
- **Сделать:** настоящий Monaco в jsdom не проверяем: страница и её тесты получают подделку через параметр (`loadMonaco`, B1). Подделка должна быть достаточной для `python-editor.ts` и для настоящих `registerHints` и `watchMistakes`.
  1. `fake-monaco.ts`, шапка: зачем (Monaco не работает в jsdom; страница берёт Monaco параметром), что умеет.
     ```ts
     export interface FakeModel {
       uri: { path: string };        // "/main.py": Uri.file(name)
       language: string;
       getValue(): string;
       setValue(text: string): void; // fires onDidChangeContent
       onDidChangeContent(listener: () => void): { dispose(): void };
       getWordUntilPosition(position: { lineNumber: number; column: number }): { word: string; startColumn: number; endColumn: number };
       getWordAtPosition(position: { lineNumber: number; column: number }): { word: string; startColumn: number; endColumn: number } | null;
       getValueInRange(range: { startLineNumber: number; startColumn: number; endLineNumber: number; endColumn: number }): string;
       isDisposed(): boolean;
       dispose(): void;
     }
     export interface FakeEditor {
       container: HTMLElement;
       options: Record<string, unknown>;  // what monaco.editor.create got
       getModel(): FakeModel | null;
       setModel(model: FakeModel | null): void;   // fires onDidChangeModel
       onDidChangeModelContent(listener: () => void): { dispose(): void }; // edits of the model it shows
       onDidChangeModel(listener: () => void): { dispose(): void };
       addCommand(keybinding: number, handler: () => void): null;
       focus(): void;
       isDisposed(): boolean;
       dispose(): void;
     }
     export function fakeMonaco(): {
       /** For createPythonEditor({ loadMonaco }), registerHints, watchMistakes. */
       asMonaco: typeof import("monaco-editor");
       /** The model of the file, if it is not disposed. */
       model(name: string): FakeModel | undefined;
       /** Names of the models not disposed, in the order they were made. */
       liveModels(): string[];
       /** Every editor made, the last one last. */
       editors: FakeEditor[];
       /** The student types: the text of the model the last editor shows becomes this. */
       type(text: string): void;
       /** Runs the command bound to KeyMod.CtrlCmd | KeyCode.Enter of the last editor. */
       pressCtrlEnter(): void;
       /** Themes given to defineTheme, by name; and the name of setTheme / options.theme. */
       themes: Map<string, unknown>;
       /** The markers of owner "mcide-check" on the file's model (setModelMarkers); [] if none. */
       markers(name: string): { message: string; severity: number; startLineNumber: number }[];
       /**
        * Asks the completion provider for code ending at the cursor. [] when none is registered;
        * throws when more than one is (an old one was not disposed). documentation: the text of
        * an IMarkdownString or the string.
        */
       complete(text: string): Promise<{ label: string; documentation?: string }[]>;
       /** Providers registered and not disposed. */
       providers: { completion: unknown[]; signature: unknown[]; hover: unknown[] };
     };
     ```
     Поведение:
     - `Uri.file(name)` → `{ path: "/" + name }`; `editor.createModel(value, language, uri)` бросает `Error("A model already exists for <path>")`, если живая модель с этим `path` уже есть (как настоящий Monaco);
     - `editor.create(container, options)` → новый `FakeEditor` с `options.model` открытым; `editor.defineTheme`, `editor.setTheme`, `editor.setModelMarkers(model, owner, markers)`;
     - `type(text)`: `setValue` модели последнего редактора; её `onDidChangeContent` и `onDidChangeModelContent` редактора срабатывают;
     - значения как у Monaco: `KeyMod.CtrlCmd = 2048`, `KeyCode.Enter = 3`, `MarkerSeverity = { Error: 8, Warning: 4 }`; `languages.CompletionItemKind` и `CompletionItemInsertTextRule` — как в `web/tests/core/ide/completion.test.ts`;
     - `languages.registerCompletionItemProvider/registerSignatureHelpProvider/registerHoverProvider(language, provider)` кладут провайдер в `providers`, `dispose()` убирает;
     - `complete(text)`: временная модель с этим текстом (не попадает в `liveModels`), позиция — конец текста; вызвать `provideCompletionItems(model, position, {}, { isCancellationRequested: false })`.

     ```ts
     /** Jedi's client that answers what the test says. Not ready by default. */
     export function fakeLangClient(options?: { ready?: boolean; answers?: Record<string, unknown> }): LangClient & {
       /** Every setFiles, in order. */
       files: Record<string, string>[];
       asked: { method: string; args: object }[];
       disposed: number;
       answers: Map<string, unknown>;
       /** Jedi has loaded now: isReady() is true and whenReady() resolves true. */
       becomeReady(): void;
     }
     ```
     `ask(method, args)` записывает вопрос и отвечает `answers.get(method) ?? null` (только если готов, иначе `null`).
  2. `fake-monaco.test.ts` (проверка подделки против настоящих модулей ядра; первым импортом — `../../core/ide/mc-api-fixture.ts`, он ставит манифест `mc`):
     - `"the real hints answer through the fake"`: `const hints = registerHints(fake.asMonaco, { locale: "ru", sources: () => [] })` → `(await fake.complete("mc.world.")).some((item) => item.label === "place")`; после `hints.dispose()` → `await fake.complete("mc.world.")` равно `[]`;
     - `"the real watcher puts its markers through the fake"`: модель `main.py` с текстом `"pirnt(1)"`, редактор с ней, `fakeLangClient({ ready: true, answers: { check: [<ошибка unknown_name: name "pirnt", suggestion "print", line 1, column 1, end_line 1, end_column 6>] } })`, `watchMistakes(fake.asMonaco, editor, { jedi, locale: "ru", delay: 1 })` → `await waitFor(() => expect(fake.markers("main.py").map((m) => m.message)).toEqual(["Имя «pirnt» нигде не задано: опечатка или переменная без значения? Может быть, «print»?"]))`;
     - `"models: one per name, typing fires the listeners"`: второй `createModel` с тем же именем бросает; `type("x = 1")` → `getValue()` модели — `"x = 1"`, слушатели модели и редактора вызваны по разу; после `dispose()` модели — её нет в `liveModels()`, и новую с тем же именем создать можно;
     - `"Ctrl+Enter runs the command bound to it"`: `addCommand(KeyMod.CtrlCmd | KeyCode.Enter, handler)` → `pressCtrlEnter()` → `handler` вызван 1 раз.
- **Готово, когда:** 4 теста прошли, общая проверка зелёная.
- **Проверка:** общая + `cd web && npm test -- tests/features/python/fake-monaco.test.ts --reporter=verbose`
- **Коммит:** `Add fake Monaco and Jedi for the tests of the Python IDE page`

---

## Исправления после аудита A

Отчёт — `docs/audits/react-phase5-A.md`. Находки 2 и 3 не исправляются (nit без влияния). AF1 перепроверяется в аудите группы B.

### AF1. Подделка Monaco закрывает показанную модель, как настоящий редактор ✅
- **Исполнитель:** sonnet
- **Зависит от:** A3
- **Файлы:** `web/tests/features/python/fake-monaco.ts`, `web/tests/features/python/fake-monaco.test.ts`
- **Сделать:**
  1. Находка 1: настоящий редактор при `dispose()` показанной в нём модели делает `setModel(null)` и запускает `onDidChangeModel` (`monaco-editor/esm/vs/editor/browser/widget/codeEditor/codeEditorWidget.js`, обработчик `onWillDispose` модели). Подделка должна делать так же: после `model.dispose()` у каждого редактора, где она показана, `getModel()` — `null`, а подписчики `onDidChangeModel` получают событие с `oldModelUrl` этой модели и `newModelUrl: null` (форма события — как в `editor.api.d.ts`; если подделка ещё не умеет `onDidChangeModel`, добавить).
  2. Находка 4: JSDoc у каждого поля объекта, который возвращает `fakeMonaco()`; описать, что в `themes` лежит под ключом `"current"` (имя темы из `setTheme`), и класть туда же `options.theme`, переданный в `editor.create`.
  3. Тест в `fake-monaco.test.ts`: модель, открытая в редакторе, закрыта → `getModel()` равен `null`, `onDidChangeModel` вызван один раз; `editor.create(..., { theme: "school" })` → `themes.get("current") === "school"`.
- **Готово, когда:** общая проверка зелёная; новые тесты проходят; остальные тесты `web/tests/features/python/` не менялись.
- **Проверка:** общая
- **Коммит:** `Make the fake Monaco editor drop a disposed model like the real one`

---

## Группа B. Редактор и страница

### B1. `python-editor`: редактор Python без React (перенос `editor.js` и `main.js`) ✅
- **Исполнитель:** sonnet
- **Зависит от:** A2, A3
- **Файлы:** `web/src/features/python/python-editor.ts` (новый), `web/tests/features/python/python-editor.test.ts` (новый)
- **Сделать:** образец — `static/js/editor.js` (без вкладок, без `registerHints`/`watchMistakes` — это D1 и D3) и `static/js/main.js`.
  1. Интерфейс:
     ```ts
     /** The files as the tabs show them: in tab order (main.py first), and the open one. */
     export interface FilesState {
       files: readonly string[];
       open: string;
     }
     export interface PythonEditorOptions {
       /** The language the hints open in; setLocale() changes it. */
       locale: Locale;
       /** monaco-kit.ts through import() by default. */
       loadMonaco?: () => Promise<Monaco>;
       /** loadPythonRules() by default, asked once when the editor is made: what file names may be. */
       rules?: Promise<PythonRules>;
       /** loadMcApi by default: what mc offers, for the static hints (useMcApi). */
       loadMcApi?: () => Promise<McApi>;
       /** startLangClient by default: Jedi in its own worker. */
       startLangClient?: () => LangClient;
     }
     export interface PythonEditor extends EditorPage {
       project: ProjectAdapter;
       /** The open file: Start runs it. */
       getEntry(): string;
       dispose(): void;
       /** The element Monaco fills: the page's callback ref. */
       setContainer(element: HTMLElement | null): void;
       /** The language of the hints and the underlines (D3 switches them in place). */
       setLocale(locale: Locale): void;
       /** For useSyncExternalStore: the tabs. */
       subscribe(listener: () => void): () => void;
       getSnapshot(): FilesState;
       /** Shows the file in the editor. */
       openFile(name: string): void;
     }
     export function createPythonEditor(options: PythonEditorOptions): PythonEditor
     ```
     `Monaco` — `import type { Monaco } from "./monaco-kit.ts"`. Значение по умолчанию `loadMonaco`: `() => import("./monaco-kit.ts").then((kit) => kit.MONACO)`.
  2. Шапка файла — смысл шапки `editor.js` (модель на файл, `getFiles`, запуск открытого файла, проекты) с отличиями: Monaco из npm, язык меняется без перезагрузки, состояние вкладок — `subscribe`/`getSnapshot`.
  3. Состояние внутри: `locale`, `container`, `monaco`, `editor`, `models: Map<string, model>` (порядок вкладок), `rules` (`FALLBACK_RULES` до загрузки), `jedi`, `changeListeners: Set`, `stateListeners: Set`, `snapshot: FilesState` (новый объект только при изменении), счётчик `generation`. `const rulesLoaded = options.rules ?? loadPythonRules()` — сразу в `createPythonEditor`.
  4. **`load({ onRun })`** (порядок как в `createEditor` из `editor.js`):
     - `const mine = ++generation`;
     - манифест: `loadMcApi().then(useMcApi, (error) => console.warn("IDE hints without the mc manifest:", error))`;
     - `const [loaded, rules] = await Promise.all([loadMonaco(), rulesLoaded, манифест])`; если `mine !== generation` — вернуться (был `dispose`, редактор откроет более новый `load`);
     - нет контейнера → `throw new Error("The Python IDE has no element for Monaco")`;
     - `jedi = startLangClient()`;
     - модель `main.py` со `STARTER_CODE` (текст из `editor.js` дословно, по-русски) через `addModel(name, text)`: `monaco.editor.createModel(text, "python", monaco.Uri.file(name))`, `model.onDidChangeContent(changed)`;
     - `monaco.editor.defineTheme("school", THEME)` (тема `THEME` из `editor.js` 1-в-1, с комментарием из «Решений»: литералы — Monaco не понимает `var()`);
     - `editor = monaco.editor.create(container, { … })` — опции из `editor.js` 1-в-1, кроме `fontFamily` = `EDITOR_FONT` из `monaco-kit.ts` (см. «Решения»);
     - `editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, onRun)`;
     - `jedi.setFiles(getFiles())`, новый снимок и уведомить `stateListeners`.
     `changed()` = `jedi?.setFiles(getFiles())`, затем все `changeListeners` (в старом `onFilesChange(() => jedi.setFiles(...))` был первым слушателем).
  5. **`getFiles`**, **`getEntry`** (= `getOpenFile` старого), **`openFile(name)`** (`setModel`, `focus`, снимок) — как в `editor.js`.
  6. **`project`**: `language: PYTHON_FORMAT`; `save: () => toPythonProject(getFiles())`; `open: (data) => openFiles(readPythonProject(data))` (`readPythonProject` бросает до того, как файлы тронуты); `reset: () => openFiles({ [ENTRY_FILE]: STARTER_CODE })`; `onChange(listener)` — в `changeListeners`, возвращает отписку. `openFiles` — как в `editor.js`: модели в `dispose`, `main.py` первым, остальные по алфавиту, открыть `main.py`, `jedi?.setFiles(...)`, снимок. До `load` методы проекта бросают `Error("The Python editor is not loaded")`.
  7. **`dispose()`:** `generation++`; `editor?.dispose()`; все модели — `dispose()`, `models.clear()` (иначе повторный `load` в `StrictMode` упадёт на «модель уже есть»); `jedi?.dispose()`; обнулить `editor`, `jedi`; снимок — `{ files: [], open: ENTRY_FILE }`.
  8. **`setContainer`** — запомнить. **`setLocale(next)`** — пока только запомнить (`locale` нужен D3; чтобы lint не ругался на неиспользуемое, хранить в переменной состояния).
  9. **Тесты `python-editor.test.ts`** (jsdom). Помощник `opened(options?)`: `const monaco = fakeMonaco()`, `const jedi = fakeLangClient()`, контейнер `main` в `body`, `createPythonEditor({ locale: "ru", loadMonaco: async () => monaco.asMonaco as unknown as Monaco, rules: Promise.resolve(FALLBACK_RULES), loadMcApi: async () => MC_API, startLangClient: () => jedi, ...options })`, `setContainer`, `await load({ onRun })` с `onRun = vi.fn()`. `afterEach` — `dispose()`, `container.remove()`. `MC_API` — из `../../core/ide/mc-api-fixture.ts`.
     - `"load opens main.py with the starter program in the school's theme"`: `monaco.liveModels()` = `["main.py"]`, текст содержит `mc.player.message("Hello, world!")`; `getSnapshot()` = `{ files: ["main.py"], open: "main.py" }`; `monaco.themes.has("school")`; опции редактора: `minimap.enabled === false`, `automaticLayout === true`, `tabSize === 4`, `wordBasedSuggestions === "off"`, `theme === "school"`;
     - `"the project opens with main.py first and the others in order; Start runs the open file"`: `project.open({ format: "python", version: 1, files: { "main.py": "import b", "b.py": "", "a.py": "" } })` → `getSnapshot().files` = `["main.py", "a.py", "b.py"]`, открыт `main.py`; `openFile("b.py")` → `getEntry() === "b.py"`, у слушателя `subscribe` был вызов; `getFiles()` равен файлам проекта;
     - `"save, reset and a project that cannot be read"`: `readPythonProject(project.save())` равен `getFiles()`; `open({ format: "mcconstructor" })` бросает, файлы прежние; `reset()` → только `main.py` со стартовой программой;
     - `"onChange hears typing and stops after the returned function"`: `const off = project.onChange(listener)`, `monaco.type("x = 1")` → вызван; `off()`, ещё `type` → не вызван;
     - `"Jedi gets the files after load and after every edit"`: `jedi.files.at(-1)` равен `{ "main.py": <стартовая> }`, после `type("x = 1")` — `{ "main.py": "x = 1" }`;
     - `"Ctrl+Enter runs the program"`: `monaco.pressCtrlEnter()` → `onRun` вызван 1 раз;
     - `"dispose closes the editor, the files and Jedi"`: после `dispose()` — `liveModels()` пуст, `editors[0].isDisposed()`, `jedi.disposed === 1`, `getSnapshot().files` пуст;
     - `"a dispose while Monaco loads leaves one editor"`: `loadMonaco` отдаёт промис, который тест разрешает сам; `first = load(...)`, `dispose()`, `second = load(...)`, разрешить, `await Promise.all([first, second])` → `monaco.editors.length === 1`, `liveModels()` = `["main.py"]`;
     - `"without an element to fill load fails"`: без `setContainer` → `load` отклоняется с `"The Python IDE has no element for Monaco"`;
     - `"a manifest that cannot be loaded leaves the editor working"`: `loadMcApi: async () => { throw new Error("offline"); }`, `vi.spyOn(console, "warn").mockImplementation(() => {})` → `load` проходит, `console.warn` вызван.
- **Готово, когда:** 10 тестов прошли, общая проверка зелёная.
- **Проверка:** общая + `cd web && npm test -- tests/features/python/python-editor.test.ts --reporter=verbose`
- **Коммит:** `Port the Python editor of the IDE to features/python without React`

### B2. `PythonPage`, вкладки файлов и маршрут `/ide`; обвязка тестов страницы ✅
- **Исполнитель:** sonnet
- **Зависит от:** B1
- **Файлы:** `web/src/features/python/PythonPage.tsx` (новый), `web/src/features/python/FileTabs.tsx` (новый), `web/src/routes.tsx`, `web/vite.config.ts` (только `chunkSizeWarningLimit` и его комментарий, если понадобится), `web/tests/features/python/PythonPage.test.tsx` (новый)
- **Сделать:**
  1. **`FileTabs.tsx`** (`export function FileTabs({ editor }: { editor: PythonEditor }): JSX.Element`):
     - `const { files, open } = useSyncExternalStore(editor.subscribe, editor.getSnapshot)`;
     - строка `HStack` (или `Toolbar`, если удобнее — прочитать `component`): `TabList role="tablist" size="sm" value={open} onChange={(name) => editor.openFile(name)}` и `Tab value={name} label={name}` на каждый файл. D1 и D2 добавят в эту строку кнопки;
     - шапка файла: «The file tabs of the Python IDE. Was renderTabs and fileTab of static/js/editor.js.»
  2. **`PythonPage.tsx`:**
     ```tsx
     // The Python IDE under React: the IDE around the file tabs and Monaco. Was static/ide.html and main.js.
     export interface PythonPageProps {
       /** core/runner.ts by default (Ide). */
       runner?: RunnerLike;
       /** The projects API of the session by default (Ide). */
       createApi?: (session: Session) => ProjectsApi;
       /** Tests give fake Monaco, Jedi, rules and manifest; the real ones by default. */
       editorOptions?: Omit<PythonEditorOptions, "locale">;
     }
     export function PythonPage({ runner, createApi, editorOptions }: PythonPageProps): JSX.Element
     ```
     - `const { locale } = useLocale();` `const [editor] = useState(() => createPythonEditor({ locale, ...editorOptions }));` `useEffect(() => editor.setLocale(locale), [editor, locale]);`
     - `<Ide page={editor} titleKey="titleIde" hasConsole runner={runner} createApi={createApi}>`; внутри — вертикальный `Stack` на всю высоту: `<FileTabs editor={editor} />` и `StackItem size="fill"` с `<main ref={(element) => editor.setContainer(element)} style={{ height: "100%" }} />` (комментарий: Monaco нужен DOM-элемент, у Astryx такого нет). Если `Stack`/`StackItem` не дают редактору высоту в браузере — это проверит F1, здесь не подбирать.
  3. **`routes.tsx`:** `const PythonPage = lazy(() => import("./features/python/PythonPage.tsx").then((module) => ({ default: module.PythonPage })));` и рядом с `/blocks` в детях `RequireSession`: `{ path: "/ide", element: <Suspense fallback={null}><PythonPage /></Suspense> }`. Шапку файла поправить: `/blocks` и `/ide` (Monaco — свой чанк).
  4. **`PythonPage.test.tsx`** — обвязка для группы C и 4 теста:
     ```ts
     /** Where project-session remembers the open Python project. */
     const REMEMBERED_KEY = "mcide:project:python:user-1";
     interface SetupOptions {
       locale?: Locale;                    // "ru"
       session?: Session | null;           // testSession()
       /** Projects on the fake server: name -> text of each file. */
       projects?: { id: number; name: string; files: Record<string, string> }[];
       /** The project of the last visit: the page opens it. */
       remembered?: number;
       /** FALLBACK_RULES by default. */
       rules?: PythonRules;
       /** fakeLangClient() (not ready) by default. */
       jedi?: ReturnType<typeof fakeLangClient>;
       /** Put into localStorage after the render (renderRoutes clears it): a "reload". */
       storage?: Record<string, string>;
     }
     function setup(options?: SetupOptions)
     // { runner, api, monaco, jedi, router, unmount }
     /** Waits for the page: the tab of main.py. */
     function pageLoaded(): Promise<HTMLElement>        // screen.findByRole("tab", { name: "main.py" })
     /** The tab of a file. */
     function fileTab(name: string): HTMLElement         // screen.getByRole("tab", { name })
     /** The name of the selected tab. */
     function openTab(): string                          // the tab with aria-selected="true"
     /** Python is ready and Start is enabled. */
     async function readyToRun(runner: ReturnType<typeof fakeRunner>): Promise<void>
     /** Picks Português in the account menu. */
     async function switchToPortuguese(): Promise<void>  // click /Steve/, then menuitemradio /Português/
     ```
     - `setup` по образцу `BlocksPage.test.tsx`: `fakeRunner()`, `fakeApi()` (проекты — `data: { format: "python", version: 1, files }`, `revision: 1`), `fakeMonaco()`, `jedi`; маршруты `{ element: <RequireSession />, children: [{ path: "/ide", element: <PythonPage runner={runner} createApi={() => api.api} editorOptions={{ loadMonaco: async () => monaco.asMonaco as unknown as Monaco, rules: Promise.resolve(options.rules ?? FALLBACK_RULES), loadMcApi: async () => MC_API, startLangClient: () => jedi }} /> }] }` и `{ path: "/login", element: <p>login</p> }`; `renderRoutes(..., { path: "/ide", session, locale })`; затем `remembered` → `localStorage.setItem(REMEMBERED_KEY, …)`, `storage` → все пары в `localStorage`. Страница импортируется напрямую, не через `lazy`.
     - `readyToRun`: `act(() => runner.ready())`, затем `await waitFor(() => expect(screen.getByRole("button", { name: "Старт" })).not.toHaveAttribute("aria-disabled"))`.
     - Если `Tab` не даёт роль `tab` с `aria-selected` при `role="tablist"` — помощники `fileTab`/`openTab` находят вкладки так, как их рисует Astryx, а в отчёт — как именно (группа C пользуется только помощниками).
     - Тесты в `describe("PythonPage", () => { … })`:
       - `"the page opens main.py with the starter program"`: `await pageLoaded()`; `openTab() === "main.py"`; `monaco.model("main.py")!.getValue()` содержит `mc.player.message("Hello, world!")`; `document.title === "Atlantic School IDE"`; `screen.getByRole("log")` есть (консоль);
       - `"Start runs the open file with every file of the project"`: проект `{ id: 1, name: "Дом", files: { "main.py": "import house", "house.py": "x = 1" } }`, `remembered: 1` → `await screen.findByRole("tab", { name: "house.py" })`, клик по `fileTab("house.py")`, `openTab() === "house.py"`, `await readyToRun(runner)`, клик «Старт» → `runner.runs[0]!.entry === "house.py"`, `runner.runs[0]!.files` равен файлам проекта;
       - `"without a session the page goes to the login page with next"`: `setup({ session: null })` → `findByText("login")`, `router.state.location.search === "?next=%2Fide"`;
       - `"leaving the page closes the editor, its files and Jedi"`: `await pageLoaded()`, `unmount()` → `monaco.liveModels()` пуст, `monaco.editors.every((e) => e.isDisposed())`, `jedi.disposed >= 1`, `runner.disposed >= 1`.
- **Готово, когда:**
  - 4 теста прошли, общая проверка зелёная;
  - в сборке есть `web/dist/assets/monaco-*.js` и воркер редактора (`editor.worker-*.js`), `grep -c monaco web/dist/index.html` = `0`, `index-*.js` меньше 100 kB;
  - в выводе `npm run build` нет «Some chunks are larger». Если есть только про `monaco-*.js` — поднять `chunkSizeWarningLimit` по «Решениям» и дописать комментарий; про другой чанк — остановиться (правило 7). Размер `monaco-*.js` — в отчёт.
- **Проверка:** общая + `cd web && npm test -- tests/features/python/PythonPage.test.tsx --reporter=verbose` + `cd web && npm run build 2>&1 | grep -E "\.js|larger"` + `grep -c monaco web/dist/index.html`
- **Коммит:** `Add the Python IDE page on /ide as a lazy route with Monaco in its own chunk`

---

## Исправления после аудита B

Отчёт — `docs/audits/react-phase5-B.md`. Находка 4 (одно непойманное падение при параллельном pytest) не подтвердилась.

### BF1. Один шрифт редактора, подписка вкладок без переподписки, закрытый редактор в подделке ✅
- **Исполнитель:** sonnet
- **Зависит от:** B2
- **Файлы:** `web/src/features/python/monaco-kit.ts`, `web/src/features/python/python-editor.ts`, `web/src/features/python/FileTabs.tsx`, `web/tests/features/python/python-editor.test.ts`, `web/tests/features/python/fake-monaco.ts`, `web/tests/features/python/fake-monaco.test.ts`
- **Сделать:**
  1. Находка 1: `EDITOR_FONT` остаётся только в `python-editor.ts` (экспортируется), из `monaco-kit.ts` удалить (импорт шрифта `@fontsource-variable/jetbrains-mono` там остаётся). В тест B1 «load opens main.py…» добавить проверку `options.fontFamily === EDITOR_FONT`.
  2. Находка 2: в `FileTabs.tsx` `subscribe`/`getSnapshot` для `useSyncExternalStore` стабильны между рендерами (`useCallback` по `editor` или методы-стрелки в `PythonEditor`), без `eslint-disable`.
  3. Находка 3: в подделке `dispose()` редактора обнуляет модель без события `onDidChangeModel` и снимает его слушателей; обработчик закрытия модели пропускает закрытые редакторы. Тест: `create({model})` → `onDidChangeModel(spy)` → `editor.dispose()` → `model.dispose()` → `spy` не вызван.
- **Готово, когда:** общая проверка зелёная; `grep -rn EDITOR_FONT web/src` — одно определение.
- **Проверка:** общая
- **Коммит:** `Keep one editor font, stable tab subscriptions and a quiet disposed fake editor`

---

## Группа C. Сценарии страницы (тесты до логики)

Все задания, кроме C15, — по одному `it.fails` в `web/tests/features/python/PythonPage.test.tsx`, в конец `describe("PythonPage")`. Файл один, поэтому строго по очереди C1 → C14. C15 — в другом файле, его можно делать параллельно с любым из них. Обвязка — B2 (`setup`, `pageLoaded`, `fileTab`, `openTab`, `readyToRun`, `switchToPortuguese`) и A3 (`fakeMonaco`, `fakeLangClient`). Правила 5 и 6.

Тексты, которые ждут тесты (точные строки из `ui-text.ts` и `mc-docs.ts`/`diagnostics.ts`):
- кнопки и поля: «Новый файл», «Переименовать файл», «Удалить файл», «Документация», «Закрыть»;
- `fileNameBad` — «Имя файла: латинские буквы, цифры и _, не с цифры. Например, house.py»;
- `fileNameReserved` с `random` — «Так называется модуль Python «random», он перестанет работать. Выбери другое имя.»;
- `fileExists` — «Такой файл уже есть.»; `tooManyFiles` с 1 — «В проекте может быть не больше 1 файлов.»;
- `confirmDeleteFile` с `house.py` — «Удалить файл «house.py»? Вернуть его не получится.»;
- `docsTitle` — «Что умеет mc» / «O que o mc sabe fazer».

### C1. Тест: новый файл открывается пустым, «Старт» запускает его ✅
- **Исполнитель:** haiku
- **Зависит от:** B2
- **Файлы:** `web/tests/features/python/PythonPage.test.tsx`
- **Сделать:** `it.fails("a new file opens empty and Start runs it", …)`.
  - **Подготовка:** `const { runner, monaco } = setup(); await pageLoaded(); await readyToRun(runner);`
  - **Действие:**
    1. `fireEvent.click(screen.getByRole("button", { name: "Новый файл" }));`
    2. `const field = await screen.findByRole("textbox", { name: "Новый файл" });`
    3. `fireEvent.change(field, { target: { value: "house" } });`
    4. `fireEvent.keyDown(field, { key: "Enter" });`
  - **Ожидание:**
    - `expect(await screen.findByRole("tab", { name: "house.py" })).toBeTruthy();`
    - `expect(openTab()).toBe("house.py");`
    - `expect(monaco.model("house.py")!.getValue()).toBe("");`
    - `expect(screen.queryByRole("textbox", { name: "Новый файл" })).toBeNull();`
    - `fireEvent.click(screen.getByRole("button", { name: "Старт" }));`
    - `expect(runner.runs[0]!.entry).toBe("house.py");`
    - `expect(Object.keys(runner.runs[0]!.files)).toEqual(["main.py", "house.py"]);`
- **Готово, когда:** тест зелёный как `it.fails`, причина падения при `it` — нет кнопки «Новый файл»; общая проверка зелёная.
- **Проверка:** правило 6 (`-t "a new file opens empty"`) + общая
- **Коммит:** `Test: a new file of the Python IDE opens empty and runs`

### C2. Тест: плохое имя файла ✅
- **Исполнитель:** haiku
- **Зависит от:** C1
- **Файлы:** `web/tests/features/python/PythonPage.test.tsx`
- **Сделать:** `it.fails("a bad file name is explained and no file is made", …)`.
  - **Подготовка:** `const { runner, monaco } = setup(); await pageLoaded(); await readyToRun(runner);`
  - **Действие:** шаги 1–4 из C1, но значение `"2house"`.
  - **Ожидание:**
    - `expect(await screen.findByText("Имя файла: латинские буквы, цифры и _, не с цифры. Например, house.py")).toBeTruthy();`
    - `expect(screen.getByRole("textbox", { name: "Новый файл" })).toBeTruthy();`
    - `expect(screen.queryByRole("tab", { name: "2house.py" })).toBeNull();`
    - `expect(monaco.liveModels()).toEqual(["main.py"]);`
- **Готово, когда:** как C1.
- **Проверка:** правило 6 (`-t "a bad file name"`) + общая
- **Коммит:** `Test: a bad file name in the Python IDE`

### C3. Тест: имя модуля Python ✅
- **Исполнитель:** haiku
- **Зависит от:** C2
- **Файлы:** `web/tests/features/python/PythonPage.test.tsx`
- **Сделать:** `it.fails("a file named like a Python module is refused", …)`.
  - **Подготовка:** как C2.
  - **Действие:** шаги 1–4 из C1, значение `"random"`.
  - **Ожидание:**
    - `expect(await screen.findByText("Так называется модуль Python «random», он перестанет работать. Выбери другое имя.")).toBeTruthy();`
    - `expect(screen.queryByRole("tab", { name: "random.py" })).toBeNull();`
- **Готово, когда:** как C1.
- **Проверка:** правило 6 (`-t "named like a Python module"`) + общая
- **Коммит:** `Test: a file named like a Python module is refused`

### C4. Тест: такой файл уже есть ✅
- **Исполнитель:** haiku
- **Зависит от:** C3
- **Файлы:** `web/tests/features/python/PythonPage.test.tsx`
- **Сделать:** `it.fails("a file that exists is not made twice", …)`.
  - **Подготовка:** `const { runner } = setup({ projects: [{ id: 1, name: "Дом", files: { "main.py": "import house", "house.py": "x = 1" } }], remembered: 1 }); await screen.findByRole("tab", { name: "house.py" }); await readyToRun(runner);`
  - **Действие:** шаги 1–4 из C1, значение `"house"`.
  - **Ожидание:**
    - `expect(await screen.findByText("Такой файл уже есть.")).toBeTruthy();`
    - `expect(screen.getAllByRole("tab", { name: "house.py" })).toHaveLength(1);`
- **Готово, когда:** как C1.
- **Проверка:** правило 6 (`-t "a file that exists"`) + общая
- **Коммит:** `Test: a file that exists is not made twice`

### C5. Тест: файлов не больше, чем разрешает сервер ✅
- **Исполнитель:** haiku
- **Зависит от:** C4
- **Файлы:** `web/tests/features/python/PythonPage.test.tsx`
- **Сделать:** `it.fails("no more files than the rules allow", …)`.
  - **Подготовка:** `const { runner } = setup({ rules: { ...FALLBACK_RULES, max_files: 1 } }); await pageLoaded(); await readyToRun(runner);` (`FALLBACK_RULES` — из `../../../src/core/python-project.ts`, если ещё не импортирован).
  - **Действие:** шаги 1–4 из C1, значение `"house"`.
  - **Ожидание:**
    - `expect(await screen.findByText("В проекте может быть не больше 1 файлов.")).toBeTruthy();`
    - `expect(screen.queryByRole("tab", { name: "house.py" })).toBeNull();`
- **Готово, когда:** как C1.
- **Проверка:** правило 6 (`-t "no more files than"`) + общая
- **Коммит:** `Test: the Python IDE keeps to the server's limit of files`

### C6. Тест: Escape отменяет новое имя ✅
- **Исполнитель:** haiku
- **Зависит от:** C5
- **Файлы:** `web/tests/features/python/PythonPage.test.tsx`
- **Сделать:** `it.fails("Escape leaves the name and makes no file", …)`.
  - **Подготовка:** `const { runner, monaco } = setup(); await pageLoaded(); await readyToRun(runner);`
  - **Действие:**
    1. `fireEvent.click(screen.getByRole("button", { name: "Новый файл" }));`
    2. `const field = await screen.findByRole("textbox", { name: "Новый файл" });`
    3. `fireEvent.change(field, { target: { value: "house" } });`
    4. `fireEvent.keyDown(field, { key: "Escape" });`
  - **Ожидание:**
    - `await waitFor(() => expect(screen.queryByRole("textbox", { name: "Новый файл" })).toBeNull());`
    - `expect(screen.getByRole("button", { name: "Новый файл" })).toBeTruthy();`
    - `expect(monaco.liveModels()).toEqual(["main.py"]);`
- **Готово, когда:** как C1.
- **Проверка:** правило 6 (`-t "Escape leaves the name"`) + общая
- **Коммит:** `Test: Escape cancels a new file name in the Python IDE`

### C7. Тест: переименовать файл ✅
- **Исполнитель:** haiku
- **Зависит от:** C6
- **Файлы:** `web/tests/features/python/PythonPage.test.tsx`
- **Сделать:** `it.fails("the open file is renamed and keeps its text", …)`.
  - **Подготовка:** `const { runner, monaco } = setup({ projects: [{ id: 1, name: "Дом", files: { "main.py": "import house", "house.py": "x = 1" } }], remembered: 1 }); await screen.findByRole("tab", { name: "house.py" }); await readyToRun(runner);`
  - **Действие:**
    1. `fireEvent.click(fileTab("house.py"));`
    2. `fireEvent.click(screen.getByRole("button", { name: "Переименовать файл" }));`
    3. `const field = await screen.findByRole("textbox", { name: "Переименовать файл" });`
    4. `expect(field).toHaveValue("house.py");`
    5. `fireEvent.change(field, { target: { value: "tower" } });`
    6. `fireEvent.keyDown(field, { key: "Enter" });`
  - **Ожидание:**
    - `expect(await screen.findByRole("tab", { name: "tower.py" })).toBeTruthy();`
    - `expect(screen.queryByRole("tab", { name: "house.py" })).toBeNull();`
    - `expect(openTab()).toBe("tower.py");`
    - `expect(monaco.model("tower.py")!.getValue()).toBe("x = 1");`
    - `expect(monaco.model("house.py")).toBeUndefined();`
- **Готово, когда:** как C1.
- **Проверка:** правило 6 (`-t "the open file is renamed"`) + общая
- **Коммит:** `Test: renaming a file of the Python IDE`

### C8. Тест: удалить файл после подтверждения ✅
- **Исполнитель:** haiku
- **Зависит от:** C7
- **Файлы:** `web/tests/features/python/PythonPage.test.tsx`
- **Сделать:** `it.fails("the open file is deleted only after the student agrees", …)`.
  - **Подготовка:**
    - `const { runner, monaco } = setup({ projects: [{ id: 1, name: "Дом", files: { "main.py": "import house", "house.py": "x = 1" } }], remembered: 1 }); await screen.findByRole("tab", { name: "house.py" }); await readyToRun(runner);`
    - `const confirm = vi.spyOn(window, "confirm").mockReturnValue(false); onTestFinished(() => confirm.mockRestore());` (`vi`, `onTestFinished` — из `vitest`, как в `web/tests/components/ProjectPanel.test.tsx`).
  - **Действие:**
    1. `fireEvent.click(fileTab("house.py"));`
    2. `fireEvent.click(screen.getByRole("button", { name: "Удалить файл" }));`
  - **Ожидание:**
    - `expect(confirm).toHaveBeenCalledWith("Удалить файл «house.py»? Вернуть его не получится.");`
    - `expect(fileTab("house.py")).toBeTruthy();`
    - затем `confirm.mockReturnValue(true); fireEvent.click(screen.getByRole("button", { name: "Удалить файл" }));`
    - `await waitFor(() => expect(screen.queryByRole("tab", { name: "house.py" })).toBeNull());`
    - `expect(openTab()).toBe("main.py");`
    - `expect(monaco.model("house.py")).toBeUndefined();`
- **Готово, когда:** как C1.
- **Проверка:** правило 6 (`-t "deleted only after"`) + общая
- **Коммит:** `Test: deleting a file of the Python IDE asks first`

### C9. Тест: `main.py` нельзя переименовать и удалить ✅
- **Исполнитель:** haiku
- **Зависит от:** C8
- **Файлы:** `web/tests/features/python/PythonPage.test.tsx`
- **Сделать:** `it.fails("main.py has no rename and delete; another file has", …)`.
  - **Подготовка:** `setup({ projects: [{ id: 1, name: "Дом", files: { "main.py": "import house", "house.py": "x = 1" } }], remembered: 1 }); await screen.findByRole("tab", { name: "house.py" });`
  - **Действие:** нет до первой проверки; потом `fireEvent.click(fileTab("house.py"));`
  - **Ожидание:**
    - `expect(openTab()).toBe("main.py");`
    - `expect(screen.queryByRole("button", { name: "Переименовать файл" })).toBeNull();`
    - `expect(screen.queryByRole("button", { name: "Удалить файл" })).toBeNull();`
    - после клика по `house.py`: `expect(screen.getByRole("button", { name: "Переименовать файл" })).toBeTruthy();` и `expect(screen.getByRole("button", { name: "Удалить файл" })).toBeTruthy();`
- **Готово, когда:** как C1 (падает на второй половине: кнопок ещё нет).
- **Проверка:** правило 6 (`-t "main.py has no rename"`) + общая
- **Коммит:** `Test: main.py of the Python IDE cannot be renamed or deleted`

### C10. Тест: панель «Документация» открывается, показывает `mc` и помнит себя ✅
- **Исполнитель:** haiku
- **Зависит от:** C9
- **Файлы:** `web/tests/features/python/PythonPage.test.tsx`
- **Сделать:** `it.fails("the Documentation panel shows what mc offers and remembers it is open", …)`.
  - **Подготовка:** `setup(); await pageLoaded();`
  - **Действие:**
    1. `fireEvent.click(screen.getByRole("button", { name: "Документация" }));`
    2. `expect(await screen.findByRole("heading", { name: "Что умеет mc" })).toBeTruthy();`
    3. `fireEvent.click(await screen.findByText("mc.utils"));`
    4. `fireEvent.click(await screen.findByText("wait"));`
  - **Ожидание:**
    - `expect(await screen.findByText("mc.utils.wait(seconds)")).toBeTruthy();`
    - `expect(screen.getByText("Ждёт столько секунд, сколько скажешь. «Стоп» прерывает ожидание.")).toBeTruthy();`
    - `expect(localStorage.getItem("mcide.docsOpen")).toBe("1");`
    - `fireEvent.click(screen.getByRole("button", { name: "Закрыть" }));`
    - `await waitFor(() => expect(screen.queryByRole("heading", { name: "Что умеет mc" })).toBeNull());`
    - `expect(localStorage.getItem("mcide.docsOpen")).toBe("0");`
- **Готово, когда:** как C1 (причина — нет кнопки «Документация»).
- **Проверка:** правило 6 (`-t "the Documentation panel shows"`) + общая
- **Коммит:** `Test: the Documentation panel of the Python IDE`

### C11. Тест: панель открыта после перезагрузки ✅
- **Исполнитель:** haiku
- **Зависит от:** C10
- **Файлы:** `web/tests/features/python/PythonPage.test.tsx`
- **Сделать:** `it.fails("the Documentation panel left open is open after a reload", …)`.
  - **Подготовка:** `setup({ storage: { "mcide.docsOpen": "1" } });`
  - **Действие:** `await pageLoaded();`
  - **Ожидание:** `expect(await screen.findByRole("heading", { name: "Что умеет mc" })).toBeTruthy();`
- **Готово, когда:** как C1.
- **Проверка:** правило 6 (`-t "left open is open after a reload"`) + общая
- **Коммит:** `Test: the Python IDE reopens the Documentation panel`

### C12. Тест: документация на языке ученика после смены языка ✅
- **Исполнитель:** haiku
- **Зависит от:** C11
- **Файлы:** `web/tests/features/python/PythonPage.test.tsx`
- **Сделать:** `it.fails("the Documentation panel switches to the language picked", …)`.
  0. Сначала (B2 его убрал: ESLint `no-unused-vars` без использования) — вернуть в обвязку `PythonPage.test.tsx` помощник `switchToPortuguese()` ровно по описанию из B2 (клик по меню аккаунта `/Steve/`, затем `menuitemradio` `/Português/`, образец — `BlocksPage.test.tsx`). C13 и C14 пользуются им же.
  - **Подготовка:** `setup({ storage: { "mcide.docsOpen": "1" } }); await pageLoaded();`
  - **Действие:**
    1. `fireEvent.click(await screen.findByText("mc.utils"));`
    2. `fireEvent.click(await screen.findByText("wait"));`
    3. `await screen.findByText("Ждёт столько секунд, сколько скажешь. «Стоп» прерывает ожидание.");`
    4. `await switchToPortuguese();`
  - **Ожидание:**
    - `expect(await screen.findByRole("heading", { name: "O que o mc sabe fazer" })).toBeTruthy();`
    - `expect(await screen.findByText("Espera quantos segundos você disser. «Parar» interrompe a espera.")).toBeTruthy();`
    - `expect(fileTab("main.py")).toBeTruthy();`
- **Готово, когда:** как C1.
- **Проверка:** правило 6 (`-t "switches to the language picked"`) + общая
- **Коммит:** `Test: the Documentation panel follows the language`

### C13. Тест: подсказки `mc` на языке ученика и после смены языка ✅
- **Исполнитель:** haiku
- **Зависит от:** C12
- **Файлы:** `web/tests/features/python/PythonPage.test.tsx`
- **Сделать:** `it.fails("the hints of mc speak the student's language, also after a switch", …)`. Ученик набирает `mc.world.` и видит `place` с описанием на своём языке.
  - **Подготовка:** `const { monaco } = setup(); await pageLoaded();`
  - **Действие и ожидание:**
    1. ```ts
       await waitFor(async () => {
         const place = (await monaco.complete("mc.world.")).find((item) => item.label === "place");
         expect(place?.documentation).toContain("Ставит блок в точку (x, y, z).");
       });
       ```
    2. `await switchToPortuguese();`
    3. ```ts
       await waitFor(async () => {
         const place = (await monaco.complete("mc.world.")).find((item) => item.label === "place");
         expect(place?.documentation).toContain("Coloca um bloco no ponto (x, y, z).");
       });
       ```
- **Готово, когда:** как C1 (причина — подсказок нет: `place` не найден).
- **Проверка:** правило 6 (`-t "the hints of mc speak"`) + общая
- **Коммит:** `Test: the Python IDE's hints follow the language`

### C14. Тест: подчёркивание ошибки до запуска на языке ученика ✅
- **Исполнитель:** haiku
- **Зависит от:** C13
- **Файлы:** `web/tests/features/python/PythonPage.test.tsx`
- **Сделать:** `it.fails("a mistake is underlined before a run, in the language picked", …)`. Jedi нашёл опечатку `pirnt` в `main.py`.
  - **Подготовка:**
    ```ts
    const jedi = fakeLangClient({
      ready: true,
      answers: {
        check: [
          { kind: "unknown_name", line: 1, column: 1, end_line: 1, end_column: 6, message: "", name: "pirnt", suggestion: "print", where: null },
        ],
      },
    });
    const { monaco } = setup({ jedi });
    await pageLoaded();
    ```
    (`fakeLangClient` — из `./fake-monaco.ts`.)
  - **Действие и ожидание:**
    1. `await waitFor(() => expect(monaco.markers("main.py").map((marker) => marker.message)).toEqual(["Имя «pirnt» нигде не задано: опечатка или переменная без значения? Может быть, «print»?"]));`
    2. `await switchToPortuguese();`
    3. `await waitFor(() => expect(monaco.markers("main.py").map((marker) => marker.message)).toEqual(["O nome «pirnt» não foi definido em lugar nenhum: erro de digitação ou variável sem valor? Será «print»?"]));`
- **Готово, когда:** как C1 (причина — подчёркиваний нет).
- **Проверка:** правило 6 (`-t "a mistake is underlined"`) + общая
- **Коммит:** `Test: mistakes are underlined before a run in the student's language`

### C15. Тест: карточка Python IDE на главной ведёт на новую страницу ✅
- **Исполнитель:** haiku
- **Зависит от:** B2
- **Файлы:** `web/tests/features/home/HomePage.test.tsx`
- **Сделать:** `it.fails("the Python IDE card opens the IDE page of this app", …)` в конец `describe("HomePage")`, по образцу теста `"the McConstructor card opens the blocks page of this app"` в том же файле. Остальные тесты не трогать.
  - **Подготовка:** `renderRoutes([{ path: "/", element: <HomePage /> }, { path: "/ide", element: <p>python</p> }]);`
  - **Действие:** `fireEvent.click(screen.getByRole("link", { name: /Python IDE/ }));`
  - **Ожидание:** `expect(await screen.findByText("python")).toBeTruthy();`
- **Готово, когда:** как C1 (причина — ссылка уходит на полный URL сервера, текста `python` нет).
- **Проверка:** `cd web && npm test -- tests/features/home/HomePage.test.tsx -t "the Python IDE card opens" --reporter=verbose` + общая
- **Коммит:** `Test: the home page's Python IDE card leads to the new IDE`

---

## Группа D. Логика страницы

D1 → D2 → D3 по очереди (общие файлы). D4 — параллельно с любым.

### D1. Новый файл, переименовать, удалить ✅
- **Исполнитель:** sonnet
- **Зависит от:** C9
- **Файлы:** `web/src/features/python/python-editor.ts`, `web/src/features/python/FileTabs.tsx`, `web/tests/features/python/python-editor.test.ts`, `web/tests/features/python/PythonPage.test.tsx`
- **Сделать:** образец — `commitName`, `describeNameError`, `renameFile`, `deleteFile`, `nameField` из `static/js/editor.js`.
  1. **`python-editor.ts`:**
     - `FilesState` + `maxFiles: number` (`rules.max_files`; до загрузки — `FALLBACK_RULES.max_files`);
     - `addFile(typed: string): FileNameCheck` — `checkFileName(typed, имена, rules, null)`; ошибка → вернуть её, ничего не менять; иначе модель с `""`, открыть её, `changed()`, снимок;
     - `renameFile(from: string, typed: string): FileNameCheck` — `checkFileName(typed, имена, rules, from)`; то же имя — ничего не менять; иначе как `renameFile` старого (новая модель на том же месте вкладок, старая — `dispose`, открыта, если была открыта), `changed()`, снимок;
     - `deleteFile(name: string): void` — `main.py` — ничего; иначе убрать, если была открыта — открыть `main.py`, `dispose`, `changed()`, снимок. Подтверждение — в интерфейсе, не здесь;
     - добавить эти три метода в `PythonEditor` с docstring-ами.
  2. **`FileTabs.tsx`** — состояние ввода `null | { kind: "new" } | { kind: "rename"; name: string }`, значение поля, текст ошибки:
     - при `null`: после вкладок — `IconButton label={text.newFile}` (иконка `PlusIcon`); если открыт не `main.py` — `IconButton label={text.renameFile}` (`PencilIcon`) и `IconButton label={text.deleteFile}` (`TrashIcon`);
     - при вводе: вместо кнопок — `TextInput label={новый ? text.newFile : text.renameFile} isLabelHidden value placeholder={text.fileNamePlaceholder} hasAutoFocus hasSpellCheck={false} autoComplete="off"`, начальное значение — `""` или имя файла; `onEnter` — применить (`addFile`/`renameFile`); ошибка → `status={{ type: "error", message }}`, поле остаётся; успех → ввод закрыт; `onKeyDown` с `Escape` → `preventDefault`, ввод закрыт. Если `TextInput` пропускает `onBlur` (`component TextInput --props`) — уход фокуса тоже закрывает ввод, как в старом; если нет — только Escape, и строка в отчёт;
     - текст ошибки — как `describeNameError` старого (`fillIn` из `core/shared/ui-text.ts`, `max` — `maxFiles` из снимка);
     - удалить: `window.confirm(fillIn(text.confirmDeleteFile, { name: open }))` → да → `editor.deleteFile(open)`.
  3. Снять `.fails` с тестов C1–C9 (`"a new file opens empty and Start runs it"`, `"a bad file name is explained and no file is made"`, `"a file named like a Python module is refused"`, `"a file that exists is not made twice"`, `"no more files than the rules allow"`, `"Escape leaves the name and makes no file"`, `"the open file is renamed and keeps its text"`, `"the open file is deleted only after the student agrees"`, `"main.py has no rename and delete; another file has"`). Ожидания не менять.
  4. `python-editor.test.ts`, три теста:
     - `"addFile checks the name and opens the new file"`: `addFile("house")` → `{ name: "house.py" }`, открыт; `addFile("house")` → `{ error: "exists" }`; `addFile("1x")` → `{ error: "bad_name" }`; слушатель `project.onChange` вызван ровно 1 раз;
     - `"renameFile keeps the place among the tabs and the text"`: файлы `main.py`, `a.py`, `b.py` → `renameFile("a.py", "c")` → `files` = `["main.py", "c.py", "b.py"]`, текст `c.py` — прежний текст `a.py`; `renameFile("main.py", "x")` → `{ error: "entry" }`;
     - `"deleteFile of the open file opens main.py; main.py stays"`.
- **Готово, когда:** 9 тестов C1–C9 и 3 новых прошли, общая проверка зелёная.
- **Проверка:** общая + `cd web && npm test -- tests/features/python --reporter=verbose`
- **Коммит:** `Add, rename and delete files in the Python IDE`

### D2. Панель «Документация» ✅
- **Исполнитель:** sonnet
- **Зависит от:** C12, D1, A1
- **Файлы:** `web/src/features/python/DocsPanel.tsx` (новый), `web/src/features/python/PythonPage.tsx`, `web/src/features/python/FileTabs.tsx`, `web/tests/features/python/PythonPage.test.tsx`
- **Сделать:** образец — `static/js/ide/docs-panel.js`.
  1. **`DocsPanel.tsx`:**
     ```tsx
     export interface DocsPanelProps {
       /** The manifest of mc; PythonPage keeps one load for the page. */
       load: () => Promise<McApi>;
       onClose: () => void;
     }
     export function DocsPanel({ load, onClose }: DocsPanelProps): JSX.Element
     ```
     - при монтировании — `load()`; пока ждём — `Text` `docsLoading`; ошибка — `Text` `fillIn(text.docsFailed, { error: String(error) })`;
     - заголовок — `Heading level={2}` `text.docsTitle` и `IconButton label={text.close}` (иконка `XMarkIcon`) → `onClose`;
     - содержимое — `mcReference(api, locale)` (`useLocale`, пересчёт при смене языка): на модуль — `Collapsible defaultIsOpen={false}` с `trigger` = `Code` `section.title` и `Badge` с числом записей (Badge — только для чисел); внутри `Text` `section.summary` и на запись — такой же `Collapsible` с `trigger` = `Code` `entry.name`; в нём: сигнатура `Code` (вся строка одним элементом, **не** `CodeBlock`: тот режет текст на токены), `Text` `summary`, аргументы с текстом (`name` — `Code`, текст — `Text`), члены класса (`signature ?? name` — `Code`, текст — `Text`);
     - всё — текстом (никакого HTML), без `<div>`/`<span>`.
  2. **`PythonPage.tsx`:**
     - `isDocsOpen` — начальное из `localStorage.getItem("mcide.docsOpen") === "1"` (в `try`, без хранилища — закрыта); при изменении — записать `"1"`/`"0"` (в `try`, как в старом);
     - манифест для панели: `useRef<Promise<McApi> | null>`; при открытии — `editorOptions?.loadMcApi ?? loadMcApi`, если ещё нет; при ошибке — сбросить в `null` (следующее открытие загрузит снова);
     - холст: горизонтальный `Stack` на всю высоту — при открытой панели `StackItem` шириной 360 (как `asidePanel` в `Ide.tsx`; прочитать `component StackItem`) с `DocsPanel`, затем `StackItem size="fill"` со столбцом «вкладки + редактор» из B2.
  3. **`FileTabs.tsx`:** новые пропсы `isDocsOpen: boolean`, `onToggleDocs: () => void`; первым в строке — `IconButton label={text.docs}` (иконка `BookOpenIcon`), `onClick={onToggleDocs}`.
  4. Снять `.fails` с C10–C12 (`"the Documentation panel shows what mc offers and remembers it is open"`, `"the Documentation panel left open is open after a reload"`, `"the Documentation panel switches to the language picked"`).
- **Готово, когда:** 3 теста прошли, остальные тесты страницы зелёные, общая проверка зелёная.
- **Проверка:** общая + `cd web && npm test -- tests/features/python/PythonPage.test.tsx --reporter=verbose`
- **Коммит:** `Add the Documentation panel of mc to the Python IDE`

### D3. Подсказки и подчёркивание ошибок; смена языка на месте ✅
- **Исполнитель:** sonnet
- **Зависит от:** C14, D2
- **Файлы:** `web/src/features/python/python-editor.ts`, `web/tests/features/python/python-editor.test.ts`, `web/tests/features/python/PythonPage.test.tsx`
- **Сделать:**
  1. В `load` после `editor.create` (порядок как в `editor.js`): `hints = registerHints(monaco, { locale, jedi, sources: () => [...models.values()].map((model) => model.getValue()) })`; после `jedi.setFiles` — `mistakes = watchMistakes(monaco, editor, { jedi, locale })`.
  2. `setLocale(next)`: тот же язык — ничего; запомнить; не загружен — всё. Иначе (комментарий: язык подсказок задаётся при регистрации) — `hints.dispose()`, `mistakes.dispose()`, зарегистрировать оба заново с `next`. Наблюдатель сразу проверит файл, если Jedi готов, и заменит подчёркивания текстами нового языка. Файлы, модели и открытый файл не трогать. Обновить docstring `setLocale` в интерфейсе.
  3. `dispose()`: `hints?.dispose()`, `mistakes?.dispose()` до закрытия редактора; обнулить.
  4. Снять `.fails` с C13 и C14 (`"the hints of mc speak the student's language, also after a switch"`, `"a mistake is underlined before a run, in the language picked"`).
  5. `python-editor.test.ts`, два теста:
     - `"setLocale before load opens the hints in the new language"`: новый редактор, `setLocale("pt-br")` до `load` → `complete("mc.world.")` даёт `place` с `Coloca um bloco no ponto (x, y, z).`;
     - `"dispose removes the hints"`: после `dispose()` → `monaco.providers.completion` пуст, `providers.signature` пуст, `providers.hover` пуст.
- **Готово, когда:** C13, C14 и 2 новых теста прошли, общая проверка зелёная.
- **Проверка:** общая + `cd web && npm test -- tests/features/python --reporter=verbose`
- **Коммит:** `Give the Python IDE its hints and underlines, switching language in place`

### D4. Карточка Python IDE на главной ведёт на новую страницу ✅
- **Исполнитель:** sonnet
- **Зависит от:** C15
- **Файлы:** `web/src/features/home/HomePage.tsx`, `web/tests/features/home/HomePage.test.tsx`
- **Сделать:**
  1. Карточке Python IDE — `href="/ide"` (путь роутера, как у McConstructor), импорт `serverPage` убрать (сама функция в `shared/app-link.tsx` остаётся, у неё свой тест). Комментарий над карточкой — «The new Python IDE of this app (a path of the router, LinkProvider).»; шапку файла поправить: обе карточки ведут на страницы этого приложения.
  2. Снять `.fails` с `"the Python IDE card opens the IDE page of this app"`.
  3. Устаревшие ожидания (разрешено этим заданием): в тесте `"offers both modes, in Russian"` ожидание ссылки Python IDE → `toHaveAttribute("href", "/ide")`; тест `"the Python IDE card is a full URL of the server's page, so the router does not take it"` удалить.
- **Готово, когда:** тесты `HomePage` зелёные, общая проверка зелёная.
- **Проверка:** общая + `cd web && npm test -- tests/features/home/HomePage.test.tsx --reporter=verbose`
- **Коммит:** `Lead the home page's Python IDE card to the new IDE`

---

## Исправления после аудита C

Отчёт — `docs/audits/react-phase5-C.md`. Находка 3 (карточка на главной раньше D1–D3) закрывается самой группой D.

### CF1. Таймаут ожидания вкладки в тестах страницы; заглавная буква в комментарии ✅
- **Исполнитель:** sonnet
- **Зависит от:** D3 (тот же файл тестов)
- **Файлы:** `web/tests/features/python/PythonPage.test.tsx`, `web/src/features/home/HomePage.tsx`
- **Сделать:**
  1. Находка 1: в ожиданиях `findByRole("tab", { name: "house.py" })` тестов C4, C7, C8, C9 — третий аргумент `{ timeout: 15_000 }`, как в тесте B2. Сами ожидания не менять.
  2. Находка 2: `HomePage.tsx`, строка 1 — «…header. Both cards lead…».
- **Готово, когда:** общая проверка зелёная.
- **Проверка:** общая
- **Коммит:** `Wait for the file tabs as long as for the page; capitalise a comment`

---

## Исправления после аудита D

Отчёт — `docs/audits/react-phase5-D.md`. DF1–DF2 перепроверяются в аудите группы E. Находка 4 не исправляется; находка 5 (порядок ответов проверки у `lang-client`) не подтверждена — проверить в F1 сменой языка с ошибкой в коде, при сбое завести задание.

### DF1. Тест: уход фокуса закрывает ввод имени ✅
- **Исполнитель:** haiku
- **Зависит от:** CF1
- **Файлы:** `web/tests/features/python/PythonPage.test.tsx`
- **Сделать:** `it.fails("a name left by the focus closes and makes no file", …)` в конец `describe("PythonPage")`, по образцу C6 (Escape).
  - **Подготовка:** `setup()`, `await pageLoaded()`.
  - **Действие:** `fireEvent.click(screen.getByRole("button", { name: "Новый файл" }))`; `const input = screen.getByRole("textbox", { name: "Новый файл" })`; `fireEvent.change(input, { target: { value: "house" } })`; `fireEvent.blur(input)`.
  - **Ожидание:** `await waitFor(() => expect(screen.queryByRole("textbox", { name: "Новый файл" })).toBeNull())`; `expect(screen.queryByRole("tab", { name: "house.py" })).toBeNull()`; `expect(monaco.liveModels()).toEqual(["main.py"])`.
- **Готово, когда:** как C1 (причина — поле не закрывается при blur).
- **Проверка:** `cd web && npm test -- tests/features/python/PythonPage.test.tsx -t "left by the focus" --reporter=verbose` + общая
- **Коммит:** `Test: leaving the file name field closes it`

### DF2. `onBlur` у ввода имени; панель «Документация» — `LayoutPanel`; тест `dispose` подсказок ✅
- **Исполнитель:** sonnet
- **Зависит от:** DF1
- **Файлы:** `web/src/features/python/FileTabs.tsx`, `web/src/features/python/PythonPage.tsx`, `web/tests/features/python/PythonPage.test.tsx`, `web/tests/features/python/python-editor.test.ts`
- **Сделать:**
  1. Находка 1: `TextInput` пропускает `onBlur` в `<input>` (`BaseProps` → `React.HTMLAttributes`). В `FileTabs.tsx` — `onBlur`, который закрывает ввод без создания файла, как Escape (образец — `static/js/editor.js:358–362`). Если Enter уже применил имя, blur ничего не делает. Снять `.fails` с DF1.
  2. Находка 2: убрать `DOCS_WIDTH` и `style` у `StackItem`; панель «Документация» — `LayoutPanel` (`width={360}`, `label`, `hasDivider`) в `start` вложенного `Layout`, по образцу панели урока в `web/src/features/ide/Ide.tsx`. Прочитать `npx @astryxdesign/cli@0.7.21 component LayoutPanel`. Тесты C10–C12 должны проходить без правок.
  3. Находка 3: в тесте «dispose removes the hints» перед `dispose()` — `toHaveLength(1)` для `signature` и `hover`.
- **Готово, когда:** общая проверка зелёная; `grep -n "style=" web/src/features/python/PythonPage.tsx` — только контейнер Monaco.
- **Проверка:** общая
- **Коммит:** `Close the file name on blur and give the Documentation panel a LayoutPanel`

---

## Группа E. Объяснение ошибки и переход к строке

**Решения Максима (2026-12-10), по вопросам planner:** переход к строке — сам, без клика; переход — в файл, открытый при «Старте» (номер строки `ErrorDetails.line` относится к нему); под объяснением — весь трейсбек; тексты для Python из E5 приняты.

Объём решён Максимом 2026-12-10: объяснение ошибки на языке ученика + переход к строке; протокол воркера и API не меняются. Группа расписана на `cff8cd1`.

**Как устроено** (решения planner для этой группы; они в границах заглушки и не трогают общий IDE, консоль и `ui-text.ts`):
- **Объяснение** — `explainError` у `PythonEditor` (`RunPage.explainError` из `features/ide/run-session.ts` уже есть: `run-session` пишет `message` ошибкой, а `technical` — системной строкой `Python: {error}` через `pythonDetails`). Тексты — объяснения McConstructor (`EXPLANATIONS`, `FALLBACK` из `core/constructor/errors.ts`), но там, где они говорят о блоках («блоком из «Переменных»», «блок «ждать»», «из списка», «номера с 1»), — свой текст для Python из нового `features/python/python-errors.ts` (E5). `core/constructor/errors.ts` не меняется.
- **Строка Python ниже** — весь трейсбек (`error` воркера, уже обрезанный до файлов ученика), а не только `Тип: сообщение`, как в блоках: старая `/ide` показывала трейсбек, и в нём строки других файлов, к которым переход не ведёт.
- **Переход к строке — сам, без клика**, как стрелка McConstructor появляется сама: при ошибке редактор открывает файл, который запускали, ставит курсор в начало строки `details.line` и прокручивает её в середину (`setPosition`, `revealLineInCenter`). Кликабельная строка в консоли потребовала бы правки общего `components/Console.tsx` и нового текста в `ui-text.ts` — вне границ.
- **Какой файл.** `ErrorDetails.line` — последняя строка **запущенного** файла (`pylib/atlantic_school/_report.py`, `describe(exc, entry)`; воркер передаёт `entry`), а запускается открытый файл. Поэтому переход ведёт в файл, который был открыт при «Старте» (запоминается в `onRunStart`), — обычно `main.py`. Ошибка глубже, в импортированном файле, даёт строку вызова в запущенном файле; переход в другие файлы — не сейчас (нужно поле протокола).
- `details.line === null`, файл с тех пор удалён или переименован, редактор закрыт — ничего не двигается, объяснение всё равно в консоли.

Порядок: E1 и E5 — без зависимостей, с непересекающимися файлами, их можно делать параллельно друг с другом и с CF1. E2 → E3 → E4 — один файл тестов, строго по очереди и **после CF1** (CF1 правит тот же `PythonPage.test.tsx`). E6 — последним. Правила 1–12 действуют; новых ключей `ui-text.ts` нет.

### E1. Обвязка: курсор и прокрутка к строке в поддельном Monaco ✅
- **Исполнитель:** sonnet
- **Зависит от:** —
- **Файлы:** `web/tests/features/python/fake-monaco.ts`, `web/tests/features/python/fake-monaco.test.ts`
- **Сделать:**
  1. `FakeEditor` (интерфейс и `create`) — как в настоящем Monaco (`editor.api.d.ts`: `getPosition`, `setPosition`, `revealLineInCenter`):
     - `getPosition(): Position | null` — `{ lineNumber: 1, column: 1 }`, если у редактора есть модель, иначе `null`;
     - `setPosition(position: Position): void` — запоминает копию;
     - `setModel(next)` — кроме нынешнего, сбрасывает позицию: `{ lineNumber: 1, column: 1 }` при модели, `null` без неё (как настоящий редактор без сохранённого состояния вида);
     - `revealLineInCenter(lineNumber: number): void` — запоминает номер строки; `setModel` его не сбрасывает;
     - `lastCentered(): number | null` — служебное для тестов: последняя строка из `revealLineInCenter`, `null` до первого вызова.
  2. В объект, который возвращает `fakeMonaco()`, рядом с `type` и `pressCtrlEnter`:
     - `/** The cursor of the last editor. */ position(): Position | null` — `editors.at(-1)?.getPosition() ?? null`;
     - `/** The last line the last editor brought to the middle (revealLineInCenter), or null. */ centeredLine(): number | null` — `editors.at(-1)?.lastCentered() ?? null`.
  3. Шапка файла: в «What it can:» добавить «the cursor and bringing a line to the middle».
  4. `fake-monaco.test.ts`, новый тест `"the cursor starts on line 1 of the shown model; a line brought to the middle is remembered"`: две модели `a.py`, `b.py` (`Uri.file`); `editor.create(document.createElement("main"), { model: a })` → `fake.position()` = `{ lineNumber: 1, column: 1 }`, `fake.centeredLine()` = `null`; `setPosition({ lineNumber: 3, column: 2 })` и `revealLineInCenter(3)` → `position()` = `{ lineNumber: 3, column: 2 }`, `centeredLine()` = `3`; `setModel(b)` → `position()` = `{ lineNumber: 1, column: 1 }`, `centeredLine()` = `3`; `setModel(null)` → `position()` = `null`.
- **Готово, когда:** новый тест и все тесты `tests/features/python` зелёные, общая проверка зелёная.
- **Проверка:** общая + `cd web && npm test -- tests/features/python --reporter=verbose`
- **Коммит:** `Give the fake Monaco a cursor and a line brought to the middle`

### E2. Тест: ошибка запуска объясняется по-русски, трейсбек ниже ✅
- **Исполнитель:** haiku
- **Зависит от:** CF1 (тот же файл)
- **Файлы:** `web/tests/features/python/PythonPage.test.tsx`
- **Сделать:** `it.fails("a run error is explained in the student's language, the traceback below", …)` в конец `describe("PythonPage")`. В импорт из `"@testing-library/react"` добавить `within`.
  - **Подготовка:** `const { runner } = setup(); await pageLoaded(); await readyToRun(runner);` (`setup`, `pageLoaded`, `readyToRun` — в начале этого файла).
  - **Действие:**
    1. `fireEvent.click(screen.getByRole("button", { name: "Старт" }));`
    2. ```ts
       act(() =>
         runner.handlers.onError!(
           'Traceback (most recent call last):\n  File "main.py", line 2, in <module>\nWrongTypeError: x must be a number',
           { type: "WrongTypeError", message: "x must be a number", code: "not_a_number", field: "x", name: null, line: 2 },
         ),
       );
       ```
  - **Ожидание:**
    - `const log = within(screen.getByRole("log"));`
    - `await waitFor(() => expect(log.getByText("Здесь (x) нужно число, а пришло что-то другое. Наверное, в переменной лежит текст.")).toBeTruthy());`
    - `expect(log.getByText(/^Python: Traceback \(most recent call last\):/)).toBeTruthy();`
  - **Причина падения до E6:** объяснения нет, в консоли только трейсбек — `getByText` не находит текст объяснения.
  - **Запуск:** `cd web && npm test -- tests/features/python/PythonPage.test.tsx -t "a run error is explained in the student's language, the traceback below" --reporter=verbose`
- **Готово, когда:** тест есть с `it.fails`, падает (как `it`) на ожидании объяснения, общая проверка зелёная.
- **Проверка:** общая
- **Коммит:** `Test that a run error in the Python IDE is explained above its traceback`

### E3. Тест: опечатка в имени объясняется с именем, на португальском после смены языка ✅
- **Исполнитель:** haiku
- **Зависит от:** E2 (тот же файл)
- **Файлы:** `web/tests/features/python/PythonPage.test.tsx`
- **Сделать:** `it.fails("a misspelt name is explained with the name, in the language picked", …)` в конец `describe("PythonPage")`.
  - **Подготовка:** `const { runner } = setup(); await pageLoaded(); act(() => runner.ready());`
  - **Действие:**
    1. `await switchToPortuguese();` (помощник в начале файла)
    2. `await waitFor(() => expect(screen.getByRole("button", { name: "Executar" })).not.toHaveAttribute("aria-disabled"));`
    3. `fireEvent.click(screen.getByRole("button", { name: "Executar" }));`
    4. ```ts
       act(() =>
         runner.handlers.onError!(
           'Traceback (most recent call last):\n  File "main.py", line 1, in <module>\nNameError: name \'pirnt\' is not defined',
           { type: "NameError", message: "name 'pirnt' is not defined", code: null, field: null, name: "pirnt", line: 1 },
         ),
       );
       ```
  - **Ожидание:**
    - `await waitFor(() => expect(within(screen.getByRole("log")).getByText("O Python não conhece o nome «pirnt». Confira se não há erro de digitação e se você deu um valor a ele antes.")).toBeTruthy());`
  - **Причина падения до E6:** объяснения нет — текст не найден.
  - **Запуск:** `cd web && npm test -- tests/features/python/PythonPage.test.tsx -t "a misspelt name is explained with the name, in the language picked" --reporter=verbose`
- **Готово, когда:** тест есть с `it.fails`, падает (как `it`) на ожидании текста, общая проверка зелёная.
- **Проверка:** общая
- **Коммит:** `Test that a misspelt name in the Python IDE is explained in the language picked`

### E4. Тест: ошибка ведёт к своей строке в запущенном файле ✅
- **Исполнитель:** haiku
- **Зависит от:** E1 (`monaco.position()`, `monaco.centeredLine()`), E3 (тот же файл)
- **Файлы:** `web/tests/features/python/PythonPage.test.tsx`
- **Сделать:** `it.fails("a run error takes the cursor to its line in the file that ran", …)` в конец `describe("PythonPage")`.
  - **Подготовка:**
    ```ts
    const files = {
      "main.py": "import house\nhouse.build()\n",
      "house.py": 'def build():\n    mc.world.place("a", 0, 0, "stone")\n',
    };
    const { runner, monaco } = setup({ projects: [{ id: 1, name: "Дом", files }], remembered: 1 });
    await screen.findByRole("tab", { name: "house.py" }, { timeout: 15_000 });
    await readyToRun(runner);
    ```
  - **Действие:**
    1. `fireEvent.click(screen.getByRole("button", { name: "Старт" }));` и `expect(runner.runs[0]!.entry).toBe("main.py");`
    2. Пока программа идёт, ученик смотрит другой файл: `fireEvent.click(fileTab("house.py"));` и `expect(openTab()).toBe("house.py");`
    3. ```ts
       act(() =>
         runner.handlers.onError!(
           'Traceback (most recent call last):\n  File "main.py", line 2, in <module>\n  File "house.py", line 2, in build\nWrongTypeError: x must be a number',
           { type: "WrongTypeError", message: "x must be a number", code: "not_a_number", field: "x", name: null, line: 2 },
         ),
       );
       ```
  - **Ожидание:**
    - `await waitFor(() => expect(openTab()).toBe("main.py"));`
    - `expect(monaco.position()).toEqual({ lineNumber: 2, column: 1 });`
    - `expect(monaco.centeredLine()).toBe(2);`
  - **Причина падения до E6:** вкладка остаётся `house.py` — `waitFor` на `openTab()` падает.
  - **Запуск:** `cd web && npm test -- tests/features/python/PythonPage.test.tsx -t "a run error takes the cursor to its line in the file that ran" --reporter=verbose`
- **Готово, когда:** тест есть с `it.fails`, падает (как `it`) на `openTab()`, общая проверка зелёная.
- **Проверка:** общая
- **Коммит:** `Test that a run error in the Python IDE takes the cursor to its line`

### E5. Объяснения ошибок словами Python: `python-errors.ts` ✅
- **Исполнитель:** sonnet
- **Зависит от:** —
- **Файлы:** `web/src/features/python/python-errors.ts` (новый), `web/tests/features/python/python-errors.test.ts` (новый)
- **Сделать:** модуля ещё нет, поэтому тесты идут вместе с кодом (правило 5). `core/constructor/errors.ts` не менять, только импортировать.
  1. **`python-errors.ts`:**
     - шапка (англ.): the Python IDE explains a failed run with the explanations of McConstructor (core/constructor/errors.ts); where those speak of blocks, the Python wording below replaces them by the same id;
     - `export const PYTHON_EXPLANATIONS: readonly Explanation[]` (`Object.freeze`, тип `Explanation` из `core/constructor/errors.ts`), записи с теми же `id`, что в `EXPLANATIONS`; `when` — свои маленькие `byCode`/`byType` в модуле (в ядре они не экспортируются). Тексты (ru / pt-br) — **дословно**:
       | id | when | ru | pt-br |
       |---|---|---|---|
       | `not_a_text` | код `not_a_text` | Здесь ({arg}) нужен текст в кавычках, например "stone", а пришло что-то другое. | Aqui ({arg}) precisa de um texto entre aspas, como "stone", mas veio outra coisa. |
       | `unknown_block` | код `unknown_block` | Minecraft не знает такой блок. Проверь id: латинские буквы и _, например "red_bed". | O Minecraft não conhece esse bloco. Confira o id: letras e _, por exemplo "red_bed". |
       | `unknown_item` | код `unknown_item` | Minecraft не знает такой предмет, или его нельзя взять в руки, как воду. Проверь id, например "spyglass". | O Minecraft não conhece esse item, ou não dá para segurá-lo, como a água. Confira o id, por exemplo "spyglass". |
       | `unknown_particle` | код `unknown_particle` | Minecraft не знает такие частицы, или им нужен цвет. Проверь id, например "heart". | O Minecraft não conhece essas partículas, ou elas precisam de cor. Confira o id, por exemplo "heart". |
       | `unknown_sound` | код `unknown_sound` | Minecraft не знает такой звук. Проверь id, например "entity.cat.ambient". | O Minecraft não conhece esse som. Confira o id, por exemplo "entity.cat.ambient". |
       | `unknown_effect` | код `unknown_effect` | Minecraft не знает такой эффект. Проверь id, например "speed". | O Minecraft não conhece esse efeito. Confira o id, por exemplo "speed". |
       | `too_many_blocks` | код `too_many_blocks` | Слишком большая область. Сделай mc.world.fill поменьше или раздели её на части. | Área grande demais. Faça um mc.world.fill menor ou divida em partes. |
       | `queue_full` | код `queue_full` | Слишком много команд подряд. Добавь в цикл mc.wait(1). | Comandos demais seguidos. Coloque mc.wait(1) no laço. |
       | `invalid_argument` | код `invalid_argument` | Сервер не принял значение ({arg}). Проверь, что ты передаёшь в функцию. | O servidor não aceitou o valor ({arg}). Confira o que você passa para a função. |
       | `variable_without_value` | тип `NameError` | Python не знает имя «{name}». Проверь, нет ли опечатки и дал ли ты ему значение раньше. | O Python não conhece o nome «{name}». Confira se não há erro de digitação e se você deu um valor a ele antes. |
       | `list_no_number` | тип `IndexError` | В списке нет элемента с таким номером. В Python номера идут с 0, последний — на 1 меньше длины списка. | A lista não tem item com esse número. Em Python os números começam em 0, e o último é o tamanho da lista menos 1. |
       | `number_and_text` | тип `TypeError` **и** `message` подходит под `/unsupported operand type|not supported between instances|can only concatenate|can't multiply sequence/` | тот же текст, что у `number_and_text` в `EXPLANATIONS` | тот же |

       Комментарий над `number_and_text`: in McConstructor every TypeError mixes a number and a text; in Python it is also a call with missing or extra arguments, which this text would explain wrong.
     - `export function explainPythonError(details: ErrorDetails, locale: Locale): string` (docstring): первая подходящая запись `PYTHON_EXPLANATIONS`; если нет — первая подходящая из `EXPLANATIONS`, чьего `id` нет в `PYTHON_EXPLANATIONS` (множество id — константа модуля); если нет — `FALLBACK[locale]`. Подстановка — `fillIn` из `core/shared/ui-text.ts` с `{ arg: details.field ?? "?", name: details.name ?? "?", message: details.message, type: details.type }` (в Python аргумент называется как в коде: `x`, `block`).
  2. **`python-errors.test.ts`** (`ErrorDetails` строить помощником `details(partial)` с `code: null, field: null, name: null, line: null`):
     - `"each Python explanation replaces one of McConstructor's and has every language"`: каждый `id` есть среди `EXPLANATIONS`; id не повторяются; для каждого `LOCALES` (`core/shared/locale.ts`) текст непустой;
     - `"an mc error is explained with the argument as the code names it"`: `{ type: "WrongTypeError", message: "bad", code: "not_a_number", field: "x" }`, `"ru"` → `"Здесь (x) нужно число, а пришло что-то другое. Наверное, в переменной лежит текст."`;
     - `"a NameError names the name in words of Python"`: `{ type: "NameError", message: "name 'pirnt' is not defined", name: "pirnt" }`, `"ru"` → `"Python не знает имя «pirnt». Проверь, нет ли опечатки и дал ли ты ему значение раньше."`;
     - `"an IndexError counts from 0"`: `{ type: "IndexError", message: "list index out of range" }`, `"ru"` → текст `list_no_number` из таблицы;
     - `"a TypeError of a call is not taken for a number and a text"`: `{ type: "TypeError", message: "place() missing 1 required positional argument: 'block'" }`, `"ru"` → `"Программа остановилась с ошибкой (TypeError)."`; `{ type: "TypeError", message: "unsupported operand type(s) for +: 'int' and 'str'" }`, `"ru"` → `"Здесь смешаны число и текст. Считать и сравнивать по размеру можно только числа."`;
     - `"a full queue asks for mc.wait, in Portuguese too"`: `{ type: "MinecraftError", message: "busy", code: "queue_full" }`, `"pt-br"` → `"Comandos demais seguidos. Coloque mc.wait(1) no laço."`.
- **Готово, когда:** 6 тестов прошли, общая проверка зелёная.
- **Проверка:** общая + `cd web && npm test -- tests/features/python/python-errors.test.ts --reporter=verbose`
- **Коммит:** `Word the explanations of run errors for Python`

### E6. Объяснение ошибки и переход к строке в `python-editor` ✅
- **Исполнитель:** sonnet
- **Зависит от:** E1, E2, E3, E4, E5
- **Файлы:** `web/src/features/python/python-editor.ts`, `web/tests/features/python/python-editor.test.ts`, `web/tests/features/python/PythonPage.test.tsx`
- **Сделать:** `PythonPage.tsx` не меняется: он уже отдаёт редактор в `Ide page={editor}`, а `run-session` зовёт `page.onRunStart` и `page.explainError`.
  1. **`python-editor.ts`:**
     - в интерфейс `PythonEditor` — обязательные `onRunStart(): void` (docstring: remembers the open file: the worker runs it, and the line of an error is a line of it) и `explainError(error: string, details: ErrorDetails | null): ExplainedError | null` (docstring: the explanation in the student's language, the traceback below; takes the cursor to the line of the error in the file that ran). Типы — `import type` из `core/protocol.ts` и `features/ide/run-session.ts`;
     - в замыкании `let ranFile: string | null = null`; `onRunStart` — `ranFile = editor ? getEntry() : null`;
     - `explainError(error, details)`: `details === null` → `null` (Python не запустился — `run-session` и так не зовёт, но контракт допускает); иначе `const message = explainPythonError(details, settings.locale)` (E5); если `details.line !== null` — `showLine(ranFile, details.line)`; вернуть `{ message, technical: error }`;
     - `showLine(name, line)`: нет `editor`, `name === null` или `!models.has(name)` (файл удалили или переименовали после «Старта») — ничего; иначе `openFile(name)` (он сам `setModel`, `focus`, `refresh`), **затем** `editor.setPosition({ lineNumber: line, column: 1 })` и `editor.revealLineInCenter(line)` — порядок важен: `setModel` сбрасывает курсор;
     - `dispose()` — `ranFile = null`; `project.open`/`reset` его не трогают (проверка `models.has` в `showLine` хватает);
     - шапка файла — строка: a failed run is explained in the student's language (python-errors.ts), and the cursor goes to the line of the error in the file that ran (ErrorDetails.line; the protocol knows no other file).
  2. Снять `.fails` с `"a run error is explained in the student's language, the traceback below"`, `"a misspelt name is explained with the name, in the language picked"`, `"a run error takes the cursor to its line in the file that ran"`. Ожидания не менять.
  3. **`python-editor.test.ts`**, через `opened()` (в начале файла), три теста:
     - `"explainError explains in the editor's language and keeps the traceback"`: `editor.setLocale("pt-br")`; `editor.onRunStart()`; `editor.explainError("Traceback…", { type: "WrongTypeError", message: "bad", code: "not_a_number", field: "x", name: null, line: null })` → `{ message: "Aqui (x) precisa de um número, mas veio outra coisa. Talvez a variável tenha um texto.", technical: "Traceback…" }`; `editor.explainError("boom", null)` → `null`;
     - `"an error takes the cursor to its line in the file that ran"`: `editor.project.open(projectOf({ "main.py": "", "a.py": "x\ny\nz" }))`; `editor.openFile("a.py")`; `editor.onRunStart()`; `editor.openFile("main.py")`; `explainError("Traceback…", { …, line: 3 })` → `editor.getSnapshot().open` = `"a.py"`, `monaco.position()` = `{ lineNumber: 3, column: 1 }`, `monaco.centeredLine()` = `3`;
     - `"an error without a line, or of a file gone since the run, moves nothing"`: тот же проект; `openFile("a.py")`; `onRunStart()`; `openFile("main.py")`; `explainError(…, line: null)` → открыт `main.py`, `monaco.centeredLine()` = `null`; затем `openFile("a.py")`; `onRunStart()`; `deleteFile("a.py")`; `explainError(…, line: 2)` → открыт `main.py`, `monaco.centeredLine()` = `null`.
- **Готово, когда:** 3 теста E2–E4 и 3 новых прошли, остальные тесты `tests/features/python` зелёные, общая проверка зелёная.
- **Проверка:** общая + `cd web && npm test -- tests/features/python --reporter=verbose`
- **Коммит:** `Explain run errors in the Python IDE and take the cursor to their line`
- **Сделано в:** `ae2d5e2` (параллельная сессия уроков закоммитила всё рабочее дерево вместе с файлами E6; отдельного коммита E6 нет, история не переписывалась).

---

## Исправления после аудита E

Отчёт — `docs/audits/react-phase5-E.md`. Находка 2 не исправляется. Находка 3 — пункт F1. Находка 4 (формат `run-functions.test.ts`, закоммиченный `web/tsconfig.tsbuildinfo`) — работа уроков, передана Максиму.

### EF1. `LayoutContent` без отступов вокруг редактора ✅
- **Исполнитель:** opus (одна строка, сделал оркестратор)
- **Файлы:** `web/src/features/python/PythonPage.tsx`
- **Сделано:** `<LayoutContent padding={0}>`, как в `Ide.tsx`: вложенный `Layout` сбрасывает внешний `padding={0}`. Коммит `c41f47a`.

---

## Группа F. Закрытие (оркестратор)

### F1. Проверка вручную в браузере ✅

> **Итог F1 (2026-12-11, оркестратор).** Headless Chrome через DevTools-протокол, отдельный API на `:8002` (на `:8001` с 2026-12-09 работает чужой uvicorn — не тронут), SQLite в scratchpad, временный Redis в контейнере на `:6380`, плагин отключён. Прошло:
> - изоляция (`crossOriginIsolated`); чанк `monaco-*.js` на `/next/` и `/next/blocks` не грузится, на `/next/ide` грузится; подсветка Python, шрифт JetBrains Mono (`document.fonts.check`); редактор без отступов (после EF1), меняет размер с окном;
> - `print`, `print("<b>x</b>")` — текстом; «Стоп» на `while True` и `mc.wait(30)` — около 175 мс (в консоли браузера известный `KeyboardInterrupt`);
> - подчёркивание `pirnt` до запуска; объяснение «Python не знает имя «pirnt»…» на русском, трейсбек ниже, курсор на строке ошибки (E);
> - подсказки `mc.` (модули и функции), подсказка аргументов `place(` с текстом на языке ученика;
> - «Документация»: открывается, модули `mc`, после перезагрузки открыта;
> - новый файл, `import house` из `main.py`, своя история отмены у каждого файла, переименование, удаление с подтверждением; уход фокуса закрывает ввод имени (DF2);
> - Ctrl+S → «Мои проекты» с полем названия; проект сохранён (`language: python`), после перезагрузки открывается;
> - смена языка на pt-br с кодом в редакторе: документация, подсказки и подчёркивание на португальском, код на месте (находка 5 аудита D не воспроизвелась); находка 3 аудита E не воспроизвелась (поле имени остаётся открытым при переходе к строке ошибки);
>
> Найдено и исправлено: отступы вокруг редактора (EF1, `c41f47a`); в окне 400 px панель «Документация» занимала всё и оставляла редактору 40 px — ширина `min(360px, 40vw)`, как в старой странице (`00cb207`), после исправления редактору 240 px.
>
> Ещё: в консоли браузера нет ошибок `MonacoEnvironment` и COEP; Jedi загрузился (`Loaded jedi, parso`); наведение на подчёркивание показывает текст ошибки (на португальском после смены языка); в «Моих проектах» — только Python-проект.
>
> **Не проверено вручную** (покрыто тестами страницы и редактора): Ctrl+Enter, 3.11 (запуск открытого не-`main.py` файла), 3.13 (плохие имена — тесты C2–C5), 3.16 наведение на функцию `mc`, 3.18 подсказки своего модуля, 5.1–5.8 кроме сохранения и открытия после перезагрузки.
>
> **Не проверено:** пункты с миром (3.3, 3.4, 3.7–3.9 в мире) — по той же причине, что в D1 фазы 6 (второй API с отдельной базой заменил бы белый список беты; API беты — старая сборка): Максим проверяет после выкладки (фаза 7). 409 в двух вкладках — общий `project-session` проверен в D1 фазы 6. Светлая тема — редактор тёмный по решению Максима.
- **Исполнитель:** opus
- **Зависит от:** B, C, D (и E, если её делают)
- **Файлы:** — (ничего не коммитится); находки — `docs/bugs-found.md`, ошибки переноса — задания в группе исправлений
- **Сделать:** как D1 фазы 6: отдельный API на `:8001` (SQLite в scratchpad, Redis db 15, плагин отключён, `COOKIE_SECURE=false`), `cd web && npm run build`, `http://localhost:8001/next/ide`, headless Chrome через DevTools-протокол. Docker-стек беты на `:8000` не трогать. Пункты `docs/manual-test-checklist.md` (1.1, 2.4, раздел 3, раздел 5, раздел 6) для `/next/ide`:
  - **без мира:** `crossOriginIsolated`; на `/next/` и `/next/blocks` чанк `monaco-*.js` не грузится, на `/next/ide` грузится; воркер редактора запускается (нет ошибок `MonacoEnvironment`/COEP в консоли), подсветка Python есть; редактор занимает всё место между вкладками и консолью и меняет размер с окном, узкое окно 400 px; шрифт — моноширинный; 3.1, 3.2, 3.5, 3.6 (`print`, «Стоп» на `while True` и `mc.wait`), 3.10–3.13 (вкладки, `import`, плохие имена, переименовать/удалить, запуск открытого файла), у каждого файла своя история отмены (Ctrl+Z после переключения вкладок), 3.14–3.19 (подсказки `mc`, аргументы, наведение, Jedi после загрузки, свой модуль, подчёркивания), Ctrl+Enter, Ctrl+S; панель «Документация» (открыть, модули, после перезагрузки открыта); 2.4 и смена языка с несохранёнными файлами (подсказки, подчёркивания, документация на португальском, файлы на месте); проекты 5.1–5.8 (в «Моих проектах» только Python-проекты), 409 в двух вкладках; 6.3 (`print("<b>x</b>")` — текстом);
  - **с миром** (3.3, 3.4, 3.7–3.9) — на Docker-стеке беты с `mc`, как разрешено для фазы 6: отдельный тестовый пользователь, коротко, данные и чужие аккаунты не трогать. Если API беты на старой сборке — пункты отложить до выкладки (фаза 7) и записать.
- **Готово, когда:** всё проверенное работает как на старой `/ide`, кроме изменений из «Решений»; расхождения записаны.

### F2. Документы ✅
- **Исполнитель:** opus
- **Зависит от:** F1 и итоговый аудит без `important`
- **Файлы:** `docs/PLAN_react_migration.md`, `docs/PLAN.md`, `CLAUDE.md`, `docs/manual-test-checklist.md`, `docs/architecture.md` (если описывает загрузку Monaco), `docs/design.md` (тема редактора)
- **Сделать:**
  - статус и итог фазы 5 в `PLAN_react_migration.md` и `docs/PLAN.md`;
  - `CLAUDE.md`: структура `web/src` — `features/python/` (`PythonPage`, `python-editor`, `monaco-kit`, `FileTabs`, `DocsPanel`), `core/ide/reference.ts`, чанк `monaco`; блок Astryx не трогать; изменения показать Максиму;
  - чек-лист: пометка у 3.7–3.8 по решению Максима о группе E;
  - аудиты групп и итоговый делает `auditor` (`docs/audits/react-phase5-<группа>.md`, `react-phase5-final.md`); после закрытия этот файл переезжает в `docs/plans/done/`.
