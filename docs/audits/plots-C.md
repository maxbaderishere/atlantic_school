# Аудит: plots, группа C (bdbbed0..57fb661)

Итог: ❌ есть important

Задания группы: C1 7eb7eb0, C2 359ab91, C3 d7e5771, C4 02a1901, C5 f471169, C6 e33c42e, C7 31a9e59, C8 9b75c9b.
Коммиты группы B (до 5f857e7) не проверялись повторно. 108e319 («Colour the Lists category») — другая тема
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
| 6 | nit | — (закрытие группы) | `CLAUDE.md`, «Структура» | Новые части не описаны: `app/db` (модель `plots`), `repositories/` (`plots`), `services/` (`plots`, `plot_assignment`), `McClient` (события и `keep_connected`). | Сравнить «Структуру» с `git diff --stat bdbbed0..HEAD` | **opus**, при закрытии группы C, `CLAUDE.md`. |

Других находок нет. Ослабленных проверок, `skip`, `.only`, `type: ignore` или `any` в коммитах группы нет. Старые тесты
изменены только механически: убран `"world": "world"` (C4), новая подпись `execute`/`request` (C6). Тестов стало больше на
столько, сколько требовали задания: C6 +3, C7 +3, C8 +6, C3 +7.

## Что сделано с находками (оркестратор, 2026-12-07)

- 1 — C9 (`d367c2e`); скрипт гонки аудитора на Postgres после исправления: `joins=10 plots=10 plot.assign sent=10`.
- 2 — C10 (`03b688f`). 3 — C11 (`906014d`). 4 — C12 (`9d716dd`).
- 5 — порядок импортов в `tests/test_execute.py` и перенос docstring ручки `/api/execute` — оркестратор (+ `npm run gen`).
- 6 — `CLAUDE.md`, «Структура» — оркестратор.
