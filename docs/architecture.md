# Браузерная IDE: архитектура

Ученик пишет обычный Python (`/ide`) или собирает программу из блоков в McConstructor (`/blocks`):
блоки превращаются в тот же Python. Код выполняется в браузере, а вызовы функций модуля `mc`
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
pylib/mc/                        модуль для учеников → static/mc.zip
  __init__.py                    MCError, Pos
  _client.py                     execute(): sync XHR, MCError с кодом, повтор при 429
  _checks.py                     проверка аргументов до отправки: not_a_number, not_a_text
  _report.py                     describe(): подробности ошибки для страницы (тип, код, аргумент, строка)
  errors.py                      MCError(message, code, field)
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
    app-shell.js                 общее для /ide и /blocks: вход, «Запустить»/«Стоп», runner, язык, консоль или кружок Python
    home.js                      тексты и переключатель языка на /
    main.js                      точка входа /ide: app-shell + Monaco
    editor.js                    Monaco + вкладки, getFiles(), openFiles(), onFilesChange()
    python-project.js            конверт проекта Python: {format: "python", version, files}
    console.js                   вывод программы и ошибок
    runner.js                    воркер, interrupt buffer, run / stop
    worker/py-worker.js          Pyodide, mc.zip, PRELUDE, запуск main.py
    shared/materials.js          популярные блоки Minecraft (id + названия) для выпадающих списков
    shared/locale.js             языки (ru, pt-br) и выбор ученика (localStorage mcide:locale)
    shared/ui-text.js            тексты интерфейса по языкам, data-text в HTML
    shared/locale-switcher.js    переключатель языка: сохранить выбор и перезагрузить страницу
    shared/projects-api.js       клиент /api/projects
    shared/project-session.js    открытый проект без DOM: изменён ли, сохранение и автосохранение, открытие
    shared/project-panel.js      кнопки #project и #save, окно «Мои проекты», Ctrl+S
    constructor/                 McConstructor, см. раздел ниже и docs/adding-a-block.md
  mc.zip                         собирается при деплое, в .gitignore
tests/js/                        node --test: блоки McConstructor (npm test)
docs/architecture.md, docs/adding-a-block.md
```

Корневая `mc/` занята данными Minecraft-сервера, поэтому модуль лежит в `pylib/mc`.

## Главный поток

Никогда не блокируется: в нём нет Python и нет синхронных запросов.

- `app-shell.js`: общая часть страниц-редакторов. Вход, кнопки и runner; страница даёт
  только свой редактор: `load()` и `getFiles()`. `/ide` (`main.js`) — Monaco и консоль, `/blocks`
  (`constructor/main.js`) — Blockly без консоли. Консоль (`#console`) и кружок состояния Python
  (`#python-status`: жёлтый — загрузка, зелёный — готов, красный — Python не запустился или
  редактор не загрузился, причина во всплывающей подсказке) необязательны: оболочка берёт то,
  что есть на странице. Переключатель языка (`#locale`) стоит справа, рядом с ником.
- `editor.js`: одна Monaco-модель на файл, вкладки переключают модели. Пока вкладка одна, `main.py`.
- `console.js`: выводит текст через text nodes (не `innerHTML`), ограничивает число строк.
- `runner.js`: единственный модуль, который общается с воркером. Он создаёт `SharedArrayBuffer(4)`
  (interrupt buffer) и передаёт его воркеру в `init` вместе с токеном.
- `auth.js`: IDE привязана к пользователю. При загрузке страница зовёт `POST /api/auth/refresh`: браузер
  сам отправляет HttpOnly-куку `mcide_refresh`, ответ — новый access-токен (15 минут) и новая кука.
  Нет сессии → `/login?next=/ide`. Скрипты страницы куку не видят, токены нигде не сохраняются,
  поэтому обновление страницы не разлогинивает. Если access-токен истёк во время программы,
  `pylib/mc/_client.py` на `401` один раз сам зовёт refresh из воркера и повторяет команду.

## Воркер

`new Worker("/static/js/worker/py-worker.js", { type: "module" })`, живёт всё время, пока открыта страница.

Старт (`init`):

1. `loadPyodide({ indexURL: PYODIDE_URL })`, вывод пачками уходит в `stdout` / `stderr`.
2. `pyodide.setInterruptBuffer(new Uint8Array(sab))`, `self.interruptState = new Int32Array(sab)`,
   `self.mcToken = token`: его читает `mc._client`.
3. `fetch("/static/mc.zip")` → `pyodide.unpackArchive(buf, "zip")`: `mc/` в текущей директории, она есть в `sys.path`.
4. Отправить `ready`.

Запуск (`run`):

