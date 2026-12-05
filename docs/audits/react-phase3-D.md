# Аудит: react-phase3, группа D (b90a890..1616e05)

Итог: ✅ можно закрывать

## Объём
- 4 коммита = 4 задания (D1 de82784, D2 2e4b836, D3 e048a25, D4 1616e05), сообщения совпадают с заданными, у всех `Co-Authored-By: Claude Sonnet 5.5`.
- Файлы каждого коммита совпадают со списком «Файлы» своего задания, чужих путей нет. `static/`, `tests/js/`, корневой `package.json` не тронуты.
- В package-lock.json только `monaco-editor@0.58.0` и его зависимости (`@vscode/diff`, `dompurify`, `marked`, `@types/trusted-types`), все `dev`.

## Соответствие переносу 1-в-1
Как проверял: старый `.js` и новый `.ts` прогнаны через `ts.transpileModule` (типы и комментарии убраны) и prettier, потом сравнены diff-ом (скрипт `strip.mjs` во временной папке).
- `mc-docs`, `jedi-hints`: код совпадает полностью. `mc-api`: отличается только `return await response.json()`. Типы `McParam…McApi` сверены с dataclass-ами `app/assets/mc_api.py`, совпадают.
- `completion`: все отступления, которые назвал исполнитель, поведение не меняют.
  - `ownBuiltin` = `Object.hasOwn(...) ? BUILTINS[name] : undefined`. Старый код в `hoverFor` и `knownDoc` уже проверял `Object.hasOwn`, так что это то же самое. Там, где старый код брал `BUILTIN_SIGNATURES[call.name]` без проверки (`signatureAt`), новый тоже берёт без проверки. Это подтверждено запуском: `signatureAt("constructor(" | "toString(" | "hasOwnProperty(")` бросает одинаковый `TypeError` в старом и в новом файле; `hoverFor` для этих имён в обоих возвращает `null`. Баг старый, см. находку 1.
  - `returnsOf`: у `McClass` нет поля `returns`. Старый `item.returns` давал там `undefined`, новый даёт тоже `undefined`.
  - Ветка `=` в `analyze`: при `i = 0` старый `"=!<>".includes(undefined)` даёт false, новый `previous === undefined` даёт true. Условие пропуска то же самое.
  - Защита `?? ""` / `?? null` / `name !== undefined`: все группы регулярок, на которые она стоит (`MEMBER`, `IMPORT_AS`, `FROM_MC_IMPORT`, `FROM_MC_ANY_IMPORT`, `IDENT_AT` после `IDENT_START`, `TRAILING_WORD` с `|$`), обязательные или всегда что-то находят. Эти ветки недостижимы.
  - `before.charAt(i)` вместо `before[i]` при `i < length` даёт то же. Локальные `BUILTINS` / `BUILTIN_TEXTS` / `SNIPPET_TEXTS` / `isKeyword` — те же объекты из mc-docs, только с другим типом.
