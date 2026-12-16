# Новые блоки McConstructor: функции, текст, черепашки по заданиям

Отдельного плана темы нет: цель, разведка и решения записаны здесь. Одно задание = один коммит. План составлен на коммите `bb7a8be`, поправлен по ответам Максима (2026-12-09): черепашки вместо строителя, случайные значения, «содержит» и функции без «если — вернуть».

## Цель

1. **Функции**, как «Создать блок» в Scratch. Есть определение с параметрами, вызов-команда и вызов со значением. Рекурсия не подвешивает другие скрипты. Ошибка внутри функции показывается на блоке внутри неё. Функции видят и меняют переменные программы.
2. **Текст**: категория «Текст» с блоками «соединить», «длина», «буква №» (с 1, как в списках), «содержит», «число → текст».
3. **Черепашки** в пакете `atlantic_school` (`mc.Turtle`) поверх `place` и `get_player_pos`, без новых команд API и плагина. Черепашек может быть несколько. К ним категория блоков «Черепашка»: «создать черепашку», «выбрать черепашку» (C-блок) и действия внутри него.
4. **Существа рядом**: блок для `entities_near`.
5. **Поставить из списка**: блок для `place_many`.
6. **Случайный блок, предмет, существо, элемент списка**: блоки-значения.

**Не входят:** события («когда игрок рядом» и т. п.), `atlantic_school.game` (SDK делает Максим сам, агенты его не трогают), старый фронт `static/js/constructor`.

## Что уже есть (проверено на `bb7a8be`)

- **Блоки — только в `web/`.** Решение Максима от 2026-12-09 записано в «Решениях» `docs/PLAN_react_phase6_tasks.md`: до фазы 7 новые блоки добавляются только в `web/`. Код — `web/src/core/constructor/`, тесты — `web/tests/core/constructor/`.
- **Программа** (`program.ts`, `generateProgram`):
  - код дают только стеки под «когда нажали» (`ENTRY_TYPES`), каждый стек — функция-генератор `script`, `script2`, …;
  - в каждом скрипте `global` перечисляет все переменные рабочей области;
  - имена проходят через `nameDB_` (`UnicodeNames`: кириллица остаётся);
  - зарезервированы ключевые слова и builtins Python (это делает Blockly), имена `mc` из полей `python` и `RUNTIME_NAMES`. Занятое имя получает номер: переменная `place` становится `place2` (пример в `blocks/variables/builtins.ts`).
- **Встроенные `procedures_*` Blockly 13.5 и их генератор Python** (`node_modules/blockly/python_compressed.js`):
  - определение пишет функцию в `definitions_["%" + имя]` и возвращает `null`;
  - в определении есть `global` для использованных переменных, кроме своих параметров;
  - в начало тела определение вставляет `INFINITE_LOOP_TRAP`, а у нас это `yield` (`configureGenerator`). Поэтому каждая функция — генератор, и в её начале есть шаг;
  - вызов-команда даёт `имя(арг)\n`, вызов со значением — `[имя(арг), FUNCTION_CALL]`;
  - имена функций берутся из `nameDB_` (тип `PROCEDURE`) и не совпадают с зарезервированными;
  - флайаут категории `custom: "PROCEDURE"` показывает `procedures_defnoreturn`, `procedures_defreturn`, `procedures_ifreturn` (только если `Blockly.Blocks.procedures_ifreturn` определён) и вызовы;
  - в мутаторе `procedures_defreturn` есть галочка «разрешить операторы» (вход `STATEMENT_INPUT` блока `procedures_mutatorcontainer`; у `procedures_defnoreturn` Blockly её уже прячет).
- **Похожие на «действие вне контейнера» случаи** (`procedures_ifreturn` вне функции) Blockly решает своим `onchange`: предупреждение и выключенный блок. У наших блоков (`defineBlock`, JSON) такого механизма нет, а проверки программы до запуска нет вовсе: все ошибки ученик видит при запуске стрелкой на блоке (`errors.ts`, `error-marker.ts`).
- **Сейчас `generateProgram` определения функций не генерирует:** вызов даёт `NameError`.
- **Python запрещает `yield` внутри list comprehension.** Блок «каждый … превратить в» (`mc_list_map`) генерирует `[EXPR for VAR in LIST]`. Вызов функции со значением в его `EXPR` без особой обработки даёт `SyntaxError`, и этот `SyntaxError` не привязан ни к одному блоку.
- **Ошибки** (`errors.ts`):
  - `RecursionError` уже объясняется (`endless_calls`);
  - любой `IndexError` объясняется как ошибка списка (`list_no_number`);
  - `locateError` берёт самую глубокую строку `main.py` из traceback (`pylib/atlantic_school/_report.py`). Если у строк тела функции есть маркеры блоков, ошибка в теле функции укажет на блок внутри неё.
- **Тесты сценариев.** `run.test.ts` (1142 строки) запускает блоки → Python → настоящий `pylib` через `run_program.py` с подменённым сервером. Помощники (`runPython`, `runBlocks`, `variable`, …) объявлены внутри файла и не экспортируются.
- **Примеры блоков — это и есть снапшоты.** `examples.test.ts` сравнивает `scriptBodies(...)` с `examples[].python`. `programs.test.ts` сравнивает пять программ со старым снапшотом `tests/js/constructor/programs.test.js.snapshot`, который здесь только читается.
- **Пакет:**
  - `place_many(blocks, mode, world)` и `place(x, y, z, block, ...)` — в `pylib/atlantic_school/world/blocks.py`;
  - `entities_near(x, y, z, radius=16, world)` возвращает `list[Entity]` и лежит в `world/entities.py`;
  - `get_player_pos()` — в `player.py`;
  - служебные модули на `_` с пустым `__all__` есть: `_lists.py`, `_scripts.py`;
  - `RESERVED_MODULES` (`app/modules/projects/schemas.py`) — stdlib и модули воркера: файл проекта ученика не может называться `turtle.py`. Подмодуль пакета (`atlantic_school.turtles`) файлом ученика не перекрывается, а `atlantic_school/turtle.py` перекрывал бы по имени stdlib `turtle` в подсказках и путал бы учеников, поэтому модуль — `turtles.py`.
- **Ошибка, которая была до этой темы:** `random` и `math` не зарезервированы. Если завести переменную `random` и взять блок «случайное число» (`math_random_int`), программа падает на `random.randint`. Чинит группа G (решение 8).
- **Тесты подсказок IDE** обоих фронтов (`web/tests/core/ide/completion.test.ts` и `tests/js/ide/completion.test.js`) читают манифест из `pylib`. Поэтому новое имя в `mc` требует текстов в **обоих** `mc-docs` и меняет списки модулей в трёх тестах (`tests/test_assets_mc_api.py`, оба `completion.test`).

## Решения плана (Максим может поменять)

1. **Функции — встроенные блоки Blockly** `procedures_defnoreturn`, `procedures_defreturn`, `procedures_callnoreturn`, `procedures_callreturn`.
   - Параметры добавляются шестерёнкой, как в Blockly.
   - **Спрятаны (решение Максима 2026-12-09, можно вернуть):** блок «если — вернуть» (`procedures_ifreturn`) и галочка «разрешить операторы» в шестерёнке функции со значением. Как:
     - у категории появляется необязательное поле `hide: string[]` — «блоки, которые динамический флайаут Blockly показал бы, а McConstructor не предлагает». `localizeBlocks` удаляет их определения из `Blockly.Blocks`, и флайаут `PROCEDURE` их не показывает. У «Функций» — `hide: ["procedures_ifreturn"]`;
     - у дескриптора появляется необязательное поле `afterInit?: (block) => void` — «правка встроенного блока после его `init`» (`localizeBlocks` вызывает её в обёртке `init`, как `recolourBuiltin`). У `procedures_defreturn` она оборачивает `decompose` экземпляра: у контейнера мутатора убирается вход `STATEMENT_INPUT` (`removeInput`, как Blockly сам делает у `procedures_defnoreturn`), тело функции остаётся.
   - Категория «Функции» / «Funções»: `id: "functions"`, `custom: "PROCEDURE"`, `colour: "#ff6680"` (цвет «Моих блоков» в Scratch), `order: 70` (последняя, как в Scratch).
2. **Генерация функций.**
   - Определение генерирует сам Blockly: `def имя(параметры):`, потом `global` и первой строкой тела `yield`.
   - Вызов-команда — `yield from имя(...)`, вызов со значением — `(yield from имя(...))`.
   - Определения встают в программу после импортов, до скриптов. Если скриптов нет, программа пустая, как сейчас.
   - Генерируются все включённые определения, даже если их никто не вызывает.
   - У дескриптора появляется флаг `topLevel: true`: «блок лежит отдельно и даёт определение, которое нужно скриптам». В общем коде нет `switch` по типам.
3. **Имена: переименование, а не ошибка.**
   - Функция или параметр с именем функции `mc`, builtin-а Python или служебного имени генерации (`pause`, `run_scripts`, `list_item`…) получает другое имя Python: `place` → `place2`, `len` → `len2`. Это делает `nameDB_` Blockly, как уже сейчас с переменными. Ученик Python не видит, поэтому переименование ему незаметно.
   - Пробелы в имени функции становятся `_` (`UnicodeNames.safeName`).
4. **Переменные.**
   - Переменные программы общие: функция объявляет их `global` и меняет.
   - Параметры локальны: параметр с тем же именем, что у переменной, внутри функции её закрывает, как в Scratch.
5. **Вызов со значением внутри «каждый … превратить в».**
   - Генератор `mc_list_map` заменяет в коде `EXPR` каждое `(yield from ` на `call_now(` через новый хелпер `g.noYield(code)`.
   - `call_now(generator)` из `atlantic_school._scripts` выполняет функцию до конца сразу и возвращает её значение. Пока она идёт, другие скрипты ждут, а паузы внутри неё спят по-настоящему.
   - Других мест, где Python запрещает `yield`, в генераторах блоков нет.
6. **Текст.** Категория «Текст» / «Texto»: `id: "text"`, `order: 52` (между «Математикой» и «Списками»), `colour: "%{BKY_TEXTS_HUE}"`.
   - Блоки без выпадающих списков:
     - `text` — встроенная строка Blockly;
     - `mc_text_join` «соединить A B» → `str(A) + str(B)`;
     - `mc_text_length` «длина текста» → `len(str(TEXT))`;
     - `mc_text_letter` «буква INDEX из TEXT» → `text_letter(TEXT, INDEX)`;
     - `mc_text_contains` «TEXT содержит PART» → `str(PART).casefold() in str(TEXT).casefold()`: без учёта больших и маленьких букв, как в Scratch (решение Максима);
     - `mc_text_from_number` «текст из VALUE» → `str(VALUE)`.
   - Номер буквы считается с 1. Его проверяет новый служебный `pylib/atlantic_school/_texts.py` (`text_letter`). При неверном номере — `IndexError("the text has no letter number …")` и своё объяснение `text_no_letter` в `errors.ts`.
7. **Черепашки** (решение Максима 2026-12-09: строитель переименован, черепашек несколько, общей на программу нет).
   - **Модуль `pylib/atlantic_school/turtles.py`** верхнего уровня (`mc.turtles.Turtle`, `mc.Turtle`, `__all__ = ["Turtle"]`). Не `turtle.py`: это имя stdlib, и в подсказках и в головах учеников они бы смешались. Черепашка зависит и от `world`, и от `player`, поэтому не внутри `world/` (зависимости идут только вниз).
   - **`Turtle()` без аргументов.** Атрибуты `x`, `y`, `z` (целые; `None`, пока черепашка не начала) и `facing` (`"north"`, `"east"`, `"south"`, `"west"`; по умолчанию `"north"`).
   - **Методы:**
     - `start_at_me()` — встать в блок игрока (координаты вниз) и смотреть, куда смотрит игрок: ближайшая сторона по yaw;
     - `start_at(x, y, z)` — встать в точку, направление не меняется;
     - `forward(steps=1)`, `up(steps=1)`, `down(steps=1)` — `steps` целое (`whole`), отрицательное идёт назад;
     - `turn_left()`, `turn_right()`;
     - `place(block)` — поставить блок там, где стоит черепашка.
   - **Ленивый старт в пакете** (для Python IDE). Если черепашка ещё не начала, первый `forward`/`up`/`down`/`turn_*`/`place` сначала делает `start_at_me()`.
   - **Направление по yaw:** `("south", "west", "north", "east")[math.floor((yaw % 360 + 45) / 90) % 4]`. Шаг вперёд (dx, dz): north (0, −1), east (+1, 0), south (0, +1), west (−1, 0). Направо — по часовой стрелке сверху: north → east → south → west.
   - **Блоки.** Категория «Черепашка» / «Tartaruga»: `id: "turtle"`, `order: 25.5` (сразу после «Мира»; 27 занимает «Звук» из `PLAN_sound_tasks.md`), `colour: "#0fa3b1"`.
     - **«создать черепашку и запомнить в ⟨переменная ▼⟩»** (`mc_turtle_create`): команда с полем переменной, как «создать существо». Генерирует `<переменная> = Turtle()` и `<переменная>.start_at_me()`: черепашка встаёт к игроку сразу, при создании.
     - **«выбрать черепашку ⟨вход⟩»** (`mc_turtle_select`): C-блок, по виду как «если». Вход `TURTLE` — черепашка (обычно переменная), внутри — действия.
     - **Действия** без входа под черепашку, они действуют на черепашку ближайшего внешнего «выбрать»: «начать от меня», «начать в x y z», «вперёд на N», «вверх на N», «вниз на N», «повернуть налево», «повернуть направо», «поставить ⟨блок⟩ здесь».
   - **Генерация без глобальной «текущей черепашки»** (скрипты идут одновременно):
     - «выбрать» берёт **локальное** имя Python через новый хелпер `g.declareLocal(block, "turtle")`: `getDistinctName` базы имён, поэтому вложенные «выбрать» получают `turtle`, `turtle2`…, а с переменными имя не совпадает. Код: строка `turtle = turtle_chosen(<TURTLE>)` (проверка, см. ниже), под ней действия **без лишнего отступа** (новый хелпер `g.flatStatements`: тело `statementToCode` с одним снятым уровнем отступа);
     - действие находит имя хелпером `g.localOf(block, "turtle")`: идёт по `getSurroundParent()` вверх до первого блока, для которого `declareLocal` запомнил имя с этой базой. Код — `turtle.forward(1)`. Внутри скрипта или функции имя локальное, поэтому две черепашки в двух скриптах не путаются, а «выбрать» внутри функции с параметром-черепашкой работает;
     - хелперы общие (по базе имени), `switch` по типам в общем коде нет. Общая для действий функция `turtleCall` — в модуле блока «выбрать» (`blocks/turtle/select.ts`).
   - **Действие вне «выбрать»** (решение Максима 2026-12-10: и при запуске, и в редакторе):
     - **при запуске** действие генерирует `raise RuntimeError("no turtle is chosen: …")`: программа доходит до этого блока, останавливается, и на нём стрелка с объяснением `turtle_not_chosen` («Этот блок черепашки работает только внутри «выбрать черепашку». Положи его туда.»);
     - **в редакторе** — живое предупреждение, как у `procedures_ifreturn` в Blockly: значок с тем же текстом на языке ученика, пока блок не внутри «выбрать». Блок при этом **не выключается** (иначе он не попал бы в программу и не остановил бы её). Механизм — новое необязательное поле дескриптора `warning?: (block, locale) => string | null`: `registry.ts` даёт JSON-блоку с этим полем `onchange`, который ставит или снимает предупреждение (`setWarningText(text, "mc-placement")` — свой id, чтобы не стирать стрелку ошибки `error-marker.ts` с id `"mc-error"`). Общий код не знает о черепашках: «внутри ли «выбрать»» проверяет функция модуля `blocks/turtle/select.ts`, текст берётся из записи `turtle_not_chosen` в `errors.ts`, тексты не повторяются.
   - **Не черепашка во «выбрать»** (число, пусто): стрелка на **входе `TURTLE` самого «выбрать»**. «Выбрать» генерирует `turtle = turtle_chosen(<TURTLE>)`; служебный `pylib/atlantic_school/_turtles.py` (`__all__` пустой, как `_lists.py`) возвращает черепашку или бросает `mc.errors.WrongTypeError` с кодом `invalid_argument` (код уже есть в `ErrorCode`, новых кодов нет) и `field="turtle"`. По `field` `locateError` находит вход `TURTLE` (`"turtle".toUpperCase()`), а строка — строка «выбрать». Объяснение `turtle_not_a_turtle` («Во «выбрать черепашку» нужна черепашка: переменная из блока «создать черепашку».») стоит перед общим `invalid_argument`.
