# Циклы, математика и списки McConstructor по заданиям

Решения Максима от 2026-12-06 (фаза B в `docs/PLAN.md`, вопросы Q25, Q26). Отдельного плана темы нет, всё ниже. Одно задание = один коммит. Базовый коммит планирования — `30949fc`.

**Цель.** У блоков циклов и математики нет выпадающих списков: каждый вариант стал отдельным блоком. Цикл `controls_whileUntil` с «пока/до» заменяют три блока: «повторять, пока [условие]» (`while c:`), «повторять, пока не [условие]» (`while not c:`) и «всегда» (`while True:`). `math_arithmetic` с выпадающим OP заменяют пять блоков (+ − × ÷ ^), а `math_single` («модуль ▼», 7 пунктов) — семь блоков. Новая категория «Списки»: туда переехал цикл со счётчиком `controls_for`, плюс блоки списков (нумерация с 1, понятные ошибки). Всё делается в обоих фронтах.

**Что есть на `30949fc` (проверено по коду):**
- `blocks/loops/builtins.js`: `controls_repeat_ext` (order 10), `controls_for` (20), `controls_whileUntil` (30, поле `MODE`: `WHILE`/`UNTIL`). У всех `builtin: true` и `messages` с пустым `*_INPUT_DO`.
- `blocks/math/builtins.js`: `math_number` (10), `math_arithmetic` (20, OP: ADD/MINUS/MULTIPLY/DIVIDE/POWER → ` + `, ` - `, ` * `, ` / `, ` ** `), `math_modulo` (30, без выпадающего списка: `a % b`, оба входа с `Order.MULTIPLICATIVE`), `math_single` (40, OP: ROOT, ABS, NEG, LN, LOG10, EXP, POW10; наш генератор заменяет только ABS на `abs()`, остальное — `g.builtin()`), `math_random_int` (50). `blocks/math/int-divide.js`: `mc_int_divide` (25) → `a // b`, оба входа с `Order.MULTIPLICATIVE`.
- «Нацело» и «остаток» уже генерируются правильно (`//` и `%`), их не трогаем. Скобки ставит `valueToCode` Blockly: он их добавляет, если приоритет внутреннего выражения не выше внешнего (`Order` Python: ATOMIC 0, MEMBER 2.1, FUNCTION_CALL 2.2, EXPONENTIATION 3, UNARY_SIGN 4, MULTIPLICATIVE 5, ADDITIVE 6, RELATIONAL 11, LOGICAL_NOT 12, CONDITIONAL 15, NONE 99). Поэтому `(1 + 2) + 3` получает лишние, но безопасные скобки, а `(-2) ** 2` — нужные. Новые блоки берут приоритеты так же, как Blockly.
- Цикл Blockly получает `yield` в начале прохода через `generator.addLoopTrap(...)` (`INFINITE_LOOP_TRAP = STEP`, `program.js`). Он же ставит маркер строки в конце тела цикла, его разбирает `traceLines`. У наших генераторов (`g`) доступа к `addLoopTrap` нет, его даёт A1.
- `math_arithmetic` используют примеры `other/message.js`, `player/where-am-i.js`, `world/place.js`, `math/int-divide.js` и тесты `programs.test.*`, `run.test.*`. `controls_whileUntil` используют тесты `programs.test.*` («a random pillar, halved») и `run.test.*` (хелпер `forever`).
- Категории (`categories.js/ts`): events 10, player 20, world 25, entities 26, other 28, logic 30, loops 40, math 50, variables 60. Категории «Списки» нет.
- `web/` на `30949fc`: G3 и G4 фазы 3 сделаны (`shadowOption`, `failOnBlocklyWarnings`), G5 (`checkDescriptor` в `defineBlock`) — нет.

**Совместимость (решение Максима 2026-12-06: старые проекты открывать не обязательно).** Старые типы убираем из реестра без миграции и без скрытых типов, `PROJECT_VERSION` остаётся 1, `readProject()` не меняется. Почему так:
- формат конверта не меняется, а все проекты без убранных блоков открываются как раньше. Если поднять `version` и отказывать старым, сломаются и они;
- страница грузит **все** блоки Blockly (`blockly-loader.js`: `blocks_compressed.js`; тесты: `import * as Blockly from "blockly"`), а в `pythonGenerator.forBlock` есть генераторы встроенных блоков. Поэтому проект с `math_arithmetic`, `controls_whileUntil` или `math_single` скорее всего откроется с текстами и генератором самого Blockly (`math_single` ABS даст `math.fabs`). Это не обещание и не тестируется. Если проект не загрузится, на этот случай уже есть `replaceWorkspace` (откат, ошибка в панели проектов) и `createWorkspace` (черновик → стартовая программа). Посмотреть вручную в E2.

**Фикс комментариев из `30949fc` в `web/`.** Сейчас не нужен. В `web/` нет страницы Blockly и нет CSS: `web/index.html` пустой, `web/src/routes.tsx` — только `StatusPage`. Страница конструктора — фаза 6 `docs/PLAN_react_migration.md`. Чтобы не потерять фикс, в Z есть пункт: дописать туда правило `html > body`.

## Правила (читать перед каждым заданием)

1. **Оба фронта.** Правка файла `static/js/**` делается в том же коммите и в его паре `web/src/core/**`, правка `tests/js/**` — в паре `web/tests/core/**` (таблица «Куда что переносится» в `docs/PLAN_react_phase3_tasks.md`). Пара на TypeScript: импорты с `.ts`, без `any` и `@ts-ignore`, тесты — `vitest` (`describe.skipIf(SKIP)`), как у соседей. Снапшот программ один: `tests/js/constructor/programs.test.js.snapshot`. `web/tests/core/constructor/programs.test.ts` его только читает.
2. **Блок — один модуль** `defineBlock({...})` в `blocks/<категория>/<имя>.js` (и `.ts`) и строка в `blocks/index.js` / `index.ts` (`docs/adding-a-block.md`). Тексты ru и pt-br, `docs.args` на каждый `input_value`, хотя бы один пример с самим блоком. В общем коде нет `switch` по типам блоков. Модуль блока импортирует только `define.*` (и соседние модули блоков), без Blockly.
3. **Без выпадающих списков операции.** Новые блоки математики и циклов — без `field_dropdown`. Единственный выпадающий список темы — поле `BY` блока «удалить» (D3, решение Q26). Оно задаётся полем самого блока, как `player/set-weather.js`, без shadow.
4. **Циклы.** Тело любого нового цикла (`while`, `for … in`) генерируется только через `g.loopBody(block, "DO")` (A1): так `yield` стоит в начале прохода, а строки привязаны к блокам, как у циклов Blockly. Блокирующих вызовов (`mc.wait`) в генераторах нет. Ждать можно только через `g.pause`.
5. **Скобки.** Значение — `[код, g.Order.X]`, входы — `g.value(block, "A", g.Order.X, fallback)` с приоритетом оператора, как у Blockly (таблица в каждом задании). Ожидаемый Python в заданиях посчитан по правилу `valueToCode`. Если Blockly даёт другую строку, остановиться и показать разницу: ожидание не подгонять.
6. **Снапшоты.** После правки генераторов — `npm run test:update` и `git diff tests/js/constructor/programs.test.js.snapshot`. В B1 и C1 diff должен быть **пустым**: тесты переходят на новые блоки, а Python тот же. Непустой diff — остановиться.
7. **Списки** (решения Q25, Q26). Номера элементов для ученика — с 1. Индексирование и изменение списка идут через служебный модуль `pylib/atlantic_school/_lists.py` (A2, `__all__` пустой, ученик его не видит). Генераторы зовут его функции и подключают импорт через `g.lists()` (A2). `len(...)` и `x in lst` — обычный Python. Ошибки списка объясняет `constructor/errors.*` (D1).
8. **Проверки перед коммитом** (все зелёные, иначе не коммитить):
   | Что меняется | Команды |
   |---|---|
   | `static/js/`, `tests/js/` | `npm test` |
   | `web/` | `cd web && npm run typecheck && npm run lint && npm run format:check && npm test && npm run build` (`format:check` упал → `npm run format` и заново) |
   | `pylib/`, `tests/*.py` | `uv run pytest` |
9. **Коммит.** `git add` только путей из «Файлов», никогда `git add -A` / `git add .`. Затем `git commit -m ... -- <пути>`. Сообщение на английском, в конце пустая строка и `Co-Authored-By:` модели исполнителя (`docs/orchestration.md`, «Коммиты»).
10. **Не подгонять.** Если код не похож на описание (имени, файла, теста или строки нет), остановиться, ничего не коммитить и описать расхождение в отчёте.

---

## Группа A. Основа

