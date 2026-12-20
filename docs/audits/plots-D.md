# Аудит: plots, группа D (10893f3..2056637)

Итог: ✅ можно закрывать (important нет; D11, ручная проверка в игре, ещё впереди)

Код группы проверен по `b50ff09`; `2056637` (решения по группе G) меняет только `docs/PLAN_plots_tasks.md`.
Чужие незакоммиченные правки (`app/db/session.py` — перенос импорта, `pylib/atlantic_school/world/entities.py` — `# noqa: UP037`)
на прогон не влияют: в них нет изменений поведения.

## Прогон
- `cd plugin && ./gradlew build --rerun-tasks` — BUILD SUCCESSFUL; api 6, core 23, mcide 215, classroom 53 тестов: все прошли, 0 упало, 0 пропущено (`PLUGIN_TOKEN` не задан, тесты с `Assumptions` в `InspectorTest` выполнились)
- `uv run pytest -q` — 418 прошло, 0 упало, 0 пропущено
- `npm test` — 833 прошло, 0 упало, 0 пропущено
- `web/` не менялся, `npm run gen` не нужен (API в группе не менялся; см. находку 1 про `3f1baf0`)
- `grep -rn "forOwner\|dev.codingschool.core" plugin/mcide` — пусто; `grep -n "Когда появятся плоты\|С плотами это будут" plugin/README.md` — пусто; `new Request(` — один, в `Request.parse`

## Механика
- Каждое задание D1–D10 и D5a — свой коммит, в каждом только файлы из «Файлов» задания; сообщения на английском,
  `Co-Authored-By:` есть у всех (Sonnet — D1, D2, D5, D5a, D6, D10; Haiku — D3, D4, D7, D8, D9). Статусы в
  файле заданий совпадают с коммитами: D1–D10, D5a — ✅, D11 — без статуса, заголовок группы D — без ✅ (верно).
- Число тестов: Java +25 (D1 3, D2 6, D3 1, D4 1, D5 4, D5a 1, D6 3, D7–D9 по 1), pytest +1 (D6) — как в заданиях.
  Старые тесты изменены только механически (`forOwner` → `forPlot`, новый аргумент конструктора `RequestHandler`).

## Контракт (на что просили обратить внимание)
- **Поле `plot`.** API (`McClient._call`, `app/infrastructure/mc_client.py:146-147`) кладёт `{"world","gx","gz"}`
  из `Plot.as_args()`; плагин читает тот же объект (`Request.java:96-123`), плохой `plot` — `Malformed` с `id`
  запроса → `bad_request` (тест `aBadPlotIsABadRequest`). Рабочая область — `Workspaces.of(plots).forPlot(...)`
  внутри стартера задания (главный поток), спавн — `bad_request`.
- **`player.join` и повтор после `auth`.** `Events.playerJoin` даёт `{"event":"player.join","data":{"uuid","nick"}}` —
  ровно то, что ждёт `PlotAssignment.handle` (`app/services/plot_assignment.py:46-50`). `RequestHandler` зовёт
  `onAuthenticated` после `send(ok)` (тест `greetsTheApiOnlyAfterTheRightToken`), `PlayerJoins.greet` переносит
  обход `getOnlinePlayers()` в главный поток через `runTask` (тест `theApiLearnsWhoIsOnlineAfterAuth`: до тика
  пусто). `onJoin` — в главном потоке; `SocketSession.send` глотает `WebsocketNotConnectedException`, так что
  закрытое соединение событие не роняет.
- **`plot.assign` только от API.** `PlotAssignAction.start` проверяет `Request.API_OWNER` первым делом; API шлёт
  его без `owner` (`plot_assignment.py:60`). Имена аргументов (`owner`, `uuid`, `world`, `gx`, `gz`) совпадают.
  Через `/api/execute` его не послать: `test_the_apis_own_actions_are_no_commands`.
- **FakePlots ⇄ Core.** Числа совпадают: `PlotGrid.STEP = 5 + 1 + 128 + 1 = 135`, `OFFSET = 6`, `PLOT = 128`,
  `isSpawn` — тот же (`plots`, 0, 0). Импортов `dev.codingschool.core` в McIde нет.