8. **Случайные значения.**
   - Из выпадающих списков **целиком**, включая воздух, TNT, лаву и воду (решение Максима):
     - `mc_random_material` → `random.choice((<id из MATERIALS>))`;
     - `mc_random_item` → `random.choice((<id из ITEMS>))`;
     - `mc_random_entity` → `random.choice((<id из ENTITIES>))`.
   - **«случайный элемент из ⟨список⟩»** (`mc_list_random`, категория «Списки»): `list_random(LIST)` из `atlantic_school._lists`. Пустой список — `IndexError("the list is empty: …")` и объяснение `list_empty`.
     - `list_random` добавляется в `LIST_HELPERS`. Поэтому у программ со списками меняется **только строка импорта** `from atlantic_school._lists import …`. Это единственное разрешённое исключение из правила 5: старые снапшоты списков не содержат.
   - `random` и `math` добавляются в `RUNTIME_NAMES`: переменная ученика с таким именем переименовывается.
9. **«Существа рядом»:** `mc_entities_near` «мои существа рядом с x y z, радиус R» → `entities_near(X, Y, Z, RADIUS)`, значение-список для «для каждого».
10. **«Поставить из списка»:**
    - `mc_place_many` «поставить блоки из списка BLOCKS» → `place_many(BLOCKS)`;
    - к нему блок-значение `mc_block_at` «⟨блок⟩ в x y z» → `[X, Y, Z, BLOCK]`, им список собирается блоком «добавить».
11. **API, плагин, протокол и `ErrorCode` не меняются.** `npm run gen` не нужен, новых кодов ошибок нет.

## Правила (читать перед каждым заданием)

1. **Где править.**
   - Блоки и их тесты — только в `web/`. `static/js/constructor/**` и `tests/js/constructor/**` не трогать.
   - Исключение: `static/js/ide/mc-docs.js` и `tests/js/ide/completion.test.js` правятся вместе со своими парами в `web/`, когда меняется пакет `mc` (задание D6). Старый тест подсказок читает тот же `pylib`.
   - `pylib/atlantic_school/game/` не трогать. `app/`, `plugin/`, `web/src/api/*` не меняются.
2. **Сначала тесты** (`CLAUDE.md`, `docs/orchestration.md`).
   - Задание-тест (`haiku`) добавляет сценарий, помеченный как ожидаемо падающий: Vitest — `test.fails(...)`, pytest — `@pytest.mark.xfail(strict=True, reason="<id задания логики>")`.
   - Перед коммитом временно снять метку, запустить только этот тест и убедиться, что он падает по причине из поля «Причина падения» задания. Потом вернуть метку и убедиться, что тест «проходит».
   - Задание-логика снимает метки с тестов из своих «Файлов» и ожиданий не меняет. Если тест кажется неверным, это блокер.
   - Тест находит новое по имени (тип блока в JSON, `mc.Turtle`), а не импортом.
3. **Сценарии McConstructor** лежат в новых файлах: `run-functions.test.ts`, `run-text.test.ts`, `run-turtle.test.ts`, `run-world.test.ts` в `web/tests/core/constructor/`. Помощники для них — в `run-harness.ts` (задание A1). Первое задание-тест файла создаёт его по образцу:
   ```ts
   // @vitest-environment node
   // <одна строка: что проверяет файл>. Blocks -> Python -> the real `mc` module with a fake server (run-harness.ts).

   import assert from "node:assert/strict";
   import { describe, test } from "vitest";

   import { shadowNumber } from "../../../src/core/constructor/define.ts";
   import { SKIP, runBlocks } from "./run-harness.ts";

   describe.skipIf(SKIP)("<имя группы сценариев>", { timeout: 30_000 }, () => {
     // сценарии — test.fails(...) / test(...)
   });
   ```
   Импортировать только то, что используется (ESLint). Следующие задания добавляют свой тест в конец того же `describe` и дописывают недостающие имена в импорты.
4. **McConstructor** — по `docs/adding-a-block.md` и `CLAUDE.md`:
   - один модуль `defineBlock` на блок и строка в `blocks/index.ts`;
   - тексты ru и pt-br;
   - у каждого входа есть `docs.<язык>.args`;
   - входы называются как аргументы функции `mc` заглавными;
   - операции — отдельные блоки, без выпадающих списков;
   - образцы: `blocks/lists/item.ts` (хелпер `g.lists()`), `blocks/world/place.ts`, `blocks/entities/entity-teleport.ts` (метод класса в `python`).
5. **Python существующих программ не меняется ни на байт.** `programs.test.ts`, `program-map.test.ts` и `examples` существующих блоков должны остаться зелёными без правок. Новые зарезервированные имена (`call_now`, `text_letter`, `list_random`, `turtle_chosen`, `random`, `math`) только переименовывают переменные ученика с такими именами. Единственное исключение — строка импорта `atlantic_school._lists` у программ со списками после G6 (решение 8).
   - `examples[].python` новых блоков — это их снапшоты: вывести генерацией, прочитать глазами, вписать.
   - `npm run test:update` в `web/` ничего не обновляет, а в корне его не запускать.
6. **Проверки перед коммитом** (всё зелёное, иначе не коммитить):

   | Что менялось | Команды |
   |---|---|
   | `web/` | `cd web && npm run typecheck && npm run lint && npm run format:check && npm test && npm run build` (упал `format:check` → `npm run format`, проверить снова) |
   | `pylib/`, `tests/*.py` | `uv run pytest` |
   | `static/js/`, `tests/js/` | `npm test` (из корня) |

   В задании `haiku` достаточно команды из его «Проверки» плюс `cd web && npm run typecheck && npm run lint && npm run format:check` для файлов `web/`.
7. **Коммит.** `git add` только путей из «Файлов», затем `git commit -m "..." -- <пути>`; никогда `git add -A` / `git add .`. Сообщение на английском, в конце пустая строка и `Co-Authored-By:` модели исполнителя (`docs/orchestration.md`, «Коммиты»).
8. **Не подгонять.** Если код не похож на описание, остановиться, ничего не коммитить и описать расхождение в отчёте. Это касается, например, Blockly, который ведёт себя иначе, чем сказано в «Что уже есть», или имени и теста, которых нет.

---

## Группа A. Обвязка сценариев

### ✅ A1. `run-harness.ts`: помощники сценариев для нескольких файлов, блоки функций и черепашек
- **Исполнитель:** sonnet
- **Зависит от:** —
- **Файлы:** `web/tests/core/constructor/run-harness.ts` (новый), `web/tests/core/constructor/run-harness.test.ts` (новый), `web/tests/core/constructor/run.test.ts`
- **Сделать:**
  1. Создать `run-harness.ts`: первой строкой комментарий, что это помощники сценариев `run*.test.ts`. Вынести из `run.test.ts` без изменения поведения и экспортировать: `PYLIB`, `RUNNER`, `SKIP`, `RunResult`, `runPython`, `runBlocks`, `variable`, `setVariable`, `filledList`, `add`, `placeAt`, `POSITION`. Из `describe` про несколько скриптов — `repeat` и `said`. Тип результата `runBlocks` экспортировать как `BlocksRun`.
  2. Добавить в `run-harness.ts`:
     - `runWorkspace(state: BlocklyJson, responses?: Record<string, object>, options?: { maxRequests?: number }): BlocksRun` — то же, что `runBlocks`, для целой рабочей области. `runBlocks(blocks, responses)` теперь `runWorkspace(underWhenRun(blocks), responses)`;
     - `say(text: BlocklyJson, id?: string)` → `{ type: "mc_message", id, inputs: { TEXT: text } }`;
     - `whenRun(blocks: BlocklyJson[]): BlocklyJson` — блок «когда нажали» с цепочкой под ним (`underWhenRun(blocks).blocks.blocks[0]`, как помощник `scripts` в `run.test.ts`);
     - `workspaceOf(...tops: BlocklyJson[]): BlocklyJson` — `{ blocks: { languageVersion: 0, blocks: tops.map((block, n) => ({ ...block, x: n * 400, y: 0 })) } }`;
     - `defineFunction(name: string, params: string[], body: BlocklyJson[], id?: string)` → `{ type: "procedures_defnoreturn", id, fields: { NAME: name }, extraState: { params: params.map((p) => ({ name: p })) }, inputs: { STACK: { block: <цепочка body> } } }`. Если `body` пуст, `inputs` нет. Цепочка — как в `underWhenRun`, через `next`;
     - `defineValueFunction(name, params, body, result: BlocklyJson, id?)` — то же с `type: "procedures_defreturn"` и `inputs.RETURN = result` (`result` — вход: `plug(...)` или shadow);
     - `callFunction(name: string, args: Record<string, BlocklyJson> = {}, id?: string)` → `{ type: "procedures_callnoreturn", id, extraState: { name, params: Object.keys(args) }, inputs: { ARG0: <первое значение>, ARG1: … } }`;
     - `callValue(name, args = {}, id?)` → `plug({ type: "procedures_callreturn", ... })`, вход для другого блока;
     - `chain(blocks: BlocklyJson[]): BlocklyJson` — блоки друг под другом через `next`, первый блок цепочки (та же свёртка, что в `underWhenRun`). Для входа-тела: `plug(chain([...]))`, например `repeat(2, chain([...]))`. `defineFunction` и `chooseTurtle` строят тело через него;
     - `createTurtle(name: string, id?: string)` → `{ type: "mc_turtle_create", id, fields: { VAR: { name } } }`;
     - `chooseTurtle(turtle: BlocklyJson, body: BlocklyJson[], id?: string)` → `{ type: "mc_turtle_select", id, inputs: { TURTLE: turtle, DO: plug(chain(body)) } }`. Если `body` пуст, входа `DO` нет. `turtle` — вход, обычно `variable("первая")`;
     - `turtleDo(action: string, inputs: Record<string, BlocklyJson> = {}, id?: string)` → ``{ type: `mc_turtle_${action}`, id, inputs }`` (без `inputs`, если он пуст). Пример: `turtleDo("forward", { STEPS: shadowNumber(1) })`, `turtleDo("place", { BLOCK: shadowMaterial("stone") })`.

     Блоков `mc_turtle_*` до группы E нет, поэтому помощники черепашек в `run-harness.test.ts` не загружаются: проверяется только форма JSON (п. 4).

     У всех — короткий JSDoc на английском.
  3. `run.test.ts` импортирует всё это из `run-harness.ts`. Тесты и их число не меняются, ни одна проверка не меняется.
  4. `run-harness.test.ts` (`// @vitest-environment node`) с двумя тестами. Первый — `the function helpers give blocks Blockly loads without warnings`. Тест вызывает `openWorkspace` из `harness.ts` с такой рабочей областью:
     ```ts
     workspaceOf(
       defineFunction("башня", ["высота"], [say(variable("высота"))]),
       defineValueFunction("удвоить", ["n"], [], variable("n")),
       whenRun([callFunction("башня", { высота: shadowNumber(1) }), say(callValue("удвоить", { n: shadowNumber(2) }))]),
     )
     ```
     Тест проверяет, что загрузка не бросает, и что в рабочей области по одному блоку `procedures_defnoreturn`, `procedures_defreturn`, `procedures_callnoreturn`, `procedures_callreturn` (`workspace.getBlocksByType(type, false).length === 1`). Потом `dispose()`.

     Второй тест `the turtle helpers give the JSON of the turtle blocks` — без Blockly. Сравнивать `JSON.parse(JSON.stringify(x))` (так пропадают ключи `id: undefined`) через `assert.deepEqual`:
     ```ts
     chooseTurtle(variable("первая"), [turtleDo("forward", { STEPS: shadowNumber(1) }), turtleDo("turn_left")], "s")
     ```
     равно
     ```ts
     {
       type: "mc_turtle_select",
       id: "s",
       inputs: {
         TURTLE: { block: { type: "variables_get", fields: { VAR: { name: "первая" } } } },
         DO: {
           block: {
             type: "mc_turtle_forward",
             inputs: { STEPS: shadowNumber(1) },
             next: { block: { type: "mc_turtle_turn_left" } },
           },
         },
       },
     }
     ```
- **Готово, когда:**
  - `run.test.ts` даёт то же число тестов, что до задания, все зелёные;
  - `run-harness.test.ts` зелёный;
  - если Blockly предупреждает при загрузке блоков функций, это блокер (правило 8): описать предупреждение.
- **Проверка:** `cd web && npm run typecheck && npm run lint && npm run format:check && npm test && npm run build`
- **Коммит:** `Share the McConstructor run helpers and add helpers for function and turtle blocks`

---

## Группа B. Функции

Все сценарии B1–B6 и B9 — в `web/tests/core/constructor/run-functions.test.ts`, внутри `describe.skipIf(SKIP)("functions", { timeout: 30_000 }, ...)`. Файл создаёт B1 (правило 3). Помощники — из `./run-harness.ts`, `plug`, `shadowNumber`, `shadowText`, `shadowMaterial` — из `../../../src/core/constructor/define.ts`. До B7 генератор не пишет определений функций, поэтому B1–B6 падают так: «вызов даёт `NameError` (функция не определена)» — `result.error` не `null`.

Одиночный запуск для любого теста группы: `cd web && npm test -- tests/core/constructor/run-functions.test.ts -t "<имя теста>"`.

### ✅ B1. Сценарий: функция с параметром строит башню заданной высоты
- **Исполнитель:** haiku
- **Зависит от:** A1
- **Файлы:** `web/tests/core/constructor/run-functions.test.ts` (новый)
- **Сделать:** создать файл по правилу 3, первый тест:
  - **Имя:** `a function with a parameter builds a tower of that height`
  - **Подготовка:** помощники `defineFunction`, `callFunction`, `whenRun`, `workspaceOf`, `runWorkspace`, `placeAt`, `add`, `variable` из `run-harness.ts`.
  - **Действие:**
    ```ts
    const tower = defineFunction("башня", ["высота"], [
      {
        type: "controls_for",
        fields: { VAR: { name: "i" } },
        inputs: {
          FROM: shadowNumber(1),
          TO: variable("высота"),
          BY: shadowNumber(1),
          DO: plug(placeAt("p", shadowNumber(0), add(shadowNumber(63), variable("i")), shadowNumber(0))),
        },
      },
    ]);
    const result = runWorkspace(
      workspaceOf(tower, whenRun([callFunction("башня", { высота: shadowNumber(3) })])),
    );
    ```
  - **Ожидание:** `result.error` — `null`; `result.requests` строго равно трём запросам `{ type: "world", name: "place", args: { x: 0, y: Y, z: 0, block: "stone" } }` для `Y` = 64, 65, 66 по порядку.
  - **Причина падения до B7:** `NameError`, `result.error` не `null`.
  - Тест помечен `test.fails`.
- **Готово, когда:** тест с `.fails` проходит, без `.fails` падает по указанной причине.
- **Проверка:** `cd web && npm test -- tests/core/constructor/run-functions.test.ts -t "a function with a parameter builds a tower of that height"`
- **Коммит:** `Test a McConstructor function with a parameter`

### ✅ B2. Сценарий: функция со значением возвращает его, и её можно вызвать в её же вызове
- **Исполнитель:** haiku
- **Зависит от:** B1
- **Файлы:** `web/tests/core/constructor/run-functions.test.ts`
- **Сделать:** тест в конец `describe`:
  - **Имя:** `a function with a value gives it back`
  - **Подготовка:** `defineValueFunction`, `callValue`, `say`, `said` из `run-harness.ts`.
  - **Действие:**
    ```ts
    const double = defineValueFunction("удвоить", ["n"], [],
      plug({ type: "mc_math_multiply", inputs: { A: variable("n"), B: shadowNumber(2) } }));
    const result = runWorkspace(workspaceOf(double, whenRun([
      say(callValue("удвоить", { n: shadowNumber(4) })),
      say(callValue("удвоить", { n: callValue("удвоить", { n: shadowNumber(1) }) })),
    ])));
    ```
  - **Ожидание:** `result.error` — `null`; `said(result)` равно `["8", "4"]`.
  - **Причина падения до B7:** `NameError`.
  - Тест помечен `test.fails`.
- **Готово, когда:** тест с `.fails` проходит, без `.fails` падает по указанной причине.
- **Проверка:** `cd web && npm test -- tests/core/constructor/run-functions.test.ts -t "a function with a value gives it back"`
- **Коммит:** `Test a McConstructor function that gives a value`

