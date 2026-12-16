# Браузерная IDE: архитектура

Ученик пишет обычный Python (`/ide`) или собирает программу из блоков в McConstructor (`/blocks`):
блоки превращаются в тот же Python. Код выполняется в браузере, а вызовы функций пакета `atlantic_school` (в коде ученика — `mc`)
управляют миром Minecraft. На `/` ученик выбирает один из двух режимов.

```
Браузер, главный поток ──postMessage──▶ Web Worker (Pyodide) ──sync XHR──▶ FastAPI ──WS──▶ плагин McIde
 Monaco, вкладки, консоль   ◀── SAB ──▶  весь код ученика           POST /api/execute   очередь ученика,
 Run / Stop, токен          interrupt    только mc.* уходит наружу   JWT, лимит очереди  round robin по тикам
                                                                      (Redis), COOP/COEP
```

## Структура

```
main.py                          lifespan: McClient, Redis, БД, TokenService, LoginGuard, лимитер, диспетчер
app/
  config.py                      Settings, AuthSettings (JWT_SECRET), Limits (MAX_QUEUE_SIZE и др.)
  cli.py                         python -m app.cli create-user / set-password
  auth/tokens.py                 User (id + ник), TokenService: выпуск и проверка access JWT
  auth/passwords.py              Argon2id
  services/auth.py               вход, ротация refresh-токенов, выход
  infrastructure/queue_limiter.py  лимит очереди пользователя в Redis, 429 + Retry-After
  middleware/
    __init__.py
    isolation.py                 COOP/COEP на все ответы → crossOriginIsolated
  routers/
    commands_router.py           POST /execute → под prefix="/api"
    auth_router.py               /api/auth: register, login, refresh, logout, me
    projects_router.py           /api/projects: сохранённые программы пользователя
  schemas/projects.py            конверт данных проекта (python | mcconstructor), лимиты размера
  services/projects.py           проекты одного пользователя, лимит числа проектов
    frontend_router.py           / → home.html (выбор режима); /blocks, /ide, /login
pylib/atlantic_school/            пакет для учеников (в коде ученика — `mc`) → /static/mc.zip и /static/mc-api.json (собирает сервер, app/modules/execution/assets)
pylib/mcide_hints.py             подсказки IDE от Jedi → /static/mcide.zip (языковой воркер)
pylib/mcide_check.py             ошибки до запуска (compile + ast) → туда же
  __init__.py                    всё из __all__ подмодулей (place, Pos, OutOfWorldError…)
  _client.py                     execute(): sync XHR, повтор при 429; MCError → ошибка ученика
  _checks.py                     проверка аргументов до отправки: not_a_number, not_a_text
  _report.py                     describe(): подробности ошибки для страницы (тип, код, аргумент, строка)
  errors.py                      ошибки ученика: MinecraftError(message, code, field) и подклассы
  _errors.py                     служебный MCError (код от API/плагина) и STUDENT_ERRORS: код → ошибка ученика
  models.py                      Pos
  world.py                       place, fill, get_block, spawn_entity
  player.py                      get_player_pos, teleport, message (всегда свой игрок)
  utils.py                       wait() через Atomics.wait
static/
  home.html, blocks.html, ide.html, login.html
  css/home.css, css/constructor.css (поверх ide.css), css/ide.css, css/login.css
  js/
    config.js                    URL CDN (Pyodide, Monaco, Blockly) и mc.zip
    auth.js                      сессия: refresh-кука → access-токен, вход, выход
    login.js                     формы входа и регистрации (#register)
    protocol.js                  контракт главный поток ⇄ воркер
    app-shell.js                 общее для /ide и /blocks: вход, «Старт»/«Стоп», runner, язык, консоль или кружок Python
    home.js                      тексты и переключатель языка на /
    main.js                      точка входа /ide: app-shell + Monaco
    editor.js                    Monaco + вкладки, getFiles(), openFiles(), onFilesChange()
    python-project.js            конверт проекта Python: {format: "python", version, files}
    console.js                   вывод программы и ошибок
    runner.js                    воркер, interrupt buffer, run / stop
    worker/py-worker.js          Pyodide, mc.zip, PRELUDE, запуск открытого файла
    worker/lang-worker.js        подсказки: свой Pyodide + Jedi, код ученика не выполняет
    shared/materials.js          популярные блоки Minecraft (id + названия) для выпадающих списков
    shared/locale.js             языки (ru, pt-br) и выбор ученика (localStorage mcide:locale)
    shared/ui-text.js            тексты интерфейса по языкам, data-text в HTML
    shared/locale-switcher.js    переключатель языка: сохранить выбор и перезагрузить страницу
    shared/projects-api.js       клиент /api/projects
    shared/project-session.js    открытый проект без DOM: изменён ли, сохранение и автосохранение, открытие
    shared/project-panel.js      кнопки #project и #save, окно «Мои проекты», Ctrl+S
    constructor/                 McConstructor, см. раздел ниже и docs/adding-a-block.md
tests/js/                        node --test: блоки McConstructor (npm test)
docs/architecture.md, docs/adding-a-block.md
```

