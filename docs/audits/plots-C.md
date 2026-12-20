# Аудит: plots, группа C (23dfefa..21e6ce0)

Итог: ❌ есть important

Задания группы: C1 58a9409, C2 c90d0c0, C3 4e48a1c, C4 4309bd4, C5 f67c706, C6 168aade, C7 ec8a613, C8 f63e89a.
Коммиты группы B (до 2df064e) не проверялись повторно. 54bb334 («Colour the Lists category») — другая тема
(`PLAN_constructor_loops_math_tasks.md`), в группу C не входит. Незакоммиченные `# type: ignore` в `main.py` в
проверку не входили.

## Прогон
- `uv run pytest`: прошло 414, упало 0, пропущено 0
- `npm test`: прошло 833, упало 0, пропущено 0
- `cd web && npm run gen`: `git status --short web/src/api` пусто, сгенерированное совпадает с бэкендом
- `cd web && npm run typecheck`: ок; `npm run lint`: ок; `npm run format:check`: ок
- `cd web && npm test`: 19 файлов, 859 тестов прошли
- `cd web && npm run build`: ок
- `./gradlew build` не запускался: группа C плагин не трогает
- Гонка в `PlotService.assign` на настоящем Postgres (временная БД `mcide_audit_c_race` в контейнере `db`, после прогона удалена):
  скрипт `C:\Users\1priv\AppData\Local\Temp\claude\s\760431988159\scratchpad\race.py`, итог
  `joins=10 plots=4 plot.assign sent=4`, 6 раз `IntegrityError uq_plots_world`

## Механика
- Каждое задание в своём коммите, в каждом только файлы из поля «Файлы» (с уточнениями оркестратора: C2 +
  `tests/test_init_db.py`). В C6 ещё `web/src/api/openapi.json` и `schema.ts`: это разрешено п. 8 задания
  (изменилось описание ручки). Сообщения на английском, у всех есть `Co-Authored-By:`.
- `no_plot` (C5) прошёл весь чек-лист: `ApiErrorCode`, `NoPlotError`, обработчик 409 зарегистрирован раньше `AppError`,
  `STUDENT_ERRORS` → `NotFoundError`, объяснение в `errors.js` и `errors.ts` (тексты совпадают символ в символ с
  заданием), `npm run gen`. `_CLIENT_ERROR_STATUS` не нужен: это код API, а не плагина.
- Миграция C2: `down_revision = '3f8a1d2c9e47'`, `test_migrations.py` зелёный, `plots_tmp.db` не закоммичен.

## Контракт (`plugin/README.md`, «Плоты в протоколе») и C6–C8
Совпадает:
- `plot` идёт полем верхнего уровня во всех запросах `/api/execute` (`PluginService._run` → `plot.as_args()`). Запросы без
  `plot` (`plot.assign`, `auth`) поле не получают, это проверяет `test_leaves_the_owner_out_when_there_is_none`.
- Если плота нет, ответ 409 `no_plot`, в плагин запрос не уходит.
- `player.join {uuid, nick}` → `plot.assign` без `owner`/`player`/`plot`, в `args` лежат `owner, uuid, world, gx, gz`.
  Если ник неизвестен, API ничего не шлёт.
- `world` по умолчанию не передаётся (C4). pylib и раньше не отправлял `world`, если ученик его не указал
  (`pylib/atlantic_school/world/*.py`), так что на плоте ученик не получит `out_of_workspace` из-за подставленного по
  умолчанию `"world"`.
- Соединение держится открытым всегда (`keep_connected`).

Расходится только в одном: п. 3 контракта обещает, что заходы не теряются. Это не выполняется при одновременных заходах,
см. находку 1.

