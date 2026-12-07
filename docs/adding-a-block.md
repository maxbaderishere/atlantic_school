# Как добавить блок в McConstructor

Блок описывается одним модулем в `static/js/constructor/blocks/<категория>/`. В модуле есть всё о блоке:
внешний вид, Python-код, тексты на всех языках, документация, место в тулбоксе и примеры. Общий код
(реестр, тулбокс, генератор программы, тесты) трогать не нужно.

Устройство конструктора описано в `docs/architecture.md`, в разделе «McConstructor».

## Перед началом

1. **Функция в `mc` уже должна быть.** Блок только вызывает функцию из `pylib/atlantic_school`: новых имён в генераторе
   не придумываем. Если нужной функции нет, сначала добавь команду по инструкции «Новая команда» в `CLAUDE.md`
   (плагин → API → `pylib/atlantic_school`).
2. **Зависимости тестов:** `npm install` (один раз; нужен Node 22+).

## Шаги

1. Создай модуль `static/js/constructor/blocks/<категория>/<имя-блока>.js` с `export default defineBlock({...})`.
2. Добавь одну строку в `static/js/constructor/blocks/index.js`.
3. Запусти `npm test`. Контрактный тест скажет, чего не хватает.
4. Если блок меняет код целых программ, обнови снапшоты (`npm run test:update`) и прочитай их diff.
5. Открой `/blocks`, найди блок в тулбоксе, собери с ним программу и проверь её в игре и в панели «Python».

## Поля `defineBlock`

| Поле | Зачем |
|---|---|
| `type` | Тип в Blockly. Свои блоки начинаются с `mc_`. |
| `category`, `order` | Категория из `categories.js` и место внутри неё (меньше — выше). |
| `python` | Имена функций `mc`, которые вызывает генератор. Тест проверяет, что они есть в `__all__`, а переменные ученика их не займут. Блок-инструкция с `python` — команда: после неё генератор сам ставит `yield`, и другие скрипты успевают сделать свой шаг. |
| `definition` | JSON-определение Blockly без `type`. Цвет берётся из категории, подсказка — из `docs`. Тексты пишутся ссылками `%{BKY_КЛЮЧ}`. Если определение зависит от языка (выпадающий список), передай функцию `({ locale }) => ({...})`. |
| `generator(block, g)` | Python блока. Блок-команда возвращает строку с `\n` на конце, блок-значение — `[код, g.Order.…]`. |
| `toolbox` | Что подставить в тулбокс: shadow-входы (`shadowNumber`, `shadowMaterial`, `shadowText`), `extraState`. Массив даёт несколько вариантов блока, функция `(locale) => …` — варианты по языкам. |
| `messages` | `{ ru: {КЛЮЧ: "…"}, "pt-br": {КЛЮЧ: "…"} }`: все ключи из `definition` на всех языках из `static/js/shared/locale.js`. `%1`, `%2` — входы по порядку `args0`. |
| `docs` | `{ ru: { description, args }, "pt-br": … }`: описание для подсказки и будущей панели документации. |
| `examples` | Хотя бы один пример с самим блоком. `blocks` — блоки под «когда запущено», `python` — ожидаемое тело скрипта (без `def` и `global`, вместе с `yield`). Эти примеры и есть тесты генерации. |
| `entry` | Только у блоков-шапок вроде «когда запущено»: с них начинается программа. |
| `builtin` | Блок встроен в Blockly: `definition` и `messages` не нужны, `generator` нужен только для замены кода Blockly. |

Помощники генератора (`g`, файл `generator-helpers.js`):

- `g.value(block, "X")`: код входа-значения. Пустой вход даёт `0`. Третий аргумент — приоритет
  окружения: внутри скобок вызова оставь `Order.NONE` по умолчанию, в операторе передай его приоритет.
- `g.text(block, "TEXT")`: то же для текста, пустой вход даёт `""`.
- `g.statements(block, "DO")`: вложенные блоки с отступом, `pass`, если внутри пусто.
- `g.variable(block, "VAR")`: Python-имя переменной из поля-переменной.
- `g.quote("…")`: строка Python в двойных кавычках.
- `g.Order`: приоритеты операций Python.
- `g.loopBody(block, "DO")`: тело любого цикла (отступ, `pass` для пустого). Только через него: он ставит `yield`
  в начале каждого прохода, без него другие скрипты зависнут, и привязывает строки к блокам.
- `g.addImport("math")`: модуль стандартной библиотеки, который использует код блока; `import math` встанет
  в начало программы один раз.
- `g.lists()`: подключает служебный `atlantic_school._lists` (`list_item`, `list_set`, …) для блоков списков.
  Номера элементов в нём с 1, как их видит ученик; ученик сам модуль не видит.