### ✅ B3. Сценарий: функция меняет переменную программы
- **Исполнитель:** haiku
- **Зависит от:** B2
- **Файлы:** `web/tests/core/constructor/run-functions.test.ts`
- **Сделать:** тест в конец `describe`:
  - **Имя:** `a function changes a variable of the whole program`
  - **Действие:**
    ```ts
    const addOne = defineFunction("добавить", [], [
      { type: "math_change", fields: { VAR: { name: "счёт" } }, inputs: { DELTA: shadowNumber(1) } },
    ]);
    const result = runWorkspace(workspaceOf(addOne, whenRun([
      setVariable("счёт", shadowNumber(0)),
      callFunction("добавить"),
      callFunction("добавить"),
      say(variable("счёт")),
    ])));
    ```
  - **Ожидание:** `result.error` — `null`; `said(result)` равно `["2"]`.
  - **Причина падения до B7:** `NameError`.
  - Тест помечен `test.fails`.
- **Готово, когда:** тест с `.fails` проходит, без `.fails` падает по указанной причине.
- **Проверка:** `cd web && npm test -- tests/core/constructor/run-functions.test.ts -t "a function changes a variable of the whole program"`
- **Коммит:** `Test that a McConstructor function changes a shared variable`

### ✅ B4. Сценарий: ошибка `mc` внутри функции указывает на блок внутри неё
- **Исполнитель:** haiku
- **Зависит от:** B3
- **Файлы:** `web/tests/core/constructor/run-functions.test.ts`
- **Сделать:** тест в конец `describe`:
  - **Имя:** `an mc error inside a function points at the block inside it`
  - **Действие:**
    ```ts
    const build = defineFunction("поставить камень", ["где"], [
      placeAt("inner", variable("где", "var-get"), shadowNumber(64), shadowNumber(0)),
    ]);
    const result = runWorkspace(workspaceOf(build, whenRun([
      callFunction("поставить камень", { где: shadowText("abc") }, "call"),
    ])));
    ```
  - **Ожидание:**
    - `result.error!.code` равно `"not_a_number"`;
    - `[result.blockId, result.input, result.pluggedId]` равно `["inner", "X", "var-get"]`;
    - `result.requests.length` равно `0`;
    - `result.message` совпадает с `/^Здесь \(координата x\) нужно число/`.
  - **Причина падения до B7:** `NameError`, поэтому `error.code` — `null`.
  - Тест помечен `test.fails`.
- **Готово, когда:** тест с `.fails` проходит, без `.fails` падает по указанной причине.
- **Проверка:** `cd web && npm test -- tests/core/constructor/run-functions.test.ts -t "an mc error inside a function points at the block inside it"`
- **Коммит:** `Test that an error inside a McConstructor function points inside it`

### ✅ B5. Сценарий: рекурсия считает вниз, другой скрипт тем временем работает
- **Исполнитель:** haiku
- **Зависит от:** B4
- **Файлы:** `web/tests/core/constructor/run-functions.test.ts`
- **Сделать:** тест в конец `describe`:
  - **Имя:** `a function that calls itself counts down while another script takes turns`
  - **Подготовка:** ещё `repeat` из `run-harness.ts`.
  - **Действие:**
    ```ts
    const countdown = defineFunction("отсчёт", ["n"], [
      {
        type: "controls_if",
        inputs: {
          IF0: plug({ type: "mc_logic_gt", inputs: { A: variable("n"), B: shadowNumber(0) } }),
          DO0: plug({
            ...say(variable("n")),
            next: {
              block: callFunction("отсчёт", {
                n: plug({ type: "mc_math_subtract", inputs: { A: variable("n"), B: shadowNumber(1) } }),
              }),
            },
          }),
        },
      },
    ]);
    const result = runWorkspace(workspaceOf(
      countdown,
      whenRun([callFunction("отсчёт", { n: shadowNumber(3) })]),
      whenRun([repeat(3, say(shadowText("b")))]),
    ));
    ```
  - **Ожидание:** `result.error` — `null`; `said(result)` равно `["3", "b", "2", "b", "1", "b"]`. Каждый вызов начинается с `yield`, поэтому скрипты чередуются.
  - **Причина падения до B7:** `NameError`.
  - Тест помечен `test.fails`.
- **Готово, когда:** тест с `.fails` проходит, без `.fails` падает по указанной причине.
- **Проверка:** `cd web && npm test -- tests/core/constructor/run-functions.test.ts -t "a function that calls itself counts down while another script takes turns"`
- **Коммит:** `Test a recursive McConstructor function beside another script`

### ✅ B6. Сценарий: имена как у функций `mc` и Python не ломают программу
- **Исполнитель:** haiku
- **Зависит от:** B5
- **Файлы:** `web/tests/core/constructor/run-functions.test.ts`
- **Сделать:** тест в конец `describe`:
  - **Имя:** `functions and parameters named like mc and Python names do not break the program`
  - **Действие:**
    ```ts
    const placeFn = defineFunction("place", ["len"], [say(variable("len"))]);
    const pauseFn = defineFunction("pause", [], [say(shadowText("пауза"))]);
    const result = runWorkspace(workspaceOf(placeFn, pauseFn, whenRun([
      callFunction("place", { len: shadowText("a") }),
      callFunction("pause"),
      placeAt("p", shadowNumber(0), shadowNumber(64), shadowNumber(0)),
    ])));
    ```
  - **Ожидание:** `result.error` — `null`; `result.requests` строго равно:
    ```ts
    [
      { type: "player", name: "message", args: { text: "a" } },
      { type: "player", name: "message", args: { text: "пауза" } },
      { type: "world", name: "place", args: { x: 0, y: 64, z: 0, block: "stone" } },
    ]
    ```
  - **Причина падения до B7:** `NameError` (`place2` / `pause2` не определены).
  - Тест помечен `test.fails`.
- **Готово, когда:** тест с `.fails` проходит, без `.fails` падает по указанной причине.
- **Проверка:** `cd web && npm test -- tests/core/constructor/run-functions.test.ts -t "functions and parameters named like mc and Python names do not break the program"`
- **Коммит:** `Test McConstructor functions named like mc and Python names`

### ✅ B7. Функции: категория, блоки и определения в программе
- **Исполнитель:** sonnet
- **Зависит от:** B1–B6
- **Файлы:**
  - `web/src/core/constructor/define.ts`
  - `web/src/core/constructor/registry.ts`
  - `web/src/core/constructor/program.ts`
  - `web/src/core/constructor/categories.ts`
  - `web/src/core/constructor/blocks/functions/builtins.ts` (новый)
  - `web/src/core/constructor/blocks/index.ts`
  - `web/tests/core/constructor/harness.ts`
  - `web/tests/core/constructor/functions.test.ts` (новый)
  - `web/tests/core/constructor/define.test.ts`
  - `web/tests/core/constructor/run-functions.test.ts`
- **Сделать:**
  1. `define.ts`, два необязательных поля `BlockDescriptor`:
     - `topLevel?: boolean`. JSDoc: «Lies apart at the top of the workspace and defines what the scripts use (a function): its code goes before the scripts, wherever it lies.»;
     - `afterInit?: (block: BlocklyModule.Block) => void`. JSDoc: «Only for a built-in block: changes each new block of this type after Blockly's own `init` (hides what McConstructor does not offer).» `checkDescriptor` бросает понятную ошибку на английском, если `afterInit` есть, а `builtin` нет; тест на это — в `define.test.ts` по образцу соседних.
  2. `registry.ts`:
     - `export const TOP_LEVEL_TYPES` — по образцу `ENTRY_TYPES`;
     - `workspaceToProgram` передаёт его в `generateProgram`;
     - `localizeBlocks`: у встроенного блока с `afterInit` обернуть `init` так же, как `recolourBuiltin` (сначала прежний `init`, потом `afterInit(this)`; второй вызов `localizeBlocks` не оборачивает повторно — `WeakSet`, как `recoloured`). Обе обёртки работают вместе: блок получает и цвет категории, и `afterInit`;
     - `localizeBlocks`: для каждого типа из `hide` категорий (п. 4) — `delete Blockly.Blocks[type]`. Динамический флайаут Blockly (`custom`) показывает блок, только если он определён, поэтому спрятанного блока в тулбоксе нет. JSDoc у `localizeBlocks` дописать.
  3. `program.ts`, `generateProgram(workspace, generator, entryTypes, topLevelTypes)`:
     - скрипты генерируются как сейчас;
     - если скрипт есть хотя бы один, затем для каждого включённого (`isEnabled()`) верхнего блока с типом из `topLevelTypes` вызывается `generator.blockToCode(block)`. Встроенный генератор Blockly сам кладёт функцию в `definitions_`;
     - если генератор блока вернул непустую строку, положить её в `definitions_[`%${block.id}`]`;
     - если скриптов нет — ранний выход, как сейчас, определения не генерируются;
     - дописать пример с функцией в комментарий в начале файла: `def башня(высота):` / `yield` / тело, потом скрипт с `yield from башня(3)`.
  4. `categories.ts`:
     - необязательное поле `hide?: readonly string[]` в `Category`, JSDoc: «Blocks Blockly's dynamic flyout (`custom`) would show and McConstructor does not offer: registry.ts removes their definitions.»;
     - `{ id: "functions", order: 70, colour: "#ff6680", custom: "PROCEDURE", hide: ["procedures_ifreturn"], name: { ru: "Функции", "pt-br": "Funções" } }`. Поправить комментарий у `custom` (`"PROCEDURE"` уже есть).
  5. `blocks/functions/builtins.ts` — массив из четырёх `defineBlock` с `builtin: true`, `category: "functions"`, по образцу `blocks/loops/builtins.ts`:
     - `procedures_defnoreturn`, `order: 10`, `topLevel: true`. В `messages`:
       - ru: `PROCEDURES_DEFNORETURN_TITLE: "функция"`, `PROCEDURES_DEFNORETURN_PROCEDURE: "сделать что-то"`;
       - pt-br: `"função"`, `"fazer algo"`.
       Генератор — встроенный.
     - `procedures_defreturn`, `order: 20`, `topLevel: true`. В `messages` — `PROCEDURES_DEFRETURN_TITLE` (ru `"функция"`, pt-br `"função"`) и `PROCEDURES_DEFRETURN_PROCEDURE` (ru `"посчитать что-то"`, pt-br `"calcular algo"`). Генератор — встроенный. `afterInit` прячет галочку «разрешить операторы» (решение 1): заменяет `decompose` этого блока обёрткой — вызвать прежний `decompose(workspace)`, у полученного контейнера `removeInput("STATEMENT_INPUT", true)` (так Blockly сам делает у `procedures_defnoreturn`), вернуть контейнер. `compose` без поля `STATEMENTS` тело не трогает (`getFieldValue` даёт `null`) — проверить по `node_modules/blockly/blocks_compressed.js`; если не так, это блокер (правило 8).
     - `procedures_callnoreturn`, `order: 40`. Генератор: `(block, g) => \`yield from ${g.builtin() as string}\`` (встроенный уже даёт `имя(...)\n`).
     - `procedures_callreturn`, `order: 50`. Генератор: `const [code] = g.builtin() as [string, number]; return [\`(yield from ${code})\`, g.Order.ATOMIC];`.

     Docs ru (pt-br — то же по-португальски):
     - определение — «Свой блок — функция. Блоки внутри выполнятся, когда вызовешь её по имени. Шестерёнка добавляет параметры: значения, которые передают в функцию.»;
     - функция со значением — «Функция, которая возвращает значение: её вызов можно вставить в другой блок.»;
     - вызов — «Выполняет функцию: блоки внутри её определения.»;
     - вызов со значением — «Выполняет функцию и даёт значение, которое она вернула.»

     Примеры — в форме `workspace`: определение отдельно, вызов под `mc_when_run` (JSON писать прямо в модуле, как `blocks/events/when-run.ts`). Пример у определения — функция `башня` с параметром `высота` и блоком `mc_place` внутри. Ожидаемый `python` вывести генерацией (правило 5), он должен выглядеть так:
     ```python
     def башня(высота):
         yield
         place(0, высота, 0, "stone")
         yield

     yield from башня(3)
     ```
  6. `blocks/index.ts`: `export { default as functionBuiltins } from "./functions/builtins.ts";`
  7. `harness.ts`, `scriptBodies` сначала возвращает функции ученика, потом тела скриптов:
     - функция ученика — строка `def <имя>(...):` верхнего уровня, кроме `def script\d*():`, и её строки с отступом. Целиком, без снятия отступа и с `global`;
     - тело скрипта — только у `def script\d*():`, как сейчас;
     - куски разделены пустой строкой.

     Поправить JSDoc. Примеры существующих блоков не должны измениться.
  8. `functions.test.ts` (`// @vitest-environment node`, блоки ставит импорт `./harness.ts`), два теста:
     - `the flyout of functions has no "if — return"`: `Blockly.Blocks.procedures_ifreturn` — `undefined`; типы из `Blockly.Procedures.flyoutCategory(workspace as never)` (функция объявлена для `WorkspaceSvg`, но читает только процедуры рабочей области; `workspace = new Blockly.Workspace()`) — ровно `["procedures_defnoreturn", "procedures_defreturn"]` (`.map((item) => item.type)`): на пустой рабочей области вызовов нет;
     - `a function with a value has no "allow statements" checkbox`: на `new Blockly.Workspace()` создать `procedures_defreturn` (`workspace.newBlock`), вызвать `block.decompose!(workspace)` — у контейнера `getInput("STATEMENT_INPUT")` равно `null`, а у самого блока вход `STACK` есть (тело функции осталось). `dispose()` рабочей области.
  9. Снять `.fails` с тестов B1–B6 в `run-functions.test.ts`.
- **Готово, когда:**
  - B1–B6 зелёные без `.fails`;
  - `functions.test.ts` и новый тест `define.test.ts` зелёные;
  - `contract`, `examples`, `localize`, `programs`, `program-map` зелёные без правок своих ожиданий;
  - в тулбоксе на обоих языках есть категория «Функции» / «Funções» с `custom: "PROCEDURE"`.
- **Проверка:** `cd web && npm run typecheck && npm run lint && npm run format:check && npm test && npm run build`
- **Коммит:** `Add McConstructor functions: definitions are generators, calls yield from them`

### ✅ B8. Сценарий пакета: `call_now` выполняет функцию до конца и возвращает значение
- **Исполнитель:** haiku
- **Зависит от:** B7
- **Файлы:** `tests/test_pylib_scripts.py`
- **Сделать:** тест в конец файла.
  - **Имя:** `test_call_now_runs_a_function_to_its_end_and_returns_its_value`
  - **Подготовка:** фикстура `scripts` в этом файле: модуль `atlantic_school._scripts` с поддельными часами `scripts.clock`, которые начинаются со `100.0`. `scripts.clock.sleeps` — список сна.
  - **Действие:**
    ```python
    @pytest.mark.xfail(strict=True, reason="B10")
    def test_call_now_runs_a_function_to_its_end_and_returns_its_value(scripts: types.ModuleType) -> None:
        log: list[str] = []

        def double(n: int) -> scripts.Script:  # type: ignore[name-defined]
            log.append("start")
            yield
            yield from scripts.pause(0.5)
            log.append("end")
            return n * 2

        assert scripts.call_now(double(4)) == 8
        assert log == ["start", "end"]
        assert scripts.clock.sleeps == [0.5]
    ```
  - **Причина падения до B10:** `AttributeError`, в `_scripts` нет `call_now`.
- **Готово, когда:** тест — `xfailed`; без метки падает с `AttributeError`.
- **Проверка:** `uv run pytest tests/test_pylib_scripts.py::test_call_now_runs_a_function_to_its_end_and_returns_its_value -v`
- **Коммит:** `Test call_now of the McConstructor scripts`

### ✅ B9. Сценарий: функция со значением внутри «каждый … превратить в»
- **Исполнитель:** haiku
- **Зависит от:** B7
- **Файлы:** `web/tests/core/constructor/run-functions.test.ts`
- **Сделать:** тест в конец `describe`:
  - **Имя:** `a function with a value inside turn each item`
  - **Подготовка:** ещё `filledList` из `run-harness.ts`. `filledList("список", 1, 2, 3)` делает переменную `список` пустым списком и добавляет 1, 2, 3.
  - **Действие:**
    ```ts
    const square = defineValueFunction("квадрат", ["n"], [],
      plug({ type: "mc_math_multiply", inputs: { A: variable("n"), B: variable("n") } }));
    const result = runWorkspace(workspaceOf(square, whenRun([
      ...filledList("список", 1, 2, 3),
      say(plug({
        type: "mc_list_map",
        fields: { VAR: { name: "элемент" } },
        inputs: { LIST: variable("список"), EXPR: callValue("квадрат", { n: variable("элемент") }) },
      })),
    ])));
    ```
  - **Ожидание:** `result.error` — `null`; `said(result)` равно `["[1, 4, 9]"]`.
  - **Причина падения до B10:** `SyntaxError` (`yield` внутри list comprehension), `result.error.type === "SyntaxError"`.
  - Тест помечен `test.fails`.