### A1. Хелперы генераторов: `g.loopBody`, `g.addImport` ✅
- **Исполнитель:** sonnet
- **Зависит от:** —
- **Файлы:** `static/js/constructor/generator-helpers.js`, `web/src/core/constructor/generator-helpers.ts`
- **Сделать:**
  1. В `createHelpers` (и в typedef `Helpers` / `interface Helpers`) добавить:
     - `loopBody(block, name)`: код тела цикла — `generator.addLoopTrap(generator.statementToCode(block, name), block) || generator.PASS`. Это ровно то, что делают генераторы циклов Blockly (`controls_whileUntil` в `blockly/python`): `yield` в начале прохода (`INFINITE_LOOP_TRAP`) и маркер строки в конце тела. Комментарий в JSDoc: «for every loop block: the other scripts run at the start of each pass».
     - `addImport(module)`: `generator.definitions_[`import_${module}`] = `import ${module}``. Ключ — тот же, что у Blockly (`import_math`, `import_random`), поэтому строка не повторяется. Возвращает `void`. JSDoc: «a module of the standard library the block's code uses: `addImport("math")` puts `import math` at the top».
  2. Больше ничего: блоков, которые это зовут, пока нет. Их проверят примеры B и C.
- **Готово, когда:** все проверки `static` и `web/` зелёные. Числа тестов не изменились.
- **Проверка:** `npm test`; проверка `web/`
- **Коммит:** `Give block generators the loop body and import helpers`

### A2. Служебный модуль списков `atlantic_school._lists` и `g.lists()` ✅
- **Исполнитель:** sonnet
- **Зависит от:** A1 (те же файлы хелперов)
- **Файлы:** `pylib/atlantic_school/_lists.py` (новый), `tests/test_pylib_lists.py` (новый), `static/js/constructor/generator-helpers.js`, `web/src/core/constructor/generator-helpers.ts`, `static/js/constructor/program.js`, `web/src/core/constructor/program.ts`
- **Сделать:**
  1. `_lists.py`: модульный docstring в стиле `_scripts.py`: «Lists of McConstructor's blocks, numbered from 1 as the student sees them. Not for students: the generated code of the list blocks imports it, `__all__` is empty.» `__all__: list[str] = []`. Функции (Google-style docstring, типы `object`, как в `_scripts.py`):
     - `_check_list(items) -> list`: не `list` → `TypeError(f"this is not a list: {type(items).__name__}")`;
     - `_position(items, number, *, extra=0) -> int` (индекс с 0): `number` — `bool` или не `int`/`float` → `TypeError(f"the number of an item must be a number, not {type(number).__name__}")`; не конечное или не целое (`not math.isfinite(number) or number != int(number)`) → `IndexError(f"the list has no item number {number}")`; `n = int(number)`; вне `1..len(items) + extra` → `IndexError(f"the list has no item number {n}: it has {len(items)}")`; вернуть `n - 1`;
     - `list_item(items, number)` → элемент; `list_set(items, number, value)`; `list_insert(items, number, value)` (`extra=1`: номер `len + 1` — в конец); `list_remove(items, number)` (`del`); `list_append(items, value)`; `list_remove_value(items, value)`: значения нет → `ValueError(f"the list has no item {value!r}")`, иначе `items.remove(value)`. Все сначала зовут `_check_list`.
  2. `tests/test_pylib_lists.py` (импорт `from atlantic_school import _lists`, как в соседних `test_pylib_*`): по тесту на функцию (обычный случай) и на ошибки — номер 0, номер `len + 1` (у `list_insert` можно), `2.5`, `True`, `"1"`, не список, `list_remove_value` без значения. Проверять тип исключения и начало сообщения (`"the list has no item number"`, `"this is not a list"`, `"the list has no item "`): по этим началам D1 узнаёт ошибки.
  3. `generator-helpers.*`: экспортировать `LIST_HELPERS = ["list_append", "list_insert", "list_item", "list_remove", "list_remove_value", "list_set"]` (в `.ts` — `as const`) и хелпер `lists()` в `Helpers`/`createHelpers`: `generator.definitions_.import_mc_lists = `from atlantic_school._lists import ${LIST_HELPERS.join(", ")}``.
  4. `program.*`: `RUNTIME_NAMES` дополнить `...LIST_HELPERS` (импорт из `./generator-helpers.*`): переменная ученика `list_item` станет `list_item2`. В шапке-комментарии `program.*` одной строкой упомянуть, что блоки списков импортируют `atlantic_school._lists`. `RUNTIME_IMPORT` **не** менять: импорт списков появляется только в программах с блоками списков, поэтому снапшоты не меняются.
- **Готово, когда:** `uv run pytest`, `npm test`, проверка `web/` зелёные; diff снапшота пустой; `mc.zip` содержит `_lists.py` сам (`app/assets/bundle.py` берёт все `*.py`), а манифест подсказок его не видит (модуль на `_`). Это проверяют существующие `tests/test_assets*.py`, их не менять.
- **Проверка:** `uv run pytest`; `npm test`; проверка `web/`
- **Коммит:** `Add the 1-based list helpers McConstructor's list blocks will call`

### A3. Категория «Списки» и в ней цикл со счётчиком ✅
- **Исполнитель:** sonnet
- **Зависит от:** —
- **Файлы:** `static/js/constructor/categories.js`, `web/src/core/constructor/categories.ts`, `static/js/constructor/blocks/loops/builtins.js`, `web/src/core/constructor/blocks/loops/builtins.ts`
- **Сделать:**
  1. В `CATEGORIES` после `math` добавить `{ id: "lists", order: 55, colour: "%{BKY_LISTS_HUE}", name: { ru: "Списки", "pt-br": "Listas" } }`.
  2. У `controls_for` поставить `category: "lists"`, `order: 10`. Остальное (тексты, пример, toolbox) не менять. Цвет блока остаётся цветом циклов Blockly: у встроенного блока цвет из его определения, а не из категории. Так и задумано, это цикл.
  3. Шапку `loops/builtins.*` поправить: модуль описывает встроенные циклы, `controls_for` живёт в «Списках». Переносить блок в другой файл не нужно.
- **Готово, когда:** все проверки зелёные. В тулбоксе (`buildToolbox(BLOCKS, "ru")`) категория «Списки» стоит между «Математикой» и «Переменными» и содержит `controls_for`, в «Циклах» его нет. Тест `categories have names in every language and are not empty` проходит без правок.
- **Проверка:** `npm test`; проверка `web/`
- **Коммит:** `Add a Lists toolbox category and move the counting loop there`

---

## Группа B. Циклы

### B1. «Повторять, пока», «повторять, пока не», «всегда» вместо `controls_whileUntil` ✅
- **Исполнитель:** sonnet
- **Зависит от:** A1, A3 (тот же `loops/builtins.*`)
- **Файлы:** `static/js/constructor/blocks/loops/repeat-while.js`, `repeat-until.js`, `forever.js` (новые) и пары `web/src/core/constructor/blocks/loops/*.ts`, `static/js/constructor/blocks/loops/builtins.js`, `web/src/core/constructor/blocks/loops/builtins.ts`, `static/js/constructor/blocks/index.js`, `web/src/core/constructor/blocks/index.ts`, `tests/js/constructor/programs.test.js`, `web/tests/core/constructor/programs.test.ts`, `tests/js/constructor/run.test.js`, `web/tests/core/constructor/run.test.ts`
- **Сделать:**
  1. Три блока (категория `loops`, без `python`, поэтому без `yield` после блока). Определение: `message0` с одним входом, `message1: "%1"`, `args1: [{ type: "input_statement", name: "DO" }]`, `previousStatement: null`.
     | Тип | order | `args0` | `nextStatement` | ru / pt-br (`messages`) | Генератор |
     |---|---|---|---|---|---|
     | `mc_forever` | 20 | — (`message0` без `%`) | **нет**: после «всегда» ничего не выполнится, как в Scratch | `MC_FOREVER`: «всегда» / «sempre» | `` `while True:\n${g.loopBody(block, "DO")}` `` |
     | `mc_repeat_while` | 30 | `{ type: "input_value", name: "BOOL", check: "Boolean" }` | `null` | `MC_REPEAT_WHILE`: «повторять, пока %1» / «repetir enquanto %1» | `` `while ${g.value(block, "BOOL", g.Order.NONE, "False")}:\n${g.loopBody(block, "DO")}` `` |
     | `mc_repeat_until` | 40 | то же | `null` | `MC_REPEAT_UNTIL`: «повторять, пока не %1» / «repetir até que %1» | `` `while not ${g.value(block, "BOOL", g.Order.LOGICAL_NOT, "False")}:\n${g.loopBody(block, "DO")}` `` |

     `docs`: описание для ребёнка на обоих языках, `args: { BOOL: "условие" / "condição" }`. Примеры (под «когда запущено»), в `web/` материал — через `shadowMaterial`:
     - `mc_forever`, DO = `mc_message` «hi» → `'while True:\n    yield\n    message("hi")\n    yield\n'`;
     - `mc_repeat_while`, BOOL = `logic_compare` EQ (`mc_get_block` 0 64 0, `shadowMaterial("air")`), DO = `mc_wait` 1 → `'while get_block(0, 64, 0) == "air":\n    yield\n    yield from pause(1)\n'`;
     - `mc_repeat_until` — пример, который сейчас у `controls_whileUntil` (тот же Python, с `while not`).
  2. Удалить описание `controls_whileUntil` из `loops/builtins.*`. Три строки в `index.*` (после `loopBuiltins`).
  3. Тесты на новые блоки, Python тот же:
     - `programs.test.*`, «a random pillar, halved»: `{ type: "controls_whileUntil", fields: { MODE: "WHILE" }, inputs: { BOOL: <logic_boolean TRUE>, DO } }` → `{ type: "mc_forever", inputs: { DO } }`;
     - `run.test.*`, хелпер `forever` в describe «several "when run" scripts run side by side» → `({ type: "mc_forever", inputs: { DO: plug(body) } })`.
  4. `npm run test:update`, diff снапшота пустой (правило 6).
