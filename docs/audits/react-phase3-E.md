# Аудит: react-phase3, группа E (91339b6..9f740fe)

Итог: ✅ можно закрывать

Аудированы коммиты E1 6e662dd, E2 c244896, E2a da4c8d0, E3 fd60de4, E4 141976a, E5 2f87ca0, E6 892990c, E7 81e5242, E8 9f740fe. Коммиты статусов и параллельной сессии в диапазоне (34c9d9d и др.) не аудировались.

## Прогон
Всё на чистом git worktree на 9f740fe (node_modules — junction на основные).
- `cd web && npm run typecheck` — прошло (exit 0)
- `cd web && npm run lint` — прошло, 0 замечаний
- `cd web && npm run format:check` — прошло
- `cd web && npm test -- --reporter=verbose` — 16 файлов, 520 прошли / 0 упало / 0 пропущено. По конструктору: contract 354, examples 59, program-map 5, errors 6, project 5, programs 6, run 28. Это совпадает со старыми тестами `node --test tests/js/constructor/<файл>.test.js` на 9f740fe: 354 / 59 / 5 / 6 / 5 / 5 (+1 новый тест в E7) / 28, у всех 0 пропущенных.
- `cd web && npm run build` — прошло. Bundle без Blockly (`grep -c Blockly web/dist/assets/*.js` → 0).
- `uv run pytest` — 310 прошли / 0 упало / 0 пропущено
- `npm test` (корень) — 517 прошли / 0 упало / 0 пропущено
- `npm run gen` не нужен: API не менялся, `web/src/api/*` в группе не тронут.

## Механика
- 9 коммитов, по одному на задание. В каждом только файлы из его «Файлов», все под `web/`. Сообщения совпадают с «Коммит» заданий, у всех есть `Co-Authored-By: Claude Sonnet 5.5`. `static/`, `tests/js/`, корневой `package.json`, `pylib/`, `app/` в коммитах группы не менялись. `docs/bugs-found.md` группа не трогала.
- E1: `"blockly": "13.5.0"` в `dependencies` (без `^`), `"jsdom": "^30.1.3"`. В lock — jsdom 30.1.3, peer blockly `>=27.4.0 <31.0.0` выполнен.
- E3/E4: список `git ls-files static/js/constructor/blocks` совпадает с `web/src/core/constructor/blocks` с точностью до расширения (49 дескрипторов). `blocks/index.ts` совпадает с `index.js` построчно (`.js` → `.ts`; разница только в концах строк CRLF у checkout).
- В `web/src/core/constructor` Blockly есть только в `import type` (`grep -rn 'from "blockly' web/src | grep -v 'import type'` — пусто). Обычный импорт есть только в `web/tests/core/constructor/harness.ts`.
- В коде и тестах группы нет `any`, `@ts-ignore`, `@ts-expect-error`, `eslint-disable`, `.only`. Единственный `skip` — `ctx.skip` в examples.test.ts, по плану; при прогоне он не сработал.
- `run_program.py` байт в байт совпадает со старым (`git diff --no-index` пуст).

## Смысл (перенос 1-в-1)
- Старые и новые модули сравнил скриптом: импортировал оба в Node 24 (со strip-types) и сделал `deepEqual`. Совпали `definition`/`toolbox` (для обоих языков), `messages`, `docs`, `examples`, `python`, `order`, `category`, `entry`, `builtin` всех 49 дескрипторов, а также `EFFECTS`, `PARTICLES`, `SOUNDS`, `CATEGORIES` и `EXPLANATIONS` (`when`/`text`). Исходники генераторов после удаления типов совпадают со старыми. Комментарии `//` в блоках, `registry`, `toolbox`, `errors`, `project` совпадают построчно.
- E2 `program.ts`: `GeneratorInternals`, `unicodeNames` через прототип, `!` — точно по «Общему» п. 4–5, логика та же.
- E5 `registry.ts`: `blockGenerator` вынесен в `const` до замыкания, `builtin!.call(...) as string | [string, number]`, `${String(code)}` (для массива это то же, что старый `${code}`). Всё по заданию, поведение то же. `toolbox.ts`: типы `Toolbox`/`ToolboxCategory`/`ToolboxBlock`, логика та же.
- E6 `readProject`: одна проверка `!value || typeof … || format` разбита на две с тем же сообщением и в том же порядке. `createDraftStore` переписан на `new Promise` по п. 6: исключение `readProject` в `save` по-прежнему даёт отклонённый промис. Из `workspace.ts` не перенесены `createWorkspace` и импорт `BLOCKLY_URL`, в шапке об этом есть строка.
- Число `assert.*` в каждом перенесённом тесте совпадает со старым (run 24/43/9/1, contract 4/7/1/14, errors 3/4/6/1, project 2/6/5 throws и т. д.). Имена тестов `run.test` совпадают со старыми.
- Инварианты: в коде группы нет `innerHTML` и нет хранения токенов. Генераторы не вызывают `mc.wait`/`sleep`. Blockly в сборку не попадает.