- **Готово, когда:** тест с `.fails` проходит, без `.fails` падает по указанной причине.
- **Проверка:** `cd web && npm test -- tests/core/constructor/run-functions.test.ts -t "a function with a value inside turn each item"`
- **Коммит:** `Test a McConstructor function call inside turn each item`

### ✅ B10. `call_now` и `g.noYield`: функция со значением внутри «каждый … превратить в»
- **Исполнитель:** sonnet
- **Зависит от:** B8, B9
- **Файлы:**
  - `pylib/atlantic_school/_scripts.py`
  - `tests/test_pylib_scripts.py`
  - `web/src/core/constructor/generator-helpers.ts`
  - `web/src/core/constructor/program.ts`
  - `web/src/core/constructor/blocks/lists/map.ts`
  - `web/tests/core/constructor/run-functions.test.ts`
- **Сделать:**
  1. `_scripts.py`: функция `call_now(script: Script) -> object` после `walk_to`. Docstring (Google style) по-английски:
     - что делает: «Run a function of McConstructor to its end at once and return its value. For a call where Python allows no ``yield`` (inside a list comprehension of "turn each item"): the other scripts wait meanwhile, and a pause inside sleeps»;
     - `Args`, `Returns`.

     Тело: цикл `next(script)`. Если шаг вернул срок (`float`), вызвать `_sleep(max(0.0, deadline - _clock()))`. При `StopIteration` вернуть `stop.value`. `__all__` остаётся пустым.
  2. Снять `xfail` с B8. Тест модуля `test_scripts_are_hidden_from_the_student` должен остаться зелёным.
  3. `generator-helpers.ts`:
     - в `Helpers` — `noYield: (code: string) => string`, JSDoc: «Code where Python allows no `yield` (a list comprehension): each `(yield from f(...))` of a function call becomes `call_now(f(...))`, which runs the function to its end at once; imports `call_now` only when it is needed.»;
     - в `createHelpers` — замена `"(yield from "` → `"call_now("` и `definitions_.import_mc_call_now = "from atlantic_school._scripts import call_now"`, если замена была.
  4. `program.ts`: `"call_now"` в `RUNTIME_NAMES`. `RUNTIME_IMPORT` не менять, иначе изменится Python всех программ.
  5. `map.ts`:
     - `EXPR` пропускается через `g.noYield(...)`;
     - второй пример — в форме `workspace`: функция со значением `квадрат(n)` = `n × n` (`procedures_defreturn`) и «каждый элемент из список превратить в квадрат(элемент)». Ожидаемый `python` вывести генерацией и прочитать: в нём `call_now(квадрат(элемент))` и нет `yield` внутри `[...]`.
  6. Снять `.fails` с B9.
- **Готово, когда:** B8 и B9 зелёные; существующий пример `map.ts` не изменился; все проверки зелёные.
- **Проверка:** `uv run pytest`; `cd web && npm run typecheck && npm run lint && npm run format:check && npm test && npm run build`
- **Коммит:** `Run a function call at once inside turn each item with call_now`

---

## Исправления после аудита B

Из `docs/audits/constructor_functions-B.md`: находки 1 и 2. Находки 3–5 — исправления не нужны, 6 — в `docs/bugs-found.md`.

### ✅ BF1. Тесты: новая функция без комментария, языки и проекты с функциями
- **Исполнитель:** sonnet
- **Зависит от:** B10
- **Файлы:** `web/tests/core/constructor/functions.test.ts`, `web/tests/core/constructor/run-functions.test.ts`, `web/tests/features/blocks/blocks-editor.test.ts`
- **Сделать:**
  1. `blocks-editor.test.ts`, ожидаемо падающий сценарий (`it.fails`): `a new function has no comment of its own`. Страница открыта на `ru`, в рабочей области создать (`workspace.newBlock`) `procedures_defnoreturn` и `procedures_defreturn`: у обоих `getCommentText()` равно `null`. То же после `setLocale("pt-br")` для новых блоков. Причина падения до BF2: текст «Опишите эту функцию…».
  2. `functions.test.ts`, ожидаемо падающий (`test.fails`): `the tooltips of functions speak of functions, not procedures`. У новых `procedures_defnoreturn`, `procedures_defreturn` и у вызовов функции «башня» (`procedures_callnoreturn`, `procedures_callreturn`) подсказка (`getTooltip()`, русский) содержит «функци» в любом регистре и не содержит «процедур»; у вызовов в ней есть имя функции. Причина падения до BF2: «Создаёт процедуру…».
  3. Обычные (зелёные сразу) тесты на то, что уже работает:
     - `run-functions.test.ts`: `a call with a value inside the argument of a command call` — команда «сказать» (параметр `что`, внутри `say(variable("что"))`) вызвана с `callValue("удвоить", { n: shadowNumber(2) })`; сообщение — `["4"]`, ошибки нет;
     - `functions.test.ts`: `switching the language keeps the colour and hides the checkbox` — после `localizeBlocks` на `pt-br`, потом снова на `ru` (тексты Blockly через `Blockly.setLocale`, образец — `localize.test.ts`) у нового `procedures_defreturn` цвет `#ff6680` и нет `STATEMENT_INPUT` у контейнера шестерёнки, `Blockly.Blocks.procedures_ifreturn` — `undefined`. В конце вернуть русский;
     - `blocks-editor.test.ts`: `a project with a function keeps its program after a change of language and reopening` — открыть проект с функцией с параметром и её вызовом, запомнить `getFiles()["main.py"]`; после `setLocale("pt-br")` и после сохранения (`project.save`), `reset` и `open` этого же проекта `main.py` тот же, определение в рабочей области одно.
- **Готово, когда:** два `fails`-теста падают без метки по указанной причине, три остальных зелёные.
- **Проверка:** `cd web && npm run typecheck && npm run lint && npm run format:check && npm test`
- **Коммит:** `Test functions without a comment, across languages and reopened projects`

### ✅ BF2. Новая функция без комментария, подсказки говорят «функция»
- **Исполнитель:** sonnet
- **Зависит от:** BF1
- **Файлы:** `web/src/core/constructor/blocks/functions/builtins.ts`, `web/tests/core/constructor/functions.test.ts`, `web/tests/features/blocks/blocks-editor.test.ts`
- **Сделать:**
  1. В `messages` определений, ru и pt-br: `PROCEDURES_DEFNORETURN_COMMENT: ""`, `PROCEDURES_DEFRETURN_COMMENT: ""`. Проверить по `node_modules/blockly/blocks_compressed.js`, что пустой текст отключает комментарий (если нет — блокер). Комментарий, который ученик добавит сам, остаётся.
  2. Подсказки `…_TOOLTIP` четырёх блоков — тем же текстом, что `docs` (без повтора строк в модуле: константа). У вызовов Blockly подставляет имя вместо `%1`:
     - ru: `Выполняет функцию «%1»: блоки внутри её определения.` и `Выполняет функцию «%1» и даёт значение, которое она вернула.`;
     - pt-br: `Executa a função «%1»: os blocos de dentro da definição dela.` и `Executa a função «%1» e dá o valor que ela devolveu.`
  3. Снять `.fails` с двух тестов BF1, ожидания не менять.
- **Готово, когда:** все проверки зелёные, `examples`, `localize`, `contract` без правок ожиданий.
- **Проверка:** `cd web && npm run typecheck && npm run lint && npm run format:check && npm test && npm run build`
- **Коммит:** `No comment on a new McConstructor function, its tooltips say "function"`

---

## Группа C. Текст

Сценарии — в `web/tests/core/constructor/run-text.test.ts`, `describe.skipIf(SKIP)("text blocks", { timeout: 30_000 }, ...)`. Файл создаёт C1. Одиночный запуск: `cd web && npm test -- tests/core/constructor/run-text.test.ts -t "<имя>"`.

### C1. Сценарий: соединить, длина, буква, содержит, число как текст
- **Исполнитель:** haiku
- **Зависит от:** A1
- **Файлы:** `web/tests/core/constructor/run-text.test.ts` (новый)
- **Сделать:** создать файл по правилу 3, тест:
  - **Имя:** `text blocks: join, length, a letter from 1, contains in any case, a number as text`
  - **Подготовка:** `runBlocks`, `say`, `said` из `run-harness.ts`; `plug`, `shadowNumber`, `shadowText` и тип `BlocklyJson` из `define.ts`.
  - **Действие:**
    ```ts
    const text = (type: string, inputs: Record<string, BlocklyJson>) => plug({ type, inputs });
    const result = runBlocks([
      say(text("mc_text_join", { A: shadowText("Привет, "), B: shadowText("Стив") })),
      say(text("mc_text_join", { A: shadowNumber(2), B: shadowText(" блока") })),
      say(text("mc_text_length", { TEXT: shadowText("Minecraft") })),
      say(text("mc_text_letter", { INDEX: shadowNumber(1), TEXT: shadowText("Стив") })),
      say(text("mc_text_contains", { TEXT: shadowText("Minecraft"), PART: shadowText("craft") })),
      say(text("mc_text_contains", { TEXT: shadowText("Minecraft"), PART: shadowText("CRAFT") })),
      say(text("mc_text_contains", { TEXT: shadowText("Minecraft"), PART: shadowText("стив") })),
      say(text("mc_text_join", { A: text("mc_text_from_number", { VALUE: shadowNumber(5) }), B: shadowText("!") })),
    ]);
    ```
  - **Ожидание:** `result.error` — `null`; `said(result)` равно `["Привет, Стив", "2 блока", "9", "С", "True", "True", "False", "5!"]` («содержит» не различает большие и маленькие буквы).
  - **Причина падения до C3:** загрузка рабочей области бросает: блока `mc_text_join` нет.
  - Тест помечен `test.fails`.
- **Готово, когда:** тест с `.fails` проходит, без `.fails` падает по указанной причине.
- **Проверка:** `cd web && npm test -- tests/core/constructor/run-text.test.ts -t "text blocks: join, length, a letter from 1, contains in any case, a number as text"`
- **Коммит:** `Test the McConstructor text blocks`

### C2. Сценарий: буква номер 0 — понятная ошибка на блоке
- **Исполнитель:** haiku
- **Зависит от:** C1
- **Файлы:** `web/tests/core/constructor/run-text.test.ts`
- **Сделать:** тест в конец `describe`:
  - **Имя:** `letter number 0: texts count from 1, explained at the block`
  - **Действие:**
    ```ts
    const result = runBlocks([
      say(plug({ type: "mc_text_letter", inputs: { INDEX: shadowNumber(0), TEXT: shadowText("Стив") } }), "say"),
    ]);
    ```
  - **Ожидание:**
    - `result.error!.type` — `"IndexError"`;
    - `result.blockId` — `"say"`;
    - `result.message` строго равно `"В тексте нет буквы с таким номером. Номера идут от 1 до длины текста."`;
    - `result.requests` — `[]`.
  - **Причина падения до C3:** блока `mc_text_letter` нет.
  - Тест помечен `test.fails`.
- **Готово, когда:** тест с `.fails` проходит, без `.fails` падает по указанной причине.
- **Проверка:** `cd web && npm test -- tests/core/constructor/run-text.test.ts -t "letter number 0: texts count from 1, explained at the block"`
- **Коммит:** `Test that letter number 0 is explained at its block`

### C3. Категория «Текст»: блоки, `_texts.py`, объяснение ошибки
- **Исполнитель:** sonnet
- **Зависит от:** C1, C2
- **Файлы:**
  - `pylib/atlantic_school/_texts.py` (новый)
  - `tests/test_pylib_texts.py` (новый)
  - `web/src/core/constructor/generator-helpers.ts`
  - `web/src/core/constructor/program.ts`
  - `web/src/core/constructor/categories.ts`
  - `web/src/core/constructor/errors.ts`
  - `web/tests/core/constructor/errors.test.ts`
  - `web/src/core/constructor/blocks/text/builtins.ts`, `join.ts`, `length.ts`, `letter.ts`, `contains.ts`, `from-number.ts` (новые)
  - `web/src/core/constructor/blocks/index.ts`
  - `web/tests/core/constructor/run-text.test.ts`
- **Сделать:**
  1. `_texts.py` по образцу `_lists.py`:
     - docstring модуля: «Texts of McConstructor's blocks, letters numbered from 1 as the student sees them. Not for students…», `__all__: list[str] = []`;
     - `text_letter(text: object, number: object) -> str`: текст — `str(text)`;
     - номер не число (или `bool`) → `TypeError(f"the number of a letter must be a number, not {type(number).__name__}")`;
     - не конечный или не целый → `IndexError(f"the text has no letter number {number}")`;
     - вне `1..len` → `IndexError(f"the text has no letter number {n}: it has {len(text)}")`;
     - иначе `text[n - 1]`.
  2. `tests/test_pylib_texts.py` — фикстура как в `tests/test_pylib_lists.py`. Тесты: буква 1 и последняя; 0, `len + 1` и `1.5` — `IndexError` с началом сообщения `"the text has no letter number"`; `"1"` — `TypeError`; число как текст: `text_letter(123, 2) == "2"`.
  3. `generator-helpers.ts`: `export const TEXT_HELPERS = ["text_letter"] as const;` и хелпер `texts: () => void` (JSDoc и реализация — как `lists`). Строка импорта — `from atlantic_school._texts import text_letter`, ключ `import_mc_texts`.
  4. `program.ts`: `...TEXT_HELPERS` в `RUNTIME_NAMES`.
  5. `categories.ts`: `{ id: "text", order: 52, colour: "%{BKY_TEXTS_HUE}", name: { ru: "Текст", "pt-br": "Texto" } }`.
  6. Блоки (решение 6), значения, у всех `inputsInline: true`. `order` — по порядку перечисления, через 10.
     - `blocks/text/builtins.ts`: `text`, `builtin: true`, `toolbox: { fields: { TEXT: "Привет" } }`.
     - `mc_text_join`: входы `A`, `B` без `check`, `output: "String"`, `[\`str(${a}) + str(${b})\`, g.Order.ADDITIVE]`. Пустой вход — `'""'`.
     - `mc_text_length`: `TEXT`, `output: "Number"`, `len(str(...))`.
     - `mc_text_letter`: `INDEX` (`check: "Number"`, пустой — `1`), `TEXT`; `g.texts()`; `text_letter(TEXT, INDEX)`; `output: "String"`.
     - `mc_text_contains`: `TEXT`, `PART`; `str(PART).casefold() in str(TEXT).casefold()`, `g.Order.RELATIONAL`; `output: "Boolean"`.
     - `mc_text_from_number`: `VALUE`; `str(VALUE)`; `output: "String"`.

     Тексты:

     | Блок | ru | pt-br |
     |---|---|---|
     | `mc_text_join` | `соединить %1 %2` | `juntar %1 %2` |
     | `mc_text_length` | `длина текста %1` | `tamanho do texto %1` |
     | `mc_text_letter` | `буква %1 из %2` | `letra %1 de %2` |
     | `mc_text_contains` | `%1 содержит %2` | `%1 contém %2` |
     | `mc_text_from_number` | `текст из %1` | `texto de %1` |

     `docs.args` у каждого входа. В описании «содержит» — «большие и маленькие буквы не различаются: «Minecraft» содержит «CRAFT»». Примеры — через `mc_message`, как в `lists/length.ts`.
  7. `errors.ts`: запись `text_no_letter` **перед** `list_no_number`:
     - когда — `IndexError` с сообщением на `"the text has no letter number"`;
     - ru: «В тексте нет буквы с таким номером. Номера идут от 1 до длины текста.»;
     - pt-br: «O texto não tem letra com esse número. Os números vão de 1 até o tamanho do texto.»

     В `errors.test.ts` (тест `Python exceptions by type`) проверить, что выбрана она, а `IndexError` списка по-прежнему даёт `list_no_number`.
  8. `blocks/index.ts` — шесть строк. Снять `.fails` с C1 и C2.
- **Готово, когда:** C1, C2 и новые тесты пакета зелёные; категория «Текст» в тулбоксе между «Математикой» и «Списками»; все проверки зелёные.
- **Проверка:** `uv run pytest`; `cd web && npm run typecheck && npm run lint && npm run format:check && npm test && npm run build`
- **Коммит:** `Add the Text category to McConstructor, letters numbered from 1`

---

## Группа D. Черепашка в пакете `atlantic_school`

