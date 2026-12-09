# Фаза 6 по заданиям: McConstructor на `/next/blocks`

Общий план — `docs/PLAN_react_migration.md`, фаза 6. Одно задание = один коммит. Задания одной группы идут по порядку номеров, если в «Зависит от» не сказано иначе. План составлен на коммите `38649ff`.

**Фаза 6 идёт раньше фазы 5** (решение Максима 2026-12-09: конструктор — приоритет). Поэтому здесь делается и то, что итог фазы 4 относил к фазе 5:
- ленивый маршрут редактора под `RequireSession` (B3);
- разбиение сборки (B5);
- `EditorPage.dispose` для страниц в SPA (A5).

Фаза 5 потом повторит это для `/ide` по образцу `/blocks`.

**Что получится.** На `/next/blocks` (после входа) работает McConstructor:
- рамка — `EditorShell` фазы 4 на Astryx: «Старт»/«Стоп», точка Python, проект, меню аккаунта;
- внутри — Blockly из npm: тулбокс по категориям, тема на токенах Astryx, шрифт Inter, значки блока справа (рендерер `mc`), стрелка ошибки на блоке;
- проекты сохраняются и открываются через готовые `ProjectPanel` и `core/shared/project-session.ts`;
- язык меняется без перезагрузки: тулбокс и тексты блоков переключаются, программа и проект остаются;
- Blockly грузится только на этой странице (отдельный чанк).

Карточка McConstructor на главной `/next/` ведёт сюда. Python IDE остаётся на старой `/ide`, пока не пройдёт фаза 5.

## Что уже есть (проверено на `38649ff`)

- **`web/src/core/constructor/`** (фаза 3):
  - `registry` (`BLOCKS`, `BLOCK_BY_TYPE`, `ENTRY_TYPES`, `installBlocks`, `workspaceToProgram`);
  - `define`, `program`, `generator-helpers`, `errors` (`explainError`, `locateError`), `toolbox` (`buildToolbox`), `categories`, `renderer` (`registerRenderer`, `RENDERER_NAME`);
  - `project` (`PROJECT_FORMAT`, `toProject`, `readProject`, `createDraftStore`);
  - `workspace` — **только** `STARTER` и `replaceWorkspace`; `createWorkspace`, `loadBlockFont`, тема и неподвижный масштаб тулбокса не перенесены;
  - все `blocks/**`.
- **Тесты ядра:** `web/tests/core/constructor/`. `harness.ts` ставит блоки на русском в общий `Blockly` из npm (`installBlocks(..., "ru")` при импорте) и даёт `underWhenRun`, `toPython`, `openWorkspace`, `exampleState`, `scriptBodies`, `failOnBlocklyWarnings`. `renderer.test.ts` показывает, что `Blockly.inject` работает в jsdom.
- **Фаза 4:**
  - `features/shell/EditorShell.tsx` — `EditorPage` с полями `load`, `getFiles`, `getEntry?`, `onRunStart?`, `explainError?`, `project?`; пропсы `runner`, `createApi`;
  - `features/shell/run-session.ts`, `components/{RunButton,PythonStatus,ProjectPanel,ProjectsDialog,AccountMenu}.tsx`;
  - `shared/i18n.tsx` (`useLocale`), `features/auth/session.tsx` (`RequireSession`);
  - обвязка тестов: `tests/render.tsx` (`renderRoutes`, `testSession`), `tests/features/shell/fake-runner.ts` (`fakeRunner`), `tests/components/fake-projects.ts` (`fakeApi`).
- **Не перенесено** (делает эта фаза): `static/js/constructor/main.js`, `blockly-loader.js`, `error-marker.js`, часть `workspace.js`, `static/blocks.html`, `static/css/constructor.css`.
- **jsdom 30:** нет `ResizeObserver` и `document.fonts`. Подмены добавляет A3.
- **Сборка сейчас:** `index-*.js` 1064 kB, предупреждение Vite о чанке > 500 kB. Пробная сборка с отдельными группами даёт `react` ~314 kB и `astryx` ~890 kB. Blockly из npm (core + blocks + python + два языка) — около 900 kB.

## Решения

Подтверждено Максимом (2026-12-09):
- фаза 6 раньше фазы 5;
- рамка страницы — Astryx, блоки — Blockly;
- цвета темы Blockly — из токенов, где можно;
- язык меняется без перезагрузки.

Остальное предложил planner; таблицу ниже Максим подтвердил 2026-12-09. Ответы на вопросы planner (2026-12-09):
- новые блоки до фазы 7 — только в `web/`; на новую страницу переключиться вскоре после фазы 6;
- черновик в фазе 6 не добавлять; пункт 4.8 чек-листа поправить по тому, что D1 увидит на старой и новой странице;
- D1 проверяет пункты с миром на Docker-стеке беты с `mc`, коротко и с отдельным тестовым пользователем; данные и чужие аккаунты не трогать;
- сборка — как в B5 (`react`, `astryx`, `blockly`, порог 1200 kB).

| Вопрос | Решение |
|---|---|
| Смена языка | Рабочая область **не** пересоздаётся. Порядок: `Blockly.setLocale` с текстами Blockly нового языка → блоки определяются заново на новом языке (`localizeBlocks`, A1) → `workspace.updateToolbox(...)` → программа перезагружается в ту же рабочую область (`replaceWorkspace(Blockly, ws, save(ws))`). Сохраняются масштаб, прокрутка, подписки `onChange` и id блоков. Стрелка ошибки снимается. История отмены начинается заново (как после открытия проекта) |
| Черновик вкладки (`createDraftStore`) | Не используется: он был нужен только потому, что старая страница перезагружалась при смене языка. Модуль в `core` остаётся (им пользуется старый `static/js` до фазы 7). См. вопрос 2 в отчёте planner про пункт 4.8 чек-листа |
| Тема Blockly | `workspaceBackgroundColour`, `toolbox*`, `flyout*`, `scrollbarColour`, `insertionMarkerColour` — `var(--color-…)`: Blockly ставит их через `style.setProperty` или CSS, поэтому они следуют светлой и тёмной теме. Сетка и курсор — SVG-атрибуты, а там `var()` не работает: для них литералы с комментарием. Цвета категорий и блоков не меняются |
| Шрифт | Блоки — `"Inter Variable"` 600 12pt, тот же, что у темы `school`. Подписи категорий тулбокса — `Blockly.Css.register` с токенами `--font-family-body`, `--font-size-sm` (замена правил из `constructor.css`) |
| Медиа Blockly | Спрайты, звуки и курсоры из `node_modules/blockly/media` копирует в `dist/blockly-media/` небольшой плагин в `vite.config.ts`; в dev он же их отдаёт. URL — `BLOCKLY_MEDIA_URL` в `core/config.ts`. Не CDN |
| Контейнер Blockly | `<main ref={…}>` с `style={{ height: "100%" }}`: Blockly нужен DOM-элемент, у Astryx такого компонента нет. Это исключение из правила «без `<div>`»: семантический тег без раскладки |
| Маршрут | `/blocks` под `RequireSession`, страница — `React.lazy` + `Suspense fallback={null}` |
| Сборка | Группы чанков `react`, `astryx`, `blockly` (`build.rolldownOptions.output.codeSplitting`); `chunkSizeWarningLimit: 1200`, потому что Astryx и Blockly — по одному куску больше 500 kB. Blockly не попадает в `index.html` |
| Главная | Карточка McConstructor — `as={AppLink}` на `/blocks` этого приложения. Карточка Python IDE — по-прежнему старая `/ide` |
| Консоль | У страницы блоков её нет, как у старой: `EditorShell` без `hasConsole`, с `hasPythonStatus` |

## Правила (читать перед каждым заданием)

1. **Поведение — 1-в-1 со старой страницей `/blocks`, вид — новый.** Образцы:
   - `static/js/constructor/main.js`, `workspace.js`, `error-marker.js`, `blockly-loader.js`;
   - `static/blocks.html`, `static/css/constructor.css`.

   Логика и порядок действий те же. Исключения — только из таблицы «Решения» и из заданий.
2. **Где что лежит.**
   - `web/src/core/constructor/**` — без React и без импорта Blockly во время выполнения: Blockly приходит параметром (`typeof BlocklyModule`), импорты только `import type`.
   - Настоящий `import * as Blockly from "blockly"` во время выполнения — только в `web/src/features/blocks/blockly-kit.ts` (B1) и в тестах. Так Blockly остаётся в ленивом чанке `/blocks`.
3. **Astryx** (блок в `CLAUDE.md`; CLI — `cd web && npx astryx <команда>`, версия 0.7.21):
   - перед использованием компонента прочитать `npx astryx component <Name>`;
   - никаких `<div>`/`<span>`, своих `.css`, hex и px в компонентах React. Исключения этой фазы — только три из «Решений»: `<main ref>` для Blockly, литералы цветов SVG-атрибутов в `core/constructor/workspace.ts`, `Blockly.Css.register` для подписей тулбокса;
   - Blockly — не компонент Astryx, его вид задаётся темой Blockly в `workspace.ts`.
4. **Что можно трогать.** Только файлы из поля «Файлы» задания. Не трогать:
   - `static/`, `tests/js/`, `app/`, `pylib/`, корневой `package.json`;
   - `web/src/api/*` (API не меняется, `npm run gen` не нужен).

   `web/src/core/**` меняется только там, где это сказано в задании (A1, A2, A3, A4).
