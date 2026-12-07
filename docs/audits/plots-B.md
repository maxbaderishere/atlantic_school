# Аудит: plots, группа B (b8bafea..e672dcd)

Итог: ✅ можно закрывать

Проверены коммиты группы B: ff95c19 (B1), fc9ee77 (B8), 77e2f9c (B2), 0892646 (B3), 0bc840c (B4), 12c7fad (B5),
8146041 (B6) и служебные коммиты оркестратора (статусы, 69ac814 правка B3, 4aa5d99 уточнение B5,
db4769b итог B7). Коммиты группы C (7eb7eb0, 5f4df55, 359ab91, 78becf6, 28aa8c0, d7e5771, 417857a, 02a1901,
e672dcd) и 108e319 не проверялись.

## Прогон
- `cd plugin && ./gradlew build --rerun-tasks` — BUILD SUCCESSFUL; тесты: api 6, core 23, mcide 193, classroom 53 — все прошли, 0 упало, 0 пропущено
- `unzip -l plugin/build/libs/<jar>`: `core-0.1.0.jar` — 13 записей `dev/codingschool/api/`, 9 `dev/codingschool/core/`; `mc-ide-0.1.0.jar` — 0 `codingschool/api/`, 100 `mcide/libs/websocket`; `classroom-0.1.0.jar` — 0 `codingschool/api/`. Как в «Готово, когда» B1
- `uv run pytest` — 402 прошло, 0 упало, 0 пропущено
- `npm test` — 833 прошло, 0 упало, 0 пропущено
- B8: Modrinth API `GET /v2/version/lmHhJ4ZF` — FAWE 2.16.3, loader `paper`, `game_versions` включает `1.21.4`; `HEAD` по URL из `docker-compose.yml` — 200. Старый `worldedit-bukkit-7.4.2.jar` из `mc/plugins` убран: itzg ведёт `MultiCopyManifest` (`mc/.var-list-manifest.json`, в нём только LuckPerms и FAWE), так что на сервере старый jar тоже удалится сам
- `web/` и API группа B не трогала: `npm run gen`, проверки `web/` не нужны

## Механика и смысл
- Каждое задание — свой коммит, только файлы из «Файлы», сообщения на английском с `Co-Authored-By:`. B1 не понадобился п. 6 (MockBukkit не проверяет `depend`): `InspectorTest`/`BlockMarksTest` не менялись и зелёные.
- B1: `mcide` — `compileOnly` + `testImplementation` на `api`; `depend: [Core]` у McIde, `[Core, McIde]` у Classroom; Core вшивает `api` без relocate. Загрузка на сервере подтверждена в B7 (Core, FAWE, McIde, Classroom включились).
- B2–B4: сигнатуры и проверки по заданию; `PlotGrid`/`PlotRegistry` совпадают с геометрией (STEP 135, OFFSET 6). Логика `assign` даёт одну согласованную запись во всех сценариях теста. Тесты проверяют поведение точными значениями, ничего не подогнано, нет `skip`/`@Disabled`.
- B5: изменение видимости в `PlotGrid`/`PlotRegistry` — только модификаторы (+ явный public-конструктор), `axis` остался `private`, как в уточнении 4aa5d99.
- B6: генератор, сервис `Plots` в `ServicesManager`, мир `plots`, `getDefaultWorldGenerator` — по заданию; главный мир не трогается; тест генератора на `Proxy` без сервера, `AssertionError` на чужие перегрузки `setBlock`.
- Статусы в файле заданий совпадают с коммитами (B1–B6, B8 ✅, B7 🟡 с записанным итогом).

## Находки
| # | Уровень | Задание | Где | Что не так | Как проверить | Предлагаемое задание для исправления |
|---|---|---|---|---|---|---|
| 1 | nit | B1 (пробел в «Файлах» плана) | `CLAUDE.md:72-76` | Раздел «Структура» устарел после B1: `api/ … вшит в jar McIde`, нет строки `core/`, у `classroom/` — `depend McIde` (теперь `Core, McIde`). Агенты читают `CLAUDE.md` первым, и это сбивает: можно решить, что `api` надо вшивать в McIde | `grep -n "вшит в jar McIde\|depend McIde" CLAUDE.md` | haiku, `CLAUDE.md`: у `api/` — «вшит в jar Core»; перед `mcide/` строка `core/  Core: основа мира школы, сетка и реестр плотов (plots/), мир plots (world/), вшивает api; depend у McIde и Classroom`; у `classroom/` — `depend Core, McIde`. Больше ничего не менять |
| 2 | nit | B3 | `plugin/core/src/main/java/dev/codingschool/core/plots/PlotGrid.java:11` | Строка Javadoc длиной 111 символов, больше порога 110 из A7 | `awk 'length>110' plugin/core/src/main/java/dev/codingschool/core/plots/PlotGrid.java` | haiku, тот же файл: перенести строку 11, текст не менять (можно вместе с другими правками Core) |
| 3 | nit | B5 | `plugin/core/src/main/java/dev/codingschool/core/world/PlotTerrain.java:11` | Задание просило `final class PlotTerrain`, сделан `public final class`. `PlotChunkGenerator` лежит в том же пакете, так что `public` не нужен и расширяет поверхность Core. Не мешает работе | `grep -n "class PlotTerrain" plugin/core/src/main/java/dev/codingschool/core/world/PlotTerrain.java` | не обязательно; если чинить — haiku, тот же файл и `blockAt` без `public`. Решить в группе F (сброс, `default.schem`), где он может понадобиться другому пакету |

## Что сделано с находками (оркестратор, 2026-12-07)

- 1 — `CLAUDE.md` («Структура»: `api` в jar Core, строка `core/`, `depend Core, McIde` у Classroom) — исправлено оркестратором (его работа по группе Z).
- 2 — строка Javadoc в `PlotGrid` перенесена оркестратором, текст не менялся.
- 3 — оставлено: решится в группе F (`default.schem`).
