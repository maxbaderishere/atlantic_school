# Аудит: plots, группа A (9aa73f0..688026f)

Итог: ✅ можно закрывать

## Прогон
- `cd plugin && ./gradlew build` — BUILD SUCCESSFUL; тесты (по `build/test-results`): api 4, mcide 192, classroom 53 — все прошли, 0 упало, 0 пропущено. `@Test` в McIde: 187 → 192 (+5: A1–A5 по одному).
- `uv run pytest` — 395 прошло, 0 упало, 0 пропущено.
- `npm test` — 833 прошло, 0 упало, 0 пропущено (в рабочем дереве чужие незакоммиченные правки `static/js/constructor/blocks/math/builtins.js`; к группе не относятся).
- `web/` и API группа не трогала: `npm run gen` не нужен.

## Объём
- A1 `39e54fe`, A2 `a41530f`, A3 `33ae6d4`, A4 `ab67eb9`, A5 `bb1f740` — по коммиту на задание, в каждом только файлы из «Файлы», сообщения как в плане, `Co-Authored-By:` есть. Статусы ✅ A1–A5 в `docs/PLAN_plots_tasks.md` совпадают с коммитами (служебные `6c14095`, `74dd30a`, `eb05ca9`, `83f2a0b`, `688026f`).
- В диапазоне ещё `463098d` и `9d04142` — задание H2 другого плана (`docs/PLAN_constructor_loops_math_tasks.md`, списки конструктора). К группе A не относятся, здесь не проверялись.
- `grep -rn "new Area(" plugin` — у всех вызовов первым аргументом мир.

## Проверка по пунктам «на что обратить внимание»
- **Решение 3** (`PlayerTeleportAction.java:33-48`): `checkWorld` не вызывается. Мир назначения — мир рабочей области (`Bukkit.getWorld`, если такого нет — `WORLD_NOT_FOUND` с тем же текстом, что в `Call.world()`), без мира у рабочей области — мир игрока. `Heights.check` проверяет по миру назначения, в ответе `world` — `destination.getWorld()`. Javadoc обновлён. Сделано по плану. Теста на перенос из другого мира нет (план его не просил), см. nit 1.
- **Отступление A1, `Area.worldName`**: по-другому было нельзя. У компонента record `world` был бы метод доступа `String world()`, а он конфликтует с `Optional<String> world()` из `Workspace`, и код не скомпилируется. Позиционный конструктор `new Area(world, ...)` остался таким, каким его ждут задания B и D (`PLAN_plots_tasks.md:431`). В тексте A1 (`PLAN_plots_tasks.md:93`) всё ещё написано `record Area(String world, ...)`, см. nit 2.
- **Ещё одно отступление A1, без последствий:** в `ActionsTest` (тест частиц в мире `"recording"`) написано `new Area("recording", 100, 0, 128, 128)`, а механическая замена дала бы `new Area("world", ...)`. Иначе запрос с `"world": "recording"` теперь получал бы `out_of_workspace`. Тест проверяет то же, что и раньше, так что правка верная.

## Смысл
- `Call.world()` / `Call.checkWorld()` (`Call.java:52-85`) написаны по пунктам 4–5 задания. Тексты ошибок те же, что в плане. Для `WholeWorld` поведение прежнее: нет аргумента → `getWorlds().get(0)`, текст `world_not_found` не изменился.
- `checkWorld` в `EntityTeleportAction:25` и `EntityMoveToAction:38` вызывается до `Heights.check`, как требует план.
- Инспектор (`InspectorListener.java:84-85`): `inside` = `contains && (world() пуст || совпадает)`.
- Новые тесты проверяют поведение, а не реализацию. Без A1 тесты A2/A4 упали бы: блок был бы поставлен в `world_nether`, свинья была бы телепортирована. Без правки инспектора тест A5 упал бы: у строки не было бы «(вне твоего плота)». A3 проверяет, что блок оказался в мире плота, а в главный мир ничего не попало. `skip`, `@Disabled` и ослабленных проверок нет. `Assumptions.assumeTrue` в `InspectorTest:180` и `BlockMarksTest:220` были и раньше.
- Протокол (имена действий, аргументы, коды и тексты существующих ошибок) не изменился. API, pylib и фронт группа не трогала.