5. **Python блоков не меняется ни на байт.** `npm run test:update` не запускать. Если `tests/core/constructor/programs.test.ts` или `examples.test.ts` покраснели — это ошибка задания, а не повод обновлять снапшоты.
6. **Нашёл баг** в старом поведении — перенеси как есть и допиши строку в `docs/bugs-found.md` (формат таблицы там). Тогда этот файл тоже входит в коммит.
7. **Не получается** (API Blockly не такой, как в задании; поведение не выражается без смены логики; в jsdom падает то, что задание считает рабочим) — остановись, ничего не коммить, опиши в отчёте, что именно и где.
8. **Зависимости** — новых npm-пакетов нет: `blockly` 13.5.0 уже в `web/package.json`.
9. **Тесты.**
   - Лежат в `web/tests/` по тому же пути, что код в `web/src/`.
   - Инструменты — как в фазе 4: `render`, `screen`, `within`, `fireEvent`, `act`, `waitFor` из `@testing-library/react`; `vi`, `expect`, `describe`, `it` из `vitest`. `vi.mock` модулей ядра не использовать; подмены — через необязательные параметры и пропсы.
   - Особенности Astryx в jsdom (из фазы 4):
     - `Button` выключается через `aria-disabled="true"`;
     - `DropdownMenu` — клик по кнопке, затем `getByRole("menuitem" | "menuitemradio", { name })`;
     - тексты в проверках — точные строки из `web/src/core/shared/ui-text.ts`.
   - **Тесты с настоящим Blockly в jsdom:**
     - первая строка импортов — `import "../../blockly-dom.ts";` (файл создаёт A3: подмены `ResizeObserver` и `document.fonts`, ожидание `findBy…`/`waitFor` до 5 с);
     - весь файл — в `describe("…", { timeout: 20_000 }, () => { … })`: Blockly долго строит рабочую область, а под нагрузкой тесты фазы 4 упирались в 5 с;
     - Blockly шлёт события изменений **асинхронно** (очередь, `setTimeout(0)`). Слушатель `onChange` проверять через `await waitFor(...)`, а «не вызван» — после `await new Promise((r) => setTimeout(r, 20))`;
     - `harness.ts` ставит блоки в тот же `Blockly`, что и страница: после A1 повторная установка только меняет язык, поэтому импортировать harness вместе со страницей можно.
10. **Проверка перед коммитом** (всё зелёное, иначе не коммитить):
    ```sh
    cd web && npm run typecheck && npm run lint && npm run format:check && npm test && npm run build
    ```
    Если упал `format:check`, запустить `npm run format` и проверить снова. Если тест упал по таймауту, перезапустить один раз только этот файл. Упал снова — это блокер (правило 7).
11. **Коммит.** `git add` только путей задания (никогда `-A` или `.`), затем `git commit -m "..." -- <пути>`. Сообщение на английском, в конце пустая строка и `Co-Authored-By:` модели исполнителя (`docs/orchestration.md`).
12. **Отчёт:** что сделано, sha, записи в `bugs-found.md`, вопросы.

## Что откуда

| Старое | Новое (`web/src/`) | Задание |
|---|---|---|
| `installBlocks` один раз на загрузку страницы | `core/constructor/registry.ts`: `localizeBlocks` + повторный `installBlocks` без двойной обёртки генераторов | A1 |
| `BLOCKLY_URL + "media/"` (CDN) | плагин `blocklyMedia` в `vite.config.ts`, `BLOCKLY_MEDIA_URL` в `core/config.ts` | A2 |
| `workspace.js`: `createWorkspace`, `loadBlockFont`, тема `school`, `fixedScaleFlyout`; `constructor.css` | `core/constructor/workspace.ts` (тема на токенах, Inter, `Css.register`) | A3 |
| `error-marker.js` | `core/constructor/error-marker.ts` | A4 |
| — (страница жила до перезагрузки) | `EditorPage.dispose?()` в `features/shell/EditorShell.tsx` | A5 |
| `blockly-loader.js` (CDN, глобальные `Blockly`, `python`) | `features/blocks/blockly-kit.ts` (npm, `KIT`, `BLOCKLY_MESSAGES`, `applyLocale`) | B1 |
| `constructor/main.js` | `features/blocks/blocks-editor.ts` (`createBlocksEditor`: `EditorPage` + `ProjectAdapter` без React) | B1, B2 |
| перезагрузка страницы при смене языка, черновик | `BlocksEditor.setLocale` | B2 |
| `blocks.html` | `features/blocks/BlocksPage.tsx`, маршрут `/blocks` в `routes.tsx` | B3 |
| карточка главной → старая `/blocks` | `as={AppLink}` → `/next/blocks` | B4 |
| один чанк 1064 kB | группы чанков в `vite.config.ts` | B5 |

**Не в фазе 6:** Python IDE (`/ide`, Monaco, вкладки файлов, подсказки) — фаза 5; кнопка «Python» в конструкторе (её нет и в старом коде, правило 7 `PLAN_react_migration.md`); удаление `static/` — фаза 7.

---

## Группа A. Основа

A1, A2, A3 и A5 не зависят друг от друга, и их файлы не пересекаются: их можно делать параллельно (до трёх сразу). A4 идёт после A3.

### A1. `localizeBlocks`: блоки на другом языке без перезагрузки ✅
- **Исполнитель:** sonnet
- **Зависит от:** —
- **Файлы:** `web/src/core/constructor/registry.ts`, `web/tests/core/constructor/localize.test.ts` (новый); `blocks/entities/spawn-entity.ts` — только `export DEFAULT_VARIABLE` (решение оркестратора)
- **Сделать:** сейчас `installBlocks` можно звать один раз. Второй вызов:
  - определяет блоки снова, и Blockly пишет `Block definition "…" overwrites previous definition.`;
  - оборачивает генераторы ещё раз: `builtin()` зовёт прошлую обёртку, а `configureGenerator` идёт повторно.

  А тексты блоков (`messages`, `definition({ locale })`, `tooltip` из `docs[locale]`) Blockly берёт при определении блока.
  1. В `registry.ts` выделить из `installBlocks` экспортируемую функцию:
     ```ts
     /**
      * Defines every block in Blockly again, in another language: texts, dropdowns of the language,
      * tooltips. Generators are left as they are. Blockly's own texts for the language must be set
      * first (Blockly.setLocale): some blocks' messages replace Blockly's. Blocks created after it
      * have the new texts; blocks already in a workspace keep theirs until they are loaded again.
      */
     export function localizeBlocks({ Blockly }: BlocklyKit, locale: Locale): void
     ```
     Тело — цикл по `BLOCKS` из нынешнего `installBlocks`:
     - `Object.assign(Blockly.Msg, …)`;
     - `defineBlocksWithJsonArray` с `colour` и `tooltip`;
     - `recolourBuiltin`.

     Перед `defineBlocksWithJsonArray` — `delete (Blockly.Blocks as Record<string, unknown>)[block.type];` с комментарием: без этого Blockly предупреждает, что определение перезаписано.
  2. `installBlocks(kit, locale)`:
     - сначала `localizeBlocks(kit, locale)`;
     - затем, **только если генератор ещё не настроен**, — обёртки генераторов и `configureGenerator`, как сейчас. Для `isCommand` вычислить `definition` так же, как сейчас.

     Признак — модульный `const tuned = new WeakSet<PythonGenerator>()`: `if (tuned.has(kit.generator)) return;` после `localizeBlocks`, затем `tuned.add(kit.generator)`. Обновить docstring: «Call once per page» → «A second call only changes the language (localizeBlocks): the generators are tuned once».
  3. `localize.test.ts`:
     - первая строка `// @vitest-environment node`;
     - импорты: `harness.ts` (`Blockly`, `pythonGenerator`, `openWorkspace`, `toPython`, `exampleState`, `underWhenRun`, `scriptBodies`, `failOnBlocklyWarnings`), `Order` из `blockly/python`, `BLOCKS`, `BLOCK_BY_TYPE`, `installBlocks`, `localizeBlocks`, `shadowText`;
     - тексты Blockly двух языков — как в `harness.ts`: `import * as ruMessages from "blockly/msg/ru"`, `import * as ptMessages from "blockly/msg/pt-br"`, `(m.default ?? m)`;
     - помощник `useLocale(locale)` = `Blockly.setLocale(<тексты>)`, затем `localizeBlocks({ Blockly, generator: pythonGenerator, Order }, locale)`;
     - `afterEach(() => useLocale("ru"))`.

     Тесты:
     - `"the blocks take the texts and tooltips of the language they are localized to"`:
       - `useLocale("pt-br")`;
       - `openWorkspace(underWhenRun([{ type: "mc_message", inputs: { TEXT: shadowText("hi") } }]))`;
       - у блока `mc_when_run` `toString()` содержит `quando clicar em «Executar»`;
       - у `mc_message` `toString()` содержит `escrever no chat`, а `getTooltip()` равен `BLOCK_BY_TYPE.get("mc_message")!.docs["pt-br"].description`;
       - `useLocale("ru")` и новая рабочая область → `когда нажали «Старт»`.

       Рабочие области закрывать через `dispose()`.
     - `"localizing again does not warn"`: `failOnBlocklyWarnings(() => useLocale("pt-br"))` и `failOnBlocklyWarnings(() => useLocale("ru"))` не бросают.
     - `"every example gives the same Python in both languages"`:
       - `const all = BLOCKS.flatMap((b) => b.examples.map(exampleState))`;
       - `ru = all.map(toPython)`, затем `useLocale("pt-br")`, `pt = all.map(toPython)`;
       - `assert.deepEqual(pt, ru)`.
     - `"installing again keeps one step after a command"`:
       - `installBlocks({ Blockly, generator: pythonGenerator, Order }, "ru")`;
       - `scriptBodies(toPython(underWhenRun([{ type: "mc_message", inputs: { TEXT: shadowText("hi") } }])))` равно `'message("hi")\nyield\n'`.
- **Готово, когда:** 4 теста прошли; `programs.test.ts`, `examples.test.ts`, `contract.test.ts` зелёные без `--update`; общая проверка зелёная.
- **Проверка:** общая + `cd web && npm test -- tests/core/constructor/localize.test.ts --reporter=verbose`
- **Коммит:** `Let McConstructor blocks switch language without reinstalling generators`