### Пункты оркестратора
1. **E8, `runBlocks`, ветка без ошибки** (`web/tests/core/constructor/run.test.ts:69`) теперь возвращает ещё `blockId: null, input: null, pluggedId: null, message: ""`. Проверки это не ослабляет. Все проверки этих полей в файле сравнивают их с конкретными значениями (`"fx"`, `"place"`, `["place","X","var-get"]`) или с регуляркой (`assert.match(result.message, /…/)`). Если ошибки не будет, `null !== "fx"` и `assert.match("", /…/)` упадут так же, как раньше падали `undefined !== "fx"` и `assert.match(undefined, …)`. Проверок вида `equal(x, undefined)` или `equal(message, "")` нет. Правка нужна, чтобы у объединения типов был общий вид. В плане её нет, но она безвредна.
2. **E5, тест версии Blockly** (`contract.test.ts`, «the tests use the Blockly version the page loads»). Он сверяет `devDependencies.blockly` корня (13.5.0 — это версия старой страницы, тот же `BLOCKLY_VERSION` в `static/js/config.js`), `dependencies.blockly` из `web/package.json` и `version` установленного `web/node_modules/blockly`. Тест осмысленный: он не даст `web` разойтись со старой страницей и с установленным пакетом. Связь с `BLOCKLY_VERSION` по-прежнему проверяет старый `contract.test.js`. Приведения в `registry.ts` описаны выше, все по заданию.
3. **E7, сравнение со старыми снапшотами** действительно падает при расхождении. Проверил на worktree, файл потом откатил:
   - заменил `place(` на `plaec(` в `tests/js/constructor/programs.test.js.snapshot` → `1 failed | 5 passed` («a checkerboard floor»);
   - переименовал ключ `an empty program 1` → `2 failed` («an empty program»: `equal("\n\n", undefined)`, и «the old snapshot file has exactly these programs»).
   Сравнение `undefined` с `undefined` невозможно: левая часть всегда строка. Программы в тесте совпадают со старыми символ в символ (сравнил без пробелов).

## Находки
| # | Уровень | Задание | Где | Что не так | Как проверить | Предлагаемое задание для исправления |
|---|---|---|---|---|---|---|
| 1 | pre_existing | E8 (перенесено 1-в-1 из старого) | `tests/js/constructor/run.test.js:237,245`; `web/tests/core/constructor/run.test.ts:340` («how many I have: the slots summed, nothing is 0») | `count("diamond")` строит вход через `shadowMaterial("diamond")`, а `diamond` нет в списке материалов. Blockly отказывается ставить значение (stderr: `Cannot set the dropdown's value to an unavailable option. Block type: mc_material, Field name: MATERIAL, Value: diamond`), в поле остаётся `stone`, и генерируется `get_inventory().get("stone", 0)`. Ожидание `"0"` проходит случайно: «нет предмета» проверяется для stone, а не для diamond. В старом и новом тесте одинаково. | Сгенерировать Python для `{type:"mc_message",inputs:{TEXT:plug({type:"mc_item_count",inputs:{ITEM:shadowMaterial("diamond")}})}}` через `toPython(underWhenRun([...]))` → `message(get_inventory().get("stone", 0))`. Предупреждение видно в выводе `npm test -- tests/core/constructor/run.test.ts`. | sonnet: в обоих тестах (`tests/js/constructor/run.test.js`, `web/tests/core/constructor/run.test.ts`) брать вход через `shadowItem(id)` из `blocks/world/item` (как `toolbox` блока `item-count`), проверить, что в запросах и выводе фигурирует `diamond`; после решения Максима (старый тест по правилам фазы не трогаем). |
| 2 | nit | E5 | `web/tests/core/constructor/contract.test.ts`, тест «has an example that uses it» | `assert.ok(block.examples?.length > 0, "no examples")` заменён на `block.examples.length > 0`. Если у блока не будет `examples`, тест упадёт с `TypeError` вместо понятного «no examples». Падает в обоих случаях, так что проверка не ослаблена. | Прочитать строку; `examples` в `BlockDescriptor` обязателен, поэтому `tsc` такой блок и так не пропустит. | Не обязательно. При желании — haiku: вернуть `?.` с `(block.examples?.length ?? 0) > 0` в том же файле. |