Сценарии D1–D5 — в конец `tests/test_pylib_client.py`. Фикстура `mc` там же: пакет на подделанном браузере, ответы задаются списком `FakeXhr.script` из кортежей `("/api/execute", 200, ok({...}), {})`, отправленное — в `FakeXhr.sent` (`json.loads(FakeXhr.sent[i]["body"])` — `{"type", "name", "args"}`). Константа `POSITION = {"x": 1.5, "y": 64.0, "z": -2.0, "yaw": 90.0, "pitch": 0.0}` — там же. Каждый тест помечен `@pytest.mark.xfail(strict=True, reason="D6")`. **Причина падения до D6:** `AttributeError`, в пакете нет `Turtle`.

### D1. Сценарий: начать от игрока, шагнуть вперёд, поставить блок
- **Исполнитель:** haiku
- **Зависит от:** —
- **Файлы:** `tests/test_pylib_client.py`
- **Сделать:**
  - **Имя:** `test_the_turtle_starts_at_the_player_walks_and_places`
  - **Подготовка:** `FakeXhr.script = [("/api/execute", 200, ok(POSITION), {}), ("/api/execute", 200, ok({}), {})]`.
  - **Действие:** `t = mc.Turtle()`; `t.start_at_me()`; `t.forward(2)`; `t.place("stone")`.
  - **Ожидание:**
    - `json.loads(FakeXhr.sent[0]["body"]) == {"type": "player", "name": "position", "args": {}}`;
    - `json.loads(FakeXhr.sent[1]["body"]) == {"type": "world", "name": "place", "args": {"x": -1, "y": 64, "z": -2, "block": "stone"}}`;
    - `len(FakeXhr.sent) == 2`;
    - `(t.x, t.y, t.z, t.facing) == (-1, 64, -2, "west")`.
- **Готово, когда:** тест — `xfailed`; без метки падает с `AttributeError`.
- **Проверка:** `uv run pytest tests/test_pylib_client.py::test_the_turtle_starts_at_the_player_walks_and_places -v`
- **Коммит:** `Test that the turtle starts at the player and places a block`

### D2. Сценарий: повороты, вверх, вниз, `start_at`
- **Исполнитель:** haiku
- **Зависит от:** D1
- **Файлы:** `tests/test_pylib_client.py`
- **Сделать:**
  - **Имя:** `test_the_turtle_turns_and_goes_up_and_down`
  - **Подготовка:** `FakeXhr.script = [("/api/execute", 200, ok({}), {})]`.
  - **Действие:**
    - `t = mc.Turtle()`; `t.start_at(0, 64.9, 0)`;
    - `t.turn_right()`; `t.forward()`; `t.up(3)`;
    - `t.turn_left()`; `t.turn_left()`; `t.forward(2)`; `t.down()`;
    - `t.place("glass")`.
  - **Ожидание:**
    - `len(FakeXhr.sent) == 1`;
    - `json.loads(FakeXhr.sent[0]["body"])["args"] == {"x": -1, "y": 66, "z": 0, "block": "glass"}`;
    - `t.facing == "west"`.
- **Готово, когда:** тест — `xfailed`; без метки падает с `AttributeError`.
- **Проверка:** `uv run pytest tests/test_pylib_client.py::test_the_turtle_turns_and_goes_up_and_down -v`
- **Коммит:** `Test the turtle's turns and steps up and down`

### D3. Сценарий: без старта черепашка начинает от игрока при первом действии
- **Исполнитель:** haiku
- **Зависит от:** D2
- **Файлы:** `tests/test_pylib_client.py`
- **Сделать:**
  - **Имя:** `test_the_turtle_starts_at_the_player_on_its_first_move`
  - **Подготовка:** `FakeXhr.script = [("/api/execute", 200, ok(POSITION), {}), ("/api/execute", 200, ok({}), {})]`.
  - **Действие:**
    - `t = mc.Turtle()`;
    - проверить `(t.x, t.y, t.z) == (None, None, None)` и `FakeXhr.sent == []`;
    - `t.turn_right()`; `t.place("stone")`.
  - **Ожидание:**
    - `len(FakeXhr.sent) == 2`;
    - первый запрос — `{"type": "player", "name": "position", "args": {}}`;
    - аргументы второго — `{"x": 1, "y": 64, "z": -2, "block": "stone"}`;
    - `t.facing == "north"` (игрок смотрит на запад, поворот направо).
- **Готово, когда:** тест — `xfailed`; без метки падает с `AttributeError`.
- **Проверка:** `uv run pytest tests/test_pylib_client.py::test_the_turtle_starts_at_the_player_on_its_first_move -v`
- **Коммит:** `Test that the turtle starts at the player on its first move`

### D4. Сценарий: направление черепашки — ближайшая сторона взгляда игрока
- **Исполнитель:** haiku
- **Зависит от:** D3
- **Файлы:** `tests/test_pylib_client.py`
- **Сделать:**
  - **Имя:** `test_the_turtle_looks_to_the_nearest_side_of_the_player_s_view`, с параметрами:
    ```python
    @pytest.mark.parametrize(("yaw", "facing"), [
        (0, "south"), (44, "south"), (46, "west"), (90, "west"), (180, "north"),
        (-180, "north"), (-90, "east"), (270, "east"), (315, "south"),
    ])
    ```
    Метка `xfail` стоит над `parametrize`.
  - **Подготовка:** `FakeXhr.script = [("/api/execute", 200, ok({**POSITION, "yaw": yaw}), {})]`.
  - **Действие:** `t = mc.Turtle()`; `t.start_at_me()`.
  - **Ожидание:** `t.facing == facing`.
- **Готово, когда:** все 9 случаев — `xfailed`; без метки падают с `AttributeError`.
- **Проверка:** `uv run pytest "tests/test_pylib_client.py::test_the_turtle_looks_to_the_nearest_side_of_the_player_s_view" -v`
- **Коммит:** `Test the turtle's direction from the player's yaw`

### D5. Сценарий: неверные шаги и блок — ошибка до отправки
- **Исполнитель:** haiku
- **Зависит от:** D4
- **Файлы:** `tests/test_pylib_client.py`
- **Сделать:**
  - **Имя:** `test_the_turtle_names_a_wrong_argument_before_sending`
  - **Подготовка:** `FakeXhr.script = []`.
  - **Действие и ожидание:**
    - `t = mc.Turtle()`; `t.start_at(0, 64, 0)`;
    - `with pytest.raises(mc.errors.WrongTypeError) as caught: t.forward("много")` → `(caught.value.code, caught.value.field) == ("not_a_number", "steps")`;
    - `with pytest.raises(mc.errors.WrongTypeError) as caught: t.place(5)` → `(caught.value.code, caught.value.field) == ("not_a_text", "block")`;
    - `FakeXhr.sent == []`; `(t.x, t.y, t.z) == (0, 64, 0)`.
- **Готово, когда:** тест — `xfailed`; без метки падает с `AttributeError`.
- **Проверка:** `uv run pytest tests/test_pylib_client.py::test_the_turtle_names_a_wrong_argument_before_sending -v`
- **Коммит:** `Test that the turtle names a wrong argument before sending`

### D6. `mc.Turtle`: модуль `turtles.py`, тексты подсказок
- **Исполнитель:** sonnet
- **Зависит от:** D1–D5
- **Файлы:**
  - `pylib/atlantic_school/turtles.py` (новый)
  - `pylib/atlantic_school/__init__.py`
  - `static/js/ide/mc-docs.js`, `web/src/core/ide/mc-docs.ts`
  - `tests/test_pylib_client.py`
  - `tests/test_assets_mc_api.py`
  - `web/tests/core/ide/completion.test.ts`, `tests/js/ide/completion.test.js`
- **Сделать:**
  1. `turtles.py` — решение 7. Docstring модуля: первая строка `Turtles that walk the world block by block and place blocks.` Дальше:
     - как ими пользоваться: `t = mc.Turtle()`, `t.forward(3)`, `t.place("stone")`;
     - черепашек может быть сколько угодно;
     - они работают поверх `place` и `get_player_pos`, без своей команды.

     Содержимое модуля:
     - `Facing = Literal["north", "east", "south", "west"]` — в `__all__` не входит, как `PlaceMode`.
     - Служебные константы `_STEP` (направление → `(dx, dz)`) и `_CLOCKWISE` с docstring-строками.
     - Класс `Turtle`. Docstring: первая строка `A turtle that walks block by block and places blocks where it stands.` Абзац про ленивый старт. Раздел `Attributes:` с `x`, `y`, `z` (`None` until it starts) и `facing`.
     - `__init__(self) -> None` — **простые присваивания** `self.x = None`, `self.y = None`, `self.z = None`, `self.facing = "north"`: так манифест подсказок видит атрибуты (`read_class` в `app/modules/execution/assets/mc_api.py`).
     - Методы из решения 7, docstring-и Google style: первая строка и `Args:` — то, что увидит ученик:
       - `start_at_me` — через `get_player_pos()` из `atlantic_school.player`, координаты `math.floor`, направление по формуле из решения 7;
       - `start_at(x, y, z)` — через `whole(..., "x")` и т. д.;
       - `forward`, `up`, `down` — `whole(steps, "steps")` **до** старта и до изменения координат;
       - `place(block)` — сначала ленивый старт, потом `place(self.x, self.y, self.z, block)` из `atlantic_school.world.blocks`. Проверку `block` делает `place`.
     - Служебный метод `_start_if_needed()`.
     - `__all__: list[str] = ["Turtle"]`.
  2. `__init__.py`: `turtles` в строку `from atlantic_school import ...`, `from atlantic_school.turtles import *`, `__all__ += turtles.__all__` — **последней** строкой. Дописать строку о черепашках в docstring модуля.
  3. `mc-docs` (обе пары, тексты символ в символ одинаковые):
     - `MC_MODULE_DOCS[язык].turtles` — ru: «Черепашки: ходят по миру по блокам и ставят блоки.»;
     - `MC_DOCS[язык].Turtle`: `summary` — ru: «Черепашка: ходит по блокам и ставит блоки там, где стоит. Черепашек может быть несколько. Пиши так: t = mc.Turtle(), потом t.forward(3) и t.place("stone")»; `members` — на каждый атрибут и метод.

     pt-br — то же по-португальски.
  4. Списки модулей: в `tests/test_assets_mc_api.py::test_modules_and_their_texts` и в `MODULES` обоих `completion.test` добавить `"turtles"` на то место, которое даёт манифест (после `"world"`, если `__all__ += turtles.__all__` последний). Других ожиданий в этих тестах не менять.
  5. Проверить, что `turtles` нет в `sys.stdlib_module_names`: `RESERVED_MODULES` (`app/modules/projects/schemas.py`) не меняется, файл проекта `turtles.py` у ученика допустим (подмодуль пакета им не перекрывается).
  6. Снять `xfail` с D1–D5.
- **Готово, когда:**
  - D1–D5 зелёные;
  - `mc.Turtle is mc.turtles.Turtle`;
  - `"Turtle"` есть в манифесте (`uv run python app/modules/execution/assets/mc_api.py pylib/atlantic_school`) с атрибутами `x`, `y`, `z`, `facing`;
  - тест текстов подсказок зелёный в обоих фронтах;
  - `tests/test_command_wrappers.py` зелёный (команд не прибавилось).
- **Проверка:** `uv run pytest`; `npm test`; `cd web && npm run typecheck && npm run lint && npm run format:check && npm test && npm run build`
- **Коммит:** `Add mc.Turtle: turtles that walk the world and place blocks`

---

## Группа E. Черепашка: блоки

Сценарии запуска E1–E7 — в `web/tests/core/constructor/run-turtle.test.ts`, `describe.skipIf(SKIP)("turtle blocks", { timeout: 30_000 }, ...)`. Файл создаёт E1. Одиночный запуск: `cd web && npm test -- tests/core/constructor/run-turtle.test.ts -t "<имя>"`.

`POSITION` из `run-harness.ts` — `{ data: { x: 10.7, y: 64, z: -3.2, yaw: 90, pitch: 0 } }`: игрок стоит в блоке (10, 64, −4) и смотрит на запад, поэтому новая черепашка стоит там же, «вперёд» — это x − 1, «направо» после запада — север (z − 1).

**Причина падения до E8:** блоков `mc_turtle_*` нет, загрузка рабочей области бросает. Тест помечен `test.fails`.

Сценарий редактора E9 (предупреждение на блоке вне «выбрать») — в своём файле `turtle-warning.test.ts`, у него своя причина падения (до E10).

Помощники файла — E1 пишет их в начале `describe`, следующие задания пользуются ими:
```ts
const RESPONSES = { "player.position": POSITION };
const position = { type: "player", name: "position", args: {} };
const placed = (x: number, y: number, z: number, block: string) => ({
  type: "world",
  name: "place",
  args: { x, y, z, block },
});
const forward = (steps = 1, id?: string) => turtleDo("forward", { STEPS: shadowNumber(steps) }, id);
const up = (steps: number) => turtleDo("up", { STEPS: shadowNumber(steps) });
const put = (block: string) => turtleDo("place", { BLOCK: shadowMaterial(block) });
```

### E1. Сценарий: две черепашки по очереди
- **Исполнитель:** haiku
- **Зависит от:** A1
- **Файлы:** `web/tests/core/constructor/run-turtle.test.ts` (новый)
- **Сделать:** создать файл по правилу 3, помощники файла (выше), тест:
  - **Имя:** `two turtles take turns: each one walks and places from where it stopped`
  - **Подготовка:** из `run-harness.ts` — `SKIP`, `runBlocks`, `variable`, `createTurtle`, `chooseTurtle`, `turtleDo`, `POSITION`; из `define.ts` — `shadowNumber`, `shadowMaterial`.
  - **Действие:** ученик создаёт две черепашки, первой шагает и ставит камень, второй поворачивает направо, шагает и ставит стекло, потом снова первой.
    ```ts
    const result = runBlocks(
      [
        createTurtle("первая"),
        createTurtle("вторая"),
        chooseTurtle(variable("первая"), [forward(), put("stone")]),
        chooseTurtle(variable("вторая"), [turtleDo("turn_right"), forward(), put("glass")]),
        chooseTurtle(variable("первая"), [forward(), put("stone")]),
      ],
      RESPONSES,
    );
    ```
  - **Ожидание:** `result.error` — `null`; `result.requests` строго равно
    `[position, position, placed(9, 64, -4, "stone"), placed(10, 64, -5, "glass"), placed(8, 64, -4, "stone")]`
    (каждая черепашка при создании спрашивает позицию игрока; первая во второй раз идёт от (9, 64, −4)).
- **Готово, когда:** тест с `.fails` проходит, без `.fails` падает по указанной причине.
- **Проверка:** `cd web && npm test -- tests/core/constructor/run-turtle.test.ts -t "two turtles take turns: each one walks and places from where it stopped"`
- **Коммит:** `Test two McConstructor turtles taking turns`

### E2. Сценарий: «выбрать черепашку» внутри другого «выбрать»
- **Исполнитель:** haiku
- **Зависит от:** E1
- **Файлы:** `web/tests/core/constructor/run-turtle.test.ts`
- **Сделать:** тест в конец `describe`:
  - **Имя:** `a choice inside a choice: inner blocks move the inner turtle, then the outer one again`
  - **Действие:**
    ```ts
    const result = runBlocks(
      [
        createTurtle("первая"),
        createTurtle("вторая"),
        chooseTurtle(variable("первая"), [
          forward(),
          chooseTurtle(variable("вторая"), [up(2), put("glass")]),
          put("stone"),
        ]),
      ],
      RESPONSES,
    );
    ```
  - **Ожидание:** `result.error` — `null`; `result.requests` строго равно
    `[position, position, placed(10, 66, -4, "glass"), placed(9, 64, -4, "stone")]`
    (камень ставит первая черепашка: после внутреннего «выбрать» блок снова слушается внешнего).
- **Готово, когда:** тест с `.fails` проходит, без `.fails` падает по указанной причине.
- **Проверка:** `cd web && npm test -- tests/core/constructor/run-turtle.test.ts -t "a choice inside a choice: inner blocks move the inner turtle, then the outer one again"`
- **Коммит:** `Test a turtle choice inside another one`