### A2. Медиа Blockly из npm в сборке ✅
- **Исполнитель:** sonnet
- **Зависит от:** —
- **Файлы:** `web/vite.config.ts`, `web/src/core/config.ts`
- **Сделать:** старая страница брала спрайты, звуки и курсоры Blockly с CDN (`media: BLOCKLY_URL + "media/"`). Теперь они из `node_modules/blockly/media` (16 файлов: `sprites.svg`, `click.mp3`, `handdelete.cur`, …).
  1. `vite.config.ts`: функция-плагин `blocklyMedia(): Plugin` (`import type { Plugin } from "vite"`), добавить в `plugins` после `react()`. Комментарий над ней: зачем и что под COEP файлы своего origin можно без CORP.
     - Папка: `const BLOCKLY_MEDIA = path.resolve(import.meta.dirname, "node_modules/blockly/media")`, имя в сборке `"blockly-media"` (константа).
     - `configureServer(server)`: `server.middlewares.use(\`${BASE}blockly-media/\`, (req, res, next) => …)`.
       - Имя файла — `path.basename(decodeURIComponent((req.url ?? "").split("?")[0] ?? ""))`.
       - Если такого файла нет в `readdirSync(BLOCKLY_MEDIA)` или у него нет типа — `next()`.
       - Иначе `res.setHeader("Content-Type", тип)` и `res.end(readFileSync(...))`.
       - Типы: `.svg` → `image/svg+xml`, `.png` → `image/png`, `.gif` → `image/gif`, `.mp3` → `audio/mpeg`, `.cur` → `image/x-icon`.
     - `generateBundle()`: каждый файл папки — `this.emitFile({ type: "asset", fileName: \`blockly-media/${name}\`, source: readFileSync(...) })`. Имена без хеша: Blockly собирает путь сам (`media + "sprites.svg"`).
  2. `core/config.ts`, в конец:
     ```ts
     /** Blockly's sprites, sounds and cursors, copied from the npm package into the build (vite.config.ts, blocklyMedia). */
     export const BLOCKLY_MEDIA_URL = `${import.meta.env.BASE_URL}blockly-media/`;
     ```
- **Готово, когда:**
  - общая проверка зелёная;
  - после `npm run build` в `web/dist/blockly-media/` те же 16 файлов, что в `web/node_modules/blockly/media/`;
  - на dev-сервере `curl -sI http://localhost:5173/next/blockly-media/sprites.svg` → `200`, `Content-Type: image/svg+xml`, есть `Cross-Origin-Embedder-Policy: require-corp`;
  - запрос несуществующего `…/blockly-media/nope.svg` не отдаёт файл Blockly.
- **Проверка:** общая + `diff <(ls web/dist/blockly-media) <(ls web/node_modules/blockly/media)` (пусто) + `cd web && npm run dev` в фоне и `curl` выше (сервер потом остановить)
- **Коммит:** `Serve Blockly's media from the npm package in the build and the dev server`

### A3. Рабочая область Blockly: тема на токенах, Inter, неподвижный масштаб тулбокса ✅
- **Исполнитель:** sonnet
- **Зависит от:** —
- **Файлы:** `web/src/core/constructor/workspace.ts`, `web/tests/blockly-dom.ts` (новый), `web/tests/core/constructor/workspace.test.ts` (новый)
- **Сделать:** дописать в `workspace.ts` то, что фаза 3 оставила (образец — `static/js/constructor/workspace.js`). `STARTER` и `replaceWorkspace` не менять. Шапку файла обновить: убрать строку «createWorkspace … moves here in phase 6».
  1. Перенести `START_SCALE`, `fixedScaleFlyout(Blockly)` (класс `extends Blockly.VerticalFlyout`, `override getFlyoutScale(): number`), `THEME_NAME = "school"`.
  2. Шрифт:
     ```ts
     /** The font of the blocks' text: Inter of the school's Astryx theme (themes/school/schoolTheme.ts), from npm (main.tsx). */
     export const BLOCK_FONT = { family: '"Inter Variable", system-ui, sans-serif', weight: "600", size: 12 };
     ```
     `loadBlockFont()` — как в старом файле (строка шрифта `` `${weight} ${size}pt ${family}` ``, текст `"Aa Аа Çç"`, таймаут 3000 мс, никогда не отклоняется).
  3. `schoolTheme(Blockly)` — как в старом файле (повторно не определять, взять из реестра), `base: Blockly.Themes.Classic`, `fontStyle: BLOCK_FONT`, `componentStyles`:
     - `workspaceBackgroundColour: "var(--color-background-muted)"`;
     - `toolboxBackgroundColour: "var(--color-background-surface)"`;
     - `toolboxForegroundColour: "var(--color-text-primary)"`;
     - `flyoutBackgroundColour: "var(--color-background-surface)"`;
     - `flyoutForegroundColour: "var(--color-text-primary)"`;
     - `flyoutOpacity: 0.96`;
     - `scrollbarColour: "var(--color-text-secondary)"`;
     - `scrollbarOpacity: 0.5`;
     - `insertionMarkerColour: "var(--color-text-primary)"`;
     - `insertionMarkerOpacity: 0.25`;
     - `cursorColour: "#0074e2"`.

     Комментарий над темой: цвета — токены Astryx, Blockly ставит их через CSS и следует светлой и тёмной теме. Курсор и сетка — SVG-атрибуты, где `var()` не работает, поэтому там литералы (`#0074e2` — `--color-info` светлой темы).
  4. Подписи категорий тулбокса, один раз на страницу (модульный флаг), до первого `inject`:
     ```ts
     // Blockly's toolbox labels in the school's type (its own CSS says 16px sans-serif)
     Blockly.Css.register(".blocklyToolboxCategoryLabel { font: 600 var(--font-size-sm) var(--font-family-body); }");
     ```
     Выделить в `registerToolboxFont(Blockly)` и вызвать в начале `createWorkspace`.
  5. Новая сигнатура (было: возвращает workspace, `media` из CDN):
     ```ts
     export interface OpenWorkspace {
       workspace: BlocklyModule.WorkspaceSvg;
       /** Stops following the container's size and removes the workspace from the page. */
       dispose(): void;
     }
     /**
      * Opens the workspace in the container.
      * @param options.media URL of Blockly's media folder, ending in "/" (BLOCKLY_MEDIA_URL).
      * @param options.state The workspace to open; a new program when omitted or when it cannot be loaded.
      */
     export function createWorkspace(
       Blockly: typeof BlocklyModule,
       container: HTMLElement,
       options: { toolbox: Toolbox; media: string; state?: BlocklyJson },
     ): OpenWorkspace
     ```
     Тело — как в старом файле:
     - `registerRenderer`;
     - `inject` с `toolbox`, `media`, `renderer: RENDERER_NAME`, `theme`, `trashcan`, `zoom`, `plugins`;
     - `grid: { spacing: 24, length: 3, colour: "#8080804d", snap: true }` (литерал: SVG-атрибут, серый 30 % — виден на светлом и тёмном фоне);
     - `addChangeListener(Blockly.Events.disableOrphans)`;
     - `load` с запасным `STARTER`;
     - `const observer = new ResizeObserver(() => Blockly.svgResize(workspace)); observer.observe(container)`.

     `dispose()`: `observer.disconnect()`, затем `workspace.dispose()`. `Toolbox` — тип из `./toolbox.ts`. Если `inject` не принимает `Toolbox` по типу — привести через `as BlocklyModule.utils.toolbox.ToolboxDefinition`.
  6. `tests/blockly-dom.ts` — то, что нужно странице Blockly и чего нет в jsdom:
     ```ts
     // What the Blockly page needs that jsdom has not: ResizeObserver (the workspace follows its
     // container) and document.fonts (the block font). Like the <dialog> stand-ins in setup.ts, they
     // only fill gaps. Blockly is slow to open in jsdom, so Testing Library waits up to 5 s here.
     // Import it first in every test file that opens a Blockly workspace.
     import { configure } from "@testing-library/react";

     export class StubResizeObserver {
       observe(): void {}
       unobserve(): void {}
       disconnect(): void {}
     }
     ```
     Затем:
     - если `!("ResizeObserver" in globalThis)` — `globalThis.ResizeObserver = StubResizeObserver as unknown as typeof ResizeObserver`;
     - если `!("fonts" in document)` — `Object.defineProperty(document, "fonts", { configurable: true, value: { load: () => Promise.resolve([]) } })`;
     - `configure({ asyncUtilTimeout: 5000 })`.
  7. `workspace.test.ts`:
     - окружение jsdom; первый импорт `../../blockly-dom.ts`, затем `Blockly` из `./harness.ts` (ставит блоки), `buildToolbox`, `BLOCKS`;
     - всё в `describe("createWorkspace", { timeout: 20_000 }, …)`;
     - помощник `open(state?)`: контейнер `document.createElement("main")` в `body`, `createWorkspace(Blockly, container, { toolbox: buildToolbox(BLOCKS, "ru"), media: "/next/blockly-media/", state })`. В `afterEach` — `dispose()` и `container.remove()`.

     Тесты:
     - `"opens a new program in the school's theme with the mc renderer"`:
       - типы верхних блоков `["mc_when_run"]`;
       - `workspace.getTheme().name === "school"`;
       - рендерер рабочей области — `"mc"` (как проверить — посмотреть `renderer.test.ts` или `workspace.options.renderer`).
     - `"opens the given program; one it cannot load gives a new program"`:
       - `underWhenRun([{ type: "mc_message", inputs: { TEXT: shadowText("hi") } }])` → блоки `mc_when_run` и `mc_message`;
       - `{ blocks: { languageVersion: 0, blocks: [{ type: "no_such_block" }] } }` → только `mc_when_run`.
     - `"the theme takes its colours from the page's tokens"`: `getComponentStyle` у `workspaceBackgroundColour`, `toolboxBackgroundColour`, `flyoutBackgroundColour`, `scrollbarColour` начинается с `var(--color-`.
     - `"the toolbox keeps its scale when the workspace zooms"`: `workspace.setScale(2)` → `workspace.getToolbox()!.getFlyout()!.getFlyoutScale() === 0.9`.
     - `"dispose stops following the container and removes the workspace"`:
       - `vi.spyOn(StubResizeObserver.prototype, "disconnect")`;
       - после `dispose()` вызван 1 раз;
       - `container.querySelector(".injectionDiv") === null`.
     - `"loadBlockFont asks for the block font and never fails"`:
       - `vi.spyOn(document.fonts, "load")` → `loadBlockFont()` вызывает его с `'600 12pt "Inter Variable", system-ui, sans-serif'` и `"Aa Аа Çç"`;
       - с `mockRejectedValue(new Error("no font"))` промис `loadBlockFont()` выполняется без ошибки.
- **Готово, когда:** 6 тестов прошли, `project.test.ts` и `renderer.test.ts` зелёные, общая проверка зелёная.
- **Проверка:** общая + `cd web && npm test -- tests/core/constructor/workspace.test.ts --reporter=verbose`
- **Коммит:** `Port the Blockly workspace with the school's tokens, Inter and npm media`