1. Сбросить `sab[0] = 0`.
2. Записать файлы в FS Pyodide (пока только `main.py`).
3. `globals = pyodide.globals.get("dict")()`: каждый запуск со свежими переменными.
4. `runPython(PRELUDE, { globals })`:
   ```python
   import mc
   from mc import *
   ```
5. `runPythonAsync(code, { globals, filename: "main.py" })`: номера строк в ошибках совпадают с редактором.
6. `KeyboardInterrupt` → `stopped`, другая ошибка → `err` (traceback без кадров Pyodide), в конце всегда `done`.

### Протокол (`protocol.js`)

| Направление | Сообщение | Поля |
|---|---|---|
| → воркер | `init` | `interruptBuffer`, `token` |
| → воркер | `run` | `files`, `entry` |
| ← воркер | `ready` | — |
| ← воркер | `stdout` / `stderr` | `text` |
| ← воркер | `err` | `error` (трейсбек), `details` (`ErrorDetails` из `mc._report.describe(sys.last_exc)` или `null`) |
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
  который делает `importScripts` с CDN.
- Blockly: UMD-скрипты по очереди через `<script crossorigin="anonymous">`
  (`constructor/blockly-loader.js`), картинки и звуки — `media` с того же jsDelivr
  (у него есть `Cross-Origin-Resource-Policy: cross-origin`).

Если `crossOriginIsolated` ложно, `runner.js` сообщает об этом в консоли: без него «Стоп» и `wait()` не работают.

## Модуль `mc`

- Все функции — тонкие обёртки над `_client.execute()`: синхронный `XMLHttpRequest.open("POST", "/api/execute", False)`
  с заголовком `Authorization: Bearer <token>`. На `401` — один refresh и повтор, потом `MCError` «войди заново».
- Функции `player` не принимают ник: сервер берёт его из токена, и ученик управляет только своим игроком.
- Тело читается при любом HTTP-статусе: ошибки приходят как `CommandResult {ok, data, error}`. При `ok=false` → `MCError(error)`.
- `429` → `wait(Retry-After)` и повтор (до 10 раз): цикл ученика замедляется, а не падает.
- Имена не перекрывают builtins, в каждом модуле есть `__all__` без `execute` и служебных имён.
- `get_block` возвращает короткий id (`"grass_block"`, без `minecraft:`), как его принимают `place` и `fill`,
  поэтому результат можно сравнивать с типом блока из списка.

## McConstructor (`/blocks`)

Блочный режим на Blockly. Блоки переводятся в Python **в одну сторону**, и этот код выполняется
так же, как код из `/ide`: `app-shell.js` → `runner.js` → тот же воркер → модуль `mc`. Бэкенд и плагин
о блоках не знают.

```
blocks/index.js ──▶ registry.js ──installBlocks──▶ Blockly: определения, тексты, генераторы
 (по строке на блок)     │                         toolbox.js ──▶ тулбокс из categories.js + блоков
                         └──workspaceToPython──▶ program.js ──▶ main.py ──▶ runner.run()
```

- **Реестр.** Каждый блок — один модуль в `constructor/blocks/<категория>/`, `defineBlock({...})`
  из `define.js`: определение Blockly, генератор, тексты ru и pt-br, документация, место в тулбоксе
  и примеры (они же тесты). Встроенные блоки Blockly описаны так же, флагом `builtin`. Общий код
  ничего не знает о конкретных типах блоков. Как добавить блок: `docs/adding-a-block.md`.
- **Программа** (`program.js`). В код попадают только блоки под «когда нажали «Запустить»»
  (флаг `entry`), сверху вниз; брошенные блоки страница затемняет (`disableOrphans`). Python читают дети,
  поэтому генератор настроен: отступ 4 пробела, двойные кавычки, имена переменных по-русски
  остаются как есть (`счёт`, а не `_D1_81...`), без строк `x = None`. Имена функций `mc` зарезервированы:
  переменная `place` станет `place2`.
- **Координаты** генераторы не округляют: это делают `place`, `fill`, `get_block`, `teleport` в `mc`,
  поэтому `7 / 2` годится как координата в обоих режимах.
- **Тип блока** — отдельный блок-значение: «материал ▼» (список `shared/materials.js`) или «блок по id».
  Его можно сравнить с результатом «блок в x y z».
- **«Где я»** раскладывает `get_player_pos()` в пять переменных `x, y, z, yaw, pitch`, их берут из «Переменных».
- **Панель Python** (`code-view.js`) показывает сгенерированный код только для чтения, по кнопке «Python».
- **Строка → блок.** Генератор ставит перед каждой инструкцией маркер (`STATEMENT_PREFIX`), потом
  вырезает маркеры и запоминает блок каждой строки (`Program.blockIds`). Запускается ровно тот код,
  что виден в панели.