Корневая `mc/` занята данными Minecraft-сервера, поэтому пакет лежит в `pylib/atlantic_school`; в коде ученика он называется `mc` (прелюдия `import atlantic_school as mc`, `import mc` старых проектов — псевдоним воркера, `_legacy.py`).

## Главный поток

Никогда не блокируется: в нём нет Python и нет синхронных запросов.

- `app-shell.js`: общая часть страниц-редакторов. Вход, кнопки и runner; страница даёт
  только свой редактор: `load()` и `getFiles()`. `/ide` (`main.js`) — Monaco и консоль, `/blocks`
  (`constructor/main.js`) — Blockly без консоли. Консоль (`#console`) и кружок состояния Python
  (`#python-status`: жёлтый — загрузка, зелёный — готов, красный — Python не запустился или
  редактор не загрузился, причина во всплывающей подсказке) необязательны: оболочка берёт то,
  что есть на странице. Переключатель языка (`#locale`) стоит справа, рядом с ником.
- `editor.js`: одна Monaco-модель на файл (своя история отмены), вкладки переключают модели. «+» добавляет
  файл, у каждой вкладки, кроме `main.py`, есть «переименовать» и «удалить». Имя вводится на месте вкладки,
  `.py` дописывается само; проверка — `checkFileName()` в `python-project.js` по правилам из
  `GET /api/projects/python-rules` (без сети — запасные правила, сервер всё равно проверит при сохранении).
  `main.py` всегда первый и не удаляется. «Старт» запускает открытый файл (`getOpenFile()` → `getEntry` в `startPage`), остальные подключаются через `import`.
- `console.js`: выводит текст через text nodes (не `innerHTML`), ограничивает число строк.
- `runner.js`: единственный модуль, который общается с воркером. Он создаёт `SharedArrayBuffer(4)`
  (interrupt buffer) и передаёт его воркеру в `init` вместе с токеном.
- `auth.js`: IDE привязана к пользователю. При загрузке страница зовёт `POST /api/auth/refresh`: браузер
  сам отправляет HttpOnly-куку `mcide_refresh`, ответ — новый access-токен (15 минут) и новая кука.
  Нет сессии → `/login?next=/ide`. Скрипты страницы куку не видят, токены нигде не сохраняются,
  поэтому обновление страницы не разлогинивает. Если access-токен истёк во время программы,
  `pylib/atlantic_school/_client.py` на `401` один раз сам зовёт refresh из воркера и повторяет команду.

## Воркер

`new Worker("/static/js/worker/py-worker.js", { type: "module" })`, живёт всё время, пока открыта страница.

Старт (`init`):

1. `loadPyodide({ indexURL: PYODIDE_URL })`, вывод пачками уходит в `stdout` / `stderr`.
2. `pyodide.setInterruptBuffer(new Uint8Array(sab))`, `self.interruptState = new Int32Array(sab)`,
   `self.mcToken = token`: его читает `atlantic_school._client`.
3. `fetch("/static/mc.zip")` → `pyodide.unpackArchive(buf, "zip")`: `atlantic_school/` в текущей директории, она есть в `sys.path`.
4. Отправить `ready`.

Запуск (`run`):