### A4. Стрелка ошибки на блоке ✅
- **Исполнитель:** sonnet
- **Зависит от:** A3
- **Файлы:** `web/src/core/constructor/error-marker.ts` (новый), `web/tests/core/constructor/error-marker.test.ts` (новый)
- **Сделать:**
  1. Перенести `static/js/constructor/error-marker.js` 1-в-1:
     ```ts
     export interface ErrorMarker {
       show(blockId: string, input: string | null, text: string): void;
       clear(): void;
     }
     export function createErrorMarker(Blockly: typeof BlocklyModule, workspace: BlocklyModule.WorkspaceSvg, title: string): ErrorMarker
     ```
     - Значок — `block.getIcon(Blockly.icons.IconType.WARNING)` вместо `getIcon?.("warning")`.
     - Блоки — `BlockSvg` (`workspace.getBlockById(...) as BlocklyModule.BlockSvg | null`).
     - `scrollBoundsIntoView` и `setBubbleVisible` вызывать без `?.`: в типах Blockly 13 они есть. `setBubbleVisible` по-прежнему в `Promise.resolve(...).catch(() => {})`.
     - Комментарии — как в старом файле.
  2. Тесты (jsdom):
     - первый импорт `../../blockly-dom.ts`; `describe("createErrorMarker", { timeout: 20_000 }, …)`;
     - рабочая область — через `createWorkspace` (A3), как в `workspace.test.ts`; блоки находить через `workspace.getAllBlocks(false).find((b) => b.type === …)`;
     - текст значка — `(block.getIcon(Blockly.icons.IconType.WARNING))?.getText() ?? null`. Открыт ли пузырь, в jsdom не проверяем (нет раскладки): это делает D1.

     Тесты:
     - `"show puts the error on the block under a title and selects it"`:
       - программа `underWhenRun([{ type: "mc_message", inputs: { TEXT: shadowText("hi") } }])`, `createErrorMarker(Blockly, ws, "Ошибка")`;
       - `show(id сообщения, null, "Нет такого блока")` → текст значка `"Ошибка\nНет такого блока"`;
       - `Blockly.common.getSelected()?.id` — id сообщения.
     - `"a long explanation is wrapped"`: текст из 20 слов `"слово"` через пробел → строки после заголовка не длиннее 48 символов; вместе через пробел они дают исходный текст.
     - `"an error about an input marks the student's block plugged into it"`:
       - `mc_message` с `inputs: { TEXT: { block: { type: "variables_get", fields: { VAR: { id: "v1" } } } } }` и `variables: [{ name: "x", id: "v1" }]` на верхнем уровне состояния;
       - `show(id сообщения, "TEXT", "…")` → значок у `variables_get`, у `mc_message` — нет.
     - `"a shadow in the input keeps the error on the block itself"`: тень `shadowText("hi")`, `show(id, "TEXT", "…")` → значок у `mc_message`.
     - `"clear removes the error; a block deleted meanwhile is skipped"`:
       - `show` → `clear()` → значка нет;
       - `show("no-such-id", null, "x")` не бросает, значков ни у одного блока нет.
- **Готово, когда:** 5 тестов прошли, общая проверка зелёная.
- **Проверка:** общая + `cd web && npm test -- tests/core/constructor/error-marker.test.ts --reporter=verbose`
- **Коммит:** `Port the error marker of McConstructor to web/src/core`

### A5. `EditorPage.dispose`: страница редактора завершает свой редактор ✅
- **Исполнитель:** sonnet
- **Зависит от:** —
- **Файлы:** `web/src/features/shell/EditorShell.tsx`, `web/tests/features/shell/EditorShell.test.tsx`
- **Сделать:** в SPA страница размонтируется без перезагрузки, а `StrictMode` запускает эффект дважды: `load` → очистка → `load`. Сейчас очистка завершает воркер и сессию проекта, но не редактор. Blockly остался бы в контейнере дважды.
  1. В `EditorPage` добавить:
     ```ts
     /** Ends the editor: the page leaves, or StrictMode starts it again. A load still running must not open it afterwards. */
     dispose?(): void;
     ```
  2. В очистке `startPage` после `runSession.dispose()` — `page.dispose?.()`. В шапке файла дописать к фразе про `StrictMode`, что очистка завершает и редактор страницы.
  3. Тесты в `describe("EditorShell")`, в конец:
     - `"leaving the page ends the editor too"`:
       - `const dispose = vi.fn()`; `setup({ page: { dispose } })`;
       - `await screen.findByRole("button", { name: "Старт" })`, запомнить `before = dispose.mock.calls.length`;
       - `unmount()` → `dispose` вызван `before + 1` раз.
     - `"in StrictMode the editor is ended before it loads again"`:
       - `const order: string[] = []`;
       - `setup({ page: { load: vi.fn(async () => { order.push("load"); }), dispose: () => order.push("dispose") } })`;
       - после `findByRole("button", { name: "Старт" })` → `expect(order).toEqual(["load", "dispose", "load"])`.
- **Готово, когда:** 2 новых теста прошли, остальные тесты `EditorShell` зелёные, общая проверка зелёная.
- **Проверка:** общая + `cd web && npm test -- tests/features/shell/EditorShell.test.tsx --reporter=verbose`
- **Коммит:** `Let the editor shell end the page's editor when it leaves`

---

## Группа B. Страница конструктора

### B1. `blocks-editor`: страница блоков без React (перенос `main.js`) ✅
- **Исполнитель:** sonnet
- **Зависит от:** A1, A2, A3, A4, A5
- **Файлы:** `web/src/features/blocks/blockly-kit.ts` (новый), `web/src/features/blocks/blocks-editor.ts` (новый), `web/tests/features/blocks/blocks-editor.test.ts` (новый)
- **Сделать:** образец — `static/js/constructor/main.js` и `blockly-loader.js`.
  1. **`blockly-kit.ts`** — единственный модуль приложения с настоящим импортом Blockly (правило 2):
     ```ts
     // Blockly of the McConstructor page, from npm: the core with Blockly's blocks, the Python generator
     // and Blockly's own texts in every language. Imported only by the blocks page, so Blockly stays in
     // the lazy chunk of /blocks. Was blockly-loader.js (scripts from the CDN).
     import * as Blockly from "blockly";
     import * as ptBrMessages from "blockly/msg/pt-br";
     import * as ruMessages from "blockly/msg/ru";
     import { Order, pythonGenerator } from "blockly/python";

     export const KIT: BlocklyKit = { Blockly, generator: pythonGenerator, Order };
     export const BLOCKLY_MESSAGES: Record<Locale, Record<string, string>> = { ru: …, "pt-br": … };
     /** Blockly's texts in the language, then the blocks of McConstructor in it (installBlocks: once, then localizeBlocks). */
     export function applyLocale(kit: BlocklyKit, locale: Locale): void {
       kit.Blockly.setLocale(BLOCKLY_MESSAGES[locale]);
       installBlocks(kit, locale);
     }
     ```
     Разбор модуля с текстами — как в `tests/core/constructor/harness.ts` (`default ?? module`).
  2. **`blocks-editor.ts`:**
     ```ts
     export interface BlocksEditorOptions {
       /** The language the blocks open in; setLocale() changes it. */
       locale: Locale;
       /** KIT by default. */
       kit?: BlocklyKit;
       /** BLOCKLY_MEDIA_URL by default. */
       media?: string;
       /** loadBlockFont by default. */
       loadFont?: () => Promise<void>;
     }
     export interface BlocksEditor extends EditorPage {
       project: ProjectAdapter;
       dispose(): void;
       /** The element Blockly fills: the page's callback ref. */
       setContainer(element: HTMLElement | null): void;
       /** The language of the blocks (B2: switches the open workspace too). */
       setLocale(locale: Locale): void;
       /** The open workspace; null before load and after dispose. */
       getWorkspace(): BlocklyModule.WorkspaceSvg | null;
     }
     export function createBlocksEditor(options: BlocksEditorOptions): BlocksEditor
     ```
     Шапка файла — смысл шапки `main.js`. Отличия:
     - язык меняется без перезагрузки (B2), черновика нет;
     - Blockly из npm.

     Состояние внутри: `locale`, `container`, `opened: OpenWorkspace | null`, `marker`, `lastRun`, `onKeyDown`, счётчик `generation`.
     - **`load({ onRun })`:**
       - `const mine = ++generation; await loadFont();`;
       - если `mine !== generation`, просто вернуться: пока ждали шрифт, был `dispose`, и рабочую область откроет более новый `load` (`StrictMode`);
       - нет контейнера → `throw new Error("McConstructor has no element for Blockly")`;
       - `applyLocale(kit, locale)`;
       - `opened = createWorkspace(kit.Blockly, container, { toolbox: buildToolbox(BLOCKS, locale), media })`;
       - `marker = createErrorMarker(kit.Blockly, workspace, uiText(locale).errorTitle)`;
       - обработчик Ctrl/Cmd+Enter на `document` — как в `main.js` (`preventDefault`, `onRun()`), запомнить его для `dispose`.
     - **`getFiles`, `onRunStart`, `explainError`** — как в `main.js`. `explainError` берёт **текущий** `locale` (для `docs[locale].args` и `explainError(details, locale, …)`), `firstEntryBlock` — по `ENTRY_TYPES`.
     - **`project`** — как в `main.js`, с `language: PROJECT_FORMAT`. `onChange` возвращает отписку: обёртку запомнить и `workspace.removeChangeListener(обёртка)`. Методы проекта до `load` бросают `Error("The blocks editor is not loaded")` (помощник `current()`).
     - **`dispose()`:** `generation++`, снять обработчик клавиш, `opened?.dispose()`, обнулить `opened`, `marker`, `lastRun`.
     - **`setContainer(element)`** — запомнить. `getWorkspace()` — `opened?.workspace ?? null`.
     - **`setLocale(next)`** в этом задании только запоминает язык для следующего `load`; переключение открытой области — B2.
  3. **Тесты `blocks-editor.test.ts`** (jsdom, первый импорт `../../blockly-dom.ts`, `describe("createBlocksEditor", { timeout: 20_000 }, …)`).
     - Помощники:
       - `messageProject(text)` → `{ format: "mcconstructor", version: 1, workspace: underWhenRun([{ type: "mc_message", inputs: { TEXT: shadowText(text) } }]) }` (`underWhenRun` из `../../core/constructor/harness.ts`);
       - `opened(locale = "ru")` — контейнер `main` в `body`, `createBlocksEditor({ locale, loadFont: async () => {} })`, `setContainer`, `await load({ onRun })`, где `onRun = vi.fn()`. Возвращает `{ editor, container, onRun }`;
       - `afterEach` — `editor.dispose()`, `container.remove()`;
       - `blockTexts(editor)` = `editor.getWorkspace()!.getAllBlocks(false).map((b) => b.toString())`;
       - `warningOf(editor, type)` — текст значка `WARNING` у первого блока этого типа или `null`.
     - Тесты:
       - `"load opens a new program and the toolbox in the page's language"`: `within(container).getByText("События")`, в `blockTexts` есть строка с `когда нажали «Старт»`.
       - `"getFiles gives main.py with the Python of the blocks"`: `project.open(messageProject("hi"))` → ключи `["main.py"]`, текст содержит `message("hi")` и `run_scripts([`.
       - `"explainError marks the block of the line and explains in the page's language"`:
         - после `open` и `getFiles()` найти `line` — номер строки (с 1) первой строки с `message(`;
         - `explainError("Traceback", { type: "WrongTypeError", message: "bad", code: "not_a_number", field: "text", name: null, line })` → `{ message: "Здесь (текст или число) нужно число, а пришло что-то другое. Наверное, в переменной лежит текст.", technical: "WrongTypeError: bad" }`;
         - `warningOf(editor, "mc_message")` начинается с `"Ошибка\n"`.
       - `"an error of a line without a block is shown on «when run»"`: те же данные, но `line: 1` → `warningOf(editor, "mc_when_run")` не `null`.
       - `"explainError gives null without details or before a run"`:
         - `explainError("x", null) === null`;
         - у нового редактора без `getFiles` с деталями из теста выше → `null`.
       - `"a new run clears the mark"`: после ошибки `onRunStart!()` → `warningOf(editor, "mc_message") === null`.
       - `"the project: open, save and reset"`:
         - `open(messageProject("hi"))`, затем `readProject(project.save())` проходит, `format === "mcconstructor"`;
         - `reset()` → в `blockTexts` один блок;
         - `open({ format: "python" })` бросает, программа прежняя.
       - `"onChange calls the listener for a change and stops after the returned function"`:
         - `const off = project.onChange(listener)`, `Blockly.serialization.blocks.append({ type: "mc_message" }, editor.getWorkspace()!)` → `await waitFor(() => expect(listener).toHaveBeenCalled())`;
         - `off()`, `listener.mockClear()`, ещё `append`, ждать 20 мс (правило 9) → не вызван.
       - `"Ctrl+Enter and Cmd+Enter run the program until dispose"`:
         - `fireEvent.keyDown(document, { key: "Enter", ctrlKey: true })`, затем с `metaKey: true` → `onRun` вызван 2 раза;
         - `dispose()`, ещё раз → по-прежнему 2.
       - `"dispose removes the workspace"`: `container.querySelector(".injectionDiv") === null`, `getWorkspace() === null`.
       - `"a dispose while the font loads leaves one workspace"`:
         - `loadFont` отдаёт промис, который тест разрешает сам;
         - `const first = editor.load(...)`, `editor.dispose()`, `const second = editor.load(...)`, разрешить, `await Promise.all([first, second])`;
         - `container.querySelectorAll(".injectionDiv").length === 1`.