### E3. Сценарий: две черепашки в двух скриптах строят одновременно
- **Исполнитель:** haiku
- **Зависит от:** E2
- **Файлы:** `web/tests/core/constructor/run-turtle.test.ts`
- **Сделать:** тест в конец `describe`:
  - **Имя:** `two turtles in two scripts build at the same time and do not mix up`
  - **Подготовка:** ещё `runWorkspace`, `workspaceOf`, `whenRun`, `repeat`, `chain` из `run-harness.ts`.
  - **Действие:** два стека «когда нажали»; первый дважды ведёт первую черепашку вперёд и ставит камень, второй дважды поднимает вторую и ставит стекло.
    ```ts
    const result = runWorkspace(
      workspaceOf(
        whenRun([createTurtle("первая"), repeat(2, chooseTurtle(variable("первая"), [forward(), put("stone")]))]),
        whenRun([createTurtle("вторая"), repeat(2, chooseTurtle(variable("вторая"), [up(1), put("glass")]))]),
      ),
      RESPONSES,
    );
    ```
  - **Ожидание:** `result.error` — `null`; `result.requests` строго равно
    ```ts
    [
      position,
      position,
      placed(9, 64, -4, "stone"),
      placed(10, 65, -4, "glass"),
      placed(8, 64, -4, "stone"),
      placed(10, 66, -4, "glass"),
    ]
    ```
    (скрипты ходят по очереди: если бы черепашка была одна на программу, блоки встали бы в другие места).
- **Готово, когда:** тест с `.fails` проходит, без `.fails` падает по указанной причине.
- **Проверка:** `cd web && npm test -- tests/core/constructor/run-turtle.test.ts -t "two turtles in two scripts build at the same time and do not mix up"`
- **Коммит:** `Test two McConstructor turtles in two scripts`

### E4. Сценарий: черепашка в функции
- **Исполнитель:** haiku
- **Зависит от:** E3, B7
- **Файлы:** `web/tests/core/constructor/run-turtle.test.ts`
- **Сделать:** тест в конец `describe`:
  - **Имя:** `a function gets a turtle and builds a step with it`
  - **Подготовка:** ещё `defineFunction`, `callFunction` из `run-harness.ts`.
  - **Действие:** функция «ступенька» с параметром «ч» выбирает черепашку «ч», шагает вперёд, вверх и ставит камень; скрипт создаёт черепашку и вызывает функцию два раза.
    ```ts
    const step = defineFunction("ступенька", ["ч"], [chooseTurtle(variable("ч"), [forward(), up(1), put("stone")])]);
    const result = runWorkspace(
      workspaceOf(
        step,
        whenRun([
          createTurtle("первая"),
          callFunction("ступенька", { ч: variable("первая") }),
          callFunction("ступенька", { ч: variable("первая") }),
        ]),
      ),
      RESPONSES,
    );
    ```
  - **Ожидание:** `result.error` — `null`; `result.requests` строго равно
    `[position, placed(9, 65, -4, "stone"), placed(8, 66, -4, "stone")]`.
- **Готово, когда:** тест с `.fails` проходит, без `.fails` падает по указанной причине.
- **Проверка:** `cd web && npm test -- tests/core/constructor/run-turtle.test.ts -t "a function gets a turtle and builds a step with it"`
- **Коммит:** `Test a McConstructor turtle passed to a function`

### E5. Сценарий: блок черепашки вне «выбрать» — понятная ошибка на нём
- **Исполнитель:** haiku
- **Зависит от:** E4
- **Файлы:** `web/tests/core/constructor/run-turtle.test.ts`
- **Сделать:** тест в конец `describe`:
  - **Имя:** `a turtle block outside a choice stops the program with an arrow at it`
  - **Действие:**
    ```ts
    const result = runBlocks([createTurtle("первая"), forward(1, "f")], RESPONSES);
    ```
  - **Ожидание:**
    - `result.error!.type` — `"RuntimeError"`;
    - `result.blockId` — `"f"`;
    - `result.message` строго равно `"Этот блок черепашки работает только внутри «выбрать черепашку». Положи его туда."`;
    - `result.requests` строго равно `[position]`.
- **Готово, когда:** тест с `.fails` проходит, без `.fails` падает по указанной причине.
- **Проверка:** `cd web && npm test -- tests/core/constructor/run-turtle.test.ts -t "a turtle block outside a choice stops the program with an arrow at it"`
- **Коммит:** `Test the error of a turtle block outside a choice`

### E6. Сценарий: во «выбрать» не черепашка, а число
- **Исполнитель:** haiku
- **Зависит от:** E5
- **Файлы:** `web/tests/core/constructor/run-turtle.test.ts`
- **Сделать:** тест в конец `describe`:
  - **Имя:** `a number chosen as a turtle: arrow at the turtle input of choose a turtle`
  - **Подготовка:** ещё `setVariable` из `run-harness.ts`.
  - **Действие:** ученик кладёт в переменную число и выбирает её как черепашку.
    ```ts
    const result = runBlocks([
      setVariable("ч", shadowNumber(5)),
      chooseTurtle(variable("ч", "var-get"), [forward(1, "f")], "s"),
    ]);
    ```
  - **Ожидание:**
    - `result.error!.code` — `"invalid_argument"`;
    - `[result.blockId, result.input, result.pluggedId]` — `["s", "TURTLE", "var-get"]` (стрелка на входе «выбрать», а не на «вперёд»);
    - `result.message` строго равно `"Во «выбрать черепашку» нужна черепашка: переменная из блока «создать черепашку»."`;
    - `result.requests` — `[]`.
- **Готово, когда:** тест с `.fails` проходит, без `.fails` падает по указанной причине.
- **Проверка:** `cd web && npm test -- tests/core/constructor/run-turtle.test.ts -t "a number chosen as a turtle: arrow at the turtle input of choose a turtle"`
- **Коммит:** `Test the error of a number chosen as a turtle`

### E7. Сценарий: число вместо блока — стрелка на входе «поставить … здесь»
- **Исполнитель:** haiku
- **Зависит от:** E6
- **Файлы:** `web/tests/core/constructor/run-turtle.test.ts`
- **Сделать:** тест в конец `describe`:
  - **Имя:** `a number instead of a block for the turtle: arrow at its block input`
  - **Действие:**
    ```ts
    const result = runBlocks(
      [
        createTurtle("первая"),
        setVariable("тип", shadowNumber(5)),
        chooseTurtle(variable("первая"), [turtleDo("place", { BLOCK: variable("тип", "var-get") }, "bp")]),
      ],
      RESPONSES,
    );
    ```
  - **Ожидание:**
    - `result.error!.code` — `"not_a_text"`;
    - `[result.blockId, result.input, result.pluggedId]` — `["bp", "BLOCK", "var-get"]`;
    - `result.message` совпадает с `/какой блок поставить/`;
    - `result.requests` строго равно `[position]`.
- **Готово, когда:** тест с `.fails` проходит, без `.fails` падает по указанной причине.
- **Проверка:** `cd web && npm test -- tests/core/constructor/run-turtle.test.ts -t "a number instead of a block for the turtle: arrow at its block input"`
- **Коммит:** `Test the error arrow on the turtle's place block`

### E8. Категория «Черепашка»: создать, выбрать и действия
- **Исполнитель:** sonnet
- **Зависит от:** D6, B7, E1–E7
- **Файлы:**
  - `pylib/atlantic_school/_turtles.py` (новый)
  - `tests/test_pylib_turtles.py` (новый)
  - `web/src/core/constructor/generator-helpers.ts`
  - `web/src/core/constructor/program.ts`
  - `web/src/core/constructor/categories.ts`
  - `web/src/core/constructor/errors.ts`
  - `web/tests/core/constructor/errors.test.ts`
  - `web/src/core/constructor/blocks/turtle/create.ts`, `select.ts`, `start-at-me.ts`, `start-at.ts`, `forward.ts`, `up.ts`, `down.ts`, `turn-left.ts`, `turn-right.ts`, `place.ts` (новые)
  - `web/src/core/constructor/blocks/index.ts`
  - `web/tests/core/constructor/run-turtle.test.ts`
- **Сделать:** решение 7, блоки (без предупреждения в редакторе — оно в E10).
  1. `pylib/atlantic_school/_turtles.py` по образцу `_lists.py`:
     - docstring модуля: «Turtles of McConstructor's blocks: what "choose a turtle" checks. Not for students: the generated code imports it, ``__all__`` is empty.», `__all__: list[str] = []`;
     - `turtle_chosen(value: object) -> Turtle` (`Turtle` из `atlantic_school.turtles`): возвращает `value`, если это `Turtle`; иначе `raise WrongTypeError(f"turtle must be a turtle (mc.Turtle), not {type(value).__name__} {value!r}", code="invalid_argument", field="turtle")` (`WrongTypeError` из `atlantic_school.errors`, код — константа `INVALID_ARGUMENT` из `_checks.py`). Docstring Google style с `Raises:`.

     `tests/test_pylib_turtles.py` — фикстура как в `tests/test_pylib_lists.py` (подделанный браузер, импорт `atlantic_school._turtles` и `atlantic_school.turtles` внутри фикстуры). Тесты: черепашка возвращается та же (`is`); `5`, `None`, `"черепашка"` — `WrongTypeError` с `(code, field) == ("invalid_argument", "turtle")`. `tests/test_error_codes.py` должен остаться зелёным без правок (код `invalid_argument` уже есть).
  2. `generator-helpers.ts`, три хелпера в `Helpers` и `createHelpers`, с JSDoc на английском:
     - `declareLocal: (block, base: string) => string` — «A local Python name the block gives to the blocks inside it (a turtle of "choose a turtle"): distinct from every variable and from the names of outer blocks, so nested blocks get `turtle`, `turtle2`…». Реализация: `generator.nameDB_!.getDistinctName(base, "VARIABLE")` (имена `nameDB_` сбрасываются в каждом `generator.init`), запомнить пару «база → имя» для блока (`WeakMap<Block, Map<string, string>>` в замыкании `createHelpers`), вернуть имя;
     - `localOf: (block, base: string) => string | null` — «The local name of the nearest surrounding block that declared `base` (declareLocal), or null». Реализация: идти по `block.getSurroundParent()` вверх до первого блока, у которого в `WeakMap` есть `base`. Определение функции — тоже окружающий блок, у него имени нет, выше него ничего: действие в функции вне её «выбрать» получает `null`;
     - `flatStatements: (block, name: string) => string` — «The code of a statement input without the extra indent: for a block that only names something for the blocks inside it, with no Python block of its own». Реализация: `generator.statementToCode(block, name)` и у каждой строки снять в начале один `generator.INDENT`; пустой вход — `""`.

     И, по образцу `lists`/`LIST_HELPERS`: `export const TURTLE_HELPERS = ["turtle_chosen"] as const;` и хелпер `turtles: () => void` — `definitions_.import_mc_turtles = "from atlantic_school._turtles import turtle_chosen"`. В `program.ts` — `...TURTLE_HELPERS` в `RUNTIME_NAMES` (`RUNTIME_IMPORT` не менять).

     Отдельных тестов на хелперы нет: их поведение видно в сценариях E1–E7 (вложенность, два скрипта, функция, вне «выбрать», не черепашка).
  3. `categories.ts`: `{ id: "turtle", order: 25.5, colour: "#0fa3b1", name: { ru: "Черепашка", "pt-br": "Tartaruga" } }` — после «Мира».
  4. `blocks/turtle/select.ts`:
     - `mc_turtle_select`, `order: 20`. Определение — C-блок, как «если»: `message0: "%{BKY_MC_TURTLE_SELECT}"`, `args0: [{ type: "input_value", name: "TURTLE" }]`, `message1: "%1"`, `args1: [{ type: "input_statement", name: "DO" }]`, `previousStatement: null`, `nextStatement: null`. Поля `python` нет: сам блок `mc` не вызывает, `yield` после него не нужен.
     - Генератор:
       ```ts
       g.turtles();
       const turtle = g.value(block, "TURTLE", g.Order.NONE, "None");
       const name = g.declareLocal(block, "turtle");
       return `${name} = turtle_chosen(${turtle})
${g.flatStatements(block, "DO")}`;
       ```
       Сначала `declareLocal`, потом тело: блоки тела ищут имя при своей генерации. Ошибка «не черепашка» приходит со строки `turtle = turtle_chosen(...)`, то есть с самого «выбрать», и с `field="turtle"` — стрелка встаёт на вход `TURTLE` (E6).
     - `export const TURTLE_VARIABLE = { ru: "черепашка", "pt-br": "tartaruga" };` — переменная по умолчанию.
     - Тулбокс (функция от языка): `inputs: { TURTLE: { block: { type: "variables_get", fields: { VAR: { name: TURTLE_VARIABLE[locale] } } } } }`.
     - `export function turtleCall(block, g, call: string): string` с JSDoc: «Code of a turtle block inside "choose a turtle": the call on the chosen turtle, or an error at this block when no "choose a turtle" is around it.» Если `g.localOf(block, "turtle")` дал имя — вернуть ``` `${name}.${call}
` ```, иначе ``` `raise RuntimeError(${g.quote("no turtle is chosen: put this block inside choose a turtle")})
` ```.
  5. `blocks/turtle/create.ts`: `mc_turtle_create`, `order: 10`, команда с `field_variable` `VAR` (по умолчанию `TURTLE_VARIABLE[locale]`), `python: ["Turtle", "Turtle.start_at_me"]`. Генератор:
     ```ts
     const v = g.variable(block, "VAR");
     return `${v} = Turtle()
${v}.start_at_me()
`;
     ```
  6. Действия — команды (`previousStatement`/`nextStatement`, `inputsInline: true`) с `python: ["Turtle.<метод>"]` (после них генератор ставит `yield`), генератор — `turtleCall(block, g, "<метод>(<аргументы>)")`:

     | Файл, тип | `order` | Входы (пустой →) | Вызов | ru | pt-br |
     |---|---|---|---|---|---|
     | `start-at-me.ts`, `mc_turtle_start_at_me` | 30 | — | `start_at_me()` | `начать от меня` | `começar de mim` |
     | `start-at.ts`, `mc_turtle_start_at` | 40 | `X`, `Y`, `Z` (`Number`, `0`) | `start_at(X, Y, Z)` | `начать в x %1 y %2 z %3` | `começar em x %1 y %2 z %3` |
     | `forward.ts`, `mc_turtle_forward` | 50 | `STEPS` (`Number`, `1`) | `forward(STEPS)` | `вперёд на %1` | `avançar %1` |
     | `up.ts`, `mc_turtle_up` | 60 | `STEPS` | `up(STEPS)` | `вверх на %1` | `subir %1` |
     | `down.ts`, `mc_turtle_down` | 70 | `STEPS` | `down(STEPS)` | `вниз на %1` | `descer %1` |
     | `turn-left.ts`, `mc_turtle_turn_left` | 80 | — | `turn_left()` | `повернуть налево` | `virar à esquerda` |
     | `turn-right.ts`, `mc_turtle_turn_right` | 90 | — | `turn_right()` | `повернуть направо` | `virar à direita` |
     | `place.ts`, `mc_turtle_place` | 100 | `BLOCK` (`String`, `"stone"`) | `place(BLOCK)` | `поставить %1 здесь` | `colocar %1 aqui` |

     Тексты «создать» и «выбрать»: `MC_TURTLE_CREATE` — ru `создать черепашку и запомнить в %1`, pt-br `criar tartaruga e guardar em %1`; `MC_TURTLE_SELECT` — ru `выбрать черепашку %1`, pt-br `escolher tartaruga %1`. Объяснения ошибок (п. 7) называют эти блоки так же.

     Тулбокс: `STEPS` — `shadowNumber(1)`, `X`/`Y`/`Z` — `shadowNumber(0)`, `BLOCK` — `shadowMaterial("stone")`.

     `docs.args`: `TURTLE` — ru «какая черепашка», pt-br «qual tartaruga»; `STEPS` — ru «на сколько блоков», pt-br «quantos blocos»; `X`/`Y`/`Z` — как у `mc_place`; `BLOCK` — ru «какой блок поставить», pt-br «qual bloco colocar» (как у `mc_place`: по этому тексту объясняется ошибка, тест E7).

     Описания (ru; pt-br — то же по-португальски):
     - создать — «Создаёт черепашку там, где стоит игрок, и запоминает её в переменной. Черепашка смотрит туда же, куда игрок. Черепашек может быть сколько угодно.»;
     - выбрать — «Блоки черепашки внутри работают с этой черепашкой. «Выбрать» можно класть друг в друга: блок слушается ближайшего.»;
     - действия — что делает блок, плюс «работает только внутри «выбрать черепашку»».

     Примеры — в каждом блоке: «создать» (с явным `fields: { VAR: { name: "черепашка" } }`, чтобы Python не зависел от языка — тест `localize`), потом «выбрать» с `variables_get` той же переменной и действием внутри. У «выбрать» — ещё пример с вложенным «выбрать» (две переменные). Ожидаемый `python` вывести генерацией и прочитать: локальные имена `turtle`, `turtle2`, после каждого действия — `yield`, после «выбрать» — нет, лишнего отступа нет.
  7. `errors.ts`, две записи:
     - `turtle_not_chosen` (в любом месте до `FALLBACK`, других записей на `RuntimeError` нет): `details.type === "RuntimeError" && details.message.startsWith("no turtle is chosen")`. ru «Этот блок черепашки работает только внутри «выбрать черепашку». Положи его туда.», pt-br «Este bloco da tartaruga só funciona dentro de «escolher tartaruga». Coloque-o lá.»;
     - `turtle_not_a_turtle`: `details.code === "invalid_argument" && details.field === "turtle"`, **перед** общей записью `invalid_argument`. ru «Во «выбрать черепашку» нужна черепашка: переменная из блока «создать черепашку».», pt-br «Em «escolher tartaruga» precisa ter uma tartaruga: uma variável do bloco «criar tartaruga».».

     В `errors.test.ts` — обе записи; `invalid_argument` с другим `field` (например `"on"`) по-прежнему даёт общую запись `invalid_argument`.
  8. `blocks/index.ts` — десять строк. Снять `.fails` с E1–E7.