- **Готово, когда:** все проверки зелёные; `grep -rn "controls_whileUntil" static tests/js web/src web/tests` пусто; diff снапшота пустой. Тесты `run.test.*` «a forever loop does not hold up the other script» прошли без правки ожиданий.
- **Проверка:** `npm test`; проверка `web/`
- **Коммит:** `Split the while/until loop into repeat while, repeat until and forever blocks`

### B2. Сценарий: «повторять, пока не» считает до трёх ✅
- **Исполнитель:** haiku
- **Зависит от:** B1
- **Файлы:** `tests/js/constructor/run.test.js`, `web/tests/core/constructor/run.test.ts`
- **Сделать:** один сценарий в обоих файлах, в конец `describe` «programs from blocks send the right commands» (в `web/` — `describe.skipIf(SKIP)(...)` с тем же именем).
  - **Имя:** `"repeat until: the loop stops once the condition is true"`.
  - **Подготовка:** в файле уже есть `runBlocks(blocks, responses?)` (блоки под «когда запущено» → Python → настоящий `pylib`, возвращает `{ requests, error, ... }`), `variable(name)`, `setVariable(name, value)`, `plug`, `shadowNumber` (импорт из `define.*`). Новых хелперов не заводить.
  - **Действие:**
    ```js
    const { requests, error } = runBlocks([
      setVariable("счёт", shadowNumber(0)),
      {
        type: "mc_repeat_until",
        inputs: {
          BOOL: plug({ type: "logic_compare", fields: { OP: "EQ" }, inputs: { A: variable("счёт"), B: shadowNumber(3) } }),
          DO: plug({
            type: "mc_message",
            inputs: { TEXT: variable("счёт") },
            next: { block: { type: "math_change", fields: { VAR: { name: "счёт" } }, inputs: { DELTA: shadowNumber(1) } } },
          }),
        },
      },
    ]);
    ```
  - **Ожидание:** `assert.equal(error, null)`; `assert.deepEqual(requests.map((request) => request.args.text), ["0", "1", "2"])`.
  - **Запуск одного теста:** `node --test --test-name-pattern="repeat until: the loop stops" tests/js/constructor/run.test.js` и `cd web && npm test -- tests/core/constructor/run.test.ts -t "repeat until: the loop stops"`.
- **Готово, когда:** тест есть в обоих файлах и проходит; `npm test` и проверка `web/` зелёные.
- **Проверка:** команды выше; `npm test`; проверка `web/`
- **Коммит:** `Test that repeat until stops once its condition is true`

### B3. Сценарий: строки «повторять, пока не» привязаны к блокам ✅
- **Исполнитель:** haiku
- **Зависит от:** B1
- **Файлы:** `tests/js/constructor/program-map.test.js`, `web/tests/core/constructor/program-map.test.ts`
- **Сделать:** один сценарий в обоих файлах, сразу после теста `"a loop body, and the line after the loop is not the loop's"`.
  - **Имя:** `"a repeat until loop maps its lines like Blockly's loops"`.
  - **Подготовка:** в файле есть `traced(blocks)` (строки тела скрипта с id блоков), `say(id, text)`, `plug`, `shadowNumber`.
  - **Действие:**
    ```js
    traced([
      {
        type: "mc_repeat_until",
        id: "loop",
        inputs: {
          BOOL: plug({ type: "logic_boolean", fields: { BOOL: "TRUE" } }),
          DO: plug(say("inside", "a")),
        },
      },
      say("after", "c"),
    ])
    ```
  - **Ожидание:** `assert.deepEqual(<результат>, [["while not True:", "loop"], ["    yield", "loop"], ['    message("a")', "inside"], ["    yield", "inside"], ['message("c")', "after"], ["yield", "after"]])`.
  - **Запуск:** `node --test --test-name-pattern="a repeat until loop maps" tests/js/constructor/program-map.test.js`; `cd web && npm test -- tests/core/constructor/program-map.test.ts -t "a repeat until loop maps"`.
- **Готово, когда:** тест есть в обоих файлах и проходит; проверки зелёные.
- **Проверка:** команды выше; `npm test`; проверка `web/`
- **Коммит:** `Test the line map of a repeat until loop`

---

## Группа C. Математика

### C1. Пять блоков операторов вместо `math_arithmetic` ✅
- **Исполнитель:** sonnet
- **Зависит от:** B1 (те же `programs.test.*`, `run.test.*`)
- **Файлы:** `static/js/constructor/blocks/math/add.js`, `subtract.js`, `multiply.js`, `divide.js`, `power.js` (новые) и пары `web/src/core/constructor/blocks/math/*.ts`, `static/js/constructor/blocks/math/builtins.js`, `web/src/core/constructor/blocks/math/builtins.ts`, `static/js/constructor/blocks/math/int-divide.js`, `web/src/core/constructor/blocks/math/int-divide.ts`, `static/js/constructor/blocks/other/message.js`, `web/src/core/constructor/blocks/other/message.ts`, `static/js/constructor/blocks/player/where-am-i.js`, `web/src/core/constructor/blocks/player/where-am-i.ts`, `static/js/constructor/blocks/world/place.js`, `web/src/core/constructor/blocks/world/place.ts`, `static/js/constructor/blocks/index.js`, `web/src/core/constructor/blocks/index.ts`, `tests/js/constructor/programs.test.js`, `web/tests/core/constructor/programs.test.ts`, `tests/js/constructor/run.test.js`, `web/tests/core/constructor/run.test.ts`
- **Сделать:**
  1. Пять блоков категории `math`. Образец определения — `math/int-divide.js`: `message0` с `%1 … %2`, входы `A`, `B` с `check: "Number"`, `inputsInline: true`, `output: "Number"`. Генератор: `const order = g.Order.<X>; return [`${g.value(block, "A", order)}<op>${g.value(block, "B", order)}`, order];`.
     | Тип | order | ru = pt-br (`messages`) | `<op>` | `Order` | toolbox `A`, `B` | Пример (`message(<блок>)`) → Python |
     |---|---|---|---|---|---|---|
     | `mc_math_add` | 20 | `MC_MATH_ADD`: `%1 + %2` | ` + ` | `ADDITIVE` | 1, 1 | 1 + 2 → `message(1 + 2)\nyield\n` |
     | `mc_math_subtract` | 21 | `MC_MATH_SUBTRACT`: `%1 − %2` | ` - ` | `ADDITIVE` | 1, 1 | 5 − (3 − 1) → `message(5 - (3 - 1))\nyield\n` |
     | `mc_math_multiply` | 22 | `MC_MATH_MULTIPLY`: `%1 × %2` | ` * ` | `MULTIPLICATIVE` | 1, 1 | (1 + 2) × 3 → `message((1 + 2) * 3)\nyield\n` |
     | `mc_math_divide` | 23 | `MC_MATH_DIVIDE`: `%1 ÷ %2` | ` / ` | `MULTIPLICATIVE` | 7, 2 | 7 ÷ 2 → `message(7 / 2)\nyield\n` |
     | `mc_math_power` | 24 | `MC_MATH_POWER`: `%1 ^ %2` | ` ** ` | `EXPONENTIATION` | 2, 3 | (−2) ^ 2 → `message((-2) ** 2)\nyield\n` и 2 ^ (3 ^ 2) → `message(2 ** (3 ** 2))\nyield\n` |

     В примерах вложенные блоки — через `plug({ type: "mc_math_…", inputs: {...} })`, числа — `shadowNumber`. `docs`: описание (у деления — «даёт дробь: 7 ÷ 2 = 3.5, целую часть даёт «нацело»», у степени — «2 ^ 3 = 2 × 2 × 2»), `args: { A, B }` на обоих языках.
  2. Удалить `math_arithmetic` из `math/builtins.*`, шапку модуля поправить. Строки в `index.*` после `mathBuiltins`.
  3. Перевести на новые блоки: в примере `math/int-divide.*` ADD → `mc_math_add`; в `other/message.*` ADD → `mc_math_add`; в `player/where-am-i.*` ADD → `mc_math_add`; в `world/place.*` DIVIDE → `mc_math_divide`. Все `examples[].python` остаются прежними.
  4. Тесты: хелпер `add` в `programs.test.*` и `run.test.*` → `plug({ type: "mc_math_add", inputs: { A: a, B: b } })`; в `run.test.*` хелпер `divide` в «a fraction from ÷ …»: `"/"` → `mc_math_divide` без `fields`; в «drop items: …» `COUNT` → `mc_math_divide` 7, 2. Ожидания не менять.
  5. `npm run test:update`, diff снапшота пустой.