- **Готово, когда:** 11 тестов прошли, общая проверка зелёная.
- **Проверка:** общая + `cd web && npm test -- tests/features/blocks/blocks-editor.test.ts --reporter=verbose`
- **Коммит:** `Port the McConstructor page logic to features/blocks without React`

### B2. Смена языка без перезагрузки: `BlocksEditor.setLocale` ✅
- **Исполнитель:** sonnet
- **Зависит от:** B1
- **Файлы:** `web/src/features/blocks/blocks-editor.ts`, `web/tests/features/blocks/blocks-editor.test.ts`
- **Сделать:**
  1. `setLocale(next)`:
     - тот же язык → ничего;
     - запомнить `locale = next`;
     - рабочая область ещё не открыта → всё (её откроет `load` уже на новом языке).

     Иначе по порядку (комментарий: почему так — тексты Blockly берёт при создании блока):
     1. `applyLocale(kit, next)`;
     2. `workspace.updateToolbox(buildToolbox(BLOCKS, next))`;
     3. `marker.clear()` и новый `marker = createErrorMarker(..., uiText(next).errorTitle)`;
     4. `replaceWorkspace(kit.Blockly, workspace, kit.Blockly.serialization.workspaces.save(workspace))`: блоки создаются заново с новыми текстами, id остаются, поэтому `lastRun` по-прежнему находит блоки.

     Обновить docstring `setLocale` в интерфейсе.
  2. Тесты в тот же `describe`:
     - `"setLocale switches the toolbox and the blocks and keeps the program"`:
       - `open(messageProject("hi"))`, `const files = getFiles()`;
       - `setLocale("pt-br")` → `within(container).getByText("Eventos")`, в `blockTexts` есть `escrever no chat`;
       - `getFiles()` равен `files`.
     - `"the project stays the same after setLocale"`: `JSON.stringify(project.save())` до и после `setLocale("pt-br")` совпадает.
     - `"setLocale before load opens the editor in the new language"`: новый редактор, `setLocale("pt-br")` до `load` → после `load` видно `Eventos`.
     - `"after setLocale the mark is gone and errors are explained in the new language"`:
       - ошибка как в B1 → значок есть;
       - `setLocale("pt-br")` → `warningOf(editor, "mc_message") === null`;
       - снова `getFiles()` и тот же `explainError` → `message` равен `"Aqui (texto ou número) precisa de um número, mas veio outra coisa. Talvez a variável tenha um texto."`, значок начинается с `"Erro\n"`.
     - `"setLocale does not warn"`: `vi.spyOn(console, "warn")` → после `setLocale("pt-br")` и `setLocale("ru")` не вызван.
- **Готово, когда:** 5 новых тестов и все тесты B1 прошли, общая проверка зелёная.
- **Проверка:** общая + `cd web && npm test -- tests/features/blocks/blocks-editor.test.ts --reporter=verbose`
- **Коммит:** `Switch McConstructor's language in place, keeping the program`

### B3. `BlocksPage` и маршрут `/blocks`; обвязка тестов страницы ✅
- **Исполнитель:** sonnet
- **Зависит от:** B2
- **Файлы:** `web/src/features/blocks/BlocksPage.tsx` (новый), `web/src/routes.tsx`, `web/tests/features/blocks/BlocksPage.test.tsx` (новый)
- **Сделать:**
  1. **`BlocksPage.tsx`:**
     ```tsx
     // McConstructor under React: the editor shell around Blockly. Was static/blocks.html and constructor/main.js.
     export interface BlocksPageProps {
       /** core/runner.ts by default (EditorShell). */
       runner?: RunnerLike;
       /** The projects API of the session by default (EditorShell). */
       createApi?: (session: Session) => ProjectsApi;
     }
     export function BlocksPage({ runner, createApi }: BlocksPageProps): JSX.Element
     ```
     - `const { locale } = useLocale();`
     - `const [editor] = useState(() => createBlocksEditor({ locale }));` — один редактор на монтирование.
     - `useEffect(() => editor.setLocale(locale), [editor, locale]);`
     - Разметка: `<EditorShell page={editor} titleKey="titleBlocks" hasPythonStatus runner={runner} createApi={createApi}>`, внутри `<main ref={(element) => editor.setContainer(element)} style={{ height: "100%" }} />`. Это исключение из «Решений»: Blockly нужен DOM-элемент.
     - Если Blockly не заполняет высоту в браузере — это проверит D1, здесь не подбирать.
  2. **`routes.tsx`:**
     - `const BlocksPage = lazy(() => import("./features/blocks/BlocksPage.tsx").then((module) => ({ default: module.BlocksPage })));`
     - в детях `SessionProvider` рядом с `/login`: `{ element: <RequireSession />, children: [{ path: "/blocks", element: <Suspense fallback={null}><BlocksPage /></Suspense> }] }`;
     - шапку файла поправить: `/blocks` стоит здесь, `/ide` появится в фазе 5.
  3. **`BlocksPage.test.tsx`** — обвязка для группы C и два теста. Первый импорт `../../blockly-dom.ts`, `describe("BlocksPage", { timeout: 20_000 }, …)`. Помощники:
     ```ts
     /** Where project-session remembers the open project of McConstructor. */
     const REMEMBERED_KEY = "mcide:project:mcconstructor:user-1";
     /** A McConstructor project: "when run" with "write in chat" under it. */
     function messageProject(text: string): object
     // { format: "mcconstructor", version: 1, workspace: { blocks: { languageVersion: 0, blocks: [{ type: "mc_when_run", x: 40, y: 40,
     //   next: { block: { type: "mc_message", inputs: { TEXT: { shadow: { type: "text", fields: { TEXT: text } } } } } } }] } } }
     /** The text of every block of the page's workspace (Block.toString: fields and inputs, not the next block). */
     function blockTexts(): string[]   // Blockly.common.getMainWorkspace().getAllBlocks(false).map((b) => b.toString())
     /** The error on the first block of the type, or null. */
     function warningOf(type: string): string | null
     interface SetupOptions {
       locale?: Locale;                 // "ru"
       session?: Session | null;        // testSession()
       projects?: { id: number; name: string; data: object }[];
       remembered?: number;             // the project of the last visit
     }
     function setup(options?: SetupOptions)
     // returns { runner, api, router, unmount, ... } from renderRoutes
     ```
     - `setup` по образцу `tests/features/shell/EditorShell.test.tsx`:
       - `fakeRunner()` и `fakeApi()`; проекты — в `api.projects` с `revision: 1`, `data` привести к типу поля через `as never`;
       - маршруты: `{ element: <RequireSession />, children: [{ path: "/blocks", element: <BlocksPage runner={runner} createApi={() => api.api} /> }] }` и `{ path: "/login", element: <p>login</p> }`;
       - `renderRoutes(..., { path: "/blocks", session, locale })`;
       - если задан `remembered`, после рендера `localStorage.setItem(REMEMBERED_KEY, String(remembered))`.

       Страница импортируется напрямую, не через `lazy`.
     - Тесты:
       - `"the page opens the blocks with the toolbox in Russian"`:
         - `setup()` → `await screen.findByText("События")`;
         - в `blockTexts()` есть строка с `когда нажали «Старт»`;
         - `document.title === "McConstructor — Atlantic School"`;
         - `screen.getByLabelText("Загрузка Python…")` есть.
       - `"Start sends the program of the blocks as main.py"`:
         - `setup({ projects: [{ id: 1, name: "Чат", data: messageProject("hi") }], remembered: 1 })`;
         - `await screen.findByRole("button", { name: /Чат/ })`;
         - `act(() => runner.ready())`, дождаться, что у «Старт» нет `aria-disabled`, клик;
         - `runner.runs.length === 1`, `Object.keys(runner.runs[0]!.files)` равно `["main.py"]`, текст содержит `message("hi")`.
