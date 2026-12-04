# Браузерная IDE: архитектура

Ученик пишет обычный Python. Код выполняется в браузере, а вызовы функций модуля `mc`
управляют миром Minecraft.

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
    frontend_router.py           / → /ide; /ide → ide.html; /login → login.html
pylib/mc/                        модуль для учеников → static/mc.zip
  __init__.py                    MCError, Pos
  _client.py                     execute(): sync XHR, MCError, повтор при 429
  errors.py                      MCError
  models.py                      Pos
  world.py                       place, fill, get_block, spawn_entity
  player.py                      get_player_pos, teleport, message (всегда свой игрок)
  utils.py                       wait() через Atomics.wait
static/
  ide.html, login.html
  css/ide.css, css/login.css
  js/
    config.js                    URL CDN (Pyodide, Monaco) и mc.zip
    auth.js                      сессия: refresh-кука → access-токен, вход, выход
    login.js                     формы входа и регистрации (#register)
    protocol.js                  контракт главный поток ⇄ воркер
    main.js                      точка входа: кнопки ↔ editor / console / runner
    editor.js                    Monaco + вкладки, getFiles()
    console.js                   вывод программы и ошибок
    runner.js                    воркер, interrupt buffer, run / stop
    worker/py-worker.js          Pyodide, mc.zip, PRELUDE, запуск main.py
  mc.zip                         собирается при деплое, в .gitignore
docs/architecture.md
```

Корневая `mc/` занята данными Minecraft-сервера, поэтому модуль лежит в `pylib/mc`.

## Главный поток

Никогда не блокируется: в нём нет Python и нет синхронных запросов.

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
| ← воркер | `err` | `error` |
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

Если `crossOriginIsolated` ложно, `runner.js` сообщает об этом в консоли: без него «Стоп» и `wait()` не работают.

## Модуль `mc`

- Все функции — тонкие обёртки над `_client.execute()`: синхронный `XMLHttpRequest.open("POST", "/api/execute", False)`
  с заголовком `Authorization: Bearer <token>`. На `401` — один refresh и повтор, потом `MCError` «войди заново».
- Функции `player` не принимают ник: сервер берёт его из токена, и ученик управляет только своим игроком.
- Тело читается при любом HTTP-статусе: ошибки приходят как `CommandResult {ok, data, error}`. При `ok=false` → `MCError(error)`.
- `429` → `wait(Retry-After)` и повтор (до 10 раз): цикл ученика замедляется, а не падает.
- Имена не перекрывают builtins, в каждом модуле есть `__all__` без `execute` и служебных имён.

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
- Каждый запрос уходит в плагин с `owner = id`. Плагин обходит очереди учеников по кругу и тратит не
  больше `MAX_BLOCKS_PER_TICK` блоков за тик (см. `plugin/README.md`, «Очереди и задания»).

## Деплой

В `Dockerfile`:

```dockerfile
COPY static ./static
COPY pylib ./pylib
RUN python -m zipfile -c static/mc.zip pylib/mc   # в корне архива будет mc/
```