- **Готово, когда:** все проверки зелёные; `grep -rn "math_arithmetic" static tests/js web/src web/tests` пусто; diff снапшота пустой; ожидания `run.test.*` не менялись.
- **Проверка:** `npm test`; проверка `web/`
- **Коммит:** `Give each arithmetic operator its own block instead of a dropdown`

### C2. Модуль, корень и «минус» — отдельные блоки ✅
- **Исполнитель:** sonnet
- **Зависит от:** A1, C1 (тот же `math/builtins.*`, `index.*`)
- **Файлы:** `static/js/constructor/blocks/math/abs.js`, `sqrt.js`, `negate.js` (новые) и пары `.ts`, `static/js/constructor/blocks/index.js`, `web/src/core/constructor/blocks/index.ts`, `tests/js/constructor/run.test.js`, `web/tests/core/constructor/run.test.ts`
- **Сделать:**
  1. Блоки-значения категории `math`: один вход `NUM` (`check: "Number"`), `inputsInline: true`, `output: "Number"`, toolbox `NUM`: `shadowNumber(...)`.
     | Тип | order | ru / pt-br | Генератор | toolbox | Пример → Python |
     |---|---|---|---|---|---|
     | `mc_math_abs` | 40 | `MC_MATH_ABS`: «модуль %1» / «módulo de %1» | `[`abs(${g.value(block, "NUM")})`, g.Order.FUNCTION_CALL]`: не `math.fabs`, целое остаётся целым | −5 | −5 → `message(abs(-5))\nyield\n` |
     | `mc_math_sqrt` | 41 | `MC_MATH_SQRT`: «корень %1» / «raiz de %1» | `g.addImport("math")`, затем `[`math.sqrt(${g.value(block, "NUM")})`, g.Order.FUNCTION_CALL]` | 9 | 9 → `message(math.sqrt(9))\nyield\n` |
     | `mc_math_negate` | 42 | `MC_MATH_NEGATE`: «− %1» (оба языка) | `[`-${g.value(block, "NUM", g.Order.UNARY_SIGN)}`, g.Order.UNARY_SIGN]` | 5 | 1 + 2 → `message(-(1 + 2))\nyield\n`; −5 → `message(-(-5))\nyield\n` |

     `docs.args.NUM` — «число» / «número».
  2. `math_single` пока **не** удалять: его пункты ln, log10, e^, 10^ переедут в C3.
  3. `run.test.*`: тест `"abs, square root and minus: whole numbers stay whole, math is imported"` в describe «programs from blocks send the right commands». Три `mc_message` подряд: `abs(-5)`, `sqrt(9)`, `negate(2)`. Ожидание: `error === null`, тексты `["5", "3.0", "-2"]`. Без `import math` упал бы `NameError`.
- **Готово, когда:** все проверки зелёные; diff снапшота пустой.
- **Проверка:** `npm test`; проверка `web/`
- **Коммит:** `Add absolute value, square root and minus blocks`

### C3. ln, log10, eˣ, 10ˣ — отдельные блоки, `math_single` убран ❌ отменено

**Решение Максима (2026-12-06, Q27):** блок `math_single` («ln ▼» и др.) остаётся как есть, отдельных блоков ln, log10, eˣ, 10ˣ нет. Текст ниже — для истории, не выполнять.

- **Исполнитель:** sonnet
- **Зависит от:** C2
- **Файлы:** `static/js/constructor/blocks/math/ln.js`, `log10.js`, `exp.js`, `pow10.js` (новые) и пары `.ts`, `static/js/constructor/blocks/math/builtins.js`, `web/src/core/constructor/blocks/math/builtins.ts`, `static/js/constructor/blocks/index.js`, `web/src/core/constructor/blocks/index.ts`, `tests/js/constructor/run.test.js`, `web/tests/core/constructor/run.test.ts`
- **Сделать:**
  1. Так же, как в C2 (вход `NUM`):
     | Тип | order | ru = pt-br | Генератор | toolbox | Пример → Python |
     |---|---|---|---|---|---|
     | `mc_math_ln` | 43 | `MC_MATH_LN`: `ln %1` | `addImport("math")`, `math.log(x)`, `FUNCTION_CALL` | 1 | `message(math.log(1))\nyield\n` |
     | `mc_math_log10` | 44 | `MC_MATH_LOG10`: `log10 %1` | `addImport("math")`, `math.log10(x)`, `FUNCTION_CALL` | 100 | `message(math.log10(100))\nyield\n` |
     | `mc_math_exp` | 45 | `MC_MATH_EXP`: `e^ %1` | `addImport("math")`, `math.exp(x)`, `FUNCTION_CALL` | 1 | `message(math.exp(1))\nyield\n` |
     | `mc_math_pow10` | 46 | `MC_MATH_POW10`: `10^ %1` | `[`10 ** ${g.value(block, "NUM", g.Order.EXPONENTIATION)}`, g.Order.EXPONENTIATION]`: Blockly даёт `math.pow(10, x)` (всегда дробь), у нас `10 ** x`, как `abs` вместо `fabs` | 2 | 3 → `message(10 ** 3)\nyield\n`; −2 → `message(10 ** (-2))\nyield\n` |
  2. Удалить `math_single` из `math/builtins.*` вместе с его генератором (это был единственный пользователь `g.builtin()`, сам хелпер в `registry.*` остаётся). Шапку модуля поправить: в нём остались `math_number`, `math_modulo`, `math_random_int`.
  3. `run.test.*`: тест `"ten to the power stays whole; ln, log10 and e^ import math"`: `message` от `pow10(3)`, `log10(100)`, `ln(1)`, `exp(0)`. Ожидание: тексты `["1000", "2.0", "0.0", "1.0"]`, ошибки нет.
- **Готово, когда:** все проверки зелёные; `grep -rn "math_single" static tests/js web/src web/tests` пусто; diff снапшота пустой.
- **Проверка:** `npm test`; проверка `web/`
- **Коммит:** `Give ln, log10, e^ and 10^ their own blocks and drop the function dropdown`

---

## Группа D. Списки (Q25: номера с 1; Q26: «удалить» по номеру или по значению)

Общее для группы: категория `lists`. Вход списка называется `LIST`, `check: "Array"`, fallback пустого входа — `"[]"`; номер — `INDEX` (`check: "Number"`, toolbox `shadowNumber(1)`); элемент — `ITEM` (без `check`, toolbox `shadowNumber(1)`), fallback — `"None"`. У `LIST` в toolbox нет shadow: туда кладут переменную или «список из». В примерах переменная — `список`. Сначала `setVariable("список", <lists_create_with 1 2 3>)`, потом блок. Если блок — инструкция без `mc`, за ним идёт `mc_message`, чтобы конец тела был однозначным. JSON `lists_create_with`: `{ type: "lists_create_with", extraState: { itemCount: 3 }, inputs: { ADD0: shadowNumber(1), ADD1: shadowNumber(2), ADD2: shadowNumber(3) } }`.