- `hints`: `ask: () => Promise.resolve(null)` равно `async () => null`. Параметр `monaco` переименован в `monacoApi`, см. nit 2. Приведения ответов Jedi (`as JediCompletion[] | null` и др.) повторяют старый код: проверок не было и не добавлено.
- `lang-client`: `createWorker: () => Worker` без url сделан по тексту задания D3. Ни один тест url не принимал. `if (filesTimer !== null) clearTimeout(...)` даёт то же, что `clearTimeout(null)`.
- `diagnostics`: `let timer` вместо `= null`, `setTimeout(() => void checkNow(), delay)` и `void jedi.whenReady().then(...)` вызывают те же функции с теми же аргументами, отклонённые промисы обрабатываются так же (никак).
- Тесты: число тестов 14 / 10 / 5 совпадает со старыми, число `assert.*` тоже (133 / 55 / 24). Изменения механические: `vitest`, пути, `t.after` → `onTestFinished`, алиас `useMcApi as registerMcApi`, подделки переименованы (`monaco` → `fakeMonaco`) и приведены через `as unknown as`, в diagnostics добавлены обёртки `asEditor`/`asMonaco` (тот же объект). `markers` в `{ ...fake }` — та же `Map`. `skip`, `.only`, `@ts-ignore`, `any`, `eslint-disable` нет. `// @vitest-environment node` стоит в completion и jedi (там импортируется фикстура со `spawnSync`), в diagnostics не нужен.
- Инварианты: Monaco подключён только как `import type` (`hints.ts:12`, `diagnostics.ts:6`, `typeof import("monaco-editor")` в `diagnostics.ts:208`), в сборку не попадает. Подсказки — markdown с `isTrusted: false, supportHtml: false`, `innerHTML` нет. Воркер Jedi — `new Worker(new URL(...), { type: "module" })`. Названий функций `mc` в коде нет, всё берётся из манифеста.
- `monaco-editor` `^0.58.0`: lock фиксирует 0.58.0, а `^` на 0.x разрешает только патчи 0.58.x. Пакет нужен только ради типов. Точная версия сейчас не требуется, см. nit 3.

## Прогон
- `cd web && npm run typecheck` — ок
- `cd web && npm run lint` — ок
- `cd web && npm run format:check` — ок
- `cd web && npm test` — 9 файлов, 57 прошло, 0 упало, 0 пропущено. Отдельно `tests/core/ide` с `--reporter=verbose`: 29 прошло (14 + 10 + 5), пропущенных нет. Тест манифеста с Python выполнился (203 ms).
- `cd web && npm run build` — ок
- `uv run pytest` — 278 прошло, 0 упало, 0 пропущено
- `npm test` (корень) — 410 прошло, 0 упало, 0 пропущено

## Находки
| # | Уровень | Задание | Где | Что не так | Как проверить | Предлагаемое задание для исправления |
|---|---|---|---|---|---|---|
| 1 | pre_existing | D2 | `static/js/ide/completion.js:567`, `web/src/core/ide/completion.ts:638` | `signatureAt` берёт `BUILTIN_SIGNATURES[call.name]` без `Object.hasOwn`. Для `constructor(`, `toString(`, `hasOwnProperty(` получает функцию из `Object.prototype` и бросает `TypeError: builtin.indexOf is not a function`, поэтому Jedi для такой функции ученика не спрашивается. Перенесено 1-в-1, как требует правило; строка добавлена в `docs/bugs-found.md` | `node -e 'import("./static/js/ide/completion.js").then(m => m.signatureAt("toString(", "ru"))'` | После фазы 3, sonnet: в `web/src/core/ide/completion.ts` (`signatureAt`) брать `ownBuiltin(call.name)`, тест на `toString(` в `web/tests/core/ide/completion.test.ts`. Старый `static/js/ide/completion.js` — по решению Максима |
| 2 | nit | D3 | `web/src/core/ide/hints.ts:55` | Параметр `registerHints` переименован `monaco` → `monacoApi`, потому что совпадает с именем `import type * as monaco`. В `diagnostics.ts:208` та же проблема решена иначе: имя `monaco` оставлено, тип — `typeof import("monaco-editor")`. Поведение не меняется, исполнитель отступление не назвал | `git show e048a25 -- web/src/core/ide/hints.ts \| grep monacoApi` | Не обязательно. haiku: в `hints.ts` вернуть имя `monaco` с типом `typeof import("monaco-editor")`, как в diagnostics |
| 3 | nit | D3 | `web/package.json` (devDependencies) | `monaco-editor` записан как `^0.58.0`, в задании — версия 0.58.0. Lock фиксирует 0.58.0, `^` на 0.x пускает только 0.58.x, пакет нужен только для типов. Точная версия станет важна в фазе 5, когда Monaco придёт из npm и CDN-версия (`MONACO_URL`) уйдёт | `grep monaco web/package.json web/package-lock.json` | По желанию, в фазе 5: `npm install -D monaco-editor@0.58.0 --save-exact` (как blockly в E) |