- **Понятные ошибки.** Модуль `mc` проверяет аргументы до отправки (`not_a_number`, `not_a_text`
  с именем аргумента в `field`) и сохраняет код ошибки сервера (`unknown_block`, `player_not_found`, …).
  После ошибки воркер берёт `sys.last_exc` и отправляет `details` (тип, сообщение, `code`, `field`, имя
  для `NameError`, строку `main.py`). Страница находит блок строки (`errors.js`, `locateError`),
  пишет объяснение на языке ученика (`EXPLANATIONS`, первое подходящее) и ставит на блок
  предупреждение, пузырь которого открывается сам: «Ошибка» и объяснение (`error-marker.js`).
  Консоли на `/blocks` нет, пузырь — единственное место, где ученик видит ошибку. Если ошибка про
  аргумент и во вход вставлен блок ученика (переменная, сумма), стрелка указывает на него. Если блок
  не найден, пузырь встаёт на «когда нажали «Запустить»». Аргумент `x` — это вход `X`: входы блоков
  называются как аргументы функции `mc`. В `/ide` по-прежнему показывается трейсбек.
- **Языки.** ru и pt-br: тексты блоков, категорий, материалов, ошибок и интерфейса; тексты Blockly — его
  `msg/<язык>.js`. Переключатель на `/` и `/blocks` сохраняет выбор и перезагружает страницу; программа
  переживает перезагрузку как черновик в `sessionStorage`. Страница входа пока только на русском.
- **Проекты** (`project.js`). Проект конструктора — JSON `{format: "mcconstructor", version, workspace}`,
  где `workspace` — `Blockly.serialization.workspaces.save()`: типы блоков, значения полей (id материалов,
  числа, тексты), имена переменных и их id, координаты верхних блоков. От языка интерфейса он не зависит.
  Python из блоков не хранится и не разбирается обратно: его каждый раз генерируют заново, поэтому
  сохранённый проект получает исправления генераторов. `readProject()` — место для миграций старых
  `version` (например, если блок переименуют). Сохраняется на сервер так же, как проект Python (см. «Проекты»
  в разделе «Бэкенд»); черновик в `sessionStorage` по-прежнему переносит работу через смену языка.
- **Тесты** (`npm test`, `tests/js/`): все примеры всех блоков, снапшоты целых программ,
  `ast.parse` ожидаемого кода, контрактный тест реестра, строка → блок, объяснения ошибок, проекты,
  тексты интерфейса. `run.test.js` прогоняет программы из блоков через настоящий `pylib/mc`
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
  Смена пароля отзывает все сессии пользователя. Соль Argon2 случайная для каждого хеша и хранится
  в самой строке хеша (`$argon2id$v=19$m=…,t=…,p=…$<соль>$<хеш>`), поэтому отдельной колонки нет.
- **Регистрация.** `POST /api/auth/register` (JSON: `username`, `password`, `mc_nick`) создаёт
  пользователя по тем же правилам, что `app.cli create-user`, и сразу входит: ответ как у `/login`, `201`.
  Занятый логин или ник (ник без учёта регистра) — `409` с `data.code` = `username_taken` | `nick_taken`;
  неверное поле — `422`. Форма — на `/login#register`.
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
  (512 КиБ), содержимое читает и обновляет страница. `GET /api/projects?language=` (без `data`),
  `POST`, `GET/PATCH/DELETE /api/projects/{id}`. Чужой проект — `404`; занятое имя — `409 name_taken`;
  больше 200 проектов — `409 too_many_projects`; данные другого языка в `PATCH` — `422 wrong_format`.
  На странице (`shared/project-session.js`, `project-panel.js`): «Сохранить» (и Ctrl+S) у новой работы
  спрашивает название, названный проект сохраняется сам через 2 с после изменения. «Изменён» — это
  сравнение JSON работы с последним сохранённым. Открытый проект запоминается в `localStorage`
  (`mcide:project:<язык>:<id пользователя>`) и открывается после перезагрузки. Access-токен для запросов
  обновляется на 401 (`authorizedFetch` в `auth.js`). Одновременную правку одного проекта из двух вкладок
  не согласуем: побеждает последнее сохранение.
- Каждый запрос уходит в плагин с `owner = id`. Плагин обходит очереди учеников по кругу и тратит не
  больше `MAX_BLOCKS_PER_TICK` блоков за тик (см. `plugin/README.md`, «Очереди и задания»).

## Деплой

В `Dockerfile`:

```dockerfile
COPY static ./static
COPY pylib ./pylib
RUN python -m zipfile -c static/mc.zip pylib/mc   # в корне архива будет mc/
```