## Находки
| # | Уровень | Задание | Где | Что не так | Как проверить | Предлагаемое задание для исправления |
|---|---|---|---|---|---|---|
| 1 | important | C3, C8 | `app/services/plots.py:76-97` (`assign`, `_ATTEMPTS = 3`), `app/services/plot_assignment.py:43-46` | При одновременных `player.join` новых игроков `assign` во всех сессиях читает один и тот же `taken` и выбирает одну и ту же клетку. За каждый круг выигрывает только одна сессия, через 3 круга остальные получают `IntegrityError`. `_run_handler` его логирует, плот не выдаётся, `plot.assign` не уходит, у ученика `no_plot`, пока он не перезайдёт. Это обычная ситуация: по контракту плагин после каждого `auth` (рестарт или переподключение API) шлёт `player.join` за всех, кто онлайн, и они обрабатываются параллельно (`asyncio.create_task` на каждое событие). Так же бывает, когда класс заходит в начале урока. Сам механизм `begin_nested` + `commit` работает правильно (одинаковый `user_id` → повтор → вернётся существующий плот), не хватает только числа попыток. | На Postgres: `uv run python C:\Users\1priv\AppData\Local\Temp\claude\s\760431988159\scratchpad\race.py 10` (создаёт и удаляет БД `mcide_audit_c_race`) → `joins=10 plots=4 plot.assign sent=4` и 6 трейсбеков `duplicate key value violates unique constraint "uq_plots_world"` | **sonnet**. Файлы: `app/services/plot_assignment.py`, `tests/test_plot_assignment.py`. В `PlotAssignment` завести `asyncio.Lock` и выполнять под ним часть с БД (`get_by_nick` + `assign`), а `plot.assign` слать уже после блокировки. API работает в одном процессе (в `Dockerfile`/compose нет `--workers`), поэтому блокировки хватает; в docstring написать, что при нескольких воркерах её нужно заменить на `pg_advisory_xact_lock`. Тест `test_parallel_joins_all_get_plots`: 5 пользователей, `asyncio.gather` из 5 `handle(player.join)` → 5 строк в `plots`, все клетки разные, 5 вызовов `plot.assign`. `_ATTEMPTS` в `PlotService` оставить: он защищает от второго процесса. |
| 2 | nit | C6 | `tests/test_execute.py:89-101` (`test_answers_409_without_a_plot`) | Тест не проверяет, что плот ищется **до** `queue.slot`. Если перенести `plot_of` внутрь `async with queue.slot(...)`, тест всё равно пройдёт: слот освобождается при выходе из блока, `zcard == 0` и следующий запрос проходит. | В `commands_router.py` перенести две строки с `plot_of`/`NoPlotError` внутрь `async with` → `uv run pytest tests/test_execute.py` остаётся зелёным | **haiku**. Файл: `tests/test_execute.py`. Тест `test_no_plot_wins_over_a_full_queue`: заполнить `mcide:queue:7` до `QUEUE_SIZE` (как в соседнем тесте с 429), `plots.plot = None` → 409 `no_plot`, а не 429. |
| 3 | nit | C5 | `pylib/atlantic_school/errors.py:116-119` | Docstring `NotFoundError` перечисляет коды `world_not_found`, `player_not_found`, а `no_plot`, который теперь тоже приходит как `NotFoundError` (`STUDENT_ERRORS`), там не указан. Первую строку видит ученик в подсказках: «The world or the player is not there». | Прочитать docstring | **haiku**. Файл: `pylib/atlantic_school/errors.py`. Добавить `"no_plot"` в `Codes:` и полфразы «or you have no plot yet». |
| 4 | nit | C7 | `app/infrastructure/mc_client.py` (`close`), `main.py` (lifespan) | `close()` не отменяет и не ждёт задачи из `_event_tasks`. Если при остановке API идёт обработчик `player.join`, он продолжит работу после `engine.dispose()` и запишет исключение в лог. | Чтение кода: в `close()` нет обращения к `_event_tasks` | **sonnet**. Файл: `app/infrastructure/mc_client.py`. В `close()` отменить задачи из `_event_tasks` и дождаться их через `asyncio.gather(..., return_exceptions=True)`. |
| 5 | nit | C6 | `tests/test_execute.py:13`, `app/routers/commands_router.py:27` | Импорт `app.services.plots` стоит после `src.exceptions`, порядок импортов нарушен. Строка docstring длиной 123 символа, хотя соседние переносятся около 100. На тесты и OpenAPI не влияет. | `awk 'length>120' app/routers/commands_router.py` | Можно сделать при закрытии группы (opus), отдельное задание не нужно. |
| 6 | nit | — (закрытие группы) | `CLAUDE.md`, «Структура» | Новые части не описаны: `app/db` (модель `plots`), `repositories/` (`plots`), `services/` (`plots`, `plot_assignment`), `McClient` (события и `keep_connected`). | Сравнить «Структуру» с `git diff --stat 23dfefa..HEAD` | **opus**, при закрытии группы C, `CLAUDE.md`. |