- **Готово, когда:**
  - 2 теста прошли, общая проверка зелёная;
  - в сборке Blockly — в отдельном чанке: `grep -o 'assets/index-[^"]*\.js' web/dist/index.html` даёт входной файл, и `grep -c blocklyToolboxCategoryLabel web/dist/<он>` = `0`;
  - `grep -l blocklyToolboxCategoryLabel web/dist/assets/*.js` находит другой файл.
- **Проверка:** общая + `cd web && npm test -- tests/features/blocks/BlocksPage.test.tsx --reporter=verbose` + команды `grep` выше
- **Коммит:** `Add the McConstructor page on /blocks as a lazy route under RequireSession`

### B4. Карточка McConstructor на главной ведёт на новую страницу ✅

> Отступление (решение оркестратора): у `ClickableCard` нет `as`, поэтому ссылки Astryx идут через `LinkProvider` с адаптером `LinkAdapter` (`shared/app-link.tsx`, в корневом маршруте `App.tsx`): путь приложения — Link роутера, полный URL — `<a>`. Старые страницы сервера до фазы 7 — `serverPage(path)` (карточка Python IDE).
- **Исполнитель:** sonnet
- **Зависит от:** B3
- **Файлы:** `web/src/features/home/HomePage.tsx`, `web/tests/features/home/HomePage.test.tsx`
- **Сделать:**
  1. Прочитать `npx astryx component ClickableCard`. Если пропса `as` нет — остановиться (правило 7).
  2. Карточке McConstructor дать `as={AppLink}` (`href="/blocks"` остаётся: это путь роутера, в браузере он станет `/next/blocks`).
  3. Комментарий над карточкой — «The new McConstructor of this app». Над карточкой Python IDE оставить «The old page until phase 5 moves it here; then as={AppLink}». Шапку файла поправить: старая страница теперь только у Python IDE.
  4. Тест `"the McConstructor card opens the blocks page of this app"`:
     - `renderRoutes([{ path: "/", element: <HomePage /> }, { path: "/blocks", element: <p>blocks</p> }])`;
     - клик по `getByRole("link", { name: /McConstructor/ })`;
     - `expect(await screen.findByText("blocks")).toBeTruthy()`.

     Остальные тесты файла не менять: `href` в памяти роутера по-прежнему `/blocks`.
- **Готово, когда:** новый тест прошёл, остальные тесты `HomePage` зелёные, общая проверка зелёная.
- **Проверка:** общая + `cd web && npm test -- tests/features/home/HomePage.test.tsx --reporter=verbose`
- **Коммит:** `Lead the home page's McConstructor card to the new blocks page`

### B5. Разбиение сборки ✅
- **Исполнитель:** sonnet
- **Зависит от:** B3, A2
- **Файлы:** `web/vite.config.ts`
- **Сделать:**
  1. В `build` добавить:
     ```ts
     // Libraries go in chunks of their own: the app's code changes often, they do not (browser cache).
     // Blockly is only in the chunk of the lazy /blocks route. Astryx and Blockly are each one piece
     // bigger than Vite's 500 kB default, hence the limit; the app's own chunks stay far below it.
     chunkSizeWarningLimit: 1200,
     rolldownOptions: {
       output: {
         codeSplitting: {
           groups: [
             { name: "react", test: /node_modules[\\/](react|react-dom|react-router|scheduler)[\\/]/ },
             { name: "astryx", test: /node_modules[\\/]@astryxdesign[\\/]/ },
             { name: "blockly", test: /node_modules[\\/]blockly[\\/]/ },
           ],
         },
       },
     },
     ```
  2. Ключ `codeSplitting` проверен пробной сборкой на `38649ff`: группы `react` и `astryx` появились. Если сборка всё равно пишет «Some chunks are larger than 500 kB» про чанк больше 1200 kB или про чанк приложения — остановиться и показать вывод сборки (правило 7).
- **Готово, когда:**
  - общая проверка зелёная;
  - в выводе `npm run build` нет «Some chunks are larger»;
  - `index-*.js` меньше 100 kB;
  - есть чанки `react-*.js`, `astryx-*.js`, `blockly-*.js`;
  - в `web/dist/index.html` нет `blockly`: `grep -c blockly web/dist/index.html` = `0`.
- **Проверка:** общая + `cd web && npm run build 2>&1 | grep -E "\.js|larger"` + `grep -c blockly web/dist/index.html`
- **Коммит:** `Split the build into library chunks; Blockly only for /blocks`

---

## Группа C. Сценарии RTL страницы конструктора

Все задания — по одному тесту в `web/tests/features/blocks/BlocksPage.test.tsx`, внутри `describe("BlocksPage")`, в конец. Файл один, поэтому строго по очереди. Обвязку сделал B3:
- `setup(options)` отдаёт `{ runner, api, router, unmount }`;
- `messageProject(text)`, `blockTexts()`, `warningOf(type)`.

Исполнитель меняет только этот файл и только добавляет свой тест; импорты дописывает, если их не хватает (`act`, `fireEvent`, `waitFor`, `screen` из `@testing-library/react`). Перед коммитом — общая проверка (правило 10).

### C1. Тест: смена языка сохраняет программу и проект ✅
- **Исполнитель:** haiku
- **Зависит от:** B3
- **Файлы:** `web/tests/features/blocks/BlocksPage.test.tsx`
- **Сделать:** тест `"switching the language keeps the program and the project"`.
  - **Подготовка:** `const { runner } = setup({ projects: [{ id: 1, name: "Чат", data: messageProject("hi") }], remembered: 1 });`
  - **Действие:**
    1. `expect(await screen.findByRole("button", { name: /Чат/ })).toBeTruthy();`
    2. `expect(await screen.findByText("Сохранено")).toBeTruthy();`
    3. `const disposed = runner.disposed;`
    4. `fireEvent.click(screen.getByRole("button", { name: /Steve/ }));`
    5. `fireEvent.click(await screen.findByRole("menuitemradio", { name: /Português/ }));`
  - **Ожидание:**
    - `expect(await screen.findByText("Eventos")).toBeTruthy();`
    - `expect(blockTexts().some((text) => text.includes("escrever no chat"))).toBe(true);`
    - `expect(screen.getByRole("button", { name: /Чат/ })).toBeTruthy();`
    - `expect(await screen.findByText("Salvo")).toBeTruthy();`
    - `expect(runner.disposed).toBe(disposed);`
- **Готово, когда:** тест прошёл, общая проверка зелёная.
- **Проверка:** `cd web && npm test -- tests/features/blocks/BlocksPage.test.tsx -t "switching the language keeps the program" --reporter=verbose` + общая
- **Коммит:** `Test that McConstructor keeps the program and the project across a language switch`

### C2. Тест: проект прошлого визита открывается со страницей ✅
- **Исполнитель:** haiku
- **Зависит от:** C1
- **Файлы:** `web/tests/features/blocks/BlocksPage.test.tsx`
- **Сделать:** тест `"the project of the last visit opens with the page"`.
  - **Подготовка:** `const { api } = setup({ projects: [{ id: 1, name: "Чат", data: messageProject("привет") }], remembered: 1 });`
  - **Действие:** `expect(await screen.findByRole("button", { name: /Чат/ })).toBeTruthy();`
  - **Ожидание:**
    - `await waitFor(() => expect(blockTexts().some((text) => text.includes("написать в чат") && text.includes("привет"))).toBe(true));`
    - `expect(api.calls).toContainEqual(["get", 1]);`
- **Готово, когда:** тест прошёл, общая проверка зелёная.
- **Проверка:** `cd web && npm test -- tests/features/blocks/BlocksPage.test.tsx -t "the project of the last visit" --reporter=verbose` + общая
- **Коммит:** `Test that McConstructor reopens the project of the last visit`

### C3. Тест: Ctrl+Enter запускает программу ✅
- **Исполнитель:** haiku
- **Зависит от:** C2
- **Файлы:** `web/tests/features/blocks/BlocksPage.test.tsx`
- **Сделать:** тест `"Ctrl+Enter runs the program of the blocks"`.
  - **Подготовка:** `const { runner } = setup({ projects: [{ id: 1, name: "Чат", data: messageProject("hi") }], remembered: 1 });`
  - **Действие:**
    1. `await screen.findByRole("button", { name: /Чат/ });`
    2. `act(() => runner.ready());`
    3. `await waitFor(() => expect(screen.getByRole("button", { name: "Старт" })).not.toHaveAttribute("aria-disabled"));`
    4. `fireEvent.keyDown(document, { key: "Enter", ctrlKey: true });`
  - **Ожидание:**
    - `expect(runner.runs.length).toBe(1);`
    - `expect(runner.runs[0]!.files["main.py"]).toContain('message("hi")');`
- **Готово, когда:** тест прошёл, общая проверка зелёная.
- **Проверка:** `cd web && npm test -- tests/features/blocks/BlocksPage.test.tsx -t "Ctrl\+Enter runs" --reporter=verbose` + общая
- **Коммит:** `Test Ctrl+Enter on the McConstructor page`

### C4. Тест: без входа страница ведёт на вход ✅
- **Исполнитель:** haiku
- **Зависит от:** C3
- **Файлы:** `web/tests/features/blocks/BlocksPage.test.tsx`
- **Сделать:** тест `"without a session the page goes to the login page with next"`.
  - **Подготовка:** `const { router } = setup({ session: null });`
  - **Действие:** нет.
  - **Ожидание:**
    - `expect(await screen.findByText("login")).toBeTruthy();`
    - `expect(router.state.location.search).toBe("?next=%2Fblocks");`