- **McIde грузится после Core:** `plugin/mcide/src/main/resources/plugin.yml` — `depend: [Core]`, Core регистрирует
  `Plots` в `onEnable` — `ServicesManager.load(Plots.class)` в `McIdePlugin.onEnable` его увидит.
- Инварианты IDE/фронта группа не трогает.

## Находки
| # | Уровень | Задание | Где | Что не так | Как проверить | Предлагаемое задание для исправления |
|---|---|---|---|---|---|---|
| 1 | nit | — (служебный коммит оркестратора `3f1baf0`) | `app/config.py:10-24`, `main.py:49-50,60`, `app/cli.py:43`, `migrations/env.py:27` | В диапазоне группы D, где «API (`app/`) не меняется», есть коммит без задания: `from_env()` вместо `Settings()` и снятие `pyright: ignore`. Поведение то же (тесты зелёные), но правки нет ни в одном задании и ни в «Решениях». | `git show --stat 3f1baf0` | opus: одной строкой записать коммит в файл заданий (например, в группу Z или примечанием к D), чтобы итоговый аудит не искал его хозяина. Файлы: `docs/PLAN_plots_tasks.md` |
| 2 | nit | D2, D5, D6 | `plugin/mcide/src/main/java/dev/codingschool/mcide/McIdePlugin.java:92-94` (151, 151, 124 символа), `.../protocol/Request.java:111` (123) | Строки длиннее 120; соседний код переносит аргументы (A7 переносила длинные строки). | `git grep -n -E '^.{121,}$' HEAD -- 'plugin/mcide/src/main/*.java'` | haiku: перенести аргументы `new RequestHandler(...)`, `new ApiServer(...)` и `new PlotCell(...)` по строкам. Файлы: `McIdePlugin.java`, `Request.java` |
| 3 | nit | D5 | `McIdePlugin.java:41` | Javadoc класса: «McIde also tells the API who joins the server.» — отдельный абзац без `<p>`, в Javadoc сольётся с предыдущим. | прочитать строки 32-46 | haiku: добавить `<p>` или влить в абзац про сервисы. Файл: `McIdePlugin.java` |
| 4 | nit | D2 | `plugin/mcide/src/test/java/dev/codingschool/mcide/inspect/InspectorTest.java:11-13` | Импорт `dev.codingschool.mcide.testing.FakePlots` вставлен между `workspace.Area` и `workspace.PlayerWorkspaces` (не по алфавиту). | прочитать строки 8-17 | haiku: переставить импорт. Файл: `InspectorTest.java` |
| 5 | nit | D2, D6 | `.../workspace/Workspaces.java:31-39`, `.../actions/plot/PlotAssignAction.java:61` | Клетка в любом мире принимается: `plot` с `"world": "world"` даёт `Area("world", 141, 6, …)`, а `plot.assign` с `"world": "foo"` записывает её в реестр Core. Контракт говорит «мир `plots`», задания проверки мира не требовали (тест `readsCoordinatesThroughTheRequestsPlot` даже использует мир `world`). Шлёт только API с токеном, поэтому не дыра, а укрепление. | прочитать код; `PlotGrid.isSpawn`/`bounds` мир не проверяют | sonnet (по желанию, после решения Максима): в `PlotAssignAction` и `Workspaces.of` отклонять мир, для которого у Core нет сетки (нужен метод в `Plots`, например `isPlotWorld`, или сверка с `cellAt`); тесты. Файлы: `plugin/api/.../Plots.java`, `plugin/core/.../PlotRegistry.java`, `FakePlots.java`, `Workspaces.java`, `PlotAssignAction.java`, тесты |
| 6 | nit | D2 | `plugin/mcide/src/test/java/dev/codingschool/mcide/testing/FakePlots.java:44-49` | `FakePlots.assign` не вытесняет старые связи, как `PlotRegistry.assign` (переназначение клетки/игрока); числа сетки не сверяются с Core никаким тестом — расхождение заметят только руками. Для текущих тестов не важно. | сравнить с `plugin/core/.../PlotRegistry.java:56-75` | haiku (по желанию): комментарий в `FakePlots`, что числа — копия `PlotGrid`, а вытеснения нет. Файл: `FakePlots.java` |