1. Сбросить `sab[0] = 0`.
2. Очистить `/home/project` и записать туда все файлы (`worker/project-files.js`): удалённый в редакторе
   файл больше не импортируется. Папка первая в `sys.path`, модули этого и прошлого запуска выгружаются
   из `sys.modules`, поэтому правка `house.py` подхватывается. В трейсбеке путь укорачивается до имени файла.
3. `globals = pyodide.globals.get("dict")()`: каждый запуск со свежими переменными.
4. `runPython(PRELUDE, { globals })`:
   ```python
   import atlantic_school as mc
   ```
   Только пакет: ученик пишет `mc.world.place(...)`, `mc.player.message(...)` или сам импортирует
   имена (`from mc.world import place`: псевдоним `mc` ставит воркер при старте). Программы McConstructor начинаются с `from atlantic_school import *`
   (`constructor/program.js`), потому что генераторы блоков вызывают имена `mc` без префикса.
5. `runPythonAsync(code, { globals, filename: entry })` (открытый файл): номера строк в ошибках совпадают с редактором.
6. `KeyboardInterrupt` → `stopped`, другая ошибка → `err` (traceback без кадров Pyodide), в конце всегда `done`.

### Подсказки в редакторе (`ide/`, `worker/lang-worker.js`)

Подсказки работают в два слоя (план и решения — `docs/PLAN_ide_hints.md`):

- **Статический** (`ide/completion.js`) знает `mc` по манифесту `/static/mc-api.json`
  (`ide/mc-api.js` загружает его вместе с Monaco), частые builtins, ключевые слова и шаблоны.
  Манифест сервер строит на старте из самого `pylib/atlantic_school` (`app/modules/execution/assets/mc_api.py`: `__all__`,
  сигнатуры, `Literal`, docstring-и), поэтому новая функция `mc` попадает в подсказки без правок
  фронта. Тексты на языке ученика — `ide/mc-docs.js`; если текста нет, показывается docstring.
  Без манифеста дерево `mc` подсказывает Jedi.
- **Jedi** работает в отдельном модульном воркере `worker/lang-worker.js` со своим Pyodide. Он
  загружает `jedi`, `mc.zip` и `mcide.zip` (`pylib/mcide_hints.py`). Код ученика воркер не
  выполняет, Jedi его только читает. Поэтому подсказки работают и во время запуска программы, а «Стоп»
  их не задевает. Файлы проекта пишутся в `/home/hints-project`, так что `import house` известен.
  К открытому файлу Jedi мысленно добавляет `import mc` сверху (как прелюдия), номера строк сдвигаются.
- **Выбор слоя** (`ide/hints.js`). Где знает статика (дерево `mc`, сигнатуры `mc`, строки,
  комментарии), отвечает она. Остальное (тип после точки, имена в области видимости, модули ученика,
  docstring-и) берётся у Jedi через `ide/lang-client.js`. Если Jedi не загрузился, не ответил за
  1,5 с или ответ устарел, показывается статический ответ.
- **Ошибки до запуска** (`ide/diagnostics.js`). Через 0,6 с после паузы в наборе и при смене вкладки
  открытый файл отправляется на `check` (`pylib/mcide_check.py`). Ответ ставится маркерами Monaco:
  красный — Python не может прочитать файл, жёлтый — неизвестное имя или `mc.world.plase`. Текст
  объясняется на языке ученика. Ответ на устаревший текст отбрасывается.

### Протокол (`protocol.js`)

| Направление | Сообщение | Поля |
|---|---|---|
| → воркер | `init` | `interruptBuffer`, `token` |
| → воркер | `run` | `files`, `entry` |
| ← воркер | `ready` | — |
| ← воркер | `stdout` / `stderr` | `text` |
| ← воркер | `err` | `error` (трейсбек), `details` (`ErrorDetails` из `atlantic_school._report.describe(sys.last_exc)` или `null`) |
| ← воркер | `stopped` | — |
| ← воркер | `done` | — |

## «Стоп» и `wait()`: один SharedArrayBuffer

Цикл `while True` занимает воркер целиком, сообщения он не читает. Поэтому главный поток
пишет прямо в общую память:

```js
new Uint8Array(sab)[0] = SIGINT;          // 2
Atomics.notify(new Int32Array(sab), 0);   // будит спящий wait()
```

- Pyodide проверяет буфер между байткодами и бросает `KeyboardInterrupt`. Если сейчас идёт XHR,
  проверка случится после его ответа (не дольше `PLUGIN_TIMEOUT`).
- `wait(s)` спит на том же буфере: `Atomics.wait(interruptState, 0, 0, s * 1000)`.
  Нажатие «Стоп» меняет значение и будит его сразу, затем `checkInterrupt()` бросает `KeyboardInterrupt`.
  `time.sleep` в Pyodide не спит, поэтому нужен именно `Atomics.wait`; в воркере он разрешён.

## COOP/COEP и CDN

`SharedArrayBuffer` есть только в странице с `crossOriginIsolated`. Middleware `isolation.py`
ставит на все ответы:

```
Cross-Origin-Opener-Policy: same-origin
Cross-Origin-Embedder-Policy: require-corp
```

С `require-corp` чужие ресурсы загружаются только в CORS-режиме:

- Pyodide: `import` из module-воркера уже идёт в CORS-режиме.
- Monaco: `<script crossorigin="anonymous" src=".../vs/loader.js">`. Собственные воркеры Monaco
  с чужого origin не стартуют: `MonacoEnvironment.getWorkerUrl` отдаёт `blob:` URL того же origin,
  который делает `importScripts` с CDN. В новом фронте (`web/`, `/next/ide`) Monaco из npm, а его воркер
  собирает Vite (`?worker`, `features/python/monaco-kit.ts`): файл того же origin, CDN не нужен.
- Blockly: UMD-скрипты по очереди через `<script crossorigin="anonymous">`
  (`constructor/blockly-loader.js`), картинки и звуки — `media` с того же jsDelivr
  (у него есть `Cross-Origin-Resource-Policy: cross-origin`).

Если `crossOriginIsolated` ложно, `runner.js` сообщает об этом в консоли: без него «Стоп» и `wait()` не работают.

## Пакет `atlantic_school` (`mc`)

- Все функции — тонкие обёртки над `_client.execute()`: синхронный `XMLHttpRequest.open("POST", "/api/execute", False)`
  с заголовком `Authorization: Bearer <token>`. На `401` — один refresh и повтор, потом `SignedOutError` «войди заново».
- Функции `player` не принимают ник: сервер берёт его из токена, и ученик управляет только своим игроком.
- Тело читается при любом HTTP-статусе: ошибки приходят как `CommandResult {ok, data, error}`. При `ok=false` → служебный `MCError(error, code)`, наружу — ошибка `mc.errors` по коду (`_errors.to_student`).
- `429` → `wait(Retry-After)` и повтор (до 10 раз): цикл ученика замедляется, а не падает.
- Имена не перекрывают builtins, в каждом модуле есть `__all__` без `execute` и служебных имён.
- `get_block` возвращает короткий id (`"grass_block"`, без `minecraft:`), как его принимают `place` и `fill`,
  поэтому результат можно сравнивать с типом блока из списка.

## McConstructor (`/blocks`)

Блочный режим на Blockly. Блоки переводятся в Python **в одну сторону**, и этот код выполняется
так же, как код из `/ide`: `app-shell.js` → `runner.js` → тот же воркер → пакет `atlantic_school`. Бэкенд и плагин
о блоках не знают.

```
blocks/index.js ──▶ registry.js ──installBlocks──▶ Blockly: определения, тексты, генераторы
 (по строке на блок)     │                         toolbox.js ──▶ тулбокс из categories.js + блоков
                         └──workspaceToPython──▶ program.js ──▶ main.py ──▶ runner.run()
                                                                  └─ from atlantic_school._scripts import pause, run_scripts
```

- **Реестр.** Каждый блок — один модуль в `constructor/blocks/<категория>/`, `defineBlock({...})`
  из `define.js`: определение Blockly, генератор, тексты ru и pt-br, документация, место в тулбоксе
  и примеры (они же тесты). Встроенные блоки Blockly описаны так же, флагом `builtin`. Общий код
  ничего не знает о конкретных типах блоков. Как добавить блок: `docs/adding-a-block.md`.