### D1. Понятные ошибки списков в `constructor/errors` ✅
- **Исполнитель:** sonnet
- **Зависит от:** A2
- **Файлы:** `static/js/constructor/errors.js`, `web/src/core/constructor/errors.ts`, `tests/js/constructor/errors.test.js`, `web/tests/core/constructor/errors.test.ts`
- **Сделать:**
  1. В `EXPLANATIONS` перед `byType("TypeError")` (порядок: первая подходящая побеждает) три записи:
     | id | `when` | ru | pt-br |
     |---|---|---|---|
     | `list_not_a_list` | `type === "TypeError"` и `message.startsWith("this is not a list")` | «Здесь нужен список, а пришло что-то другое. Наверное, в переменной лежит не список.» | «Aqui precisa de uma lista, mas veio outra coisa. Talvez a variável não tenha uma lista.» |
     | `list_no_number` | `byType("IndexError")` | «В списке нет элемента с таким номером. Номера идут от 1 до длины списка.» | «A lista não tem item com esse número. Os números vão de 1 até o tamanho da lista.» |
     | `list_no_value` | `type === "ValueError"` и `message.startsWith("the list has no item ")` | «В списке нет такого элемента, удалять нечего.» | «A lista não tem esse item, não há o que remover.» |

     Сообщения — те, что бросает `_lists.py` (A2). Другие `ValueError` (например, `math.sqrt(-1)`) идут дальше, к общему тексту.
  2. `errors.test.*`: в тесте «Python exceptions by type» добавить по `assert.match` на каждую запись (ru). Плюс проверка: `ValueError` с сообщением `"math domain error"` даёт `FALLBACK`. Тест «anything else gets the fallback with the exception type» сейчас берёт `IndexError` — заменить на `KeyError` (ожидание: `"Программа остановилась с ошибкой (KeyError)."`).
- **Готово, когда:** все проверки зелёные.
- **Проверка:** `npm test`; проверка `web/`
- **Коммит:** `Explain list errors to the student: no such number, no such item, not a list`

### D2. «Список из», «элемент номер», «длина», «содержит» ✅
- **Исполнитель:** sonnet
- **Зависит от:** A2, A3
- **Файлы:** `static/js/constructor/blocks/lists/builtins.js`, `item.js`, `length.js`, `contains.js` (новые) и пары `web/src/core/constructor/blocks/lists/*.ts`, `static/js/constructor/blocks/index.js`, `web/src/core/constructor/blocks/index.ts`
- **Сделать:**
  1. `lists/builtins.*`: встроенный `lists_create_with` (`builtin: true`, без `generator` и без `messages`: Blockly даёт `[a, b, c]`, `Order.ATOMIC`, шестерёнка для числа элементов), `category: "lists"`, `order: 20`. `toolbox` — массив из двух записей: `{ extraState: { itemCount: 3 }, inputs: { ADD0: shadowNumber(1), ADD1: shadowNumber(2), ADD2: shadowNumber(3) } }` и `{ extraState: { itemCount: 0 } }` (пустой список). Пример: `message(<список из 1 2 3>)` → `message([1, 2, 3])\nyield\n`.
  2. Блоки-значения:
     | Тип | order | ru / pt-br | Генератор | output | Пример → Python |
     |---|---|---|---|---|---|
     | `mc_list_item` | 30 | `MC_LIST_ITEM`: «элемент %1 из %2» (`INDEX`, `LIST`) / «item %1 de %2» | `g.lists()`; `[`list_item(${LIST}, ${INDEX})`, FUNCTION_CALL]`, входы с `Order.NONE` | — (любой) | `список = [1, 2, 3]\nmessage(list_item(список, 1))\nyield\n` |
     | `mc_list_length` | 40 | `MC_LIST_LENGTH`: «длина %1» / «tamanho de %1» | `[`len(${LIST})`, FUNCTION_CALL]` | `Number` | `список = [1, 2, 3]\nmessage(len(список))\nyield\n` |
     | `mc_list_contains` | 50 | `MC_LIST_CONTAINS`: «%1 содержит %2» (`LIST`, `ITEM`) / «%1 contém %2» | `[`${ITEM} in ${LIST}`, RELATIONAL]`, оба входа с `Order.RELATIONAL` | `Boolean` | `список = [1, 2, 3]\nmessage(2 in список)\nyield\n` |

     `inputsInline: true`. `docs.args` — все входы.
  3. Строки в `index.*`: `listBuiltins`, затем модули.
- **Готово, когда:** все проверки зелёные (в `web/` тулбокс грузится без предупреждений Blockly: тест `every toolbox entry loads without Blockly warnings` проходит).
- **Проверка:** `npm test`; проверка `web/`
- **Коммит:** `Add list blocks: a list of items, item number, length, contains`

### D3. «Добавить», «вставить», «заменить», «удалить (по номеру / по значению)» ✅
- **Исполнитель:** sonnet
- **Зависит от:** D2
- **Файлы:** `static/js/constructor/blocks/lists/append.js`, `insert.js`, `set.js`, `remove.js` (новые) и пары `.ts`, `static/js/constructor/blocks/index.js`, `web/src/core/constructor/blocks/index.ts`, `tests/js/constructor/run.test.js`, `web/tests/core/constructor/run.test.ts`
- **Сделать:**
  1. Блоки-инструкции (`previousStatement`/`nextStatement: null`, `inputsInline: true`, без `python`). Каждый генератор начинает с `g.lists()`, входы — с `Order.NONE`:
     | Тип | order | ru / pt-br | Python |
     |---|---|---|---|
     | `mc_list_append` | 60 | `MC_LIST_APPEND`: «добавить %1 в конец %2» (`ITEM`, `LIST`) / «adicionar %1 ao fim de %2» | `list_append(LIST, ITEM)\n` |
     | `mc_list_insert` | 70 | `MC_LIST_INSERT`: «вставить %1 в %2 на место %3» (`ITEM`, `LIST`, `INDEX`) / «inserir %1 em %2 na posição %3» | `list_insert(LIST, INDEX, ITEM)\n` |
     | `mc_list_set` | 80 | `MC_LIST_SET`: «заменить в %1 элемент %2 на %3» (`LIST`, `INDEX`, `ITEM`) / «trocar em %1 o item %2 por %3» | `list_set(LIST, INDEX, ITEM)\n` |
     | `mc_list_remove` | 90 | `MC_LIST_REMOVE`: «удалить из %1 %2 %3» (`LIST`, поле `BY`, `ITEM`) / «remover de %1 %2 %3» | `BY` = `NUMBER` → `list_remove(LIST, ITEM)\n`; `VALUE` → `list_remove_value(LIST, ITEM)\n` |

     `mc_list_remove`: `definition: ({ locale }) => ({...})` с `field_dropdown` `BY`, как `player/set-weather.js`. Варианты: `NUMBER` — «элемент номер» / «o item número», `VALUE` — «элемент, равный» / «o item igual a». `toolbox: { fields: { BY: "NUMBER" }, inputs: { ITEM: shadowNumber(1) } }`. `docs.args`: `LIST`, `ITEM` («номер или значение» / «número ou valor»), `BY`. Два примера, по одному на вариант.
     Примеры всех блоков: `setVariable("список", <1 2 3>)`, блок, `mc_message(список)` → например `список = [1, 2, 3]\nlist_append(список, 4)\nmessage(список)\nyield\n`.
  2. `run.test.*`, тест `"list blocks: numbers from 1, append, insert, replace, remove"`: `список = [1, 2, 3]` → добавить 4 → вставить 0 на место 1 → заменить элемент 2 на 9 → удалить элемент номер 5 → удалить элемент, равный 3 → `message(список)`, `message(элемент 2 из список)`, `message(длина список)`, `message(список содержит 9)`. Ожидание: ошибки нет, тексты `["[0, 9, 2]", "9", "3", "True"]`.
- **Готово, когда:** все проверки зелёные.
- **Проверка:** `npm test`; проверка `web/`
- **Коммит:** `Add list blocks to append, insert, replace and remove items`

### D4. Цикл «для каждого элемента списка» ✅
- **Исполнитель:** sonnet
- **Зависит от:** A1, D2
- **Файлы:** `static/js/constructor/blocks/lists/for-each.js` (новый) и пара `.ts`, `static/js/constructor/blocks/index.js`, `web/src/core/constructor/blocks/index.ts`
- **Сделать:** `mc_list_for_each`, `order: 15` (сразу после `controls_for`). Образец поля переменной по языку — `entities/spawn-entity.js` (`DEFAULT_VARIABLE[locale]`): ru `элемент`, pt-br `item`. `definition: ({ locale }) => ({ message0: "%{BKY_MC_LIST_FOR_EACH}", args0: [{ type: "field_variable", name: "VAR", variable: … }, { type: "input_value", name: "LIST", check: "Array" }], message1: "%1", args1: [{ type: "input_statement", name: "DO" }], previousStatement: null, nextStatement: null })`. Тексты: «для каждого %1 из %2» / «para cada %1 de %2». Генератор: `` `for ${g.variable(block, "VAR")} in ${g.value(block, "LIST", g.Order.NONE, "[]")}:\n${g.loopBody(block, "DO")}` ``. Пример: `список = [1, 2, 3]`, цикл с `VAR` `элемент`, внутри `mc_message(элемент)` → `'список = [1, 2, 3]\nfor элемент in список:\n    yield\n    message(элемент)\n    yield\n'`. `docs.args`: `VAR`, `LIST`.
- **Готово, когда:** все проверки зелёные.
- **Проверка:** `npm test`; проверка `web/`
- **Коммит:** `Add a for each item of a list loop block`