Других находок нет. Ослабленных проверок, `skip`, `.only`, `type: ignore` или `any` в коммитах группы нет. Старые тесты
изменены только механически: убран `"world": "world"` (C4), новая подпись `execute`/`request` (C6). Тестов стало больше на
столько, сколько требовали задания: C6 +3, C7 +3, C8 +6, C3 +7.

## Что сделано с находками (оркестратор, 2026-12-07)

- 1 — C9 (`fafe4d7`); скрипт гонки аудитора на Postgres после исправления: `joins=10 plots=10 plot.assign sent=10`.
- 2 — C10 (`f85e34e`). 3 — C11 (`cf1a729`). 4 — C12 (`8075ffc`).
- 5 — порядок импортов в `tests/test_execute.py` и перенос docstring ручки `/api/execute` — оркестратор (+ `npm run gen`).
- 6 — `CLAUDE.md`, «Структура» — оркестратор.

# Аудит: plots, группа C-fix (15e9caf..b2c1c9e)

Итог: ✅ можно закрывать

Проверены C9 `fafe4d7`, C10 `f85e34e`, C11 `cf1a729`, C12 `8075ffc` и коммит оркестратора `b2c1c9e` (находки 5 и 6), а также
коммиты статусов `b2e0b22`, `3fef4fe`, `89c47ea`. Незакоммиченные `# type: ignore` в `main.py` не входят в группу и не
проверялись.

## Прогон
- `uv run pytest`: прошло 417, упало 0, пропущено 0. До группы было 414, добавлено 3 теста: C9, C10, C12.
- `npm test`: прошло 833, упало 0, пропущено 0
- `cd web && npm run gen`: `git status --short web/src/api` пусто
- `cd web && npm run typecheck`, `npm run lint`, `npm run format:check`, `npm run build`: ок
- `cd web && npm test`: 19 файлов, 859 тестов прошли
- Гонка на Postgres: `uv run python C:\Users\1priv\AppData\Local\Temp\claude\s\760431988159\scratchpad\race.py 10` →
  `joins=10 plots=10 plot.assign sent=10`; с 30 заходами → `joins=30 plots=30 plot.assign sent=30`, ошибок
  `IntegrityError` нет. Временная БД `mcide_audit_c_race` удалена: в `pg_database` её нет.
- Проверка, что новые тесты ловят ошибку. Каждая правка делалась в отдельном worktree, который потом удалён:
  - C9: вместо `asyncio.Lock` подставлен `contextlib.nullcontext()` → `test_parallel_joins_all_get_plots` падает
  - C10: `plot_of` и `NoPlotError` перенесены внутрь `async with queue.slot(...)` → `test_no_plot_wins_over_a_full_queue`
    падает (429 вместо 409)
  - C12: из `close()` убраны `cancel` и `gather` → `test_close_cancels_running_handlers` падает

## Механика
- Каждое задание сделано отдельным коммитом и меняет только файлы из своего поля «Файлы». Сообщения коммитов на английском,
  совпадают с полем «Коммит», в каждом есть `Co-Authored-By:`.
