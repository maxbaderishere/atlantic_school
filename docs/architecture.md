# Браузерная IDE: архитектура

Ученик пишет обычный Python. Код выполняется в браузере, а вызовы функций модуля `mc`
управляют миром Minecraft.

```
Браузер, главный поток ──postMessage──▶ Web Worker (Pyodide) ──sync XHR──▶ FastAPI ──WS──▶ плагин Paper
 Monaco, вкладки, консоль   ◀── SAB ──▶  весь код ученика           POST /api/execute   McClient
 Run / Stop                 interrupt    только mc.* уходит наружу   COOP/COEP, rate limit
```

## Структура

```
main.py                          (изменить) prefix /api, middleware, StaticFiles, frontend_router
app/
  config.py                      (изменить) EXECUTE_RATE, EXECUTE_BURST
  middleware/
    __init__.py
    isolation.py                 COOP/COEP на все ответы → crossOriginIsolated
    rate_limit.py                token bucket на IP для /api/execute, 429 + Retry-After
  routers/
    commands_router.py           POST /execute → под prefix="/api"
    frontend_router.py           GET / → static/index.html
pylib/mc/                        модуль для учеников → static/mc.zip
  __init__.py                    MCError, Pos
  _client.py                     execute(): sync XHR, MCError, повтор при 429
  errors.py                      MCError
  models.py                      Pos
  world.py                       set_block, fill_blocks, get_block, spawn_entity
  player.py                      get_player_pos, teleport, send_message
  utils.py                       wait() через Atomics.wait
static/
  index.html
  css/ide.css
  js/
    config.js                    URL CDN (Pyodide, Monaco) и mc.zip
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
  (interrupt buffer) и передаёт его воркеру в `init`.

## Воркер

`new Worker("/static/js/worker/py-worker.js", { type: "module" })`, живёт всё время, пока открыта страница.

Старт (`init`):

1. `loadPyodide({ indexURL: PYODIDE_URL })`, вывод пачками уходит в `stdout` / `stderr`.
2. `pyodide.setInterruptBuffer(new Uint8Array(sab))`, `self.interruptState = new Int32Array(sab)`.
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
| → воркер | `init` | `interruptBuffer` |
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

- Все функции — тонкие обёртки над `_client.execute()`: синхронный `XMLHttpRequest.open("POST", "/api/execute", False)`.
- Тело читается при любом HTTP-статусе: ошибки приходят как `CommandResult {ok, data, error}`. При `ok=false` → `MCError(error)`.
- `429` → `wait(Retry-After)` и повтор: цикл ученика замедляется, а не падает.
- Имена не перекрывают builtins, в каждом модуле есть `__all__` без `execute` и служебных имён.

## Бэкенд

- `app.include_router(commands_router, prefix="/api")`, `frontend_router` на `/`,
  `app.mount("/static", StaticFiles(directory="static"))` после роутеров.
- `isolation.py`: COOP/COEP на все ответы.
- `rate_limit.py`: token bucket на IP в памяти процесса (uvicorn запущен с одним процессом),
  настройки `EXECUTE_RATE` / `EXECUTE_BURST`. Превышение → `429`, тело `CommandResult`, `Retry-After`.

## Деплой

В `Dockerfile`:

```dockerfile
COPY static ./static
COPY pylib ./pylib
RUN python -m zipfile -c static/mc.zip pylib/mc   # в корне архива будет mc/
```