- **Программа** (`program.js`). В код попадают только блоки под «когда нажали «Старт»»
  (флаг `entry`); брошенные блоки страница затемняет (`disableOrphans`). Ученик Python не видит:
  на `/blocks` только блоки. Генератор всё равно настроен на аккуратный код (его читают тесты и
  ревью): отступ 4 пробела, двойные кавычки, имена переменных по-русски как есть (`счёт`, а не
  `_D1_81...`), без строк `x = None`. Имена функций `mc` и рантайма зарезервированы: переменная `place`
  станет `place2`.
- **Скрипты работают одновременно**, как в Scratch (кооперативная многозадачность). Каждый стек
  «когда нажали» — функция-генератор `script`, `script2`, …; в конце `run_scripts([script, script2])`
  из `pylib/atlantic_school/_scripts.py`. `yield` стоит после каждого блока-команды, который вызывает `mc`
  (инструкция с непустым `python`, `registry.js`), и в начале каждого прохода цикла
  (`INFINITE_LOOP_TRAP`). Блок «ждать» — `yield from pause(s)`: ждёт только его скрипт. Планировщик
  делает по шагу каждого скрипта по кругу; если все ждут, спит до ближайшего конца паузы через
  `mc.wait` (Atomics), поэтому «Стоп» срабатывает сразу. Переменные глобальные (`global` в каждой
  функции), общие для всех скриптов. Ошибка в одном скрипте останавливает все. Пакет `atlantic_school` остаётся
  синхронным, всё в одном воркере. Функция без команд получает `yield` в конце, иначе она не генератор.
  Свои циклы (`while`, `for … in`) ставят `yield` в начале прохода через `g.loopBody`.
- **Списки.** Номера элементов для ученика с 1. Блоки списков зовут функции служебного модуля
  `pylib/atlantic_school/_lists.py` (`list_item`, `list_set`, …; `__all__` пуст), импорт подключает `g.lists()`.
  Ошибки `IndexError`, `ValueError` и `TypeError` объясняет `errors.js`. Категория «Списки» (`lists`) включает
  и цикл со счётчиком `controls_for`.
- **Рендерер** (`renderer.js`). Блоки рисует свой рендерер `"mc"` на базе `zelos`
  (`workspace.js`: `renderer: "mc"`). Значки блока (шестерёнка мутатора, комментарий «?», предупреждение)
  он переносит в конец первой строки: Blockly ставит их первыми, и «если» с шестерёнкой сдвинулось бы
  относительно «иначе если» и «иначе». Остальное (высота, отступы) как у `zelos`. Модуль получает Blockly
  параметром `registerRenderer(Blockly)`, потому что страница берёт его с CDN.
- **Координаты** генераторы не округляют: это делают `place`, `fill`, `get_block`, `teleport` в `mc`,
  поэтому `7 / 2` годится как координата в обоих режимах.
- **Тип блока** — отдельный блок-значение: «материал ▼» (список `shared/materials.js`) или «блок по id».
  Его можно сравнить с результатом «блок в x y z».
- **«Где я»** раскладывает `get_player_pos()` в пять переменных `x, y, z, yaw, pitch`, их берут из «Переменных».
- **Строка → блок.** Генератор ставит перед каждой инструкцией маркер (`STATEMENT_PREFIX`), потом
  вырезает маркеры и запоминает блок каждой строки (`Program.blockIds`); строки `yield` относятся к блоку
  перед ними или к циклу, `def` и `run_scripts` — ни к какому.
- **Понятные ошибки.** Пакет `atlantic_school` проверяет аргументы до отправки (`not_a_number`, `not_a_text`
  с именем аргумента в `field`) и сохраняет код ошибки сервера (`unknown_block`, `player_not_found`, …).
  После ошибки воркер берёт `sys.last_exc` и отправляет `details` (тип, сообщение, `code`, `field`, имя
  для `NameError`, строку `main.py`). Страница находит блок строки (`errors.js`, `locateError`),
  пишет объяснение на языке ученика (`EXPLANATIONS`, первое подходящее) и ставит на блок
  предупреждение, пузырь которого открывается сам: «Ошибка» и объяснение (`error-marker.js`).
  Консоли на `/blocks` нет, пузырь — единственное место, где ученик видит ошибку. Если ошибка про
  аргумент и во вход вставлен блок ученика (переменная, сумма), стрелка указывает на него. Если блок
  не найден, пузырь встаёт на «когда нажали «Старт»». Аргумент `x` — это вход `X`: входы блоков
  называются как аргументы функции `mc`. В `/ide` по-прежнему показывается трейсбек.