- `g.builtin()`: код Blockly для этого блока, если у встроенного блока нужно поменять только часть случаев.

Координаты округлять не нужно: функции `mc` сами округляют их вниз.

**Операции не выбираются выпадающим списком:** у каждой операции (+, −, «пока», «пока не») свой блок.

**Имена входов — как аргументы функции `mc`, заглавными:** `x` → `X`, `block` → `BLOCK`, `seconds` → `SECONDS`.
Когда `mc` отвечает ошибкой про аргумент (`field` ошибки `mc.errors`), страница по этому имени находит вход и ставит
стрелку на блок в нём, а в тексте ошибки называет аргумент так, как он описан в `docs[язык].args`. Поэтому
описывай в `args` все входы.

Новый вид ошибки, понятный ребёнку, — запись в `EXPLANATIONS` в `static/js/constructor/errors.js`
с текстом на всех языках; если ошибку находит сервер, у неё должен быть свой `code`.

## Пример: блок «создать существо»

Функция уже есть в модуле ученика: `spawn_entity(x, y, z, entity)`.

`static/js/constructor/blocks/world/spawn-entity.js`:

```js
// "Spawn a creature": mc.spawn_entity(x, y, z, entity).

import { defineBlock, shadowNumber, shadowText } from "../../define.js";

export default defineBlock({
  type: "mc_spawn_entity",
  category: "world",
  order: 55,
  python: ["spawn_entity"],
  definition: {
    message0: "%{BKY_MC_SPAWN_ENTITY}",
    args0: [
      { type: "input_value", name: "ENTITY", check: "String" },
      { type: "input_value", name: "X", check: "Number" },
      { type: "input_value", name: "Y", check: "Number" },
      { type: "input_value", name: "Z", check: "Number" },
    ],
    inputsInline: true,
    previousStatement: null,
    nextStatement: null,
  },
  generator: (block, g) => {
    const x = g.value(block, "X");
    const y = g.value(block, "Y");
    const z = g.value(block, "Z");
    return `spawn_entity(${x}, ${y}, ${z}, ${g.text(block, "ENTITY")})\n`;
  },
  toolbox: {
    inputs: { ENTITY: shadowText("pig"), X: shadowNumber(0), Y: shadowNumber(64), Z: shadowNumber(0) },
  },
  messages: {
    ru: { MC_SPAWN_ENTITY: "создать %1 в x %2 y %3 z %4" },
    "pt-br": { MC_SPAWN_ENTITY: "criar %1 em x %2 y %3 z %4" },
  },
  docs: {
    ru: { description: "Создаёт существо, например pig или cow.", args: { ENTITY: "id существа" } },
    "pt-br": { description: "Cria uma criatura, por exemplo pig ou cow.", args: { ENTITY: "id da criatura" } },
  },
  examples: [
    {
      blocks: [{
        type: "mc_spawn_entity",
        inputs: { ENTITY: shadowText("cow"), X: shadowNumber(1), Y: shadowNumber(64), Z: shadowNumber(2) },
      }],
      python: 'spawn_entity(1, 64, 2, "cow")\nyield\n',
    },
  ],
});
```

Строка в `static/js/constructor/blocks/index.js`:

```js
export { default as spawnEntity } from "./world/spawn-entity.js";
```

После этого `npm test` прогонит пример и проверит контракт, а блок появится в категории «Мир»
между «где я» (`order: 50`) и «написать в чат» (`order: 60`).

## Что проверяет контрактный тест

`tests/js/constructor/contract.test.js` падает, если:

- тип блока повторяется или категория неизвестна;
- у блока нет определения в Blockly или Python-генератора;
- в `messages` нет ключа из `definition` или у языков разный набор ключей;
- нет описания в `docs` на каком-то языке или у входа нет описания в `docs.args` (по нему ошибка называет аргумент);
- нет примера, в котором есть сам блок;
- блок называет в `python` имя, которого нет в `__all__` модуля `mc`;
- модуль из `blocks/` не подключён в `blocks/index.js`;
- в тулбоксе есть неизвестный блок, у категории или материала нет названия на каком-то языке;
- версия Blockly в `package.json` не совпадает с `BLOCKLY_VERSION` в `static/js/config.js`.

## Новый материал в выпадающем списке

Добавь строку в `static/js/shared/materials.js`: короткий id (как в `/setblock`, без `minecraft:`)
и названия на всех языках. Блок «материал ▼» подхватит её сам.

## Новая категория

Добавь запись в `static/js/constructor/categories.js`: `id`, `order`, `colour`, названия на всех языках.
Для динамической категории Blockly (например, функции) укажи `custom: "PROCEDURE"`.