- **Готово, когда:** тест прошёл, общая проверка зелёная.
- **Проверка:** `cd web && npm test -- tests/features/blocks/BlocksPage.test.tsx -t "without a session" --reporter=verbose` + общая
- **Коммит:** `Test that McConstructor sends a signed-out student to the login page`

### C5. Тест: уход со страницы убирает Blockly и воркер ✅
- **Исполнитель:** haiku
- **Зависит от:** C4
- **Файлы:** `web/tests/features/blocks/BlocksPage.test.tsx`
- **Сделать:** тест `"leaving the page removes the workspace and ends the runner"`.
  - **Подготовка:** `const { runner, unmount } = setup();`
  - **Действие:**
    1. `await screen.findByText("События");`
    2. `const before = runner.disposed;`
    3. `unmount();`
  - **Ожидание:**
    - `expect(runner.disposed).toBe(before + 1);`
    - `expect(document.querySelector(".injectionDiv")).toBeNull();`
- **Готово, когда:** тест прошёл, общая проверка зелёная.
- **Проверка:** `cd web && npm test -- tests/features/blocks/BlocksPage.test.tsx -t "leaving the page" --reporter=verbose` + общая
- **Коммит:** `Test that leaving McConstructor removes Blockly and the worker`

### C6. Тест: ошибка запуска — стрелка на блоке с объяснением ✅
- **Исполнитель:** haiku
- **Зависит от:** C5
- **Файлы:** `web/tests/features/blocks/BlocksPage.test.tsx`
- **Сделать:** тест `"an error of a run marks its block with the explanation"`.
  - **Подготовка:** `const { runner } = setup({ projects: [{ id: 1, name: "Чат", data: messageProject("hi") }], remembered: 1 });`
  - **Действие:**
    1. `await screen.findByRole("button", { name: /Чат/ });`
    2. `act(() => runner.ready());`
    3. `await waitFor(() => expect(screen.getByRole("button", { name: "Старт" })).not.toHaveAttribute("aria-disabled"));`
    4. `fireEvent.click(screen.getByRole("button", { name: "Старт" }));`
    5. `const code = runner.runs[0]!.files["main.py"]!;`
    6. `const line = code.split("\n").findIndex((text) => text.includes("message(")) + 1;`
    7. ```ts
       act(() =>
         runner.handlers.onError!("Traceback…", {
           type: "WrongTypeError",
           message: "bad",
           code: "not_a_number",
           field: "text",
           name: null,
           line,
         }),
       );
       ```
  - **Ожидание:**
    - `await waitFor(() => expect(warningOf("mc_message")).not.toBeNull());`
    - `expect(warningOf("mc_message")!.replace(/\s+/g, " ")).toBe("Ошибка Здесь (текст или число) нужно число, а пришло что-то другое. Наверное, в переменной лежит текст.");`
    - `expect(warningOf("mc_when_run")).toBeNull();`
- **Готово, когда:** тест прошёл, общая проверка зелёная.
- **Проверка:** `cd web && npm test -- tests/features/blocks/BlocksPage.test.tsx -t "an error of a run marks" --reporter=verbose` + общая
- **Коммит:** `Test the error marker on the McConstructor page`

### C7. Тест: после смены языка ошибка объясняется на новом языке ✅
- **Исполнитель:** haiku
- **Зависит от:** C6
- **Файлы:** `web/tests/features/blocks/BlocksPage.test.tsx`
- **Сделать:** тест `"after a language switch an error is explained in the new language"`.
  - **Подготовка:** `const { runner } = setup({ projects: [{ id: 1, name: "Чат", data: messageProject("hi") }], remembered: 1 });`
  - **Действие:**
    1. `await screen.findByRole("button", { name: /Чат/ });`
    2. `act(() => runner.ready());`
    3. `fireEvent.click(screen.getByRole("button", { name: /Steve/ }));`
    4. `fireEvent.click(await screen.findByRole("menuitemradio", { name: /Português/ }));`
    5. `await screen.findByText("Eventos");`
    6. `await waitFor(() => expect(screen.getByRole("button", { name: "Executar" })).not.toHaveAttribute("aria-disabled"));`
    7. `fireEvent.click(screen.getByRole("button", { name: "Executar" }));`
    8. `const code` и `const line` — как в C6.
    9. `act(() => runner.handlers.onError!(...))` с теми же деталями, что в C6.
  - **Ожидание:**
    - `await waitFor(() => expect(warningOf("mc_message")).not.toBeNull());`
    - `expect(warningOf("mc_message")!.replace(/\s+/g, " ")).toBe("Erro Aqui (texto ou número) precisa de um número, mas veio outra coisa. Talvez a variável tenha um texto.");`
- **Готово, когда:** тест прошёл, общая проверка зелёная.
- **Проверка:** `cd web && npm test -- tests/features/blocks/BlocksPage.test.tsx -t "after a language switch" --reporter=verbose` + общая
- **Коммит:** `Test that McConstructor explains errors in the language picked last`

---

## Исправления после аудита B

Аудит — `docs/audits/react-phase6-B.md`: две находки `important` (1, 2) и мелкие (3–5). BF1 и BF2 идут параллельно: файлы не пересекаются. Мелкие 3 и 4 делает оркестратор, 5 — в D2.

### BF1. Тесты страницы ждут её загрузки до 15 с ✅
- **Исполнитель:** sonnet
- **Зависит от:** C7
- **Файлы:** `web/tests/features/blocks/BlocksPage.test.tsx`
- **Сделать:** в полном `npm test` первый `findByRole("button", { name: /Чат/ })` (или `findByText("События")`) иногда не дожидается страницы за 5 с: ленивый чанк и `inject` Blockly под нагрузкой. `configure({ asyncUtilTimeout: 5_000 })` из `35ca213` ничего не меняет (`tests/blockly-dom.ts` уже ставит 5000) — убрать его.
  - Помощник `pageLoaded()` (или параметр `setup`), который ждёт первый признак загруженной страницы с `{ timeout: 15_000 }`; все тесты файла ждут загрузку через него. Остальные ожидания не трогать.
  - Таймаут теста (`describe` 20 с) должен оставаться больше 15 с.
- **Готово, когда:** `cd web && npm test` три полных прогона подряд зелёные (записать в отчёт числа).
- **Проверка:** три полных `npm test` + `npm run lint`, `format:check`
- **Коммит:** `Wait up to 15 s for the McConstructor page in its tests`

### BF2. Уход по ссылке внутри приложения спрашивает о несохранённой работе ✅
- **Исполнитель:** sonnet
- **Зависит от:** C7
- **Файлы:** `web/src/components/ProjectPanel.tsx`, `web/tests/components/ProjectPanel.test.tsx` (или `web/tests/features/shell/EditorShell.test.tsx`, если панель там тестируется с роутером)
- **Сделать:** сейчас `beforeunload` (`ProjectPanel.tsx`) спрашивает только при уходе со страницы браузера. Переход роутера (ссылка «Atlantic School» в `EditorShell`) уходит молча: `projectSession.dispose()` отменяет автосохранение, и работа теряется. Старая страница спрашивала всегда (правило 1).
  - В `ProjectPanel` — `useBlocker` из `react-router` (оба роутера — data router: `createBrowserRouter` в `App.tsx`, `createMemoryRouter` в `tests/render.tsx`): блокировать, когда `session.hasUnsavedWork()`. При `blocker.state === "blocked"` спросить `window.confirm(text.confirmDiscard)`, как `ProjectsDialog`: да → `blocker.proceed()`, нет → `blocker.reset()`.
  - Переход внутри той же страницы (тот же `pathname`) не блокировать.
  - Без несохранённой работы уход не спрашивает.
- **Тесты** (с `renderRoutes`, страница с `EditorShell` или `ProjectPanel` + ссылка на `/`):
  1. несохранённая работа, `confirm` → false: остаёмся на странице, `confirm` вызван с `confirmDiscard`;
  2. то же, `confirm` → true: ушли на `/`;
  3. работа сохранена: ушли без `confirm`.
  Проверить мутацией: без `useBlocker` тест 1 падает.
- **Готово, когда:** тесты прошли, общая проверка зелёная.
- **Проверка:** `cd web && npm test -- tests/components/ProjectPanel.test.tsx` (или EditorShell) + общая
- **Коммит:** `Ask before leaving the editor for another page of the app with unsaved work`

## Исправления после D1

Найдено в D1 (headless Chrome, отдельный API на `:8001`). Высоту страницы (рабочая область была 0 px: у `html`, `body`, `#root` не было высоты, а `Layout` Astryx заполняет высоту контейнера) оркестратор исправил сам: `51d82ac`, правило в `web/index.html`. DF1 и DF2 идут параллельно: файлы не пересекаются.

### DF1. Шапка «когда нажали» у каждого блока, а не только у первого ✅
- **Исполнитель:** sonnet
- **Зависит от:** —
- **Файлы:** `web/src/core/constructor/registry.ts`, `web/tests/core/constructor/localize.test.ts` (или новый `web/tests/core/constructor/hat.test.ts`); `static/` не трогать (запись в `docs/bugs-found.md`)
- **Сделать:** `mc_when_run` объявляет `style: { hat: "cap" }`. Blockly 13 в `jsonInit` делает `this.hat = json.style.hat; json.style = null` — а `defineBlocksWithJsonArray` даёт всем экземплярам один и тот же объект JSON. Поэтому шапку получает только первый созданный блок типа, следующие — плоские (в D1: до смены языка блок плоский, после `localizeBlocks` — с шапкой).
  - В `registry.ts` определять блоки так, чтобы каждый `init` получал свою копию JSON: `Blockly.Blocks[type] = { init() { this.jsonInit(structuredClone(json)); } }` (или эквивалент), в `installBlocks` и `localizeBlocks` одинаково. Поведение остального не менять (предупреждения Blockly, `delete` перед определением, генераторы).
  - Тест: в одной рабочей области (`tests/blockly-dom.ts` не нужен, если хватает headless) создать два `mc_when_run` подряд — у обоих `hat === "cap"`; то же после `localizeBlocks`. Мутация: вернуть `defineBlocksWithJsonArray` — тест падает.
  - Строка в `docs/bugs-found.md`: старый `static/js/constructor/registry.js` — та же ошибка, до фазы 7.