## Находки
| # | Уровень | Задание | Где | Что не так | Как проверить | Предлагаемое задание для исправления |
|---|---|---|---|---|---|---|
| 1 | nit | A1 | `plugin/mcide/src/test/java/dev/codingschool/mcide/actions/ActionsTest.java` (рядом с `teleportUsesTheWorkspaceCoordinates`) | Решение 3 ничем не закреплено: нет теста, что `player.teleport` с `Area` мира `X` переносит игрока, который стоит в другом мире, в мир `X` и возвращает `world` = `X`. Если по ошибке вернуть `checkWorld` или `player.getWorld()`, все тесты останутся зелёными. | `grep -n "PlayerTeleportAction" plugin/mcide/src/test -r`: все тесты телепорта ставят игрока в мир `"world"` и дают `Area("world", ...)` или `WholeWorld`. | haiku, `ActionsTest.java`: тест `teleportMovesThePlayerIntoTheAreasWorld`: `World nether = server.addSimpleWorld("world_nether")`; Steve в `world` (0, 10, 0); `run(new PlayerTeleportAction(), call("{\"player\": \"Steve\", \"x\": 5, \"y\": 20, \"z\": 6}", new Area("world_nether", 100, 0, 128, 128)))`; ожидать `nether == steve.getWorld()`, `105.0 == x`, `"world_nether"` в `result.get("world")`. |
| 2 | nit | A1 | `docs/PLAN_plots_tasks.md:93` | В тексте задания `record Area(String world, ...)`, а в коде `worldName`, причина в плане не записана. Кто будет читать B и D, может подумать, что `area.world()` возвращает `String`. | `grep -n "worldName" plugin/mcide/src/main/java/dev/codingschool/mcide/workspace/Area.java docs/PLAN_plots_tasks.md` | opus (оркестратор), `docs/PLAN_plots_tasks.md`: дописать в A1, что компонент называется `worldName`, потому что `world()` занят методом `Optional<String>` из `Workspace`. |
| 3 | nit | A1 | `workspace/Workspace.java:15` (117 символов), `actions/player/PlayerTeleportAction.java:20` (116) | Javadoc-строки заметно длиннее соседних (обычно до ~100–108): при правке не перенесли строки. Форматтера в сборке нет, на работу это не влияет. | `awk 'length>110' plugin/mcide/src/main/java/dev/codingschool/mcide/workspace/Workspace.java plugin/mcide/src/main/java/dev/codingschool/mcide/actions/player/PlayerTeleportAction.java` | haiku, эти два файла: перенести строки Javadoc, текст не менять. Можно сделать попутно с ближайшим заданием, которое трогает эти файлы. |

---

# Аудит: plots, группа A-fix (bd917ca..5d5cf46)

Итог: ✅ можно закрывать

## Прогон
- `cd plugin && ./gradlew cleanTest build` — BUILD SUCCESSFUL; по `build/test-results`: api 4, mcide 193, classroom 53, всё прошло, 0 упало, 0 пропущено. В McIde 192 → 193 (+1: A6), `teleportMovesThePlayerIntoTheAreasWorld` есть в `TEST-...ActionsTest.xml`.
- Остальные проверки не запускались, по заданию: группа трогает только плагин и `docs/PLAN_plots_tasks.md`. Незакоммиченные правки в `static/js` и `web/src/core` не из этой группы. На момент аудита `git status` показывал только `.claude/worktrees/`.

## Объём
- A6 `a0e0946`: только `ActionsTest.java`. A7 `dd8bdf1`: только `Workspace.java` и `PlayerTeleportAction.java`. Сообщения совпадают с планом, `Co-Authored-By:` есть.
- Служебные коммиты `7889345` и `5d5cf46` ставят ✅ у A6 и A7 в `docs/PLAN_plots_tasks.md` и совпадают с коммитами заданий.
- Примечание про `worldName` (`PLAN_plots_tasks.md:172-174`) добавлено ещё в базовом `bd917ca`. В нём правильно объяснено, почему компонент называется так (`String world()` конфликтует с `Optional<String> world()`), и что конструктор позиционный. Этим закрыт nit 2 первого аудита. Текст самого A1 (`:93`, `record Area(String world, ...)`) не поправлен, но примечание стоит прямо над группой A-fix, а A1 уже выполнено, так что исполнителей B и D это не собьёт.

## Смысл
- **A6** (`ActionsTest.java:349-362`) сделан по плану: мир `world_nether`, Steve в `world` (0, 10, 0), `Area("world_nether", 100, 0, 128, 128)`. Проверяются мир игрока, `x` = 105.0, `z` = 6.0 и `world` = `"world_nether"` в ответе. Тест проверяет поведение. Если бы `PlayerTeleportAction` снова брал `player.getWorld()`, первая и последняя проверки упали бы: игрок остался бы в `world`. Так закрыт nit 1 первого аудита.
- **A7**: `git diff --word-diff -w bd917ca..HEAD -- plugin/mcide/src/main` показывает, что сдвинулись только `*` в начале строк, текст и код не менялись. `awk 'length>110'` по обоим файлам ничего не выводит. Javadoc-строки не длиннее 100. Единственная строка длиннее 100 — `PlayerTeleportAction.java:38` (102, код `throw new ActionException(...)`), она была и до A7 и в задание не входила. Этим закрыт nit 3.
- `skip`/`@Disabled` и ослабленных проверок нет, снапшоты не трогались.

## Находки
| # | Уровень | Задание | Где | Что не так | Как проверить | Предлагаемое задание для исправления |
|---|---|---|---|---|---|---|
| — | — | — | — | Находок нет. | — | — |