- **Готово, когда:**
  - E1–E7 зелёные без `.fails`;
  - `contract`, `examples`, `localize`, `programs`, `program-map` зелёные без правок своих ожиданий;
  - категория «Черепашка» / «Tartaruga» в тулбоксе сразу после «Мира»;
  - в общем коде нет `switch` и списков типов черепашки: действия находят черепашку только через `g.localOf`.
- **Проверка:** `uv run pytest`; `cd web && npm run typecheck && npm run lint && npm run format:check && npm test && npm run build`
- **Коммит:** `Add the Turtle category to McConstructor: create, choose and move turtles`

### E9. Сценарий: блок черепашки вне «выбрать» подсвечен в редакторе, пока его не положили внутрь
- **Исполнитель:** haiku
- **Зависит от:** E8
- **Файлы:** `web/tests/core/constructor/turtle-warning.test.ts` (новый)
- **Сделать:** создать файл целиком (рабочая область с SVG в jsdom — по образцу `error-marker.test.ts`, другой обвязки не нужно):
  ```ts
  // @vitest-environment jsdom
  // A turtle block outside "choose a turtle" shows a warning in the editor until it is put inside.
  import "../../blockly-dom.ts";
  import { afterEach, describe, expect, it, vi } from "vitest";

  import { shadowNumber } from "../../../src/core/constructor/define.ts";
  import { BLOCKS } from "../../../src/core/constructor/registry.ts";
  import { buildToolbox } from "../../../src/core/constructor/toolbox.ts";
  import { createWorkspace } from "../../../src/core/constructor/workspace.ts";
  import type { OpenWorkspace } from "../../../src/core/constructor/workspace.ts";
  import { Blockly, underWhenRun } from "./harness.ts";

  const OUTSIDE = "Этот блок черепашки работает только внутри «выбрать черепашку». Положи его туда.";

  describe("turtle blocks in the editor", { timeout: 20_000 }, () => {
    let container: HTMLElement | null = null;
    let opened: OpenWorkspace | null = null;

    afterEach(() => {
      opened?.dispose();
      opened = null;
      container?.remove();
      container = null;
    });

    it.fails("a turtle block outside choose a turtle is warned about until it is put inside", async () => {
      container = document.createElement("main");
      document.body.appendChild(container);
      opened = createWorkspace(Blockly, container, {
        toolbox: buildToolbox(BLOCKS, "ru"),
        media: "/next/blockly-media/",
        state: underWhenRun([
          { type: "mc_turtle_create", fields: { VAR: { name: "первая" } } },
          {
            type: "mc_turtle_select",
            id: "s",
            inputs: {
              TURTLE: { block: { type: "variables_get", fields: { VAR: { name: "первая" } } } },
              DO: { block: { type: "mc_turtle_turn_left", id: "inside" } },
            },
          },
          { type: "mc_turtle_forward", id: "f", inputs: { STEPS: shadowNumber(1) } },
        ]),
      });
      const { workspace } = opened;
      const block = (id: string): Blockly.BlockSvg => {
        const found = workspace.getBlockById(id);
        if (!found) throw new Error(`no block ${id}`);
        return found;
      };
      const warning = (id: string): string | null =>
        block(id).getIcon(Blockly.icons.IconType.WARNING)?.getText() ?? null;

      // "forward" lies under "choose a turtle", not inside it: a warning, and the block still runs
      await vi.waitFor(() => expect(warning("f")).toBe(OUTSIDE));
      expect(warning("inside")).toBeNull();
      expect(block("f").isEnabled()).toBe(true);

      // the student puts it inside "choose a turtle", under "turn left"
      block("f").unplug();
      block("inside").nextConnection!.connect(block("f").previousConnection!);
      await vi.waitFor(() => expect(warning("f")).toBeNull());
    });
  });
  ```
  Если `getBlockById` типизирован как `Blockly.Block | null`, а не `BlockSvg`, — привести `as Blockly.BlockSvg | null`; других отступлений от кода нет.
- **Причина падения до E10:** предупреждения нет — первый `vi.waitFor` не дожидается текста (`warning("f")` — `null`).
- **Готово, когда:** тест с `.fails` проходит, без `.fails` падает по указанной причине.
- **Проверка:** `cd web && npm test -- tests/core/constructor/turtle-warning.test.ts`
- **Коммит:** `Test the editor warning on a turtle block outside a choice`

### E10. Предупреждение в редакторе: поле `warning` дескриптора, блоки черепашки
- **Исполнитель:** sonnet
- **Зависит от:** E9
- **Файлы:**
  - `web/src/core/constructor/define.ts`
  - `web/tests/core/constructor/define.test.ts`
  - `web/src/core/constructor/registry.ts`
  - `web/src/core/constructor/errors.ts`
  - `web/tests/core/constructor/errors.test.ts`
  - `web/src/core/constructor/blocks/turtle/select.ts`, `start-at-me.ts`, `start-at.ts`, `forward.ts`, `up.ts`, `down.ts`, `turn-left.ts`, `turn-right.ts`, `place.ts`
  - `web/tests/core/constructor/turtle-warning.test.ts`
- **Сделать:** решение 7, «Действие вне «выбрать»», в редакторе.
  1. `define.ts`: необязательное поле `warning?: (block: BlocklyModule.Block, locale: Locale) => string | null` в `BlockDescriptor`. JSDoc: «A warning the block shows in the editor while it stands where it cannot work (null: none). The block stays enabled: the program still runs and stops at it with an explanation.» `checkDescriptor` бросает понятную ошибку на английском, если `warning` есть у блока без `definition` (встроенного): `onchange` ставит только `registry.ts` в JSON-определение. Тест на это — в `define.test.ts` по образцу соседних.
  2. `registry.ts`:
     - `export const PLACEMENT_WARNING_ID = "mc-placement";` с JSDoc: свой id предупреждения, чтобы не стирать стрелку ошибки (`error-marker.ts`, `"mc-error"`);
     - в `localizeBlocks` определение JSON-блока с `warning` получает `onchange(this: Block)`: ничего не делать, если блок в флайауте (`isInFlyout`), умирает (`isDeadOrDying()`) или его сейчас тащат (`BlockSvg.isDragging()`; у безголового блока этого метода нет — тогда не тащат); иначе `this.setWarningText(warning(this, locale), PLACEMENT_WARNING_ID)`. `locale` — тот, с которым вызван `localizeBlocks`. Блок не выключать.
  3. `errors.ts`: `export function explanationText(id: string, locale: Locale): string` — текст записи `EXPLANATIONS` по `id`; неизвестный `id` — `Error` на английском. Тест в `errors.test.ts`: текст `turtle_not_chosen` на обоих языках, неизвестный `id` бросает.
  4. `blocks/turtle/select.ts`:
     - `export function insideChoice(block: Block): boolean` — идёт по `getSurroundParent()` вверх, `true` на первом `mc_turtle_select` (сравнение типа здесь, в модуле черепашки, а не в общем коде). Определение функции «выбрать» не является: действие в функции вне её «выбрать» подсвечено — так же, как оно упадёт при запуске;
     - `export function turtleWarning(block, locale): string | null` — `insideChoice(block) ? null : explanationText("turtle_not_chosen", locale)`.
  5. Восемь действий (`start-at-me.ts` … `place.ts`): `warning: turtleWarning`. У «создать» и «выбрать» поля нет.
  6. Снять `.fails` с E9.
- **Готово, когда:**
  - E9 зелёный без `.fails`; E5 по-прежнему зелёный (блок не выключен и останавливает программу со стрелкой);
  - `contract`, `examples`, `localize`, `workspace`, `error-marker` зелёные без правок;
  - в общем коде (`registry.ts`, `define.ts`) нет типов черепашки.
- **Проверка:** `cd web && npm run typecheck && npm run lint && npm run format:check && npm test && npm run build`
- **Коммит:** `Warn in the editor about a turtle block outside choose a turtle`

---

## Группа F. Существа рядом и «поставить из списка»

Сценарии — в `web/tests/core/constructor/run-world.test.ts`, `describe.skipIf(SKIP)("more world blocks", { timeout: 30_000 }, ...)`. Файл создаёт F1. **Причина падения до F4:** блока (`mc_entities_near`, `mc_place_many`, `mc_block_at`) нет, загрузка бросает.

### F1. Сценарий: мои существа рядом — один запрос, потом каждое убрать
- **Исполнитель:** haiku
- **Зависит от:** A1
- **Файлы:** `web/tests/core/constructor/run-world.test.ts` (новый)
- **Сделать:** создать файл по правилу 3, тест:
  - **Имя:** `my entities nearby: one request, then each one removed`
  - **Действие:**
    ```ts
    const result = runBlocks(
      [
        {
          type: "mc_list_for_each",
          fields: { VAR: { name: "существо" } },
          inputs: {
            LIST: plug({
              type: "mc_entities_near",
              inputs: { X: shadowNumber(0), Y: shadowNumber(64), Z: shadowNumber(0), RADIUS: shadowNumber(10) },
            }),
            DO: plug({ type: "mc_entity_remove", inputs: { ENTITY: variable("существо") } }),
          },
        },
      ],
      { "world.entity_nearby": { data: { entities: [{ uuid: "u-1" }, { uuid: "u-2" }] } } },
    );
    ```
  - **Ожидание:** `result.error` — `null`; `result.requests` строго равно:
    ```ts
    [
      { type: "world", name: "entity_nearby", args: { x: 0, y: 64, z: 0, radius: 10 } },
      { type: "world", name: "entity_remove", args: { uuid: "u-1" } },
      { type: "world", name: "entity_remove", args: { uuid: "u-2" } },
    ]
    ```
  - Тест помечен `test.fails`.
- **Готово, когда:** тест с `.fails` проходит, без `.fails` падает по указанной причине.
- **Проверка:** `cd web && npm test -- tests/core/constructor/run-world.test.ts -t "my entities nearby: one request, then each one removed"`
- **Коммит:** `Test the McConstructor block for entities nearby`

### F2. Сценарий: «поставить из списка» — один запрос со всеми блоками
- **Исполнитель:** haiku
- **Зависит от:** F1
- **Файлы:** `web/tests/core/constructor/run-world.test.ts`
- **Сделать:** тест в конец `describe`:
  - **Имя:** `place from a list: one request with every block, coordinates rounded down`
  - **Действие:**
    ```ts
    const blockAt = (material: string, x: number, y: number, z: number) =>
      plug({
        type: "mc_block_at",
        inputs: { BLOCK: shadowMaterial(material), X: shadowNumber(x), Y: shadowNumber(y), Z: shadowNumber(z) },
      });
    const result = runBlocks([
      setVariable("стена", plug({ type: "mc_list_empty" })),
      { type: "mc_list_append", inputs: { ITEM: blockAt("stone", 0, 64, 0), LIST: variable("стена") } },
      { type: "mc_list_append", inputs: { ITEM: blockAt("glass", 1, 64.5, 0), LIST: variable("стена") } },
      { type: "mc_place_many", inputs: { BLOCKS: variable("стена") } },
    ]);
    ```
  - **Ожидание:** `result.error` — `null`; `result.requests` строго равно
    `[{ type: "world", name: "place_many", args: { blocks: [[0, 64, 0, "stone"], [1, 64, 0, "glass"]] } }]`.
  - Тест помечен `test.fails`.
- **Готово, когда:** тест с `.fails` проходит, без `.fails` падает по указанной причине.
- **Проверка:** `cd web && npm test -- tests/core/constructor/run-world.test.ts -t "place from a list: one request with every block, coordinates rounded down"`
- **Коммит:** `Test the McConstructor block that places blocks from a list`

### F3. Сценарий: текст вместо координаты в списке — ошибка на блоке «поставить из списка»
- **Исполнитель:** haiku
- **Зависит от:** F2
- **Файлы:** `web/tests/core/constructor/run-world.test.ts`
- **Сделать:** тест в конец `describe`:
  - **Имя:** `place from a list: a text as a coordinate is explained at the place block`
  - **Действие:**
    ```ts
    const result = runBlocks([
      setVariable("где", shadowText("abc")),
      setVariable("стена", plug({ type: "mc_list_empty" })),
      {
        type: "mc_list_append",
        inputs: {
          ITEM: plug({
            type: "mc_block_at",
            inputs: { BLOCK: shadowMaterial("stone"), X: variable("где"), Y: shadowNumber(64), Z: shadowNumber(0) },
          }),
          LIST: variable("стена"),
        },
      },
      { type: "mc_place_many", id: "many", inputs: { BLOCKS: variable("стена", "var-get") } },
    ]);
    ```
  - **Ожидание:**
    - `result.error!.code` — `"not_a_number"`;
    - `[result.blockId, result.input, result.pluggedId]` — `["many", "BLOCKS", "var-get"]`;
    - `result.message` совпадает с `/^Здесь \(список блоков\) нужно число/`;
    - `result.requests` — `[]`.
  - Тест помечен `test.fails`.
- **Готово, когда:** тест с `.fails` проходит, без `.fails` падает по указанной причине.
- **Проверка:** `cd web && npm test -- tests/core/constructor/run-world.test.ts -t "place from a list: a text as a coordinate is explained at the place block"`
- **Коммит:** `Test the error arrow on the place from a list block`

### F4. Блоки «мои существа рядом», «поставить из списка», «блок в x y z»
- **Исполнитель:** sonnet
- **Зависит от:** F1–F3
- **Файлы:**
  - `web/src/core/constructor/blocks/entities/entities-near.ts`, `blocks/world/place-many.ts`, `blocks/world/block-at.ts` (новые)
  - `web/src/core/constructor/blocks/index.ts`
  - `web/tests/core/constructor/run-world.test.ts`
- **Сделать:** решения 9 и 10.
  - `mc_entities_near`: категория `entities`, `order: 15`.
    - Значение, `output: "Array"`, входы `X`, `Y`, `Z`, `RADIUS` (`Number`), `python: ["entities_near"]`.
    - Генератор — `entities_near(X, Y, Z, RADIUS)`, пустой `RADIUS` — `16`.
    - Тулбокс: shadow 0, 0, 0, 10.
    - ru `мои существа рядом с x %1 y %2 z %3 радиус %4`, pt-br `minhas criaturas perto de x %1 y %2 z %3 raio %4`.
    - В описании — «только те, что создал твой код, ближние первыми; бери их блоком «для каждого»».
    - Пример — с `mc_list_for_each`.
  - `mc_place_many`: категория `world`, `order: 15`.
    - Команда, вход `BLOCKS` (`check: "Array"`), `python: ["place_many"]`, генератор `place_many(BLOCKS)\n`, пустой — `[]`.
    - ru `поставить блоки из списка %1`, pt-br `colocar blocos da lista %1`.
    - `docs.args.BLOCKS` — ru «список блоков» (по нему объясняется ошибка, тест F3), pt-br «lista de blocos».
    - В описании — «один запрос: намного быстрее, чем ставить по одному».
  - `mc_block_at`: категория `world`, `order: 16`.
    - Значение, `output: "Array"`, входы `BLOCK` (`String`), `X`, `Y`, `Z` (`Number`), генератор `[X, Y, Z, BLOCK]` (`g.Order.ATOMIC`).
    - Тулбокс: `shadowMaterial("stone")`, 0, 0, 0.
    - ru `%1 в x %2 y %3 z %4`, pt-br `%1 em x %2 y %3 z %4`.
    - В описании — «один блок для списка блока «поставить блоки из списка»».
  - Строки в `blocks/index.ts`. Снять `.fails` с F1–F3.
- **Готово, когда:** F1–F3 зелёные; все проверки зелёные.
- **Проверка:** `cd web && npm run typecheck && npm run lint && npm run format:check && npm test && npm run build`
- **Коммит:** `Add McConstructor blocks for entities nearby and placing blocks from a list`