### D5. Сценарий: «для каждого» проходит список по порядку ✅
- **Исполнитель:** haiku
- **Зависит от:** D4
- **Файлы:** `tests/js/constructor/run.test.js`, `web/tests/core/constructor/run.test.ts`
- **Сделать:** один сценарий в обоих файлах, в конец describe «programs from blocks send the right commands».
  - **Имя:** `"for each item: the loop goes through the list in order"`.
  - **Подготовка:** в файле есть `runBlocks`, `variable`, `setVariable`, `plug`, `shadowNumber`.
  - **Действие:**
    ```js
    const list = plug({ type: "lists_create_with", extraState: { itemCount: 3 }, inputs: { ADD0: shadowNumber(5), ADD1: shadowNumber(7), ADD2: shadowNumber(9) } });
    const { requests, error } = runBlocks([
      setVariable("список", list),
      {
        type: "mc_list_for_each",
        fields: { VAR: { name: "элемент" } },
        inputs: { LIST: variable("список"), DO: plug({ type: "mc_message", inputs: { TEXT: variable("элемент") } }) },
      },
    ]);
    ```
  - **Ожидание:** `assert.equal(error, null)`; `assert.deepEqual(requests.map((request) => request.args.text), ["5", "7", "9"])`.
  - **Запуск:** `node --test --test-name-pattern="for each item: the loop" tests/js/constructor/run.test.js`; `cd web && npm test -- tests/core/constructor/run.test.ts -t "for each item: the loop"`.
- **Готово, когда:** тест есть в обоих файлах и проходит; проверки зелёные.
- **Проверка:** команды выше; `npm test`; проверка `web/`
- **Коммит:** `Test that for each goes through a list in order`

### D6. Сценарий: элемент номер 0 — понятная ошибка на блоке ✅
- **Исполнитель:** haiku
- **Зависит от:** D1, D2
- **Файлы:** `tests/js/constructor/run.test.js`, `web/tests/core/constructor/run.test.ts`
- **Сделать:** один сценарий в обоих файлах, в конец describe «errors are explained and point at their block».
  - **Имя:** `"item number 0: lists count from 1, explained at the block"`.
  - **Подготовка:** `runBlocks` возвращает при ошибке ещё `blockId` и `message` (объяснение по-русски). Есть `plug`, `shadowNumber`.
  - **Действие:**
    ```js
    const list = plug({ type: "lists_create_with", extraState: { itemCount: 3 }, inputs: { ADD0: shadowNumber(1), ADD1: shadowNumber(2), ADD2: shadowNumber(3) } });
    const result = runBlocks([{
      type: "mc_message",
      id: "say",
      inputs: { TEXT: plug({ type: "mc_list_item", inputs: { LIST: list, INDEX: shadowNumber(0) } }) },
    }]);
    ```
  - **Ожидание:** `assert.equal(result.error.type, "IndexError")` (в `web/` — `result.error!.type`); `assert.equal(result.blockId, "say")`; `assert.equal(result.message, "В списке нет элемента с таким номером. Номера идут от 1 до длины списка.")`; `assert.deepEqual(result.requests, [])`.
  - **Запуск:** `node --test --test-name-pattern="item number 0" tests/js/constructor/run.test.js`; `cd web && npm test -- tests/core/constructor/run.test.ts -t "item number 0"`.
- **Готово, когда:** тест есть в обоих файлах и проходит; проверки зелёные.
- **Проверка:** команды выше; `npm test`; проверка `web/`
- **Коммит:** `Test that item number 0 is explained at its block`

### D7. «Преобразовать каждый элемент» (list comprehension) ✅
- **Исполнитель:** sonnet
- **Зависит от:** C1, D4
- **Файлы:** `static/js/constructor/blocks/lists/map.js` (новый) и пара `.ts`, `static/js/constructor/blocks/index.js`, `web/src/core/constructor/blocks/index.ts`, `tests/js/constructor/run.test.js`, `web/tests/core/constructor/run.test.ts`
- **Сделать:**
  1. Блок-значение `mc_list_map`, `order: 100`, `output: "Array"`, `inputsInline: true`. Поле переменной — как в D4 (`VAR`, ru `элемент`, pt-br `item`). `message0: "%{BKY_MC_LIST_MAP}"`, порядок `%1` поле `VAR`, `%2` вход `LIST`, `%3` вход `EXPR`. ru «каждый %1 из %2 превратить в %3», pt-br «cada %1 de %2 vira %3». Генератор: `` [`[${g.value(block, "EXPR", g.Order.NONE, "None")} for ${g.variable(block, "VAR")} in ${g.value(block, "LIST", g.Order.CONDITIONAL, "[]")}]`, g.Order.ATOMIC] ``. Выражение в `EXPR` берёт переменную элемента из «Переменных». Comprehension даёт ей свою область видимости, поэтому `global элемент` функции скрипта не мешает: проверено на Python 3.14.
  2. Пример: `список = [1, 2, 3]`, `message(<каждый элемент из список превратить в элемент × 2>)` (`mc_math_multiply`) → `'список = [1, 2, 3]\nmessage([элемент * 2 for элемент in список])\nyield\n'`. `docs`: описание («делает новый список: каждый элемент превращается по правилу»), `args`: `VAR`, `LIST`, `EXPR`.
  3. `run.test.*`, тест `"map: a new list, the old one stays"`: `список = [1, 2, 3]`, `удвоенный = <map ×2>`, `message(удвоенный)`, `message(список)`. Тексты `["[2, 4, 6]", "[1, 2, 3]"]`, ошибки нет.
- **Готово, когда:** все проверки зелёные.
- **Проверка:** `npm test`; проверка `web/`
- **Коммит:** `Add a block that makes a new list from each item of a list`

---

## Группа E. Документы и проверка вручную

### E1. Документы: новые хелперы, категория «Списки», чек-лист ✅
- **Исполнитель:** sonnet
- **Зависит от:** D7, B1, F1
- **Файлы:** `docs/adding-a-block.md`, `docs/architecture.md`, `docs/manual-test-checklist.md`
- **Сделать:**
  1. `adding-a-block.md`, «Помощники генератора»: добавить `g.loopBody(block, "DO")` (тело любого цикла; без него не будет `yield` в начале прохода), `g.addImport("math")`, `g.lists()` (служебный `atlantic_school._lists`, номера с 1). Пункт про `g.builtin()` переписать без ссылки на `math_single` («если у встроенного блока нужно поменять только часть случаев»). Одна строка в правилах: операции не выбираются выпадающим списком, у каждой свой блок.
  2. `architecture.md`, раздел McConstructor: в пункт «Скрипты работают одновременно» добавить, что свои циклы ставят `yield` через `g.loopBody`. Новый пункт «Списки»: номера с 1, `atlantic_school._lists`, ошибки `IndexError`/`ValueError`/`TypeError` объясняет `errors.js`. В «Проекты» одна строка: старые типы блоков убраны из реестра без миграции (2026-12-06), Blockly может открыть их своими определениями.
  3. `manual-test-checklist.md`, раздел 4: строки 4.10 «Циклы: «повторять, пока», «пока не», «всегда»; у «всегда» нет низа», 4.11 «Математика: + − × ÷ ^, модуль, корень, минус, ln, log10, eˣ, 10ˣ — без выпадающих списков», 4.12 «Списки: создать, элемент номер (с 1), длина, содержит, добавить, вставить, заменить, удалить по номеру и по значению, для каждого, преобразовать; номер 0 — понятная ошибка», 4.13 «Комментарий к блоку (ПКМ → «Добавить комментарий»): поле видно целиком и редактируется». Колонки old/new пустые.
- **Готово, когда:** пути и имена в тексте совпадают с кодом.
- **Проверка:** прочитать diff; `npm test` (код не менялся).
- **Коммит:** `Document the loop, math and list blocks of the constructor`