- **Языки.** ru и pt-br: тексты блоков, категорий, материалов, ошибок и интерфейса; тексты Blockly — его
  `msg/<язык>.js`. Переключатель на `/` и `/blocks` сохраняет выбор и перезагружает страницу; программа
  переживает перезагрузку как черновик в `sessionStorage`. Страница входа пока только на русском.
- **Проекты** (`project.js`). Проект конструктора — JSON `{format: "mcconstructor", version, workspace}`,
  где `workspace` — `Blockly.serialization.workspaces.save()`: типы блоков, значения полей (id материалов,
  числа, тексты), имена переменных и их id, координаты верхних блоков. От языка интерфейса он не зависит.
  Python из блоков не хранится и не разбирается обратно: его каждый раз генерируют заново, поэтому
  сохранённый проект получает исправления генераторов. `readProject()` — место для миграций старых
  `version` (например, если блок переименуют). Старые типы блоков (`controls_whileUntil`, `math_arithmetic`,
  `logic_compare`, `logic_operation`) убраны из реестра без миграции (2026-12-06): Blockly может
  открыть их своими определениями. Сохраняется на сервер так же, как проект Python (см. «Проекты»
  в разделе «Бэкенд»); черновик в `sessionStorage` по-прежнему переносит работу через смену языка.
- **Тесты** (`npm test`, `tests/js/`): все примеры всех блоков, снапшоты целых программ,
  `ast.parse` ожидаемого кода, контрактный тест реестра, строка → блок, объяснения ошибок, проекты,
  тексты интерфейса. `run.test.js` прогоняет программы из блоков через настоящий `pylib/atlantic_school`
  с подменённым сервером (`run_program.py`, нужен Python 3.12+): какие команды ушли и на какой блок
  указывает ошибка. Blockly в тестах — пакет из npm той же версии, что грузит страница (`BLOCKLY_VERSION`).

## Бэкенд

- `app.include_router(commands_router, prefix="/api")`, `frontend_router` на `/`,
  `app.mount("/static", StaticFiles(directory="static"))` после роутеров.
- `isolation.py`: COOP/COEP на все ответы.
- **Вход.** `POST /api/auth/login` (форма OAuth2, её же использует Swagger) проверяет пароль (Argon2id),
  после 10 неудач подряд логин блокируется на 15 минут (`LoginGuard`, Redis, 429). Refresh-токен —
  случайная строка в HttpOnly-куке (path `/api/auth`, SameSite=strict, 30 дней), в БД хранится её SHA-256.
  Каждый refresh выдаёт новую пару; повтор уже заменённого токена позже 30 секунд отзывает всю цепочку.
  Смена пароля отзывает refresh-токены пользователя. Ранее выданные access-токены действуют до истечения
  своего срока. Соль Argon2 случайная для каждого хеша и хранится
  в самой строке хеша (`$argon2id$v=19$m=…,t=…,p=…$<соль>$<хеш>`), поэтому отдельной колонки нет.
- **Регистрация.** `POST /api/auth/register` (JSON: `username`, `password`, `mc_nick`) создаёт
  пользователя по тем же правилам, что `app.cli create-user`, и сразу входит: ответ как у `/login`, `201`.
  Занятый логин или ник (ник без учёта регистра) — `409` с `data.code` = `username_taken` | `nick_taken`;
  неверное поле — `422`. Форма — на `/login#register`.