- `b2c1c9e` меняет только то, что нужно для находок 5 и 6: `tests/test_execute.py` (порядок импортов), `commands_router.py`
  (перенос docstring) и после него `npm run gen` (`openapi.json`, `schema.ts`: изменился только текст описания). Ещё в
  коммите `CLAUDE.md`, статус в файле заданий и раздел «Что сделано с находками». Всё, что написано в «Структуре»,
  есть в коде: `get_plot_lookup` в `app/dependencies.py:148`, модели `projects` и `plots`, файлы `repositories/plots.py`,
  `services/plots.py` и `services/plot_assignment.py`.
- В файле заданий у C9–C12 стоит ✅, это совпадает с коммитами.

## Смысл
- **C9.** `asyncio.Lock` — поле экземпляра. Под ним выполняются `get_by_nick` и `PlotService.assign`, а `plot.assign`
  отправляется после выхода из блокировки (`app/services/plot_assignment.py:51-60`). В docstring написано про один процесс
  и `pg_advisory_xact_lock`. `_ATTEMPTS` не тронут. В тесте ники `Pl1`…`Pl5` вместо `P1`…`P5` из задания. Это оправдано:
  `NICK_PATTERN` (`app/auth/tokens.py:20`) требует от 3 символов.
- **C10.** Подготовка теста такая же, как в тесте на 429. Проверяются 409, `no_plot` и пустой `plugin.calls`. Как показала
  проверка выше, тест ловит перенос поиска плота внутрь слота, то есть закрывает находку 2.
- **C11.** Первая строка docstring перенесена, но `parse_docstring` (`app/assets/mc_api.py:114-120`) склеивает весь первый
  абзац, так что подсказка выходит целой. `Codes:` дополнен. Тексты ru и pt-br в `mc-docs.js` и `mc-docs.ts` совпадают с
  заданием символ в символ.
- **C12.** Тест ждёт `CancelledError` в обработчике, а без исправления падает (см. выше). Порядок остановки в `main.py`
  (HEAD) правильный: `reconnect.cancel()`, затем `plugin.close()`, затем `engine.dispose()`.
- `skip`, `.only`, ослабленных `assert`, `type: ignore` и `any` в коммитах группы нет, снапшоты не менялись.

## Находки
| # | Уровень | Задание | Где | Что не так | Как проверить | Предлагаемое задание для исправления |
|---|---|---|---|---|---|---|
| 7 | nit | C12 | `app/infrastructure/mc_client.py:90-100` | `close()` отменяет задачи из `_event_tasks`, пока соединение и `_read` ещё работают, и только после `gather` закрывает `ws` и ждёт `reader`. Если в этом промежутке от плагина придёт событие, `_on_event` создаст новую задачу, её никто не отменит, и она может пережить `engine.dispose()`. Окно узкое: только во время остановки API. Не подтверждено сценарием, только чтением кода. | Прочитать `close()`: список `tasks` берётся до `await ws.close()` / `await reader`, а `_read` → `_dispatch` → `_on_event` в это время ещё может добавлять задачи | **sonnet**, `app/infrastructure/mc_client.py`: в `close()` сначала закрыть `ws` и дождаться `reader` (под `_connect_lock`), а уже потом отменить и дождаться `_event_tasks`. Тест `test_close_cancels_running_handlers` должен остаться зелёным. Можно отложить до группы Z. |
| 8 | nit | C9 | `tests/test_plot_assignment.py:78-89` | Без блокировки тест падает не из-за одинаковых клеток, а из-за ошибки SQLite с одним соединением (`StaticPool`): `no such savepoint: sa_savepoint_1`. Тест ловит отсутствие сериализации, но саму гонку за клетку на SQLite не воспроизводит: это сделал только скрипт на Postgres. Ещё тест не проверяет, что все 5 вызовов — именно `plot.assign`, хотя задание об этом просит. | Заменить `asyncio.Lock()` на `contextlib.nullcontext()` → `uv run pytest tests/test_plot_assignment.py -k parallel` → `OperationalError: no such savepoint` | Отдельное задание не нужно. При желании **haiku**, `tests/test_plot_assignment.py`: добавить `assert {c[0] for c in plugin.calls} == {"plot.assign"}`. |

Находки 1–6 закрыты. Новых important нет.