### E2. Проверка вручную в браузере
- **Исполнитель:** opus
- **Зависит от:** E1, G1, G2, G3, H1, H2
- **Файлы:** `docs/manual-test-checklist.md` (только отметки в колонке old для 4.10–4.13)
- **Сделать:** `uv run uvicorn main:app --reload`, `/blocks` на ru и pt-br:
  - все новые блоки есть в своих категориях («Циклы», «Математика», «Списки»), в «Циклах» нет `controls_for` и «пока/до ▼», в «Математике» нет «+ ▼», а `math_single` («модуль ▼», ln и т. д.) остался (Q27); «всегда» не принимает блок снизу; шестерёнка «список из» добавляет и убирает входы;
  - программы из чек-листа 4.10–4.12 в игре: `while`, `while not`, `while True` вместе со вторым стеком (оба работают), «Стоп» останавливает «всегда»; списки дают ожидаемое в чате; номер 0 и удаление несуществующего значения — пузырь с объяснением на нужном блоке;
  - группа G: «округлить» (2.5 → 3), шесть блоков сравнения и отдельные «и»/«или» в «Логике», выпадающих списков операций там нет;
  - «если» и «если / иначе» (F1): шестерёнка справа в строке «если», «если», «иначе если» и «иначе» начинаются с одного края; значок комментария «?» тоже справа и открывает пузырь; шестерёнка добавляет «иначе если»/«иначе»;
  - комментарий к блоку (фикс `30949fc`): виден целиком, текст набирается, после перезагрузки страницы (черновик) на месте;
  - старый проект (если есть сохранённый с «+ ▼» или «пока ▼»): открывается или даёт понятную ошибку в панели проектов, страница при этом работает. Результат — в отчёт, не баг.
- **Готово, когда:** итог в отчёте оркестратора; найденное оформлено заданиями или в `docs/bugs-found.md` по решению оркестратора.
- **Проверка:** вручную.
- **Коммит:** `Record the manual check of the constructor's loop, math and list blocks`

---

## Группа F. Блок «если»: значки справа (решение Максима 2026-12-06)

У `controls_if` шестерёнка (мутатор) стоит в начале первой строки, поэтому «если» сдвинуто вправо относительно «иначе». Максим: «если» и «иначе» — с одного края, шестерёнку — направо. Так рисует сам Blockly: значки (`Icon`: мутатор, комментарий, предупреждение) идут первыми элементами первой строки блока, отдельной опции нет. Правка — свой рендерер на базе `zelos`.

### F1. Рендерер McConstructor: значки блока в конце первой строки ✅
- **Исполнитель:** sonnet
- **Зависит от:** B1, C2, D7
- **Файлы:** `static/js/constructor/renderer.js` (новый) и пара `web/src/core/constructor/renderer.ts` (новый, Blockly только `import type`, как в остальном `core/constructor`), `static/js/constructor/workspace.js` (`renderer: "mc"` вместо `"zelos"`), место, где McConstructor ставит блоки в Blockly (`registry.*`/`main.js` — где вызывается установка; найти по `defineBlocksWithJsonArray`/`installBlocks`), `tests/js/constructor/harness.js` и `web/tests/core/constructor/harness.ts` (если тестам нужен рендерер), новый тест `tests/js/constructor/renderer.test.js` и пара `web/tests/core/constructor/renderer.test.ts`
- **Сделать:**
  1. `registerRenderer(Blockly)`: функция получает Blockly (страница берёт его с CDN через `kit.Blockly`, поэтому не импортировать `blockly` в модуле), объявляет `RenderInfo extends Blockly.zelos.RenderInfo` и `Renderer extends Blockly.zelos.Renderer` (`makeRenderInfo_` → свой `RenderInfo`) и регистрирует `Blockly.blockRendering.register("mc", Renderer)`. Повторный вызов не падает (проверить `Blockly.registry.hasItem(Blockly.registry.Type.RENDERER, "mc")`).
  2. В своём `RenderInfo` переопределить построение строк (`createRows_` — сверить по исходникам blockly 13.5.0 в `node_modules/blockly`, как там добавляются значки: `this.block_.getIcons()` → `new Icon(...)` в первую строку): после `super.createRows_()` перенести элементы-значки (`Blockly.blockRendering.Types.isIcon(elem)`) первой строки, где они есть, в конец её элементов, перед правым краем/скруглением (последний элемент строки — `RoundCorner`/`SquareCorner`/`JaggedEdge`, они должны остаться последними). Ничего больше не менять: высота, отступы и выравнивание `zelos` те же. Если в 13.5.0 место значков устроено иначе — правило 9: остановиться и описать, как устроено.
  3. Результат: у `controls_if` первая строка «если ◆ ⚙», «если», «иначе если», «иначе» начинаются с одного края. Значок комментария «?» у любого блока тоже уходит направо — это принято.
  4. Тест (оба фронта): в jsdom-воркспейсе харнесса с рендерером `mc` отрендерить `controls_if` с `hasElse` и проверить по `RenderInfo` (`new RenderInfo(renderer, block)` → `measure()`), что в первой строке значок идёт после поля «если» и входа условия и перед углом; и что у блока без значков (`mc_message`) элементы строки те же, что у `zelos`. Если измерения в jsdom невозможны (нет `getBBox`/шрифтов) — проверять порядок элементов после `createRows_()` без `measure()`, и написать об этом в шапке теста.
- **Готово, когда:** `npm test` и проверка `web/` зелёные; на странице `/blocks` блоки рисует `mc` (проверка глазами — в E2).
- **Проверка:** `npm test`; проверка `web/`
- **Коммит:** `Draw block icons at the end of the first row so if and else line up`

---

## Группа G. Округление, сравнения и «и»/«или» отдельными блоками (решение Максима 2026-12-06)

Каждая операция — свой блок без выпадающего списка операции, как C1. Python, который генерируют старые примеры и тесты, не меняется: diff снапшота `programs.test.js.snapshot` должен быть пустым. Генераторы повторяют встроенные генераторы Blockly 13.5.0 для `logic_compare` и `logic_operation` (исходник — `sourcesContent` в `node_modules/blockly/python_compressed.js.map` или `blockly_compressed.js.map`): те же `Order` для операндов и результата, те же значения для пустых входов. Образец модуля блока — `math/abs.js` (C2), образец замены встроенного блока своими — C1 (`198edcd`). Правило 2: оба фронта. После G2 и G3 — проверить `npm run test:update` → diff снапшота пустой.

### G1. Блок «округлить» ✅
- **Исполнитель:** sonnet
- **Зависит от:** C2
- **Файлы:** `static/js/constructor/blocks/math/round.js` (новый) и пара `web/src/core/constructor/blocks/math/round.ts`, `static/js/constructor/blocks/index.js`, `web/src/core/constructor/blocks/index.ts`, `tests/js/constructor/run.test.js`, `web/tests/core/constructor/run.test.ts`
- **Сделать:**
  1. `mc_math_round`, категория `math`, `order` — первый свободный после блоков C2 (сверить по `math/*.js`), вход `NUM` (`check: "Number"`), выход `Number`, toolbox `shadowNumber(2.5)`. Тексты: ru `округлить %1`, pt-br `arredondar %1`; docs: «Округляет до ближайшего целого: 2.5 → 3, 2.4 → 2» / pt-br так же.
  2. Половинки — вверх, как в Scratch (`Math.round`), а не «банковское» `round()` Python (`round(2.5) == 2`, ребёнок ждёт 3). Генератор: `g.addImport("math")`, `[`math.floor(${g.value(block, "NUM", g.Order.ADDITIVE)} + 0.5)`, g.Order.FUNCTION_CALL]` (`math.floor` в Python 3 возвращает `int`). Пример: `message(math.floor(2.5 + 0.5))\nyield\n` (сверить точный текст с тем, что даёт генератор, импорт — как у других блоков с `addImport`).
  3. `run.test.*`: тест `"round: halves go up, the result is whole"`: `message` от округлить 2.5, 2.4, −2.5 → тексты `["3", "2", "-2"]`, ошибки нет.
- **Готово, когда:** `npm test` и проверка `web/` зелёные; diff снапшота пустой.
- **Проверка:** `npm test`; проверка `web/`
- **Коммит:** `Add a round block that rounds halves up`