- **Личный кабинет.** Страница `/next/account` доступна из меню аккаунта после входа.
  `GET /api/auth/me` возвращает профиль, включая имя, заданное администратором.
  `GET /api/my/lessons` возвращает свои занятия за указанный диапазон. Страница показывает ближайшие
  30 дней по времени устройства. В ответе есть статус урока, группа и имя или ник учителя.
  `POST /api/auth/password` проверяет текущий пароль и выдаёт новую пару токенов для текущего браузера.
- `/api/execute` требует `Authorization: Bearer <JWT>` (HS256, ключ `JWT_SECRET`, `type=access`). В токене
  `sub` — id пользователя, `nick` — ник в Minecraft. Без токена или с плохим токеном ответ `401`.
  Player-командам API само добавляет `player = nick`. Если клиент прислал лишний аргумент, ответ `422`.
- **Лимит очереди.** Rate limit ограничивает размер очереди пользователя, а не частоту запросов.
  `RedisQueueLimiter` держит в sorted set `mcide:queue:<id>` команды, которые сейчас выполняются.
  Больше `MAX_QUEUE_SIZE` → `429`, тело `CommandResult` с `code: queue_full`, `Retry-After`.
  Записи старше двух `PLUGIN_TIMEOUT` считаются зависшими и удаляются. Если Redis недоступен, команда
  проходит: плагин ограничивает очередь тем же `MAX_QUEUE_SIZE`.
- **Проекты.** Таблица `projects`: `user_id`, `language` (`python` | `mcconstructor`), `name`
  (уникально у пользователя в языке), `data` (JSONB), `created_at`, `updated_at`. `data` — конверт
  `{format, version, ...}`: `files` (имя → текст, обязателен `main.py`) для Python, `workspace` для
  конструктора; `language` берётся из `data.format`. API проверяет только конверт, имена файлов и размер
  (512 КиБ на проект, 100 КиБ на файл), содержимое читает и обновляет страница. Файл не может называться
  как модуль стандартной библиотеки или рантайма (`random.py`, `mc.py`): он закрыл бы этот модуль.
  `GET /api/projects/python-rules` (без входа) отдаёт эти правила IDE. `GET /api/projects?language=` (без `data`),
  `POST`, `GET/PATCH/DELETE /api/projects/{id}`. Чужой проект — `404`; занятое имя — `409 name_taken`;
  больше 200 проектов — `409 too_many_projects`; данные другого языка в `PATCH` — `422 wrong_format`.
  У проекта есть `revision` (1 при создании, +1 при каждом изменении). Новые `data` в `PATCH` приходят
  с `revision`, из которой они сделаны; если проект с тех пор изменили (другая вкладка) — `409
  project_changed`. Ту же проверку SQLAlchemy делает в самом `UPDATE` (`version_id_col`).
  На странице (`shared/project-session.js`, `project-panel.js`): «Сохранить» (и Ctrl+S) у новой работы
  спрашивает название, названный проект сохраняется сам через 2 с после изменения. «Изменён» — это
  сравнение JSON работы с последним сохранённым. Открытый проект запоминается в `localStorage`
  (`mcide:project:<язык>:<id пользователя>`) и открывается после перезагрузки. Access-токен для запросов
  обновляется на 401 (`authorizedFetch` в `auth.js`). Сессия помнит `revision` открытого проекта и
  отправляет её при сохранении; на `409 project_changed` кнопка «Сохранить» краснеет и подсказывает
  открыть проект заново.
- Каждый запрос уходит в плагин с `owner = public_id`: это случайный UUID пользователя (`users.public_id`,
  claim `pid` в access JWT), а не порядковый `users.id`, чтобы данные мира не выдавали id из БД. Плагин обходит очереди учеников по кругу и тратит не
  больше `MAX_BLOCKS_PER_TICK` блоков за тик (см. `plugin/README.md`, «Очереди и задания»).

## Деплой

В `Dockerfile`:

```dockerfile
COPY static ./static
COPY pylib ./pylib
```

`mc.zip` (в корне архива `atlantic_school/`), `mcide.zip` и `mc-api.json` сервер собирает из `pylib/` при
старте (`app/modules/execution/assets/bundle.py`) и отдаёт по `/static/...` с `ETag` (`app/modules/execution/assets/router.py`).
Сломанный `pylib/atlantic_school` не даёт серверу стартовать.