- **Готово, когда:** тест прошёл, снапшоты программ и `contract.test` без изменений, общая проверка зелёная.
- **Коммит:** `Give every When run block its cap, not only the first one`

### DF2. Скрытые полосы прокрутки Blockly остаются видны ✅
- **Исполнитель:** sonnet
- **Зависит от:** —
- **Файлы:** `web/src/core/constructor/workspace.ts`, `web/tests/core/constructor/workspace.test.ts`
- **Сделать:** Blockly прячет вложенные `<svg>` (полоса прокрутки флайаута после его закрытия и другие) атрибутом `display="none"`. `reset.css` Astryx задаёт `:where(img, svg, video, …) { display: block }`, а правило CSS сильнее атрибута представления SVG: в D1 полоса прокрутки закрытого флайаута висит серой полосой посреди рабочей области (и ещё одна в левом верхнем углу).
  - В CSS, который `workspace.ts` регистрирует через `Blockly.Css.register`, добавить правило внутри Blockly: `.injectionDiv svg[display="none"] { display: none; }` (с комментарием про `reset.css`). `reset.css` и тему не трогать.
  - Тест: зарегистрированный CSS содержит это правило (или, если jsdom умеет: у `svg[display=none]` внутри `.injectionDiv` вычисленный `display` — `none` при подключённом правиле `svg { display: block }`).
- **Готово, когда:** тест прошёл, общая проверка зелёная; оркестратор проверит в браузере в D1.
- **Коммит:** `Keep Blockly's hidden scrollbars hidden under the Astryx reset`

## Мелочи после аудита C

Аудит — `docs/audits/react-phase6-C.md` (C-1, B-6). Идут параллельно: файлы разные.

### CF1. Тест C5 проверяет, что рабочая область Blockly закрыта ✅
- **Исполнитель:** haiku
- **Файлы:** `web/tests/features/blocks/BlocksPage.test.tsx`
- **Сделать:** в тесте `"leaving the page removes the workspace and ends the runner"` проверка `.injectionDiv` проходит при любой реализации (React сам убирает `<main>`). До `unmount()` запомнить id рабочей области (`Blockly.getMainWorkspace().id` или первый из `Blockly.Workspace.getAll()`), после — `expect(Blockly.Workspace.getById(id)).toBeNull()`. Мутация: убрать `opened?.dispose()` в `blocks-editor.ts` — тест падает; вернуть точной обратной правкой.
- **Готово, когда:** тест зелёный, `npm run lint` и `format:check` зелёные (вывести в отчёт).
- **Коммит:** `Check that leaving McConstructor disposes its Blockly workspace`

### CF2. Тест: ссылка на ту же страницу не спрашивает ✅
- **Исполнитель:** haiku
- **Файлы:** `web/tests/components/ProjectPanel.test.tsx`
- **Сделать:** по образцу тестов BF2 — тест `"a link to the same page with unsaved work does not ask"`: несохранённая работа, `Link to="/editor?tab=2"`, клик → `confirm` не вызван, путь `/editor`, search `?tab=2`. Мутация: убрать условие по pathname в `useBlocker` (`ProjectPanel.tsx`) — тест падает; вернуть точной обратной правкой.
- **Готово, когда:** тест зелёный, `npm run lint` и `format:check` зелёные (вывести в отчёт).
- **Коммит:** `Test that a link to the same page does not ask about unsaved work`

## Группа D. Закрытие (оркестратор)

### D1. Проверка вручную в браузере ✅

> **Итог D1 (2026-12-09, оркестратор).** Headless Chrome, отдельный API на `:8001` (SQLite в scratchpad, Redis db 15, плагин отключён). Прошло:
> - изоляция (`crossOriginIsolated`), на `/next/` чанк `blockly-*.js` не грузится, на `/next/blocks` грузится; медиа `/next/blockly-media/*` — 200; без входа → `/next/login?next=%2Fblocks`;
> - 4.1: десять категорий, точка Python «готов»; Inter в подписях тулбокса и блоках (`document.fonts.check` для 600 12pt);
> - 4.14 (шестерёнка справа в «если»), 4.13 (значок комментария), 4.10 («всегда» без низа); 4.9 Ctrl+Enter; «Стоп» на двух стеках «всегда» + «ждать 1» — около 0,3 с;
> - 4.12 «элемент номер 0» → стрелка на блоке, пузырь «Ошибка / В списке нет элемента с таким номером…», блок выделен;
> - 2.3 смена языка с программой: тулбокс и тексты блоков на португальском, программа на месте, флайаут «Переменные» — «Criar variável…», ошибка после смены — на португальском; обратно на русский;
> - светлая и тёмная тема (фон, тулбокс, полосы), узкое окно 400 px — рабочая область под панелью на всю высоту;
> - «Мои проекты» — только блочные проекты; «Новый проект»; уход по ссылке «Atlantic School» с несохранённой работой спрашивает (отказ — остаёмся, согласие — уходим);
> - 4.8 обновить страницу с несохранённой безымянной программой: браузер спрашивает (`beforeunload`), после обновления — новая программа по умолчанию. Старая страница делает так же (черновик был только при смене языка): пункт чек-листа поправить в D2.
>
> Найдено и исправлено: рабочая область высотой 0 (`51d82ac`), шапка только у первого «когда нажали» (DF1), видимая полоса прокрутки закрытого флайаута (DF2) — после исправлений проверено в браузере. Ещё: `/favicon.ico` — 404 (мелочь, как у старых страниц).
>
> **Не проверено — пункты с миром (4.2–4.7, 4.11, 4.11a, 4.12 в чате).** API шлёт плагину белый список при каждом подключении (`app/services/whitelist.py`): второй API с отдельной базой, подключённый к плагину беты, заменил бы белый список беты одним тестовым ником. API беты на `:8000` — образ со старой сборкой, пересобирать его — выкладка ученикам. Эти пункты Максим проверяет после выкладки (фаза 7). Масштаб тулбокса при зуме — не проверен (покрыт тестом A3).
- **Исполнитель:** opus
- **Зависит от:** B, C
- **Файлы:** — (ничего не коммитится); при находках — `docs/bugs-found.md`, ошибки переноса — задания в группе исправлений
- **Сделать:** как F1 фазы 4:
  - отдельный API на `:8001`: SQLite в scratchpad, Redis db 15, плагин отключён, `COOKIE_SECURE=false`. Docker-стек беты на `:8000` не трогать;
  - `cd web && npm run build`, страница `http://localhost:8001/next/blocks`;
  - headless Chrome через DevTools-протокол.

  Пункты — из `docs/manual-test-checklist.md` (разделы 2, 4, 5, 6) для `/next/blocks`.
  - **Без мира:**
    - `crossOriginIsolated`; в консоли нет ошибок, кроме известного `KeyboardInterrupt` после «Стоп»;
    - нет 404 на `/next/blockly-media/*`;
    - на `/next/` чанк `blockly-*.js` не грузится, на `/next/blocks` грузится;
    - без входа → `/next/login?next=%2Fblocks` и обратно;
    - 4.1: категории, точка Python → «готов»;
    - Inter в тексте блоков и в подписях тулбокса (Rendered Fonts);
    - светлая и тёмная тема ОС: фон, тулбокс, флайаут, полосы прокрутки;
    - рабочая область занимает всё под панелью и меняет размер с окном; узкое окно 400 px;
    - масштаб тулбокса не меняется при зуме;
    - 4.14 (шестерёнка и «?» справа в строке «если»), 4.13 (комментарий), 4.10 (у «всегда» нет низа);
    - 4.9 Ctrl+Enter;
    - «Стоп» на двух стеках «всегда» + «ждать 1»;
    - 4.12 «элемент номер 0» → стрелка на блоке с объяснением, пузырь открыт, блок выделен и прокручен в вид;
    - 2.3 смена языка с несохранённой программой: тулбокс, тексты блоков, флайаут «Переменные» («Criar variável…»), программа на месте; после неё ошибка — на португальском;
    - 4.8 обновить страницу с несохранённой программой: записать, что происходит на старой и на новой странице;
    - проекты 5.1–5.8 (в «Моих проектах» только блочные проекты), 409 в двух вкладках, недоступный сервер.
  - **С миром** (4.2–4.7, 4.11, 4.11a, 4.12 в чате) — на Docker-стеке беты с `mc` (разрешил Максим 2026-12-09): отдельный тестовый пользователь, коротко, данные и чужие аккаунты не трогать.
- **Готово, когда:** всё, что проверялось, работает как на старой `/blocks`, кроме изменений из «Решений». Расхождения записаны.

### D2. Документы
- **Исполнитель:** opus
- **Зависит от:** D1 и итоговый аудит без `important`
- **Файлы:** `docs/PLAN_react_migration.md`, `docs/PLAN.md`, `CLAUDE.md`, `docs/adding-a-block.md`, `docs/design.md`
- **Сделать:**
  - статус и итог фазы 6 в `PLAN_react_migration.md` и `docs/PLAN.md`. В `PLAN.md` сейчас «Дальше — Python IDE (фаза 5)»: поправить порядок;
  - `CLAUDE.md`:
    - структура `web/src`: `features/blocks/` (`BlocksPage`, `blocks-editor`, `blockly-kit`), `core/constructor/{workspace,error-marker}.ts`, медиа Blockly — плагин в `vite.config.ts`;
    - раздел McConstructor: где теперь живёт новый код. Блок Astryx не трогать;
  - `docs/adding-a-block.md` — под TS:
    - модуль `web/src/core/constructor/blocks/<категория>/<блок>.ts` и строка в `blocks/index.ts`;
    - тесты `cd web && npm test`, снапшоты `npm run test:update`;
    - помощники `shadowOption`.

    Делать по ответу Максима на вопрос 1 отчёта planner (куда добавлять новые блоки до фазы 7);
  - `docs/design.md`: тема Blockly на токенах Astryx (`core/constructor/workspace.ts`), литералы только у сетки и курсора;
  - изменения `CLAUDE.md` показать Максиму.

  Аудиты групп и итоговый делает `auditor`, отчёты — `docs/audits/react-phase6-<группа>.md` и `react-phase6-final.md`. После закрытия этот файл переезжает в `docs/plans/done/`.