---

## Группа G. Случайные значения: блок, предмет, существо, элемент списка

Сценарии — в конец `describe` файла `web/tests/core/constructor/run-world.test.ts`.

### G1. Сценарий: случайные блок, предмет и существо — из списков выпадающих меню
- **Исполнитель:** haiku
- **Зависит от:** F4
- **Файлы:** `web/tests/core/constructor/run-world.test.ts`
- **Сделать:**
  - **Имя:** `random block, item and entity come from the lists of the dropdowns`
  - **Подготовка:** `MATERIALS` из `../../../src/core/shared/materials.ts`, `ITEMS` из `.../shared/items.ts`, `ENTITIES` из `.../shared/entities.ts` (файлы есть, у элементов поле `id`); `placeAt` из `run-harness.ts`.
  - **Действие:**
    ```ts
    const result = runBlocks(
      [
        placeAt("p", shadowNumber(0), shadowNumber(64), shadowNumber(0), plug({ type: "mc_random_material" })),
        { type: "mc_give", inputs: { ITEM: plug({ type: "mc_random_item" }), COUNT: shadowNumber(1) } },
        {
          type: "mc_spawn_entity",
          inputs: {
            ENTITY: plug({ type: "mc_random_entity" }),
            X: shadowNumber(0),
            Y: shadowNumber(64),
            Z: shadowNumber(0),
          },
        },
      ],
      { "world.spawn_entity": { data: { uuid: "u-1" } } },
    );
    ```
  - **Ожидание:**
    - `result.error` — `null`; `result.requests.length` — `3`;
    - `[place, give, spawn] = result.requests`;
    - `place.args.block` — id из `MATERIALS` (любой, воздух тоже: решение 8);
    - `give.args.item` — id из `ITEMS`;
    - `spawn.args.entity` — id из `ENTITIES`.

    Для каждого — `assert.ok(<список>.some((x) => x.id === <значение>), String(<значение>))`.
  - **Причина падения до G3:** блока `mc_random_material` нет.
  - Тест помечен `test.fails`.
- **Готово, когда:** тест с `.fails` проходит, без `.fails` падает по указанной причине.
- **Проверка:** `cd web && npm test -- tests/core/constructor/run-world.test.ts -t "random block, item and entity come from the lists of the dropdowns"`
- **Коммит:** `Test the McConstructor random block, item and entity`

### G2. Сценарий: переменные `random` и `math` не ломают случайное число и корень
- **Исполнитель:** haiku
- **Зависит от:** G1
- **Файлы:** `web/tests/core/constructor/run-world.test.ts`
- **Сделать:**
  - **Имя:** `variables named random and math do not break the random number and the root`
  - **Действие:**
    ```ts
    const result = runBlocks([
      setVariable("random", shadowNumber(5)),
      setVariable("math", shadowNumber(7)),
      say(plug({ type: "math_random_int", inputs: { FROM: shadowNumber(1), TO: shadowNumber(1) } })),
      say(plug({ type: "math_single", fields: { OP: "ROOT" }, inputs: { NUM: shadowNumber(9) } })),
      say(add(variable("random"), variable("math"))),
    ]);
    ```
  - **Ожидание:** `result.error` — `null`; `said(result)` равно `["1", "3.0", "12"]`.
  - **Причина падения до G3:** `AttributeError`: переменная `random` закрыла модуль `random` (ошибка, которая была до темы).
  - Тест помечен `test.fails`.
- **Готово, когда:** тест с `.fails` проходит, без `.fails` падает по указанной причине.
- **Проверка:** `cd web && npm test -- tests/core/constructor/run-world.test.ts -t "variables named random and math do not break the random number and the root"`
- **Коммит:** `Test variables named random and math in McConstructor`

### G3. Блоки «случайный блок / предмет / существо», `random` и `math` — служебные имена
- **Исполнитель:** sonnet
- **Зависит от:** G1, G2
- **Файлы:**
  - `web/src/core/constructor/program.ts`
  - `web/src/core/constructor/blocks/world/random-material.ts`, `blocks/world/random-item.ts`, `blocks/entities/random-entity.ts` (новые)
  - `web/src/core/constructor/blocks/index.ts`
  - `web/tests/core/constructor/run-world.test.ts`
- **Сделать:**
  1. `program.ts`: `"random"`, `"math"` в `RUNTIME_NAMES`, с комментарием, что это модули, которые блоки импортируют (`g.addImport`).
  2. Три блока-значения без входов, `output: "String"`:
     - генератор: `g.addImport("random")`; ``[`random.choice((${ids.map((id) => g.quote(id)).join(", ")}))`, g.Order.FUNCTION_CALL]``;
     - `ids` — **все** id из `MATERIALS`, из `ITEMS`, из `ENTITIES`, в порядке списков, ничего не выкидывая (воздух, TNT, лава, вода — тоже: решение 8).

     | Тип | Категория, `order` | ru | pt-br |
     |---|---|---|---|
     | `mc_random_material` | `world`, 45 | `случайный блок` | `bloco aleatório` |
     | `mc_random_item` | `world`, 65 | `случайный предмет` | `item aleatório` |
     | `mc_random_entity` | `entities`, 25 | `случайное существо` | `criatura aleatória` |

     Описание: «Случайный блок из списка «блок ▼», любой, даже воздух» и т. п. Ожидаемый `python` примеров строить из тех же списков (`MATERIALS`…), а не переписывать id руками.
  3. Строки в `blocks/index.ts`. Снять `.fails` с G1, G2.
- **Готово, когда:** G1, G2 зелёные; Python существующих программ не изменился; все проверки зелёные.
- **Проверка:** `cd web && npm run typecheck && npm run lint && npm run format:check && npm test && npm run build`
- **Коммит:** `Add random block, item and entity to McConstructor; reserve random and math`

### G4. Сценарий: случайный элемент списка
- **Исполнитель:** haiku
- **Зависит от:** G3
- **Файлы:** `web/tests/core/constructor/run-world.test.ts`
- **Сделать:** тест в конец `describe`:
  - **Имя:** `a random item of a list is one of its items`
  - **Подготовка:** `filledList` из `run-harness.ts`: `filledList("список", 1, 2, 3)` делает переменную `список` списком из 1, 2, 3.
  - **Действие:**
    ```ts
    const result = runBlocks([
      ...filledList("список", 1, 2, 3),
      say(plug({ type: "mc_list_random", inputs: { LIST: variable("список") } })),
    ]);
    ```
  - **Ожидание:** `result.error` — `null`; `said(result).length` — `1`; `["1", "2", "3"].includes(said(result)[0])` — `true` (`assert.ok(..., String(said(result)[0]))`).
  - **Причина падения до G6:** блока `mc_list_random` нет, загрузка бросает.
  - Тест помечен `test.fails`.
- **Готово, когда:** тест с `.fails` проходит, без `.fails` падает по указанной причине.
- **Проверка:** `cd web && npm test -- tests/core/constructor/run-world.test.ts -t "a random item of a list is one of its items"`
- **Коммит:** `Test the McConstructor random item of a list`

### G5. Сценарий: случайный элемент пустого списка — понятная ошибка на блоке
- **Исполнитель:** haiku
- **Зависит от:** G4
- **Файлы:** `web/tests/core/constructor/run-world.test.ts`
- **Сделать:** тест в конец `describe`:
  - **Имя:** `a random item of an empty list is explained at the block`
  - **Действие:**
    ```ts
    const result = runBlocks([
      setVariable("список", plug({ type: "mc_list_empty" })),
      say(plug({ type: "mc_list_random", inputs: { LIST: variable("список") } }), "say"),
    ]);
    ```
  - **Ожидание:**
    - `result.error!.type` — `"IndexError"`;
    - `result.blockId` — `"say"`;
    - `result.message` строго равно `"Список пустой: выбирать не из чего. Сначала добавь в него элементы."`;
    - `result.requests` — `[]`.
  - **Причина падения до G6:** блока `mc_list_random` нет.
  - Тест помечен `test.fails`.
- **Готово, когда:** тест с `.fails` проходит, без `.fails` падает по указанной причине.
- **Проверка:** `cd web && npm test -- tests/core/constructor/run-world.test.ts -t "a random item of an empty list is explained at the block"`
- **Коммит:** `Test that a random item of an empty list is explained`

### G6. Блок «случайный элемент из списка»: `list_random` и объяснение пустого списка
- **Исполнитель:** sonnet
- **Зависит от:** G4, G5
- **Файлы:**
  - `pylib/atlantic_school/_lists.py`
  - `tests/test_pylib_lists.py`
  - `web/src/core/constructor/generator-helpers.ts`
  - `web/src/core/constructor/errors.ts`
  - `web/tests/core/constructor/errors.test.ts`
  - `web/src/core/constructor/blocks/lists/random.ts` (новый)
  - `web/src/core/constructor/blocks/index.ts`
  - `web/tests/core/constructor/run-world.test.ts`
- **Сделать:** решение 8.
  1. `_lists.py`: `import random`; функция `list_random(items: object) -> object` после `list_item`, docstring «Return a random item of the list.» с `Raises:`. Тело: `lst = _check_list(items)`; пустой — `IndexError("the list is empty: there is nothing to choose from")`; иначе `random.choice(lst)`. `__all__` остаётся пустым.
  2. `tests/test_pylib_lists.py`: `list_random([7]) == 7`; результат на `["a", "b", "c"]` — один из элементов; пустой — `IndexError` с `match="the list is empty"`; не список — `TypeError` с `match="this is not a list"`.
  3. `generator-helpers.ts`: `"list_random"` в `LIST_HELPERS` по алфавиту (после `"list_item"`). Строка импорта `from atlantic_school._lists import …` у программ со списками поэтому меняется — единственное исключение из правила 5; Python тел скриптов не меняется. `program.ts` не трогать: `RUNTIME_NAMES` уже берёт `LIST_HELPERS` целиком.
  4. `blocks/lists/random.ts` по образцу `item.ts`: `mc_list_random`, категория `lists`, `order: 35`, вход `LIST` (`check: "Array"`), `output: null`; генератор `g.lists()`, ``[`list_random(${list})`, g.Order.FUNCTION_CALL]``, пустой вход — `[]`. ru `случайный элемент из %1`, pt-br `item aleatório de %1`; `docs.args.LIST` — ru «список», pt-br «lista»; описание — «Любой элемент списка, каждый раз новый. Список не меняется.». Пример — как у `item.ts` (`filledList`), ожидаемый `python` вывести генерацией.
  5. `errors.ts`: запись `list_empty` **перед** `list_no_number` (и после `text_no_letter`, если C3 уже сделан):
     - когда — `IndexError` с сообщением на `"the list is empty"`;
     - ru «Список пустой: выбирать не из чего. Сначала добавь в него элементы.»;
     - pt-br «A lista está vazia: não há do que escolher. Primeiro adicione itens nela.»

     В `errors.test.ts` (тест `Python exceptions by type`) проверить, что выбрана она, а прежний `IndexError` списка по-прежнему даёт `list_no_number`.
  6. Строка в `blocks/index.ts`. Снять `.fails` с G4, G5.
- **Готово, когда:** G4, G5 и новые тесты пакета зелёные; Python существующих программ не изменился, кроме строки импорта `atlantic_school._lists`; все проверки зелёные.
- **Проверка:** `uv run pytest`; `cd web && npm run typecheck && npm run lint && npm run format:check && npm test && npm run build`
- **Коммит:** `Add a random item of a list to McConstructor`

---

## Группа H. Документы и проверка вручную

### H1. Документы: функции, текст, черепашки, новые хелперы
- **Исполнитель:** sonnet
- **Зависит от:** B–G; D2 фазы 6 React (`docs/PLAN_react_phase6_tasks.md` переписывает `docs/adding-a-block.md` под TS). Если D2 ещё не сделан, оркестратор сначала делает его.
- **Файлы:** `docs/adding-a-block.md`, `docs/architecture.md`
- **Сделать:**
  - `adding-a-block.md`:
    - поля дескриптора `topLevel`, `afterInit` и `warning` (предупреждение в редакторе, блок не выключается), поле категории `hide`;
    - хелперы `g.noYield`, `g.texts()`, `g.declareLocal`, `g.localOf`, `g.flatStatements`;
    - абзац «Функции»: определения — генераторы с `yield` в начале, вызов — `yield from`, внутри list comprehension — `g.noYield`; «если — вернуть» и галочка «разрешить операторы» спрятаны (`hide`, `afterInit`);
    - абзац «Блок-контейнер» на примере «выбрать черепашку»: контейнер даёт локальное имя (`declareLocal`), блоки внутри находят его (`localOf`), без глобального состояния, поэтому работает в нескольких скриптах и функциях; блок вне контейнера подсвечен в редакторе (`warning`, тот же текст, что у объяснения ошибки — `explanationText`) и при запуске останавливает программу со стрелкой на нём;
    - новые служебные имена генерации (`call_now`, `text_letter`, `list_random`, `turtle_chosen`, `random`, `math`).
  - `architecture.md`, раздел «McConstructor»:
    - функции в программе (пример кода как в комментарии `program.ts`);
    - `call_now`;
    - `_texts.py` и `_turtles.py` рядом с `_lists.py`;
    - черепашки (`atlantic_school/turtles.py`, `mc.Turtle`, сколько угодно; блоки «создать» и «выбрать черепашку»);
    - раздел «Пакет `atlantic_school`» — модуль `turtles`.
- **Готово, когда:** в документах нет устаревших утверждений о том, что программа — только скрипты.
- **Проверка:** —
- **Коммит:** `Document McConstructor functions, text and turtles`

### H2. Проверка вручную в браузере и в игре
- **Исполнитель:** opus
- **Зависит от:** B–G
- **Файлы:** — (при находках — `docs/bugs-found.md` или задания в группе исправлений)
- **Сделать:** как D1 фазы 6 React: отдельный API на `:8001` для проверок без мира, стек беты с `mc` — для проверок с миром.
  - **Функции:**
    - категория «Функции» на обоих языках, в ней нет «если — вернуть»;
    - шестерёнкой добавить и переименовать параметр; у функции со значением в шестерёнке нет галочки «разрешить операторы»;
    - переименовать функцию — вызовы переименовались;
    - удалить определение — вызовы исчезли или выключились;
    - вызов со значением в «если» и в «каждый … превратить в»;
    - ошибка внутри функции — стрелка на блоке внутри неё;
    - рекурсия без конца — объяснение «Функция вызывает сама себя без конца» и «Стоп»;
    - проект с функциями сохраняется, открывается и переживает смену языка.
  - **Черепашки:**
    - «создать черепашку» ставит её к игроку, «вперёд» идёт туда, куда смотрит игрок;
    - две черепашки строят по очереди и в двух скриптах одновременно, вложенный «выбрать» работает;
    - действие вне «выбрать» подсвечено значком предупреждения сразу в редакторе (на обоих языках), предупреждение уходит, когда блок положили внутрь; при запуске — стрелка с объяснением на этом блоке, и предупреждение не стирает стрелку и наоборот;
    - во «выбрать» положили число — стрелка на входе «выбрать»;
    - черепашка, переданная в функцию, строит;
    - в Python IDE `mc.Turtle` есть в подсказках и в панели «Документация» на обоих языках.
  - **Текст:** «содержит» не различает большие и маленькие буквы.
  - **Существа рядом, «поставить из списка», случайные (блок, предмет, существо, элемент списка):** блоки видны, подписи читаются, программа из каждой категории работает в игре; случайный блок бывает и воздухом, и лавой.
- **Готово, когда:** всё работает или расхождения записаны.

---

## Группа Z. Закрытие (оркестратор)

- аудит каждой группы и итоговый (`docs/audits/constructor-functions-<группа>.md`, `constructor-functions-final.md`);
- `docs/PLAN.md`, фаза B: «⬜ Функции (procedures)» → ✅. Строки о тексте, черепашках, существах рядом, `place_many`, случайных — с датой;
- `CLAUDE.md`:
  - «Структура»: `pylib/atlantic_school/turtles.py`, `_texts.py`, `_turtles.py`;
  - «Соглашения → McConstructor»: функции — генераторы, вызов — `yield from`, внутри comprehension — `g.noYield`; блок-контейнер даёт имя через `g.declareLocal`/`g.localOf`, без глобального состояния; блок, стоящий не на месте, подсвечивается полем `warning`, а не выключается;

  изменения `CLAUDE.md` показать Максиму;
- `docs/manual-test-checklist.md` — пункты из H2;
- перенести этот файл в `docs/plans/done/`.