### G2. Шесть блоков сравнения вместо `logic_compare` ✅
- **Исполнитель:** sonnet
- **Зависит от:** B1, C1
- **Файлы:** `static/js/constructor/blocks/logic/eq.js`, `neq.js`, `lt.js`, `lte.js`, `gt.js`, `gte.js` (новые) и пары `.ts`, `static/js/constructor/blocks/logic/builtins.js` и `.ts`, все блоки с `logic_compare` в примерах (`events/wait-until`, `loops/repeat-until`, `loops/repeat-while`, `player/item-count`, `player/xp-level`, `world/get-block` — `grep -rln logic_compare static/js web/src`) в обоих фронтах, `static/js/constructor/blocks/index.js`, `web/src/core/constructor/blocks/index.ts`, `tests/js/constructor/programs.test.js`, `web/tests/core/constructor/programs.test.ts`, `tests/js/constructor/run.test.js`, `web/tests/core/constructor/run.test.ts`, `tests/js/constructor/program-map.test.js` и пара (если там есть `logic_compare`)
- **Сделать:**
  1. Блоки `mc_logic_eq` (`=`, Python `==`), `mc_logic_neq` (`≠`, `!=`), `mc_logic_lt` (`<`), `mc_logic_lte` (`≤`, `<=`), `mc_logic_gt` (`>`), `mc_logic_gte` (`≥`, `>=`); категория `logic`, `order` 20–25 (на месте `logic_compare`), входы `A` и `B` без `check` (как у `logic_compare`: сравнивают и числа, и текст — `get_block(...) == "air"`), `inputsInline: true`, выход `Boolean`. Сообщение — `%1 = %2` и т. п., одинаковое для ru и pt-br. Генератор — как у Blockly для `logic_compare`: операнды и результат с `Order.RELATIONAL`, пустой вход — `"0"`.
  2. Убрать `logic_compare` из `logic/builtins.*`; хелпер `compare(op, a, b)` в примерах `logic/builtins.*` строит новые блоки (тип по `op`). Во всех примерах и тестах `logic_compare` с `OP` заменить на соответствующий новый блок; ожидаемый Python не менять.
  3. Пример на каждый блок; docs ru/pt-br: что сравнивает («равно — и для чисел, и для текста»).
- **Готово, когда:** все проверки зелёные; `grep -rn logic_compare static tests/js web/src web/tests` пусто; diff снапшота пустой.
- **Проверка:** `npm test`; проверка `web/`
- **Коммит:** `Give each comparison its own block instead of a dropdown`

### G3. «И» и «или» — отдельные блоки вместо `logic_operation` ✅
- **Исполнитель:** sonnet
- **Зависит от:** G2
- **Файлы:** `static/js/constructor/blocks/logic/and.js`, `or.js` (новые) и пары `.ts`, `static/js/constructor/blocks/logic/builtins.js` и `.ts`, `static/js/constructor/blocks/index.js`, `web/src/core/constructor/blocks/index.ts`, файлы тестов и блоков, где есть `logic_operation` (`grep -rln logic_operation static/js tests/js web/src web/tests`)
- **Сделать:**
  1. `mc_logic_and` (`%1 и %2` / `%1 e %2`, Python `and`) и `mc_logic_or` (`%1 или %2` / `%1 ou %2`, `or`), `order` 30 и 31, входы `A`, `B` с `check: "Boolean"`, выход `Boolean`, `inputsInline: true`. Генератор — как у Blockly для `logic_operation`: `Order.LOGICAL_AND` / `Order.LOGICAL_OR`, пустые входы — те же значения, что у Blockly (сверить: один пустой → `False`/`True` по правилу Blockly).
  2. Убрать `logic_operation` из `logic/builtins.*`, пример `logic_operation` переписать на `mc_logic_or`, ожидаемый Python тот же (`if 1 > 0 or 2 <= 0:`). Docs ru/pt-br.
- **Готово, когда:** все проверки зелёные; `grep -rn logic_operation static tests/js web/src web/tests` пусто; diff снапшота пустой.
- **Проверка:** `npm test`; проверка `web/`
- **Коммит:** `Give and and or their own blocks instead of a dropdown`

---

## Группа H. Цвет «Списков» и только пустой список (решение Максима 2026-12-06)

**2026-12-07:** цвет «Списков» заменён на `#ff7878` (Максим: #900020 не понравился); ниже в H1 — исходный текст.

Правило 2: оба фронта. Python существующих программ (снапшот `programs.test.js.snapshot`) не меняется, если в них нет списков.

### H1. Цвет #900020 у категории «Списки» и всех её блоков, включая цикл со счётчиком ✅
- **Исполнитель:** sonnet
- **Зависит от:** G3
- **Файлы:** `static/js/constructor/categories.js`, `web/src/core/constructor/categories.ts`, `static/js/constructor/registry.js`, `web/src/core/constructor/registry.ts` (если нужно для встроенных блоков), `static/js/constructor/blocks/loops/builtins.js` и `.ts` (где `controls_for`), `tests/js/constructor/contract.test.js` и пара
- **Сделать:**
  1. `lists` в `CATEGORIES`: `colour: "#900020"` вместо `%{BKY_LISTS_HUE}`. Свои блоки категории (`mc_list_*`) берут цвет категории сами (`registry`, `colours.get(block.category)`).
  2. Встроенный `controls_for` лежит в «Списках», но цвет ему задаёт определение Blockly (`%{BKY_LOOPS_HUE}`, зелёный). Сделать так, чтобы встроенный блок в категории со своим цветом (не `%{BKY_...}`) получал цвет категории: в `registry.*` после установки блоков для таких встроенных типов обернуть `Blockly.Blocks[type].init` (вызвать исходный `init`, затем `this.setColour(<цвет категории>)`). Общего `switch` по типам нет: правило — по категории. Встроенные блоки в категориях с `%{BKY_...}` (логика, циклы, математика, переменные) не трогать.
  3. Тест в `contract.test.*`: у каждого блока из тулбокса категории `lists` (созданного в харнессе) `getColour()` равен `#900020` (сравнивать без учёта регистра); у `controls_repeat_ext` цвет не изменился.
- **Готово, когда:** `npm test` и проверка `web/` зелёные; в тулбоксе «Списки» и все их блоки, включая «цикл по i от … до …», одного цвета #900020 (глазами — в E2).
- **Проверка:** `npm test`; проверка `web/`
- **Коммит:** `Colour the Lists category and all its blocks, the counting loop too, #900020`

### H2. Только «создать пустой список», без шестерёнки; «создать список из» убран ✅
- **Исполнитель:** sonnet
- **Зависит от:** H1
- **Файлы:** `static/js/constructor/blocks/lists/empty.js` (новый) и пара `.ts`, `static/js/constructor/blocks/lists/builtins.js` и `.ts` (удалить: модуль больше не нужен — тогда и его строку в `blocks/index.*`), `static/js/constructor/blocks/index.js`, `web/src/core/constructor/blocks/index.ts`, все блоки `lists/*` с `lists_create_with` в примерах (`append`, `contains`, `for-each`, `insert`, `item`, `length`, `map`, `remove`, `set` — `grep -rln lists_create_with static/js web/src`) в обоих фронтах, `tests/js/constructor/run.test.js`, `web/tests/core/constructor/run.test.ts`, `docs/manual-test-checklist.md` (4.12), `docs/adding-a-block.md`/`docs/architecture.md`, если там упомянут `lists_create_with`
- **Сделать:**
  1. Свой блок `mc_list_empty`: «создать пустой список» / pt-br «criar lista vazia», без входов и без мутатора (шестерёнки нет), `output: "Array"`, категория `lists`, `order: 20`, генератор `["[]", g.Order.ATOMIC]`. Docs: «Пустой список. Элементы добавляет блок «добавить».»
  2. `lists_create_with` убрать из реестра и тулбокса совсем (ученик не может создать заполненный список сразу).
  3. Примеры блоков списков и тесты `run.test.*`, где список строился из `lists_create_with`, переписать: переменная `список` = «создать пустой список», затем нужные элементы блоками «добавить … в конец» (`list_append`). Ожидаемый Python и ожидаемые тексты в чате пересчитать по факту генерации и честно обновить; поведение блоков (номера с 1, ошибки) не менять. Если в каком-то тесте без заполненного списка смысл теряется — не выкидывать тест, а собрать список добавлениями.
  4. `grep -rn lists_create_with static/js tests/js web/src web/tests` — пусто.
- **Готово, когда:** все проверки зелёные; снапшот программ без изменений (в нём нет списков; если есть — diff прочитать и описать в отчёте).
- **Проверка:** `npm test`; проверка `web/`
- **Коммит:** `Keep only an empty list block in the constructor, without a gear`

---

## Группа Z. Закрытие (оркестратор)
- Аудит каждой группы и итоговый (`docs/audits/constructor-loops-math-<группа>.md`, `constructor-loops-math-final.md`).
- `docs/PLAN_react_migration.md`, фаза 6, п. 1: дописать «стили страницы на `html > body`, не `body`: Blockly кладёт свой `<body>` в пузырь комментария (`30949fc`, `static/css/ide.css`)».
- `CLAUDE.md`, пункт McConstructor: у операций нет выпадающих списков (у каждой свой блок); тело цикла — `g.loopBody`; блоки списков — номера с 1 через `atlantic_school._lists`. Структура: `pylib/atlantic_school/_lists.py`. Показать Максиму.
- Статус строки «Циклы, математика и списки» в фазе B `docs/PLAN.md`; файл заданий → `docs/plans/done/`.
