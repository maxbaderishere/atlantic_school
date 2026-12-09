# Плоты и плагин Core по заданиям

Общий план — `docs/PLAN_plots.md` (решения Максима П1–П8, сброс через FAWE). R4 — из
`docs/PLAN_mcide_refactor.md`. Одно задание = один коммит. Базовый коммит планирования — `90d14a7`.

## Правила (читать перед каждым заданием)

1. **Только файлы задания.** Трогать можно только пути из поля «Файлы». Нужен ещё файл → остановиться и
   написать в отчёте, какой и зачем. Этот файл заданий исполнитель не меняет (статусы ставит оркестратор).
2. **Плагины.** Classroom и McIde видят Core только через интерфейсы `plugin/api` из `ServicesManager`, не
   через классы Core. McIde не знает о Classroom. Код, комментарии и Javadoc — на английском, в стиле
   соседних файлов (Javadoc у каждого публичного типа, `final` у классов без наследников).
3. **Протокол и тексты ошибок.** Имена действий, аргументы, коды ошибок и тексты `message` существующих
   действий не меняются, кроме мест, которые задание называет. Контракт новой части протокола — в разделе
   «Контракт» ниже; задания, которые его меняют, помечены **⚠ контракт**.
4. **Новый код ошибки** — по «Соглашениям» `CLAUDE.md`: `ErrorCode` в `app/schemas/errors.py` (тест
   `tests/test_error_codes.py`), код плагина — ещё `ErrorCode.java`, `_CLIENT_ERROR_STATUS`, `STUDENT_ERRORS`.
5. **API.** Правка схем или ручек → `cd web && npm run gen` и закоммитить `web/src/api/openapi.json` и
   `web/src/api/schema.ts` в том же коммите. Тесты подменяют зависимости через `app.dependency_overrides`
   (`tests/conftest.py`).
6. **Старый фронт ↔ новый.** Правка `static/js/...`, у которой есть пара в `web/src/core/...`, делается в
   обоих файлах в одном коммите, тексты символ в символ.
7. **Тесты.** Число тестов не уменьшается. Старые тесты меняются только механически (новый аргумент
   конструктора, новая подпись), проверки не ослабляются.
8. **Проверка перед коммитом** — по частям, которые менялись (`docs/orchestration.md`, «Проверки»):
   - бэкенд (`app/`, `src/`, `main.py`, `pylib/`, `migrations/`, `tests/*.py`): `uv run pytest`;
   - старый фронт (`static/js/`, `tests/js/`): `npm test`;
   - новый фронт (`web/`): `cd web && npm run typecheck && npm run lint && npm run format:check && npm test && npm run build`;
   - плагины (`plugin/`): `cd plugin && ./gradlew build`.
   Всё зелёное, иначе не коммитить. Не получается без выхода за задание — остановиться, описать в отчёте.
9. **Коммит** — по `docs/orchestration.md` («Коммиты»): `git add` и `git commit -m ... -- <пути>` только с
   путями задания; сообщение на английском, в конце `Co-Authored-By:` модели исполнителя.
10. **Выкатка.** Пока не закрыта группа D, API с заданием C6 на сервер не выкатывать: без плагинной части
    выдачи у всех учеников будет `no_plot`. Тема выкатывается целиком после ручной проверки D.

## Контракт (протокол API ⇄ McIde)

Утверждает Максим вместе с этим файлом; C1 записывает его в `plugin/README.md`.

1. **Плот в запросе.** У запроса появляется необязательное поле верхнего уровня `plot`:
   ```json
   {"id": 5, "action": "world.place", "args": {...}, "owner": "<public_id>", "player": "Steve",
    "plot": {"world": "plots", "gx": 1, "gz": 0}}
   ```
   API кладёт его в **каждый** запрос `/api/execute`. Рабочая область запроса — `Area` этого плота
   (мир `plots`, 128×128, начало в `(135·gx + 6, 135·gz + 6)`). Запрос без `plot` (запросы самого API,
   тесты) работает во всём мире, как сейчас. Плохой `plot` — `bad_request`.
2. **Аргумент `world`.** По умолчанию его нет (в API `None`, в запросе не передаётся): действие работает в
   мире рабочей области (у плота — `plots`), без плота — в главном мире. Другой мир у плота —
   `out_of_workspace` (R4).
3. **Событие `player.join`** (плагин → API, без `id`):
   ```json
   {"event": "player.join", "data": {"uuid": "<UUID игрока>", "nick": "Steve"}}
   ```
   Плагин шлёт его всем авторизованным соединениям API при заходе игрока, а сразу после успешного `auth` —
   по одному на каждого игрока онлайн (заходы, пока API не было на связи, не теряются).
4. **Действие `plot.assign`** (API → плагин), запрос без `owner` (очередь `api`):
   ```json
   {"id": 7, "action": "plot.assign", "args": {"owner": "<public_id>", "uuid": "<UUID игрока>", "world": "plots", "gx": 1, "gz": 0}}
   ```
   Ответ — `{}`. Плагин запоминает плот в реестре Core (по `owner` и по `uuid`); повтор с теми же
   данными ничего не меняет. Запись аудита `plot.assign`.
5. **Ошибка `no_plot`** — код API (`ApiErrorCode`), HTTP 409: у пользователя нет плота, команда не уходит в
   плагин. Ученик получает `mc.errors.NotFoundError` с текстом «зайди на сервер, чтобы получить плот».
6. **`plot.reset`** — в группе F.

## Решения по вопросам (Максим, 2026-12-06)

1. **Бордюр** (B5): над травой — дорога `stone` на y = 64, бордюр `stone` на 64 и нижняя
   `smooth_stone_slab` на 65.
2. **Перенос на плот** (D): ~~только когда плот выдан~~ **Изменено (Максим, 2026-12-07): автоматически не переносить совсем.** На плот игрок попадёт командами `/plot` (группа G: `/plot home`, `/plot tp <игрок>`, `/plot claim`, `/plot union`…).
3. **`mc.teleport`** (A1): переносит игрока в мир его рабочей области (на плот), где бы он ни стоял,
   например в лобби. Отказа `out_of_workspace` за «чужой мир игрока» у телепорта игрока нет.
4. **Лобби** (E): руками в лобби не строят, но это Максим делает сам через роли и права (LuckPerms);
   `/build` и Classroom для лобби не трогаем. `BuildArea` в E касается только мира `plots`.
5. **`no_plot`** у ученика — `NotFoundError` с объяснением (как в C5), отдельного класса нет.
6. **Группа K** (Максим, 2026-12-07): высота 65 — в `PlotBounds.floorY` от Core; значения блоков конструктора — как
   предложил planner (на траве `0`, трава `−1`, звук/частицы/выброс `1`, игрок и существа `0`, `spawn-entity` `0`);
   числа −129..254 в объяснении `out_of_world` конструктора остаются; миграции старых проектов нет.
7. **Незер и Энд** (Максим, 2026-12-07): убрать с сервера совсем, чтобы ученики не отвлекались на порталы.
   Пример `world.place.nether` удаляется в K13; отключение измерений на сервере — в группе Z.

Контракт (раздел выше) утверждён вместе с файлом.

---

## ✅ Группа A. R4: рабочая область отвечает за мир (McIde)

Меняет поведение только `Area`, её пока никому не выдают. Для `WholeWorld` всё как было.

### ✅ A1. `Workspace.world()`, `Area` с миром, `Call.world()` и `Call.checkWorld()`
- **Исполнитель:** sonnet
- **Зависит от:** —
- **Файлы:** `plugin/mcide/src/main/java/dev/codingschool/mcide/workspace/Workspace.java`, `.../workspace/WholeWorld.java`, `.../workspace/Area.java`, `.../actions/Call.java`, `.../actions/player/PlayerTeleportAction.java`, `.../actions/world/entities/EntityTeleportAction.java`, `.../actions/world/entities/EntityMoveToAction.java`, `plugin/mcide/src/test/java/dev/codingschool/mcide/workspace/WorkspaceTest.java`, `plugin/mcide/src/test/java/dev/codingschool/mcide/actions/ActionsTest.java`, `plugin/mcide/src/test/java/dev/codingschool/mcide/inspect/InspectorTest.java`, `plugin/mcide/src/test/java/dev/codingschool/mcide/server/RequestHandlerTest.java` (все `.../` = `plugin/mcide/src/main/java/dev/codingschool/mcide/`)
- **Сделать:**
  1. `Workspace`: метод `Optional<String> world()` — имя мира рабочей области; пусто — «любой мир». Javadoc интерфейса: рабочая область — прямоугольник в x/z **одного мира** (или весь мир). Без Bukkit, как сейчас.
  2. `WholeWorld.world()` → `Optional.empty()`.
  3. `Area` → `record Area(String world, int originX, int originZ, int sizeX, int sizeZ)`; в компактном конструкторе `world` не `null` и не пустой (`IllegalArgumentException("area world must be named")`). `world()` → `Optional.of(world)`. Javadoc: убрать формулу «`gx * s`» (сетка плотов теперь в Core), описать поле `world`.
  4. `Call.world()`:
     - `requested = args.optString("world")`;
     - если `workspace.world()` есть: `requested` есть и не равен ему → `ActionException(OUT_OF_WORKSPACE, "World '" + requested + "' is outside your area")`; иначе имя = мир рабочей области;
     - если `workspace.world()` пуст — как сейчас (нет аргумента → `Bukkit.getWorlds().get(0)`);
     - `Bukkit.getWorld(имя) == null` → `WORLD_NOT_FOUND` с прежним текстом.
     Javadoc метода обновить.
  5. `Call.checkWorld(World world) throws ActionException`: если `workspace.world()` есть и не равен `world.getName()` → `OUT_OF_WORKSPACE`, текст `"This is in world '" + world.getName() + "', outside your area"`. Иначе ничего.
  6. Вызвать `call.checkWorld(...)`:
     - `PlayerTeleportAction` — **не** `checkWorld` (решение 3): мир назначения = мир рабочей области, если он есть (`call.workspace().world()` → `Bukkit.getWorld`, нет такого — `WORLD_NOT_FOUND`), иначе, как сейчас, мир игрока. `Heights.check` — по миру назначения. В ответе `world` — мир назначения. Javadoc действия: телепорт переносит на плот из любого мира;
     - `EntityTeleportAction` и `EntityMoveToAction`: `call.checkWorld(entity.getWorld())` сразу после того, как получен `world = entity.getWorld()` (до проверки координат).
  7. Механически в тестах: каждый `new Area(a, b, c, d)` → `new Area("world", a, b, c, d)` (в `ActionsTest` три места, `WorkspaceTest`, `InspectorTest` — `coordinatesAreLocalToThePlayersWorkspace`, `RequestHandlerTest` — одно место в подмене `Workspaces`).
  8. В `WorkspaceTest` новый тест `areaKnowsItsWorldAndTheWholeWorldAnyWorld`: `new Area("plots", 0, 0, 128, 128).world()` = `Optional.of("plots")`; `WholeWorld.INSTANCE.world()` = `Optional.empty()`; `new Area(" ", 0, 0, 1, 1)` бросает `IllegalArgumentException`.
- **Готово, когда:** `./gradlew build` зелёный, тестов McIde на 1 больше, чем до задания. `grep -rn "new Area(" plugin` — у всех первым аргументом мир.
- **Проверка:** `cd plugin && ./gradlew build`
- **Коммит:** `Let the workspace own its world: Area refuses other worlds`

### ✅ A2. Тест: `Area` не пускает `world.place` в другой мир
- **Исполнитель:** haiku
- **Зависит от:** A1
- **Файлы:** `plugin/mcide/src/test/java/dev/codingschool/mcide/actions/ActionsTest.java`
- **Сделать:** один тест в `ActionsTest`, после `placeUsesTheWorkspaceCoordinates`.
  - **Имя:** `placeInAnotherWorldThanTheAreasIsOutOfWorkspace`
  - **Подготовка:** уже есть поля `server` (`ServerMock`) и `world` (мир `"world"`), хелперы `run(...)`, `failure(...)` и `call(json, workspace)` (из `Calls`, статический импорт уже есть). В тесте: `World nether = server.addSimpleWorld("world_nether");` и `Area plot = new Area("world", 256, 128, 128, 128);`.
  - **Действие:** `failure(new PlaceAction(), call("{\"x\": 1, \"y\": 10, \"z\": 2, \"block\": \"stone\", \"world\": \"world_nether\"}", plot))`.
  - **Ожидание:** `assertEquals(ErrorCode.OUT_OF_WORKSPACE, <результат>)`; `assertEquals(Material.AIR, nether.getBlockAt(257, 10, 130).getType())` (блок не поставлен).
- **Готово, когда:** тест есть и проходит; других изменений нет.
- **Проверка:** `cd plugin && ./gradlew :mcide:test --tests "dev.codingschool.mcide.actions.ActionsTest.placeInAnotherWorldThanTheAreasIsOutOfWorkspace"`, затем `./gradlew build`
- **Коммит:** `Test that an area keeps world.place out of other worlds`

### ✅ A3. Тест: без аргумента `world` действие идёт в мир `Area`
- **Исполнитель:** haiku
- **Зависит от:** A1
- **Файлы:** `plugin/mcide/src/test/java/dev/codingschool/mcide/actions/ActionsTest.java`
- **Сделать:** один тест в `ActionsTest`, сразу после теста из A2 (если A2 ещё нет — после `placeUsesTheWorkspaceCoordinates`).
  - **Имя:** `placeWithoutAWorldGoesToTheAreasWorld`
  - **Подготовка:** как в A2: `World nether = server.addSimpleWorld("world_nether");`, `Area plot = new Area("world_nether", 0, 0, 128, 128);`.
  - **Действие:** `run(new PlaceAction(), call("{\"x\": 1, \"y\": 10, \"z\": 2, \"block\": \"stone\"}", plot));`
  - **Ожидание:** `assertEquals(Material.STONE, nether.getBlockAt(1, 10, 2).getType())`; `assertEquals(Material.AIR, world.getBlockAt(1, 10, 2).getType())` (в главный мир не попало).
- **Готово, когда:** тест есть и проходит.
- **Проверка:** `cd plugin && ./gradlew :mcide:test --tests "dev.codingschool.mcide.actions.ActionsTest.placeWithoutAWorldGoesToTheAreasWorld"`, затем `./gradlew build`
- **Коммит:** `Test that an action without a world works in the area's world`

### ✅ A4. Тест: `entity_teleport` существа из чужого мира
- **Исполнитель:** haiku
- **Зависит от:** A1
- **Файлы:** `plugin/mcide/src/test/java/dev/codingschool/mcide/actions/EntityActionsTest.java`
- **Сделать:** один тест после `teleportAboveTheWorldIsOutOfWorld`.
  - **Имя:** `teleportOfAnEntityInAnotherWorldIsOutOfWorkspace`
  - **Подготовка:** в классе уже есть `spawnAs(owner)` (свинья владельца в главном мире `"world"`), `run(...)`, `Calls.call(json, owner, workspace, marker)`. В тесте:
    ```java
    World nether = MockBukkit.getMock().addSimpleWorld("world_nether");
    Entity pig = spawnAs("7");
    pig.teleport(new Location(nether, 0.5, 64, 0.5));
    Call call = Calls.call("{\"uuid\": \"" + pig.getUniqueId() + "\", \"x\": 5, \"y\": 70, \"z\": -3}", "7",
            new Area("world", -64, -64, 128, 128), BlockMarker.NONE);
    ```
    Импорты, которых нет: `dev.codingschool.mcide.workspace.Area` (остальные — `World`, `Location`, `Entity`, `BlockMarker`, `MockBukkit` — проверить и добавить, если нет).
  - **Действие:** `ActionException error = assertThrows(ActionException.class, () -> run(new EntityTeleportAction(), call));`
  - **Ожидание:** `assertEquals(ErrorCode.OUT_OF_WORKSPACE, error.code())`; `assertEquals(nether, pig.getWorld())`; `assertEquals(0.5, pig.getLocation().getX())`.
- **Готово, когда:** тест есть и проходит.
- **Проверка:** `cd plugin && ./gradlew :mcide:test --tests "dev.codingschool.mcide.actions.EntityActionsTest.teleportOfAnEntityInAnotherWorldIsOutOfWorkspace"`, затем `./gradlew build`
- **Коммит:** `Test that an entity in another world than the area cannot be teleported`

### ✅ A5. Инспектор: блок в другом мире — «вне твоего плота»
- **Исполнитель:** sonnet
- **Зависит от:** A1
- **Файлы:** `plugin/mcide/src/main/java/dev/codingschool/mcide/inspect/InspectorListener.java`, `plugin/mcide/src/test/java/dev/codingschool/mcide/inspect/InspectorTest.java`
- **Сделать:**
  1. В `InspectorListener.describe` поле `inside` = `workspace.contains(x, z)` **и** (`workspace.world()` пуст или равен `block.getWorld().getName()`).
  2. Тест в `InspectorTest` после `coordinatesAreLocalToThePlayersWorkspace`, имя `aBlockInAnotherWorldIsOutsideThePlot`: `World nether = server.addSimpleWorld("world_nether")`; `listen(p -> new Area("world", 128, -128, 128, 128))`; блок `nether.getBlockAt(130, 64, -100)` сделать `Material.STONE`; `rightClick(этот блок, EquipmentSlot.HAND)`; ожидание `assertEquals("world_nether: stone  x 2  y 64  z 28  (вне твоего плота)", nextActionBar())`.
- **Готово, когда:** сборка зелёная, тест проходит. В главном мире поведение прежнее (старые тесты инспектора зелёные).
- **Проверка:** `cd plugin && ./gradlew build`
- **Коммит:** `Show blocks of another world as outside the plot in the inspector`

---

## ✅ Группа A-fix. Исправления после аудита A (`docs/audits/plots-A.md`)

Примечание к A1: компонент `record Area` называется `worldName`, а не `world`. Иначе аксессор записи
`String world()` сталкивается с `Optional<String> world()` из `Workspace`. Конструктор позиционный:
`new Area("plots", x, z, sx, sz)`, как в заданиях B и D.

### ✅ A6. Тест: телепорт игрока переносит в мир рабочей области
- **Исполнитель:** haiku
- **Зависит от:** —
- **Файлы:** `plugin/mcide/src/test/java/dev/codingschool/mcide/actions/ActionsTest.java`
- **Сделать:** один тест рядом с другими тестами `PlayerTeleportAction`.
  - **Имя:** `teleportMovesThePlayerIntoTheAreasWorld`
  - **Подготовка:** `World nether = server.addSimpleWorld("world_nether");` Steve стоит в главном мире `world` (как в соседних тестах телепорта); рабочая область `new Area("world_nether", 100, 0, 128, 128)`.
  - **Действие:** `run(new PlayerTeleportAction(), call("{\"player\": \"Steve\", \"x\": 5, \"y\": 20, \"z\": 6}", area))`, результат сохранить.
  - **Ожидание:** мир Steve — `world_nether`; `x` = 105.0, `z` = 6.0 (мировые); в ответе `world` = `"world_nether"`.
- **Проверка:** `cd plugin && ./gradlew :mcide:test --tests "dev.codingschool.mcide.actions.ActionsTest.teleportMovesThePlayerIntoTheAreasWorld"`, затем `./gradlew build`
- **Коммит:** `Test that teleporting moves the player into the area's world`

### ✅ A7. Перенести длинные строки Javadoc
- **Исполнитель:** haiku
- **Зависит от:** A6
- **Файлы:** `plugin/mcide/src/main/java/dev/codingschool/mcide/workspace/Workspace.java`, `plugin/mcide/src/main/java/dev/codingschool/mcide/actions/player/PlayerTeleportAction.java`
- **Сделать:** строки Javadoc длиннее 110 символов (`Workspace.java:15`, `PlayerTeleportAction.java:20`) перенести так, чтобы все были не длиннее 100–108, как соседние. Текст не менять, код не трогать.
- **Готово, когда:** `awk 'length>110' <оба файла>` ничего не выводит.
- **Проверка:** `cd plugin && ./gradlew build`
- **Коммит:** `Wrap long Javadoc lines in Workspace and PlayerTeleportAction`

## ✅ Группа B. Плагин Core: модуль, интерфейсы, сетка, мир `plots`, FAWE

Можно параллельно с A. Внутри группы — по порядку (каждое задание опирается на предыдущее), кроме B8: он не
зависит от остальных.

### ✅ B1. Gradle-модуль `core`, `plugin/api` — в jar Core
- **Исполнитель:** sonnet
- **Зависит от:** —
- **Файлы:** `plugin/settings.gradle.kts`, `plugin/core/build.gradle.kts`, `plugin/core/src/main/java/dev/codingschool/core/CorePlugin.java`, `plugin/core/src/main/resources/plugin.yml`, `plugin/core/src/test/java/dev/codingschool/core/CorePluginTest.java`, `plugin/api/build.gradle.kts`, `plugin/mcide/build.gradle.kts`, `plugin/mcide/src/main/resources/plugin.yml`, `plugin/classroom/build.gradle.kts`, `plugin/classroom/src/main/resources/plugin.yml`, `plugin/README.md`; если понадобится (см. п. 6) — `plugin/mcide/src/test/java/dev/codingschool/mcide/inspect/InspectorTest.java`, `plugin/mcide/src/test/java/dev/codingschool/mcide/marks/BlockMarksTest.java`
- **Сделать:**
  1. `settings.gradle.kts`: `include("api", "core", "mcide", "classroom")`; комментарий — четыре части, Core первым.
  2. `core/build.gradle.kts` — по образцу `mcide/build.gradle.kts`: плагин `com.gradleup.shadow`, `"implementation"(project(":api"))`, `shadowJar` с `archiveBaseName.set("core")`, `archiveClassifier.set("")`, `destinationDirectory` = `rootProject.extra["pluginJars"]`, `jar` выключен, `build` зависит от `shadowJar`. Без relocate (общие классы видят другие плагины). Комментарий в начале: Core — основа мира школы (плоты), вшивает `api`.
  3. `mcide/build.gradle.kts`: `"implementation"(project(":api"))` → `"compileOnly"(project(":api"))` и `"testImplementation"(project(":api"))`; комментарии: `api` теперь приходит из jar Core. `api/build.gradle.kts`, `classroom/build.gradle.kts`: комментарии «McIde packs it» → «Core packs it».
  4. `core/src/main/resources/plugin.yml`: `name: Core`, `version: '${version}'`, `main: dev.codingschool.core.CorePlugin`, `api-version: '1.21'`, `description: The school's world: the plot grid, who has which plot. Carries the shared api of the school's plugins.` `mcide/.../plugin.yml`: `depend: [Core]`. `classroom/.../plugin.yml`: `depend: [Core, McIde]`, в `description` — что общий api в jar Core.
  5. `CorePlugin extends JavaPlugin` (не `final`, Javadoc как у `McIdePlugin`: MockBukkit грузит подклассом), `onEnable` пока пустой с комментарием, что плоты появятся в следующих заданиях. `CorePluginTest`: `MockBukkit.mock()`, `MockBukkit.load(CorePlugin.class)`, `assertTrue(plugin.isEnabled())`, `MockBukkit.unmock()` в `@AfterEach`.
  6. Если `MockBukkit.load(McIdePlugin.class)` (тесты `InspectorTest.thePluginRegistersTheInspectorEvenWithoutAToken`, `BlockMarksTest`) упадёт из-за `depend: [Core]` или из-за классов `api` — добавить в `mcide/build.gradle.kts` `"testImplementation"(project(":core"))` и в этих тестах перед загрузкой McIde `MockBukkit.load(CorePlugin.class)`. Ничего другого в тестах не менять. (Classroom-тесты уже грузят Classroom без McIde, так что MockBukkit `depend`, скорее всего, не проверяет.)
  7. `plugin/README.md`: в таблице частей — строка `core/` (Core: плоты, вшивает `api`), у `api/` — «вшит в jar Core», у `classroom/` — зависит от Core и McIde; в «Сборка и установка» — третий jar `core-<версия>.jar`, без Core не загрузятся McIde и Classroom.
- **Готово, когда:** `./gradlew build` зелёный; в `plugin/build/libs` три jar: `core-0.1.0.jar` (внутри `dev/codingschool/api/...`), `mc-ide-0.1.0.jar` (без `dev/codingschool/api/`, с `dev/codingschool/mcide/libs/websocket/`), `classroom-0.1.0.jar`. Проверить: `unzip -l plugin/build/libs/<jar> | grep codingschool/api | head`.
- **Проверка:** `cd plugin && ./gradlew build` и команды `unzip -l` выше
- **Коммит:** `Add the Core plugin module and move the shared api into its jar`

### ✅ B2. Интерфейсы плотов в `plugin/api`
- **Исполнитель:** sonnet
- **Зависит от:** B1
- **Файлы:** `plugin/api/src/main/java/dev/codingschool/api/plots/PlotCell.java`, `plugin/api/src/main/java/dev/codingschool/api/plots/PlotBounds.java`, `plugin/api/src/main/java/dev/codingschool/api/plots/Plots.java`, `plugin/api/src/test/java/dev/codingschool/api/plots/PlotBoundsTest.java`
- **Сделать:** (без Bukkit, кроме `UUID`/`Optional` из JDK)
  1. `record PlotCell(String world, int gx, int gz)` — клетка сетки плотов в мире; `world` не пустой (`IllegalArgumentException`).
  2. `record PlotBounds(String world, int originX, int originZ, int size)` — квадрат плота в мировых координатах: x от `originX` до `originX + size - 1`, так же z, вся высота мира. Метод `boolean contains(String world, int x, int z)`. `size >= 1`, `world` не пустой.
  3. `interface Plots` (Javadoc: сервис Core в `ServicesManager`; главный поток; геометрия — константы Core, реестр — в памяти, заполняется действием `plot.assign`, источник правды — БД API):
     - `PlotBounds bounds(PlotCell cell)` — квадрат плота клетки;
     - `Optional<PlotCell> cellAt(String world, int x, int z)` — клетка, в чей квадрат 128×128 попадает точка; пусто на бордюре, дороге и в других мирах; клетку спавна `(0, 0)` возвращает (что это не плот, решает `isSpawn`);
     - `boolean isSpawn(PlotCell cell)`;
     - `Optional<PlotCell> ofOwner(String owner)` — плот пользователя API по `public_id`;
     - `Optional<PlotCell> ofPlayer(UUID player)` — плот игрока;
     - `void assign(String owner, UUID player, PlotCell cell)` — запомнить плот; `IllegalArgumentException` для клетки спавна.
  4. `PlotBoundsTest` (JUnit без MockBukkit): `new PlotBounds("plots", 6, 6, 128)` содержит `("plots", 6, 6)` и `("plots", 133, 133)`, не содержит `("plots", 5, 6)`, `("plots", 134, 6)`, `("world", 6, 6)`; `new PlotCell("", 0, 0)` бросает `IllegalArgumentException`.
- **Готово, когда:** сборка зелёная; новых зависимостей нет.
- **Проверка:** `cd plugin && ./gradlew build`
- **Коммит:** `Add the plot interfaces to the shared api`

### ✅ B3. Сетка плотов `PlotGrid`
- **Исполнитель:** sonnet
- **Зависит от:** B2
- **Файлы:** `plugin/core/src/main/java/dev/codingschool/core/plots/PlotGrid.java`, `plugin/core/src/test/java/dev/codingschool/core/plots/PlotGridTest.java`
- **Сделать:** `final class PlotGrid` без Bukkit, только статика (геометрия из `PLAN_plots.md`, «Геометрия»):
  1. Константы: `WORLD = "plots"`, `PLOT = 128`, `BORDER = 1`, `ROAD = 5`, `STEP = ROAD + BORDER + PLOT + BORDER` (= 135), `OFFSET = ROAD + BORDER` (= 6). Javadoc: менять нельзя после выдачи плотов — сдвинутся постройки.
  2. `enum Part { ROAD, BORDER, PLOT }` (вложенный) и `static Part partAt(int x, int z)`: по каждой оси `l = Math.floorMod(c, STEP)`: `l < ROAD` → дорога; `l == ROAD` или `l == STEP - 1` → бордюр; иначе плот. Итог: если по одной из осей дорога → `ROAD`; иначе если по одной из осей бордюр → `BORDER`; иначе `PLOT`.
  3. `static PlotBounds bounds(PlotCell cell)` → `new PlotBounds(cell.world(), STEP * gx + OFFSET, STEP * gz + OFFSET, PLOT)`.
  4. `static Optional<PlotCell> cellAt(String world, int x, int z)`: не `WORLD` → пусто; `partAt != PLOT` → пусто; иначе `new PlotCell(WORLD, Math.floorDiv(x, STEP), Math.floorDiv(z, STEP))`.
  5. `static boolean isSpawn(PlotCell cell)`: мир `WORLD` и `gx == 0 && gz == 0`. `static final int SPAWN_X = OFFSET + PLOT / 2` (= 70), `SPAWN_Z` так же, `SPAWN_Y = 65`.
  6. `PlotGridTest`, точные значения:
     - `STEP == 135`, `OFFSET == 6`, `SPAWN_X == 70`;
     - `bounds(new PlotCell("plots", 0, 0))` = `PlotBounds("plots", 6, 6, 128)`; `(1, -1)` → `(141, -129)`; `(-1, 0)` → `(-129, 6)`;
     - `partAt`: `(0, 70)` ROAD, `(4, 70)` ROAD, `(5, 70)` BORDER, `(6, 70)` PLOT, `(133, 70)` PLOT, `(134, 70)` BORDER, `(135, 70)` ROAD, `(-1, 70)` BORDER, `(-2, 70)` PLOT (плот клетки −1: −129..−2), `(-130, 70)` BORDER, `(-131, 70)` ROAD, `(5, 5)` BORDER, `(5, 0)` ROAD;
     - `cellAt("plots", 6, 6)` = `(0, 0)`; `cellAt("plots", 133, 133)` = `(0, 0)`; `cellAt("plots", 141, -129)` = `(1, -1)`; `cellAt("plots", -129, 6)` = `(-1, 0)`; `cellAt("plots", 134, 6)` пусто; `cellAt("world", 6, 6)` пусто;
     - для каждой клетки `gx, gz ∈ {-2..2}`: углы `bounds` (обе пары) дают `cellAt` = эта клетка — `bounds` и `cellAt` согласованы;
     - `isSpawn((plots, 0, 0))` true, `(1, 0)` false.
- **Готово, когда:** сборка зелёная, тест проходит.
- **Проверка:** `cd plugin && ./gradlew build`
- **Коммит:** `Add the plot grid geometry to Core`

### ✅ B4. Реестр плотов `PlotRegistry implements Plots`
- **Исполнитель:** sonnet
- **Зависит от:** B3
- **Файлы:** `plugin/core/src/main/java/dev/codingschool/core/plots/PlotRegistry.java`, `plugin/core/src/test/java/dev/codingschool/core/plots/PlotRegistryTest.java`
- **Сделать:**
  1. `final class PlotRegistry implements Plots`: `bounds`, `cellAt`, `isSpawn` — через `PlotGrid`. Реестр — четыре `HashMap` (`owner → cell`, `player → cell`, `cell → owner`, `owner → player`), главный поток (как `BlockMarks`).
  2. `assign(owner, player, cell)`: клетка спавна → `IllegalArgumentException`; аргументы не `null`. Сначала забыть прежние записи этого `owner`, этого `player` и прежнего хозяина этой `cell`, потом записать. Так смена ника, другой игрок у того же пользователя и переданная клетка дают одну согласованную запись.
  3. `PlotRegistryTest` (JUnit без MockBukkit), `UUID a = new UUID(0, 1)`, `b = new UUID(0, 2)`, клетки `c1 = ("plots", 1, 0)`, `c2 = ("plots", 1, 1)`:
     - после `assign("u1", a, c1)`: `ofOwner("u1")` = `c1`, `ofPlayer(a)` = `c1`;
     - повтор того же — то же;
     - `assign("u1", b, c1)` (другой игрок): `ofPlayer(a)` пусто, `ofPlayer(b)` = `c1`;
     - `assign("u1", b, c2)`: `ofOwner("u1")` = `c2`, `ofPlayer(b)` = `c2`;
     - `assign("u2", a, c2)` (клетку отдали другому): `ofOwner("u1")` пусто, `ofPlayer(b)` пусто, `ofOwner("u2")` = `c2`;
     - `assign("u3", a, ("plots", 0, 0))` бросает `IllegalArgumentException`;
     - `cellAt("plots", 141, -129)` = `("plots", 1, -1)` (делегирование в `PlotGrid`).
- **Готово, когда:** сборка зелёная.
- **Проверка:** `cd plugin && ./gradlew build`
- **Коммит:** `Add the in-memory plot registry to Core`

### ✅ B5. Земля мира плотов `PlotTerrain`
- **Исполнитель:** sonnet
- **Зависит от:** B3
- **Файлы:** `plugin/core/src/main/java/dev/codingschool/core/world/PlotTerrain.java`, `plugin/core/src/test/java/dev/codingschool/core/world/PlotTerrainTest.java`, `plugin/core/src/main/java/dev/codingschool/core/plots/PlotGrid.java`, `plugin/core/src/main/java/dev/codingschool/core/plots/PlotRegistry.java`
- **Сначала (видимость, B3/B4 сделали классы package-private):** `PlotGrid`, вложенный `Part`, все константы и методы `partAt`, `bounds`, `cellAt`, `isSpawn` — `public` (нужны `core.world` в B5/B6); `PlotRegistry` и его конструктор и `assign` — `public` (`CorePlugin` в B6). Только модификаторы, логику не менять. `axis` остаётся `private`.
- **Сделать:** `final class PlotTerrain`, один метод `static Material blockAt(PlotGrid.Part part, int y)` (`null` — воздух). Слои по П5 (`PLAN_plots.md`), высоты — константы класса:
  - `y == -64` → `BEDROCK`; `-63..-1` → `DEEPSLATE`; `0..60` → `STONE`; `61..63` → `DIRT` — у всех частей одинаково;
  - `y == 64`: `PLOT` → `GRASS_BLOCK`, `ROAD` → `STONE`, `BORDER` → `STONE`;
  - `y == 65`: `BORDER` → `SMOOTH_STONE_SLAB` (нижняя половина — значение по умолчанию у `Material`), иначе воздух;
  - выше и ниже мира (`y < -64`, `y > 65`) → `null`.
  Javadoc: эти блоки — то, что стоит в `default.schem` (группа F); менять только вместе с ней. Блоки дороги и бордюра — по решению 1 в разделе «Решения по вопросам».
  `PlotTerrainTest`: по одной проверке на каждую строку списка, включая `y = -65`, `66` и `320` → `null`. Если `Material` не инициализируется без сервера, обернуть тест в `MockBukkit.mock()`/`unmock()`.
- **Готово, когда:** сборка зелёная.
- **Проверка:** `cd plugin && ./gradlew build`
- **Коммит:** `Describe the plot world's ground layers in Core`

### ✅ B6. Генератор мира и мир `plots`, сервис `Plots`
- **Исполнитель:** sonnet
- **Зависит от:** B4, B5
- **Файлы:** `plugin/core/src/main/java/dev/codingschool/core/world/PlotChunkGenerator.java`, `plugin/core/src/main/java/dev/codingschool/core/CorePlugin.java`, `plugin/core/src/test/java/dev/codingschool/core/world/PlotChunkGeneratorTest.java`, `plugin/core/src/test/java/dev/codingschool/core/CorePluginTest.java`
- **Сделать:**
  1. `PlotChunkGenerator extends ChunkGenerator`: `generateSurface(WorldInfo info, Random random, int chunkX, int chunkZ, ChunkData data)` — для каждой колонки чанка `x = chunkX * 16 + lx`, `z = chunkZ * 16 + lz`, `part = PlotGrid.partAt(x, z)`, для `y` от `info.getMinHeight()` до `66` (не включая) — `PlotTerrain.blockAt(part, y)`, не `null` → `data.setBlock(lx, y, lz, m)`. `shouldGenerateNoise/Surface/Caves/Decorations/Mobs/Structures` → `false`. `getFixedSpawnLocation(World world, Random random)` → `new Location(world, SPAWN_X + 0.5, SPAWN_Y, SPAWN_Z + 0.5)`.
  2. `CorePlugin.onEnable`: `PlotRegistry plots = new PlotRegistry()`, регистрация `Plots.class` в `ServicesManager` (`ServicePriority.Normal`, как `AuditLog` в `McIdePlugin`); мир: `new WorldCreator(PlotGrid.WORLD).generator(new PlotChunkGenerator()).createWorld()`, затем `world.setSpawnLocation(SPAWN_X, SPAWN_Y, SPAWN_Z)`. Переопределить `getDefaultWorldGenerator(String worldName, String id)`: для `PlotGrid.WORLD` — новый `PlotChunkGenerator`, иначе `null`. `onDisable` — снять сервис. Мир `plots` создаётся пустым при первом старте и дальше загружается с диска; главный мир (лобби) не трогается (П8).
  3. `PlotChunkGeneratorTest`: без сервера. `ChunkData` и `WorldInfo` — через `java.lang.reflect.Proxy`: `WorldInfo.getMinHeight()` → `-64`, `getMaxHeight()` → `320`; `ChunkData.setBlock` с четвёртым аргументом `Material` (у метода есть перегрузки — различать по `args[3] instanceof Material`, другие перегрузки — `AssertionError`) записывает в `Map<String, Material>` ключ `"lx,y,lz"`, остальные методы → `null`/`0`. Вызвать `generateSurface(info, new Random(0), 0, 0, data)` (чанк 0,0: x, z от 0 до 15). Ожидание: `(0, 64, 0)` (дорога) = `STONE`; `(5, 65, 10)` (бордюр) = `SMOOTH_STONE_SLAB`; `(10, 64, 10)` (плот) = `GRASS_BLOCK`; `(10, 65, 10)` нет в карте; `(10, -64, 10)` = `BEDROCK`; `(10, 62, 10)` = `DIRT`. Плюс `getFixedSpawnLocation(null, …)` — x `70.5`, y `65.0`, z `70.5`.
  4. `CorePluginTest`: после `MockBukkit.load(CorePlugin.class)` — `server.getServicesManager().load(Plots.class)` не `null`; `server.getWorld("plots")` не `null`. Если MockBukkit не умеет `createWorld(WorldCreator)` — остановиться и описать (не обходить).
- **Готово, когда:** сборка зелёная.
- **Проверка:** `cd plugin && ./gradlew build`
- **Коммит:** `Generate the plots world in Core and offer the Plots service`

### 🟡 B7. Проверка мира плотов в игре
- **Исполнитель:** opus
- **Зависит от:** B6
- **Файлы:** — (только отчёт; найденное — новые задания)
- **Сделать:** собрать (`cd plugin && ./gradlew build`), `docker compose restart mc`. В логе: Core, McIde, Classroom загрузились, ошибок нет; появилась папка мира `mc/plots`. В игре (оп): `/execute in minecraft:plots run tp @s 70 66 70`. Проверить по F3: трава на 64, под ней 3 слоя земли, камень, глубинный сланец, бедрок на −64; бордюр в x = 5 и 134 (плита сверху на 65), дорога x = 0..4 шириной 5; соседний плот начинается с x = 141. Пролететь несколько клеток: генерация без задержек. McIde по-прежнему выполняет код (`mc.place` из IDE в главном мире).
- **Готово, когда:** всё совпало; иначе — задания на исправление.
- **Коммит:** —
- **Итог (2026-12-07, оркестратор):** сервер пересоздан с jar после B6 и FAWE 2.16.3. В логе Core, FAWE,
  McIde, Classroom включились без ошибок, `Preparing start region for dimension minecraft:plots`. Через RCON
  (`execute in minecraft:plots if block …`, чанки x 0..160 подгружены `forceload` и отпущены) все 21 точка
  совпали: в плоту (10, z) трава 64, земля 61–63, камень 0–60, сланец −63…−1, бедрок −64, воздух 65;
  дорога x 0–4 и 135–139 — камень на 64; бордюр x 5, 134, 140 — камень на 64 и нижняя плита на 65;
  плот x 6–133, соседний начинается с x 141. Ждёт взгляда Максима в игре (пролёт по клеткам).

### ✅ B8. FastAsyncWorldEdit вместо WorldEdit на сервере
- **Исполнитель:** sonnet
- **Зависит от:** —
- **Файлы:** `docker-compose.yml`, `README.md`, `CLAUDE.md`, `docs/PLAN.md`
- **Сделать:** решение Максима 2026-12-06 (сброс плота через FAWE, `PLAN_plots.md`, «Сброс»).
  1. В `docker-compose.yml` (сервис `mc`, `PLUGINS`) строку `worldedit-bukkit-7.4.2.jar` заменить на jar FastAsyncWorldEdit для Paper 1.21.4. Версию и прямой URL найти самому (Modrinth / Hangar / GitHub releases FAWE); в ответе задания назвать версию, URL и где написано, что она поддерживает 1.21.4. Комментарий над строкой: FAWE нужен Core для быстрого сброса плота.
  2. `README.md` — где перечислены плагины сервера (WorldEdit), `CLAUDE.md` — строка «Инфраструктура» (`LuckPerms, WorldEdit` → `LuckPerms, FastAsyncWorldEdit`), `docs/PLAN.md` — найти упоминания WorldEdit (`grep -n WorldEdit docs/PLAN.md README.md CLAUDE.md`) и поправить только их. Больше в этих файлах ничего не менять.
  3. Наш код WorldEdit не использует (`grep -rn worldedit plugin app` пусто) — проверить и написать в отчёте.
- **Готово, когда:** `docker compose config` без ошибок; `grep -rni "worldedit-bukkit" docker-compose.yml` пусто.
- **Проверка:** `docker compose config >/dev/null && echo ok`
- **Коммит:** `Replace WorldEdit with FastAsyncWorldEdit on the server`

---

## ✅ Группа C. Выдача плота: API

Задания C2–C8 — бэкенд. C1 — запись контракта. C4 не зависит от C2/C3 и может идти параллельно с ними.

### ✅ C1. Контракт протокола в `plugin/README.md` ⚠ контракт
- **Исполнитель:** opus
- **Зависит от:** — (после «ок» Максима на этот файл)
- **Файлы:** `plugin/README.md`, `docs/PLAN_plots.md`
- **Сделать:** раздел «Контракт» этого файла — в `plugin/README.md`, «Протокол»: поле `plot`, события плагина (`player.join`, повтор после `auth`), действие `plot.assign` (запрос без `owner`), `world` по умолчанию — мир рабочей области. В `PLAN_plots.md`, «Выдача плота при заходе» — ссылка на раздел README. Если Максим поменял что-то в контракте — сначала поправить раздел «Контракт» здесь (отдельный коммит статусов оркестратора), потом README.
- **Готово, когда:** README и раздел «Контракт» совпадают.
- **Проверка:** —
- **Коммит:** `Document the plot fields, player.join and plot.assign in the plugin protocol`

### ✅ C2. Таблица `plots` и миграция
- **Исполнитель:** sonnet
- **Зависит от:** —
- **Файлы:** `app/db/models.py`, `migrations/versions/2026_12_07_1200-<rev>_plots.py`, `tests/test_init_db.py` (механически: `"plots"` в ожидаемый набор таблиц)
- **Сделать:**
  1. `PlotModel` (`__tablename__ = "plots"`), Docstring с `Attributes:` по образцу `ProjectModel`: `id` PK; `user_id` — `ForeignKey("users.id", ondelete="CASCADE")`, `unique=True`; `world` — `String(32)`; `gx`, `gz` — `int`; `created_at` — как у других. `__table_args__ = (UniqueConstraint("world", "gx", "gz"),)`. Мировые координаты не хранятся: их считает Core из клетки (`PLAN_plots.md`, П2).
  2. Миграция: `DATABASE_URL=sqlite+aiosqlite:///plots_tmp.db uv run alembic upgrade head && DATABASE_URL=sqlite+aiosqlite:///plots_tmp.db uv run alembic revision --autogenerate -m "plots"`, переименовать файл по образцу соседних (`2026_12_07_1200-<rev>_plots.py`), `down_revision = '3f8a1d2c9e47'`, проверить `upgrade`/`downgrade` глазами (`batch_alter_table` не нужен для новой таблицы), `plots_tmp.db` удалить и не коммитить.
- **Готово, когда:** `uv run pytest tests/test_migrations.py` зелёный (`test_upgrade_matches_the_models`, `test_downgrade_removes_everything`), весь `uv run pytest` зелёный.
- **Проверка:** `uv run pytest`
- **Коммит:** `Add the plots table`

### ✅ C3. Выдача клетки: спираль, репозиторий, `PlotService`
- **Исполнитель:** sonnet
- **Зависит от:** C2
- **Файлы:** `app/repositories/plots.py`, `app/repositories/users.py`, `app/services/plots.py`, `tests/test_plots.py`
- **Сделать:**
  1. `app/services/plots.py`:
     - `PLOTS_WORLD = "plots"` (Docstring: имя мира Core, `PlotGrid.WORLD`);
     - `@dataclass(frozen=True, slots=True) class Plot: world: str; gx: int; gz: int` и метод `as_args() -> dict[str, Any]` → `{"world": ..., "gx": ..., "gz": ...}` (так плот уходит плагину);
     - `def spiral() -> Iterator[tuple[int, int]]` — бесконечная квадратная спираль от `(0, 0)` **без** самой `(0, 0)` (спавн): шаги вправо 1, «вверх» (+gz) 1, влево 2, вниз 2, вправо 3, вверх 3, … Первые 12: `(1,0) (1,1) (0,1) (-1,1) (-1,0) (-1,-1) (0,-1) (1,-1) (2,-1) (2,0) (2,1) (2,2)`;
     - `class PlotService(session)`: `async plot_of(user_id: int) -> Plot | None`; `async assign(user_id: int) -> Plot` — есть плот → он; иначе первая клетка `spiral()`, не занятая в мире `PLOTS_WORLD`, добавить и `flush`. Гонка двух заходов: `IntegrityError` на уникальности клетки → `rollback` вложенной транзакции (`session.begin_nested()`) и следующая попытка, до 3 раз. `assign` коммитит сам после успешной записи, как `ProjectService`/`UserService` (репозиторий только `flush`).
  2. `app/repositories/plots.py` — `PlotRepository(session)`: `get_by_user(user_id) -> PlotModel | None`, `taken(world) -> set[tuple[int, int]]`, `add(user_id, world, gx, gz) -> PlotModel` (по образцу `UserRepository.add`).
  3. `UserRepository.get_by_nick(nick: str) -> UserModel | None` — без учёта регистра (как `nick_taken`).
  4. `tests/test_plots.py` (фикстура `session` из `conftest.py`, пользователи — `UserService(session).create_user("maks", "secret1", "Steve")` и т. п.):
     - первые 12 клеток `spiral()` — список выше; среди первых 1000 нет `(0, 0)` и повторов;
     - первый пользователь получает `Plot("plots", 1, 0)`, второй — `(1, 1)`;
     - повторный `assign` того же пользователя — тот же плот, в таблице одна строка;
     - занятая вручную `(1, 0)` (через `PlotRepository.add` для другого пользователя) пропускается: новый получает `(1, 1)`;
     - `plot_of` пользователя без плота — `None`;
     - `get_by_nick("STEVE")` находит `Steve`, `get_by_nick("nobody")` — `None`.
- **Готово, когда:** `uv run pytest` зелёный.
- **Проверка:** `uv run pytest`
- **Коммит:** `Assign plots along a spiral around the spawn cell`

### ✅ C4. Аргумент `world` по умолчанию не передаётся ⚠ контракт
- **Исполнитель:** sonnet
- **Зависит от:** — (вместе с A1 на сервере: до A1 плагин без `world` и так берёт главный мир)
- **Файлы:** `app/schemas/args/world/base.py`, `tests/test_execute.py`, `web/src/api/openapi.json`, `web/src/api/schema.ts`
- **Сделать:**
  1. `BaseWorldArg.world: str | None = None`; Docstring: «World name, for example ``world_nether``; the world of the caller's workspace (their plot) if None». Других правил не добавлять.
  2. В `tests/test_execute.py` механически убрать `"world": "world"` из ожиданий `plugin.calls` (`test_runs_a_world_command_for_the_caller`, `test_place_many_sends_the_list_as_it_is`) и комментарий «world has a default». Другие тесты, которые упадут, — то же самое, только ожидания `"world": "world"` в запросе к плагину.
  3. `cd web && npm run gen`.
- **Готово, когда:** `uv run pytest` и проверки `web/` зелёные; в `schema.ts` у `world` нет `default: "world"`.
- **Проверка:** `uv run pytest`; `cd web && npm run gen && npm run typecheck && npm run lint && npm run format:check && npm test && npm run build`
- **Коммит:** `Leave the world argument out by default: the workspace picks the world`

### ✅ C5. Код ошибки `no_plot`
- **Исполнитель:** sonnet
- **Зависит от:** —
- **Файлы:** `src/exceptions.py`, `app/schemas/errors.py`, `app/exception_handlers.py`, `pylib/atlantic_school/_errors.py`, `static/js/constructor/errors.js`, `web/src/core/constructor/errors.ts`, `web/src/api/openapi.json`, `web/src/api/schema.ts`
- **Сделать:**
  1. `src/exceptions.py`: `class NoPlotError(AppError)` с `code = "no_plot"`, Docstring: у пользователя ещё нет плота — он получит его при первом заходе на сервер; ответ 409.
  2. `ApiErrorCode` += `"no_plot"`.
  3. `exception_handlers.py`: обработчик `_no_plot` → `_error(409, exc.detail, {"code": exc.code})`, зарегистрировать до `AppError`.
  4. `STUDENT_ERRORS["no_plot"] = NotFoundError` (новых классов в `mc.errors` нет).
  5. Объяснение в конструкторе — запись `id: "no_plot"`, `when: byCode("no_plot")` рядом с `unavailable` в **обоих** файлах (`errors.js` и `errors.ts`), тексты символ в символ:
     - ru: `У тебя ещё нет своего плота. Зайди на сервер Minecraft — плот появится, и программа заработает.`
     - pt-br: `Você ainda não tem um terreno. Entre no servidor de Minecraft — o terreno aparece e o programa vai funcionar.`
  6. `cd web && npm run gen` (новый код в `ErrorCode` нужен `errors.ts`).
- **Готово, когда:** `uv run pytest` (`tests/test_error_codes.py`), `npm test` и проверки `web/` зелёные.
- **Проверка:** `uv run pytest`; `npm test`; `cd web && npm run gen && npm run typecheck && npm run lint && npm run format:check && npm test && npm run build`
- **Коммит:** `Add the no_plot error for users who have not joined the server yet`

### ✅ C6. Плот в каждом запросе `/api/execute` ⚠ контракт
- **Исполнитель:** sonnet
- **Зависит от:** C3, C5
- **Файлы:** `app/services/protocols.py`, `app/services/dispatcher.py`, `app/services/plugin_service.py`, `app/services/player.py`, `app/services/world/__init__.py`, `app/services/world/blocks.py`, `app/services/world/effects.py`, `app/services/world/entities.py`, `app/infrastructure/mc_client.py`, `app/routers/commands_router.py`, `app/dependencies.py`, `tests/conftest.py`, `tests/test_execute.py`, `tests/test_world_service.py`, `tests/test_mc_client.py`
- **Сделать:** (контракт, п. 1 и 5)
  1. `protocols.py`: `Mc.request(..., plot: dict[str, Any] | None = None)` с описанием в `Args:`; `CommandService.execute(cmd, caller, plot: Plot)`; новый `class PlotLookup(Protocol)`: `async def plot_of(self, user_id: int) -> Plot | None`.
  2. `McClient.request` и `_call`: параметр `plot`, в сообщение `message["plot"] = plot`, если не `None` (как `owner`).
  3. `dispatcher.dispatch(cmd, caller, plot)`, все `execute(cmd, caller, plot)` сервисов, `PluginService._run(cmd, caller, plot, **extra)` → `request(..., plot=plot.as_args())`. Docstring-и — с новым аргументом.
  4. `dependencies.py`: `get_plot_lookup(session: DbDep) -> PlotLookup` (возвращает `PlotService(session)`), `PlotLookupDep`.
  5. `commands_router.execute`: параметр `plots: PlotLookupDep`; **до** `queue.slot` — `plot = await plots.plot_of(int(user.id))`, `None` → `raise NoPlotError("You have no plot yet: join the Minecraft server to get one")`; дальше `dispatcher.dispatch(cmd, user, plot)`. Docstring ручки: про 409 `no_plot`.
  6. `conftest.py`: `class FakePlots` (`plot: Plot | None = Plot("plots", 1, 0)`, `asked: list[int]`, `async plot_of`), фикстура `plots`, в `app` — `dependency_overrides[get_plot_lookup] = lambda: plots`. `FakePlugin`: параметр `plot`, список `self.plots` (как `players`). Существующие проверки не менять.
  7. Новые тесты в `test_execute.py`: `test_sends_the_callers_plot` — после `PLACE` `plugin.plots == [{"world": "plots", "gx": 1, "gz": 0}]`, `plots.asked == [7]`; `test_answers_409_without_a_plot` — `plots.plot = None` → 409, `data.code == "no_plot"`, `plugin.calls == []`, место в очереди не занято (следующий запрос с плотом проходит). `test_world_service.py` — механически передать `Plot("plots", 1, 0)` в `execute`, `FakePlugin.request` с `plot`. `test_mc_client.py` — тест `test_sends_the_plot`: `request(..., plot={"world": "plots", "gx": 1, "gz": 0})` → `data["echo"]["plot"]` равен ему; в `test_leaves_the_owner_out_when_there_is_none` — ещё `"plot" not in echo`.
  8. `cd web && npm run gen` — если OpenAPI изменился (ожидается: нет, кроме описания ручки); сгенерированное закоммитить, если изменилось (тогда добавить пути `web/src/api/openapi.json`, `web/src/api/schema.ts` и назвать это в отчёте).
- **Готово, когда:** `uv run pytest` зелёный, тестов больше на 3.
- **Проверка:** `uv run pytest`; `cd web && npm run gen && git status --short web/src/api`
- **Коммит:** `Send the caller's plot with every command and refuse commands without one`

### ✅ C7. `McClient`: постоянное соединение и события плагина
- **Исполнитель:** sonnet
- **Зависит от:** C6 (тот же файл `mc_client.py`)
- **Файлы:** `app/infrastructure/mc_client.py`, `main.py`, `app/config.py`, `tests/test_mc_client.py`
- **Сделать:**
  1. `McClient.set_event_handler(handler: Callable[[str, dict[str, Any]], Awaitable[None]])`. `_on_event`: имя `message["event"]` (строка), `data` (словарь, иначе `{}`); есть обработчик → `asyncio.create_task(handler(name, data))`, задачи держать в `set` до завершения, исключение обработчика — `logger.exception`, соединение не рвётся. Без обработчика — `logger.debug`, как сейчас.
  2. `async keep_connected(interval: float) -> None`: бесконечно `await self._ensure_connected()` (ошибки `PluginError` — `logger.warning` не чаще одного раза на серию неудач), затем `await asyncio.sleep(interval)`. Так события приходят, даже если учеников с кодом нет.
  3. `Settings.plugin_reconnect_seconds: PositiveFloat = 5.0` (Docstring `Attributes:`). `main.py` lifespan: после создания `plugin` — `reconnect = asyncio.create_task(plugin.keep_connected(settings.plugin_reconnect_seconds))`; при остановке — `reconnect.cancel()` и дождаться (`contextlib.suppress(asyncio.CancelledError)`) до `plugin.close()`.
  4. `tests/test_mc_client.py`: `FakePluginServer` получает `events: list[dict]` — что отправить сразу после успешного `auth`. Тесты: `test_hands_events_to_the_handler` (после auth сервер шлёт `{"event": "player.join", "data": {"uuid": "u", "nick": "Steve"}}` → обработчик получает `("player.join", {"uuid": "u", "nick": "Steve"})`, ждать через `asyncio.Event` с `wait_for(..., 2)`); `test_a_failing_handler_keeps_the_connection` (обработчик бросает → следующий `request` проходит); `test_keep_connected_connects_without_requests` (задача `keep_connected(0.05)`, ждать, пока `fake.requests[0]["action"] == "auth"`, отменить задачу).
- **Готово, когда:** `uv run pytest` зелёный.
- **Проверка:** `uv run pytest`
- **Коммит:** `Keep the plugin connection open and hand plugin events to a handler`

### ✅ C8. `player.join` → плот в БД → `plot.assign` ⚠ контракт
- **Исполнитель:** sonnet
- **Зависит от:** C3, C7
- **Файлы:** `app/services/plot_assignment.py`, `main.py`, `tests/test_plot_assignment.py`
- **Сделать:** (контракт, п. 3–4)
  1. `class PlotAssignment(sessions: async_sessionmaker[AsyncSession], plugin: Mc)`, метод `async handle(event: str, data: dict[str, Any]) -> None`:
     - не `player.join` → ничего;
     - `uuid`, `nick` — непустые строки, иначе `logger.warning` и выход;
     - в новой сессии: `UserRepository.get_by_nick(nick)`; нет или `is_active` ложь → `logger.info` (игрок остаётся в лобби) и выход; `plot = await PlotService(session).assign(user.id)` (коммитит сам);
     - `await plugin.request("plot.assign", {"owner": str(user.public_id), "uuid": uuid} | plot.as_args())` без `owner`/`player`/`plot`; `PluginError` → `logger.warning`.
  2. `main.py`: `plugin.set_event_handler(PlotAssignment(app.state.sessionmaker, plugin).handle)` после создания `sessionmaker`, до `keep_connected`.
  3. `tests/test_plot_assignment.py` (фикстуры `sessions`, `session`, `FakePlugin` из `tests/conftest.py`; пользователь `UserService(session).create_user("maks", "secret1", "Steve")` + `commit`):
     - заход `Steve` → в `plots` строка `(plots, 1, 0)`; `plugin.calls == [("plot.assign", {"owner": <public_id>, "uuid": "u-1", "world": "plots", "gx": 1, "gz": 0}, None)]`;
     - второй заход — тот же плот, второй такой же `plot.assign`, строк в `plots` одна;
     - ник `steve` (другой регистр) — тот же пользователь;
     - неизвестный ник — нет строк, `plugin.calls == []`;
     - другое событие (`"player.quit"`) — ничего;
     - `plugin.error = PluginConnectionError("down")` — плот всё равно записан, исключение не вылетает.
- **Готово, когда:** `uv run pytest` зелёный. Плагин пока не знает `plot.assign` (группа D) — это ожидаемо.
- **Проверка:** `uv run pytest`
- **Коммит:** `Assign a plot when a known player joins and tell the plugin`

---

## ✅ Группа C-fix. Исправления после аудита C (`docs/audits/plots-C.md`)

Порядок: C9 → C10 → C11 → C12 (C9 и C10 трогают разные файлы, но оба гоняют `uv run pytest` — по очереди).

### ✅ C9. Одновременные заходы: каждый получает плот
- **Исполнитель:** sonnet
- **Зависит от:** —
- **Файлы:** `app/services/plot_assignment.py`, `tests/test_plot_assignment.py`
- **Сделать:** (находка 1 аудита C) несколько `player.join` одновременно (повтор после `auth`, класс в начале урока) читают одни и те же занятые клетки, и после 3 попыток часть игроков остаётся без плота.
  1. В `PlotAssignment` — `asyncio.Lock` (поле экземпляра); под ним — `get_by_nick`, `PlotService.assign` (вся работа с БД). `plot.assign` плагину шлётся **после** выхода из-под блокировки (ожидание плагина не держит других).
  2. Docstring класса: блокировка работает в одном процессе API (uvicorn в `Dockerfile` без `--workers`); при нескольких процессах заменить на `pg_advisory_xact_lock`.
  3. Тест `test_parallel_joins_all_get_plots`: 5 пользователей (`create_user` с разными логинами и никами `P1`…`P5`, `commit`), `asyncio.gather` из 5 `handle("player.join", {"uuid": f"u-{n}", "nick": f"P{n}"})` → в `plots` 5 строк с 5 разными клетками, у `plugin.calls` 5 вызовов `plot.assign` с разными `owner`.
- **Готово, когда:** `uv run pytest` зелёный, тестов на 1 больше.
- **Проверка:** `uv run pytest`
- **Коммит:** `Serialize plot assignment so players joining together all get plots`

### ✅ C10. Тест: `no_plot` важнее полной очереди
- **Исполнитель:** haiku
- **Зависит от:** —
- **Файлы:** `tests/test_execute.py`
- **Сделать:** один тест рядом с `test_answers_409_without_a_plot`.
  - **Имя:** `test_no_plot_wins_over_a_full_queue`
  - **Подготовка:** очередь пользователя заполнена до предела так же, как в существующем тесте на 429 в этом файле (повторить его подготовку); `plots.plot = None`.
  - **Действие:** запрос `PLACE`, как в соседних тестах.
  - **Ожидание:** статус 409, `data.code == "no_plot"` (не 429 `queue_full`); `plugin.calls` пуст.
- **Проверка:** `uv run pytest tests/test_execute.py`
- **Коммит:** `Test that a missing plot is reported before a full queue`

### ✅ C11. `NotFoundError` упоминает `no_plot`
- **Исполнитель:** sonnet
- **Зависит от:** —
- **Файлы:** `pylib/atlantic_school/errors.py`, `static/js/ide/mc-docs.js`, `web/src/core/ide/mc-docs.ts`
- **Сделать:** первую строку docstring ученик видит в подсказках.
  1. `NotFoundError`: первая строка — `The world, the player or your plot is not there: a world name with a typo, the player is offline, or you have no plot yet.` (перенести по ширине, как соседние); `Codes:` += ``"no_plot"``.
  2. `mc-docs.js` и пара `mc-docs.ts`, `NotFoundError.summary`, символ в символ в обоих:
     - ru: `Мир, игрок или твой плот не найден: опечатка в названии мира, игрок вышел из игры или у тебя ещё нет плота.`
     - pt-br: `Mundo, jogador ou seu terreno não encontrado: erro no nome do mundo, o jogador saiu do jogo ou você ainda não tem um terreno.`
- **Готово, когда:** `uv run pytest`, `npm test`, проверки `web/` зелёные.
- **Проверка:** `uv run pytest`; `npm test`; `cd web && npm run typecheck && npm run lint && npm run format:check && npm test`
- **Коммит:** `Mention the missing plot in NotFoundError`

### ✅ C12. `McClient.close` отменяет обработчики событий
- **Исполнитель:** sonnet
- **Зависит от:** C9
- **Файлы:** `app/infrastructure/mc_client.py`, `tests/test_mc_client.py`
- **Сделать:** в `close()` до закрытия соединения отменить все задачи из `_event_tasks` и дождаться их (`asyncio.gather(*tasks, return_exceptions=True)`), чтобы обработчик не работал после `engine.dispose()`. Тест `test_close_cancels_running_handlers`: обработчик ждёт `asyncio.Event`, который никто не ставит; после события `player.join` от фейкового сервера (как в `test_hands_events_to_the_handler`) и `close()` задача обработчика отменена (`CancelledError` поймана в обработчике — флаг).
- **Готово, когда:** `uv run pytest` зелёный.
- **Проверка:** `uv run pytest`
- **Коммит:** `Cancel running event handlers when the plugin client closes`

Находки 5 (импорты, длинная строка docstring) и 6 (`CLAUDE.md`, «Структура») — оркестратор при закрытии группы.

## ✅ Группа D. Выдача плота: плагины

Цель: McIde читает `plot` из запроса, и рабочая область запроса — `Area` плота; шлёт `player.join` (и
повтор после `auth`); выполняет `plot.assign` (реестр Core через `Plots`, аудит; игрока не переносит);
инспектор показывает координаты своего плота. Контракт — раздел «Контракт» выше и `plugin/README.md`,
«Плоты в протоколе»; API (`app/`) не меняется. Базовый коммит детализации — `3c5cf50`.

Общее для группы (в «Файлах» `.../` = `plugin/mcide/src/main/java/dev/codingschool/mcide/`; короткие имена в
«Сделать» — классы McIde из этого же дерева, тесты — из `plugin/mcide/src/test/java/dev/codingschool/mcide/`):

- **McIde видит Core только через `plugin/api`:** `Plots`, `PlotCell`, `PlotBounds` (`dev.codingschool.api.plots`).
  Классы `dev.codingschool.core.*` в McIde (и в его тестах) не импортировать. Сервис `Plots` McIde берёт из
  `ServicesManager` в `onEnable`; его нет (тесты, которые грузят McIde без Core) — всё как раньше: `WholeWorld`,
  без `plot.assign`.
- **Фейк `Plots` для тестов** — `testing/FakePlots.java` (создаёт D2): те же числа, что у сетки Core (шаг 135,
  отступ 6, плот 128), поэтому клетка `("plots", 1, 0)` — квадрат с началом `(141, 6)`, `("plots", 1, -1)` —
  `(141, -129)`; клетка `(0, 0)` в мире `plots` — спавн.
- **Перенос не делается** (решение 2, изменено 2026-12-07): `plot.assign` только запоминает плот в реестре и пишет
  аудит; игрок остаётся там, где стоит. Переносить будут команды `/plot` (группа G).
- Порядок: D1 → D2 → D5 → D6 → D10 → D11. D3–D4 (тесты инспектора, один файл) — после D2, друг за другом;
  D7–D9 (тесты `plot.assign`, один файл) — после D6, друг за другом.

### ✅ D1. `plot` в запросе (`Request`)
- **Исполнитель:** sonnet
- **Зависит от:** —
- **Файлы:** `plugin/mcide/src/main/java/dev/codingschool/mcide/protocol/Request.java`, `plugin/mcide/src/test/java/dev/codingschool/mcide/protocol/RequestTest.java`
- **Сделать:** (контракт, п. 1)
  1. `Request` — шестой компонент записи `PlotCell plot` (`dev.codingschool.api.plots.PlotCell`), после `player`.
     Javadoc `@param plot`: клетка плота, в котором работает запрос; `null`, если поля нет (запросы самого API,
     тесты) — тогда весь мир. В Javadoc записи пример запроса дополнить полем
     `"plot": {"world": "plots", "gx": 1, "gz": 0}`.
  2. `parse`: поле `plot` отсутствует или `null` → `null`. Иначе это должен быть объект, где `world` — непустая
     строка, `gx` и `gz` — целые числа в пределах `int` (число без дробной части, проверка как в
     `Args.getInt`: `value != Math.rint(value)` или вне `Integer.MIN_VALUE..MAX_VALUE` — ошибка). Иначе
     `throw new Malformed(requestId, "'plot' must be an object with a world name and integer gx and gz")`.
     Разбор — в `private static PlotCell plot(JsonElement, long)`, по стилю соседних проверок.
     Единственный `new Request(...)` в коде — в `parse` (`grep -rn "new Request(" plugin` — проверить).
  3. Новые тесты в `RequestTest`:
     - `parsesThePlot`: `{"id": 4, "action": "world.place", "owner": "42", "plot": {"world": "plots", "gx": 1, "gz": -2}}` → `assertEquals(new PlotCell("plots", 1, -2), request.plot())`;
     - `aRequestWithoutAPlotHasNone`: `{"id": 1, "action": "auth"}` и `{"id": 2, "action": "world.place", "plot": null}` → `plot()` = `null` у обоих;
     - `refusesABadPlotAndKeepsTheId`: для каждого значения `plot` из списка `5`, `{"gx": 1, "gz": 0}`, `{"world": " ", "gx": 1, "gz": 0}`, `{"world": "plots", "gx": 1.5, "gz": 0}`, `{"world": "plots", "gx": "1", "gz": 0}`, `{"world": "plots", "gx": 1}` запрос `{"id": 7, "action": "world.place", "plot": <значение>}` бросает `Request.Malformed` с `id()` = `7L`.
- **Готово, когда:** сборка зелёная, в `RequestTest` на 3 теста больше; старые тесты не менялись.
- **Проверка:** `cd plugin && ./gradlew build`
- **Коммит:** `Read the plot cell of a request`

### ✅ D2. Рабочая область запроса и игрока — по плоту
- **Исполнитель:** sonnet
- **Зависит от:** D1
- **Файлы:** `plugin/mcide/src/main/java/dev/codingschool/mcide/workspace/Area.java`, `.../workspace/Workspaces.java`, `.../workspace/PlayerWorkspaces.java`, `.../server/RequestHandler.java`, `.../McIdePlugin.java`, `plugin/mcide/src/test/java/dev/codingschool/mcide/testing/FakePlots.java` (новый), `plugin/mcide/src/test/java/dev/codingschool/mcide/workspace/WorkspaceTest.java`, `plugin/mcide/src/test/java/dev/codingschool/mcide/server/RequestHandlerTest.java`, `plugin/mcide/src/test/java/dev/codingschool/mcide/inspect/InspectorTest.java`
- **Сделать:**
  1. `Area`: `public static Area of(PlotBounds bounds)` → `new Area(bounds.world(), bounds.originX(), bounds.originZ(), bounds.size(), bounds.size())`. Javadoc: квадрат плота из Core как рабочая область. В Javadoc записи «Which area a plot gets is up to Core's plot grid» — оставить.
  2. `Workspaces` — ключ теперь плот запроса, не владелец:
     ```java
     /** ... @param plot the plot cell the request names; {@code null} for a request without one
      *  @throws ActionException {@code bad_request} for the spawn cell, which is nobody's plot */
     Workspace forPlot(PlotCell plot) throws ActionException;
     ```
     `forOwner` удалить. `wholeWorld()` → `plot -> WholeWorld.INSTANCE`. Новый `static Workspaces of(Plots plots)`:
     `plot == null` → `WholeWorld.INSTANCE`; `plots.isSpawn(plot)` → `new ActionException(ErrorCode.BAD_REQUEST, "The spawn cell is nobody's plot")`; иначе `Area.of(plots.bounds(plot))`. Javadoc интерфейса: вызывается в главном потоке, когда запрос стартует (`Plots` — только главный поток); рабочая область запроса — плот из поля `plot` (контракт), без него — весь мир.
  3. `PlayerWorkspaces`: новый `static PlayerWorkspaces of(Plots plots)`: `plots.ofPlayer(player)` → `Area.of(plots.bounds(cell))`, нет плота → `WholeWorld.INSTANCE`. Javadoc интерфейса: убрать «Once plots exist, one plot registry implements both», написать, что плот игрока берётся из реестра Core (`Plots.ofPlayer`), а игрок без плота видит мировые координаты.
  4. `RequestHandler`: `workspaces.forOwner(request.owner())` → `workspaces.forPlot(request.plot())` (внутри того же стартера задания: главный поток; `ActionException` стартера уже превращается в ответ-ошибку). В Javadoc класса — фраза, что рабочая область берётся из `plot` запроса.
  5. `McIdePlugin.onEnable`: первой строкой после `saveDefaultConfig()` — `Plots plots = getServer().getServicesManager().load(Plots.class);`, если `null` — `getLogger().warning("No Plots service from Core: code and the inspector work in the whole world")`. `startInspector` получает параметр `PlayerWorkspaces` и передаёт его в `InspectorListener` вместо `PlayerWorkspaces.wholeWorld()`: `plots == null ? PlayerWorkspaces.wholeWorld() : PlayerWorkspaces.of(plots)`. В `new RequestHandler(...)`: `plots == null ? Workspaces.wholeWorld() : Workspaces.of(plots)`. Сохранить `plots` в поле `private Plots plots;` (нужно D6). Javadoc класса: рабочая область кода — плот ученика (сервис `Plots` из Core).
  6. `testing/FakePlots.java` — `public final class FakePlots implements Plots` (Javadoc: `Plots` для тестов McIde, числа как у сетки Core, реестр — две карты):
     - `bounds(cell)` → `new PlotBounds(cell.world(), 135 * cell.gx() + 6, 135 * cell.gz() + 6, 128)`;
     - `cellAt(...)` → `Optional.empty()` (тестам McIde не нужен; комментарий);
     - `isSpawn(cell)` → `"plots".equals(cell.world()) && cell.gx() == 0 && cell.gz() == 0`;
     - `ofOwner`/`ofPlayer` — из `HashMap<String, PlotCell>` и `HashMap<UUID, PlotCell>`;
     - `assign(owner, player, cell)`: `isSpawn` → `IllegalArgumentException`; иначе положить в обе карты.
  7. `WorkspaceTest`:
     - механически: `everyoneGetsTheWholeWorldForNow` → `Workspaces.wholeWorld().forPlot(null)`, у метода `throws ActionException`;
     - `areaOfPlotBounds`: `Area.of(new PlotBounds("plots", 6, 6, 128))` = `new Area("plots", 6, 6, 128, 128)`;
     - `aRequestsPlotIsItsWorkspace`: `Workspaces.of(new FakePlots())`: `forPlot(new PlotCell("plots", 1, -1))` = `new Area("plots", 141, -129, 128, 128)`, `forPlot(null)` = `WholeWorld.INSTANCE`;
     - `theSpawnCellIsNobodysWorkspace`: `forPlot(new PlotCell("plots", 0, 0))` бросает `ActionException` с `ErrorCode.BAD_REQUEST`;
     - `aPlayerSeesTheirPlotOrTheWholeWorld`: `FakePlots plots = new FakePlots(); plots.assign("u1", new UUID(0, 1), new PlotCell("plots", 1, 0));` → `PlayerWorkspaces.of(plots).forPlayer(new UUID(0, 1))` = `new Area("plots", 141, 6, 128, 128)`, `forPlayer(new UUID(0, 2))` = `WholeWorld.INSTANCE`.
  8. `RequestHandlerTest` (механически + один новый тест):
     - поле `owners` → `private final List<PlotCell> plots = new ArrayList<>();`, подмена `Workspaces` → `plot -> { plots.add(plot); return plot == null ? WholeWorld.INSTANCE : new Area("world", 1000, 0, 128, 128); }`;
     - в `queuesTheActionAndAnswersAfterTheTick` `assertEquals(List.of("42"), owners)` → `assertEquals(Collections.singletonList(null), plots)` (запрос без `plot` — весь мир);
     - `readsCoordinatesThroughTheOwnersWorkspace` → `readsCoordinatesThroughTheRequestsPlot`, запрос `{"id": 8, "action": "test.echo", "owner": "42", "plot": {"world": "world", "gx": 1, "gz": 0}, "args": {"value": "hi", "x": 5, "y": 64, "z": 0}}`; ожидание `world_x` = 1005 (как было) и `plots` = `List.of(new PlotCell("world", 1, 0))`;
     - новый `aBadPlotIsABadRequest`: после `signIn()` запрос `{"id": 15, "action": "test.echo", "owner": "42", "plot": {"world": "plots", "gx": "x", "gz": 0}, "args": {}}` → `errorCode(session.last())` = `"bad_request"`, `id` ответа = 15, `scheduler.size("42")` = 0.
  9. `InspectorTest`, новый тест после `thePluginRegistersTheInspectorEvenWithoutAToken` — `thePluginShowsCoordinatesOfThePlayersPlot`: та же `Assumptions.assumeTrue(...)` про `PLUGIN_TOKEN`, что у соседа; `World plots = server.addSimpleWorld("plots");` `FakePlots fake = new FakePlots(); fake.assign("u1", player.getUniqueId(), new PlotCell("plots", 1, 0));` `server.getServicesManager().register(Plots.class, fake, MockBukkit.createMockPlugin(), ServicePriority.Normal);` затем `MockBukkit.load(McIdePlugin.class)`; блок `plots.getBlockAt(141, 64, 6)` → `Material.STONE`; `rightClick(этот блок, EquipmentSlot.HAND)` → `assertEquals("plots: stone  x 0  y 64  z 0", nextActionBar())`.
- **Готово, когда:** сборка зелёная; тестов McIde на 6 больше (4 в `WorkspaceTest`, 1 в `RequestHandlerTest`, 1 в `InspectorTest`); `grep -rn "forOwner" plugin/mcide` пусто; `grep -rn "dev.codingschool.core" plugin/mcide` пусто.
- **Проверка:** `cd plugin && ./gradlew build`
- **Коммит:** `Work in the request's plot and show players their own plot`

### ✅ D3. Тест: инспектор — координаты своего плота
- **Исполнитель:** haiku
- **Зависит от:** D2
- **Файлы:** `plugin/mcide/src/test/java/dev/codingschool/mcide/inspect/InspectorTest.java`
- **Сделать:** один тест в `InspectorTest`, сразу после `aBlockInAnotherWorldIsOutsideThePlot`.
  - **Имя:** `theInspectorShowsCoordinatesOfThePlayersPlot`
  - **Подготовка (уже есть):** поля `server`, `world` (главный мир `"world"`), `player` (язык `ru-RU`); хелперы `listen(PlayerWorkspaces)`, `stoneAt(x, y, z)` (камень в главном мире), `rightClick(block, hand)`, `nextActionBar()`. Фейк `dev.codingschool.mcide.testing.FakePlots` (D2): клетка `("plots", 1, 0)` — квадрат с началом `(141, 6)`, 128×128. В тесте:
    ```java
    World plots = server.addSimpleWorld("plots");
    FakePlots fake = new FakePlots();
    fake.assign("u1", player.getUniqueId(), new PlotCell("plots", 1, 0));
    listen(PlayerWorkspaces.of(fake));
    Block corner = plots.getBlockAt(141, 64, 6);
    corner.setType(Material.STONE);
    Block border = plots.getBlockAt(140, 64, 6);
    border.setType(Material.STONE);
    ```
    Импорты добавить, если их нет: `dev.codingschool.mcide.testing.FakePlots`, `dev.codingschool.api.plots.PlotCell`.
  - **Действие и ожидание** (по очереди):
    1. `rightClick(corner, EquipmentSlot.HAND);` → `assertEquals("plots: stone  x 0  y 64  z 0", nextActionBar());`
    2. `rightClick(border, EquipmentSlot.HAND);` → `assertEquals("plots: stone  x -1  y 64  z 0  (вне твоего плота)", nextActionBar());`
    3. `rightClick(stoneAt(5, 64, 5), EquipmentSlot.HAND);` → `assertEquals("stone  x -136  y 64  z -1  (вне твоего плота)", nextActionBar());` (лобби — главный мир).
  - Между пробелами в строках — по два пробела, как в соседних тестах.
- **Готово, когда:** тест есть и проходит; других изменений нет.
- **Проверка:** `cd plugin && ./gradlew :mcide:test --tests "dev.codingschool.mcide.inspect.InspectorTest.theInspectorShowsCoordinatesOfThePlayersPlot"`, затем `./gradlew build`
- **Коммит:** `Test that the inspector shows coordinates of the player's plot`

### ✅ D4. Тест: инспектор — игрок без плота видит мировые координаты
- **Исполнитель:** haiku
- **Зависит от:** D3 (тот же файл)
- **Файлы:** `plugin/mcide/src/test/java/dev/codingschool/mcide/inspect/InspectorTest.java`
- **Сделать:** один тест сразу после `theInspectorShowsCoordinatesOfThePlayersPlot`.
  - **Имя:** `aPlayerWithoutAPlotSeesWorldCoordinates`
  - **Подготовка:** как в D3, но плот выдан **другому** игроку:
    ```java
    World plots = server.addSimpleWorld("plots");
    FakePlots fake = new FakePlots();
    fake.assign("u2", new UUID(0, 2), new PlotCell("plots", 1, 0));
    listen(PlayerWorkspaces.of(fake));
    Block block = plots.getBlockAt(141, 64, 6);
    block.setType(Material.STONE);
    ```
    Импорт `java.util.UUID` добавить, если его нет.
  - **Действие:** `rightClick(block, EquipmentSlot.HAND);`
  - **Ожидание:** `assertEquals("plots: stone  x 141  y 64  z 6", nextActionBar());` (без пометки «вне твоего плота»).
- **Готово, когда:** тест есть и проходит.
- **Проверка:** `cd plugin && ./gradlew :mcide:test --tests "dev.codingschool.mcide.inspect.InspectorTest.aPlayerWithoutAPlotSeesWorldCoordinates"`, затем `./gradlew build`
- **Коммит:** `Test that a player without a plot sees world coordinates`

### ✅ D5. Событие `player.join` и повтор после `auth`
- **Исполнитель:** sonnet
- **Зависит от:** D2 (те же `RequestHandler`, `RequestHandlerTest`, `McIdePlugin`)
- **Файлы:** `plugin/mcide/src/main/java/dev/codingschool/mcide/protocol/Events.java` (новый), `.../server/PlayerJoins.java` (новый), `.../server/ApiServer.java`, `.../server/RequestHandler.java`, `.../McIdePlugin.java`, `plugin/mcide/src/test/java/dev/codingschool/mcide/protocol/EventsTest.java` (новый), `plugin/mcide/src/test/java/dev/codingschool/mcide/server/PlayerJoinsTest.java` (новый), `plugin/mcide/src/test/java/dev/codingschool/mcide/server/RequestHandlerTest.java`
- **Сделать:** (контракт, п. 3)
  1. `protocol/Events` — `final class`, приватный конструктор, по образцу `Responses`: `public static final String PLAYER_JOIN = "player.join";` и `public static String playerJoin(UUID player, String nick)` → `{"event": "player.join", "data": {"uuid": "<player>", "nick": "<nick>"}}` (Gson `JsonObject`, `toString()`). Javadoc: события плагин шлёт сам, без `id`.
  2. `RequestHandler`: новый параметр конструктора `Consumer<Session> onAuthenticated` — сразу после `AuditLog audit` (перед `Clock clock`). В `authenticate` при верном токене — **после** `session.send(Responses.ok(...))` вызвать `onAuthenticated.accept(session)`. Javadoc параметра: вызывается в потоке сокета после принятого токена, например чтобы рассказать API, кто уже в игре.
  3. `ApiServer`: `public List<Session> authenticatedSessions()` — `getConnections()`, у которых `Boolean.TRUE.equals(conn.getAttachment())`, обёрнутые в `SocketSession`. Javadoc: из любого потока.
  4. `server/PlayerJoins` — `public final class PlayerJoins implements Listener`:
     - конструктор `(Plugin plugin, Supplier<? extends Collection<? extends Session>> sessions)`;
     - `@EventHandler(priority = EventPriority.MONITOR) public void onJoin(PlayerJoinEvent event)` → каждой сессии из `sessions.get()` — `send(Events.playerJoin(player.getUniqueId(), player.getName()))`;
     - `public void greet(Session session)` — из любого потока: `plugin.getServer().getScheduler().runTask(plugin, () -> ...)` — в главном потоке по одному `player.join` на каждого из `getOnlinePlayers()` в эту сессию.
     Javadoc класса: контракт п. 3 — заходы, пока API не было на связи, не теряются.
  5. `McIdePlugin.onEnable`, в части после проверки токена: до `new RequestHandler` — `PlayerJoins joins = new PlayerJoins(this, () -> server == null ? List.of() : server.authenticatedSessions());` и `getServer().getPluginManager().registerEvents(joins, this);`; в `new RequestHandler(...)` передать `joins::greet`. Javadoc класса: McIde сообщает API, кто зашёл.
  6. `RequestHandlerTest`:
     - механически: поле `private final List<Integer> sentBeforeGreeting = new ArrayList<>();`, в `setUp` в конструктор (перед `Clock.fixed(...)`) передать `s -> sentBeforeGreeting.add(((FakeSession) s).sent.size())`;
     - новый тест `greetsTheApiOnlyAfterTheRightToken`: `FakeSession wrong = new FakeSession();` `handler.handle(wrong, "{\"id\": 1, \"action\": \"auth\", \"args\": {\"token\": \"wrong\"}}")` → `sentBeforeGreeting` пуст; затем `handler.handle(session, "{\"id\": 2, \"action\": \"auth\", \"args\": {\"token\": \"" + TOKEN + "\"}}")` → `sentBeforeGreeting` = `List.of(1)` (ответ `ok` ушёл раньше вызова).
  7. `EventsTest` (JUnit без MockBukkit): `JsonParser.parseString(Events.playerJoin(new UUID(0, 1), "Steve"))` равен `JsonParser.parseString("{\"event\": \"player.join\", \"data\": {\"uuid\": \"00000000-0000-0000-0000-000000000001\", \"nick\": \"Steve\"}}")`.
  8. `PlayerJoinsTest` (MockBukkit, `mock()`/`unmock()` как в `InspectorTest`): вложенный `RecordingSession implements Session` (`authenticated()` → `true`, `send` кладёт `JsonParser.parseString(message).getAsJsonObject()` в список, остальное — пусто); `Plugin plugin = MockBukkit.createMockPlugin()`.
     - `aJoiningPlayerIsAnnouncedToTheApi`: `PlayerJoins joins = new PlayerJoins(plugin, () -> List.of(session))`, `server.getPluginManager().registerEvents(joins, plugin)`, `PlayerMock steve = server.addPlayer("Steve")` (MockBukkit сам вызывает `PlayerJoinEvent`) → `session.sent` = `[parse(Events.playerJoin(steve.getUniqueId(), "Steve"))]`;
     - `theApiLearnsWhoIsOnlineAfterAuth`: `server.addPlayer("Steve")`, `server.addPlayer("Alex")` до создания `PlayerJoins` (сессий нет), затем `joins.greet(session)` → `session.sent` пуст; `server.getScheduler().performOneTick()` → два события, ники `{"Steve", "Alex"}` (сравнить множества `data.nick`), `event` у обоих — `"player.join"`.
- **Готово, когда:** сборка зелёная; новых тестов 4 (1 `EventsTest`, 2 `PlayerJoinsTest`, 1 `RequestHandlerTest`).
- **Проверка:** `cd plugin && ./gradlew build`
- **Коммит:** `Tell the API who joins the server, and who is online after it connects`

### ✅ D5a. Очередь самого API без лимита
- **Исполнитель:** sonnet
- **Зависит от:** —
- **Файлы:** `plugin/mcide/src/main/java/dev/codingschool/mcide/tasks/TaskScheduler.java`, `plugin/mcide/src/test/java/dev/codingschool/mcide/tasks/TaskSchedulerTest.java`
- **Сделать:** (решение Максима 2026-12-07) после переподключения API или при заходе целого класса `plot.assign` идут в очередь `api` разом, и лимит `max-queue-size` (8) отказал бы части из них (`queue_full`).
  1. `TaskScheduler.submit`: работы владельца `Request.API_OWNER` лимит не проверяет (счётчик `size` ведётся как у всех). Javadoc `submit` и параметра `maxQueueSize`: лимит — для очередей учеников; очередь самого API (`Request.API_OWNER`) не ограничена — это запросы API, а не код учеников.
  2. `TaskSchedulerTest`, тест после `refusesJobsPastTheQueueLimitAndFreesPlacesWhenDone`: `theApisOwnQueueHasNoLimit` — `new TaskScheduler(2, 100, 100, LOG)`; 5 раз `submit(job(Request.API_OWNER, "api" + n, 1))` → все `true`; `scheduler.size(Request.API_OWNER)` = 5; ученику `"a"` по-прежнему третья работа — `false`.
- **Готово, когда:** `./gradlew build` зелёный, тестов на 1 больше.
- **Проверка:** `cd plugin && ./gradlew build`
- **Коммит:** `Let the API's own queue in the plugin take any number of jobs`

### ✅ D6. Действие `plot.assign` ⚠ контракт
- **Исполнитель:** sonnet
- **Зависит от:** D5 (тот же `McIdePlugin`)
- **Файлы:** `plugin/mcide/src/main/java/dev/codingschool/mcide/actions/plot/PlotActions.java` (новый), `.../actions/plot/PlotAssignAction.java` (новый), `.../actions/ActionRegistry.java`, `.../McIdePlugin.java`, `plugin/mcide/src/test/java/dev/codingschool/mcide/actions/PlotAssignActionTest.java` (новый), `tests/test_plugin_actions.py`
- **Сделать:** (контракт, п. 4; решение 2)
  1. `PlotAssignAction implements Action`, конструктор `(Plots plots, AuditLog audit, Clock clock)`. `start(call)`:
     - `call.owner()` не `Request.API_OWNER` → `ActionException(BAD_REQUEST, "plot.assign is the API's own request: send it without an owner")`;
     - аргументы: `owner` (`getString`), `uuid` (`getString` → `UUID.fromString`; `IllegalArgumentException` → `BAD_REQUEST`, `"'uuid' must be a UUID"`), `world` (`getString`), `gx`, `gz` (`getInt`) → `PlotCell cell`;
     - `plots.isSpawn(cell)` → `BAD_REQUEST`, `"The spawn cell is nobody's plot"`;
     - `Task.instant(...)`, в нём по порядку:
       1. `boolean known = plots.ofOwner(owner).equals(Optional.of(cell)) && plots.ofPlayer(uuid).equals(Optional.of(cell));`
       2. `plots.assign(owner, uuid, cell);`
       3. `Player online = Bukkit.getPlayer(uuid);`
       4. если `!known` — `audit.record(new AuditEntry(clock.instant(), McIdeAudit.SOURCE, AuditEntry.Party.API, "plot.assign", new AuditEntry.Party(uuid.toString(), online != null ? online.getName() : uuid.toString()), Map.of("owner", owner, "world", cell.world(), "gx", String.valueOf(cell.gx()), "gz", String.valueOf(cell.gz()))))` (повтор того же плота журнал не засоряет; после перезапуска сервера реестр пуст — запись будет снова);
       5. вернуть `new JsonObject()`.
     Javadoc класса: что делает, что игрока не переносит (это команды `/plot`, группа G), главный поток.
  2. `PlotActions` — `final class`, приватный конструктор, по образцу `PlayerActions`: `public static void register(ActionRegistry.Builder actions, Plots plots, AuditLog audit, Clock clock)` → `actions.add("plot.assign", new PlotAssignAction(plots, audit, clock));` (строкой `"plot.assign", new PlotAssignAction(` — так её найдёт `tests/test_plugin_actions.py`). Javadoc: служебные действия API про плоты, не команды учеников.
  3. `ActionRegistry.defaults(Limits limits, Plots plots, AuditLog audit, Clock clock)`: после `PlayerActions.register` — `if (plots != null) PlotActions.register(...)`. Javadoc: `plots` — `null` без Core, тогда действий плотов нет.
  4. `McIdePlugin`: `ActionRegistry.defaults(config.limits(), plots, audit, Clock.systemUTC())` (поле `plots` — из D2).
  5. `tests/test_plugin_actions.py`: константа `API_OWN_ACTIONS = {"plot.assign"}` с комментарием (действия, которые API шлёт само, не команды `/api/execute`: выдача плота, потом `plot.reset`); в `test_the_plugin_and_the_api_know_the_same_actions` — `assert sorted(plugin - api - API_OWN_ACTIONS) == []`; новый тест `test_the_apis_own_actions_are_no_commands`: `API_OWN_ACTIONS <= set(plugin_actions())` и `API_OWN_ACTIONS & _all_commands() == set()`.
  6. `PlotAssignActionTest` (пакет `dev.codingschool.mcide.actions`, чтобы был доступен `Calls`): `MockBukkit.mock()`/`unmock()`; `World world = server.addSimpleWorld("world")`, `World plotsWorld = server.addSimpleWorld("plots")`; `FakePlots plots = new FakePlots()`; `List<AuditEntry> audit = new ArrayList<>()`; `Instant NOW = Instant.parse("2026-12-07T10:00:00Z")`; `PlotAssignAction action = new PlotAssignAction(plots, audit::add, Clock.fixed(NOW, ZoneOffset.UTC))`. Хелперы: `run(Action, Call)` — копия из `ActionsTest`; `private static Call assign(String owner, UUID player, int gx, int gz)` → `Calls.call("{\"owner\": \"" + owner + "\", \"uuid\": \"" + player + "\", \"world\": \"plots\", \"gx\": " + gx + ", \"gz\": " + gz + "}", Request.API_OWNER, WholeWorld.INSTANCE, BlockMarker.NONE)`. Тесты:
     - `assignsThePlotAndRecordsIt`: `PlayerMock steve = server.addPlayer("Steve")`; `run(action, assign("u1", steve.getUniqueId(), 1, 0))` = `new JsonObject()`; `plots.ofOwner("u1")` и `plots.ofPlayer(steve.getUniqueId())` = `Optional.of(new PlotCell("plots", 1, 0))`; `audit` = `List.of(new AuditEntry(NOW, McIdeAudit.SOURCE, AuditEntry.Party.API, "plot.assign", new AuditEntry.Party(steve.getUniqueId().toString(), "Steve"), Map.of("owner", "u1", "world", "plots", "gx", "1", "gz", "0")))`;
     - `doesNotMoveThePlayer`: `PlayerMock steve = server.addPlayer("Steve")`, `steve.teleport(new Location(world, 0.5, 10, 0.5))`; два одинаковых `run(action, assign("u1", steve.getUniqueId(), 1, 0))` → Steve по-прежнему в `"world"`, `x` = 0.5, `z` = 0.5; `audit.size()` = 1 (повтор журнал не засоряет);
     - `refusesABadUuid`: `uuid` = `"nope"` (собрать JSON вручную) → `ActionException` с `BAD_REQUEST`; `plots.ofOwner("u1")` пуст.
- **Готово, когда:** `./gradlew build` и `uv run pytest` зелёные; в Java 3 новых теста, в pytest 1.
- **Проверка:** `cd plugin && ./gradlew build`; `uv run pytest tests/test_plugin_actions.py`, затем `uv run pytest`
- **Коммит:** `Add the plot.assign action: remember the plot in Core`

### ✅ D7. Тест: `plot.assign` только от API
- **Исполнитель:** haiku
- **Зависит от:** D6
- **Файлы:** `plugin/mcide/src/test/java/dev/codingschool/mcide/actions/PlotAssignActionTest.java`
- **Сделать:** один тест в конце класса.
  - **Имя:** `onlyTheApiItselfAssignsPlots`
  - **Подготовка (уже есть в классе, D6):** поля `plots` (`FakePlots`), `audit`, `action`; хелпер `run(Action, Call)`; `Calls.call(json, owner, workspace, marker)`. В тесте: `UUID player = new UUID(0, 1);` и
    ```java
    Call call = Calls.call("{\"owner\": \"u1\", \"uuid\": \"" + player + "\", \"world\": \"plots\", \"gx\": 1, \"gz\": 0}",
            "u1", WholeWorld.INSTANCE, BlockMarker.NONE);
    ```
    (владелец запроса — ученик `"u1"`, а не `Request.API_OWNER`).
  - **Действие:** `ActionException error = assertThrows(ActionException.class, () -> run(action, call));`
  - **Ожидание:** `assertEquals(ErrorCode.BAD_REQUEST, error.code())`; `assertEquals(Optional.empty(), plots.ofOwner("u1"))`; `assertTrue(audit.isEmpty())`.
  - Импорты, которых нет, добавить (`assertThrows`, `assertTrue`, `ErrorCode`, `ActionException`, `Optional`, `UUID`).
- **Готово, когда:** тест есть и проходит.
- **Проверка:** `cd plugin && ./gradlew :mcide:test --tests "dev.codingschool.mcide.actions.PlotAssignActionTest.onlyTheApiItselfAssignsPlots"`, затем `./gradlew build`
- **Коммит:** `Test that only the API's own request assigns plots`

### ✅ D8. Тест: клетку спавна не выдают
- **Исполнитель:** haiku
- **Зависит от:** D7 (тот же файл)
- **Файлы:** `plugin/mcide/src/test/java/dev/codingschool/mcide/actions/PlotAssignActionTest.java`
- **Сделать:** один тест в конце класса.
  - **Имя:** `theSpawnCellIsNeverAssigned`
  - **Подготовка:** `PlayerMock steve = server.addPlayer("Steve");` (поле `server` и хелпер `assign(owner, player, gx, gz)` есть в классе, D6).
  - **Действие:** `ActionException error = assertThrows(ActionException.class, () -> run(action, assign("u1", steve.getUniqueId(), 0, 0)));`
  - **Ожидание:** `assertEquals(ErrorCode.BAD_REQUEST, error.code())`; `assertEquals(Optional.empty(), plots.ofPlayer(steve.getUniqueId()))`; `assertTrue(audit.isEmpty())`; Steve не перенесён: `assertEquals("world", steve.getWorld().getName())`.
- **Готово, когда:** тест есть и проходит.
- **Проверка:** `cd plugin && ./gradlew :mcide:test --tests "dev.codingschool.mcide.actions.PlotAssignActionTest.theSpawnCellIsNeverAssigned"`, затем `./gradlew build`
- **Коммит:** `Test that the spawn cell is never assigned`

### ✅ D9. Тест: игрок не в игре получает плот
- **Исполнитель:** haiku
- **Зависит от:** D8 (тот же файл)
- **Файлы:** `plugin/mcide/src/test/java/dev/codingschool/mcide/actions/PlotAssignActionTest.java`
- **Сделать:** один тест в конце класса.
  - **Имя:** `aPlayerWhoIsNotOnlineGetsThePlot`
  - **Подготовка:** `UUID offline = new UUID(0, 9);` (такого игрока на сервере нет; игроков не добавлять).
  - **Действие:** `JsonObject result = run(action, assign("u9", offline, 2, -1));`
  - **Ожидание:** `assertEquals(new JsonObject(), result)`; `assertEquals(Optional.of(new PlotCell("plots", 2, -1)), plots.ofPlayer(offline))`; `assertEquals(1, audit.size())`; `assertEquals(new AuditEntry.Party(offline.toString(), offline.toString()), audit.get(0).target())` (имени игрока не в игре нет — вместо него UUID).
- **Готово, когда:** тест есть и проходит.
- **Проверка:** `cd plugin && ./gradlew :mcide:test --tests "dev.codingschool.mcide.actions.PlotAssignActionTest.aPlayerWhoIsNotOnlineGetsThePlot"`, затем `./gradlew build`
- **Коммит:** `Test that a player who is not online gets the plot`

### ✅ D10. `plugin/README.md`: плоты в McIde
- **Исполнитель:** sonnet
- **Зависит от:** D6
- **Файлы:** `plugin/README.md`
- **Сделать:** только места про то, что сделала группа D; остальной текст не трогать.
  1. Таблица пакетов McIde: `server` — ещё `PlayerJoins` (событие `player.join`); `actions` — область `plot` (`PlotActions`: служебные действия API, не команды учеников); `workspace` — `Workspaces` по плоту запроса (`Workspaces.of(Plots)`), `PlayerWorkspaces` по плоту игрока, `Area.of(PlotBounds)`; `protocol` — ещё `Events`.
  2. «Плоты в протоколе»: в абзаце о `plot.assign` уже написано (оркестратор), что игрока не переносит; дописать, что `plot.assign` от ученика (запрос с `owner`) и клетка спавна — `bad_request`, что запись аудита `plot.assign` пишется, когда реестр изменился. Про `plot` в запросе: клетка спавна — `bad_request`; без сервиса `Plots` (Core) поле `plot` не действует.
  3. «Действия, которые уже есть»: абзац «Сейчас у всех рабочая область — весь мир… Когда появятся плоты…» переписать: у запроса с `plot` — плот (`(0, y, 0)` — его северо-западный угол, блоки вне плота — `out_of_workspace`), без `plot` — весь мир.
  4. «Инспектор блоков»: «Сейчас это мировые координаты. С плотами это будут…» → координаты своего плота, блок вне плота (дорога, бордюр, спавн, чужой плот, лобби) — серым «вне твоего плота»; игрок без плота видит мировые.
  5. «Журнал аудита», «Что пишут плагины»: McIde — ещё `plot.assign` (`target` — игрок, в `details` `owner`, `world`, `gx`, `gz`).
  6. «События: плагин сам сообщает API»: `player.join` уже есть (`PlayerJoins`); в таблице кандидатов строку `player.join / player.quit` оставить только про `player.quit`.
  7. «Как добавить действие», п. 2: служебные действия API (не команды `/api/execute`) — в `API_OWN_ACTIONS` теста `tests/test_plugin_actions.py`.
- **Готово, когда:** `grep -n "Когда появятся плоты\|С плотами это будут" plugin/README.md` пусто; README не противоречит коду D1–D6.
- **Проверка:** —
- **Коммит:** `Describe plots in McIde in the plugin README`

### ✅ D11. Ручная проверка в игре
- **Исполнитель:** opus
- **Зависит от:** D1–D10, K
- **Файлы:** — (только отчёт; найденное — новые задания)
- **Сделать:** `cd plugin && ./gradlew build`, `docker compose up -d --build api` (API с группой C, применит миграцию `plots`), `docker compose restart mc`. В логе mc: Core, McIde, Classroom включились; McIde не пишет `No Plots service`. Через `uv run python -m app.cli create-user` — новый ученик с ником, которого ещё нет на сервере (или `docker compose exec api ...`).
  1. Ученик заходит → в логе api `plot.assign`, в `plugins/McIde/audit.log` запись `plot.assign`; игрок остаётся в лобби (не переносится). `/execute in minecraft:plots run tp @s 205 66 70` — середина его плота `(1, 0)`.
  2. Из IDE ученика (координаты от центра плота, после K): `mc.place(0, 0, 0, "stone")` — камень в центре плота (по F3 x 205, y 65, z 70); `mc.get_block(0, -1, 0)` → `grass_block`; `mc.place(-64, 0, -64, "stone")` — проходит (угол, F3 x 141, z 6); `mc.place(-65, 0, 0, "stone")`, `mc.place(64, 0, 0, "stone")` — `out_of_workspace` (бордюр/дорога); `mc.place(0, 255, 0, "stone")` — `out_of_world` «from -129 to 254»; `mc.place(0, 0, 0, "stone", world="world")` — `out_of_workspace` (лобби).
  3. Инспектор: ПКМ пустой рукой по траве в центре плота — `plots: grass_block  x 0  y -1  z 0`; по углу — `x -64  y -1  z -64`; по бордюру — серым «вне твоего плота»; в лобби — тоже «вне твоего плота». Игрок без учётной записи (другой ник) — мировые координаты, плота не получает, остаётся в лобби.
  4. `docker compose restart api` при игроке онлайн → после переподключения в логе api снова `plot.assign` (повтор после `auth`).
  5. Ученик без захода на сервер (третий пользователь) запускает код → «зайди на сервер, чтобы получить плот» (`no_plot`).
- **Готово, когда:** всё совпало; иначе — задания на исправление. Итог записать в это задание (как в B7).
- **Ход (2026-12-07, оркестратор):** образ `api` собран (`docker compose build` падает на entitlement `fs.read` у bake — собран `docker build -t coding_school_api-api .`), `mc` пересоздан с jar после D9. API не стартовал: в `alembic_version` стояла `d3e8cdce4f73` — ревизия отменённой первой попытки C2, применённая к базе раньше (контейнер собирался, пока её файл лежал в рабочей папке). Таблица `plots` совпадала с `4a0cfbe547ca` и была пуста → `alembic_version` переставлен на `4a0cfbe547ca`, API поднялся. Core, McIde, Classroom, FAWE включились (у FAWE только ошибка проверки обновлений — GitHub 403). Повтор после `auth` сработал: игрок онлайн `helloisthatracky` получил плот `(1, 0)`, в `audit.log` — `api.connect` и `plot.assign`. Осталось: пункты 2, 3, 5 — в игре и из IDE, с Максимом.
- **Итог (2026-12-07, после K):** сервер пересобран с jar после группы K, API переподключился сам (`keep_connected`). Максим проверил пункты 2, 3 и 5 в координатах от центра: всё совпало.
- **Коммит:** —

## ✅ Группа K. Координаты плота от центра

**Решение Максима (2026-12-07):** у плота локальные `(0, 0, 0)` — **центр плота, первый блок над травой**. x и z
ученика — от −64 до 63 (`x = 0` — мировая `135·gx + 70`); высота сдвинута на 65: мировая `y = локальная + 65`
(трава — `y −1`, низ мира — `y −129`, верх — `y 254`). У рабочей области «весь мир» (`WholeWorld`, запрос без
`plot`) координаты не меняются. Базовый коммит детализации — `b6329fb`. Зависит от D1–D10; D11 (ручная проверка)
идёт **после** K.

Общее для группы (в «Файлах» `.../` = `plugin/mcide/src/main/java/dev/codingschool/mcide/`,
`T/` = `plugin/mcide/src/test/java/dev/codingschool/mcide/`):

- **Откуда 65.** Высота травы — знание Core (`PlotTerrain.SURFACE_Y = 64`). Поэтому `PlotBounds` (`plugin/api`)
  получает пятый компонент `floorY` — мировая `y` первого блока над землёй плота, а Core заполняет его константой
  `PlotGrid.FLOOR_Y = 65` (K1). McIde число 65 не хардкодит: `Area.of(PlotBounds)` берёт центр и `floorY` из
  `PlotBounds` (K4).
- **`Area` = границы + начало координат.** Канонический конструктор записи —
  `Area(worldName, minX, minZ, sizeX, sizeZ, originX, originY, originZ)`; старый конструктор из пяти чисел
  остаётся и значит «начало в северо-западном углу, высота не сдвинута» (`originX = minX`, `originY = 0`,
  `originZ = minZ`). Поэтому тесты, которые строят `new Area("world", 256, 128, 128, 128)`, не меняются (K2).
- **Высота.** `Call.blockPos` уже переводит координаты через `Workspace.toWorld`, так что после K2 в
  `Heights.check` приходит мировая `y`. Исключение — `PlayerTeleportAction`: он проверяет локальную `y` из
  аргументов (ошибка проявится, как только `y` сдвинется; чинит K3). Текст `out_of_world` называет пределы
  в координатах ученика (K3, единственное изменение текста существующей ошибки в этой группе, правило 3).
- **Тесты с координатами плота** (`FakePlots` и `Area.of`) в K4 меняют ожидаемые числа — это и есть решение
  Максима, а не ослабление (исключение из правила 7, названо в K4). Тесты с `WholeWorld` и с `Area` из пяти
  чисел не меняются: они и проверяют, что «весь мир» остался как был.
- **Фронт и примеры** (K10–K13): ученик всегда работает на плоту (без плота — `no_plot`), поэтому значения и
  примеры с высотами переводятся в координаты плота: «на траве» = `y 0`, «трава под ногами» = `y −1`.
  Генераторы блоков не меняются; снапшоты `tests/js/constructor/programs.test.js.snapshot` строятся из
  программ теста, а не из значений блоков, и меняться не должны.
- Порядок: K1 → K2 → K3 → K4 → (K5) и (K6 → K7 → K8 → K9), K14 — после K4. K10, K11, K12, K13 ни от чего не
  зависят и не пересекаются по файлам ни друг с другом, ни с плагинной частью.

### ✅ K1. `PlotBounds.floorY` и центр плота (`plugin/api`, Core)
- **Исполнитель:** sonnet
- **Зависит от:** —
- **Файлы:** `plugin/api/src/main/java/dev/codingschool/api/plots/PlotBounds.java`, `plugin/api/src/test/java/dev/codingschool/api/plots/PlotBoundsTest.java`, `plugin/core/src/main/java/dev/codingschool/core/plots/PlotGrid.java`, `plugin/core/src/test/java/dev/codingschool/core/plots/PlotGridTest.java`, `plugin/core/src/test/java/dev/codingschool/core/world/PlotTerrainTest.java`, `T/testing/FakePlots.java`, `T/workspace/WorkspaceTest.java`
- **Сделать:**
  1. `PlotBounds`: пятый компонент `int floorY` после `size`. Javadoc `@param floorY`: the world y of the first
     block above the plot's ground, where a student's local y = 0 is. Проверок для `floorY` нет. Два метода:
     `public int centerX()` → `originX + size / 2` и `public int centerZ()` → `originZ + size / 2`; Javadoc: the x
     (z) of the plot's centre column, where a student's local x (z) = 0 is; for an even size, the east (south)
     one of the two middle columns. В Javadoc записи (первый абзац) ничего не убирать.
  2. `PlotGrid`: новая константа перед `SPAWN_X`:
     `/** The y of the first block above the grass: a student's local y = 0 on a plot. */ public static final int FLOOR_Y = 65;`
     `SPAWN_Y` = `FLOOR_Y` (Javadoc `SPAWN_Y` не менять). `bounds(cell)` → `new PlotBounds(cell.world(), STEP * cell.gx() + OFFSET, STEP * cell.gz() + OFFSET, PLOT, FLOOR_Y)`.
  3. Механически дописать пятый аргумент: `PlotBoundsTest` — `new PlotBounds("plots", 6, 6, 128)` →
     `(..., 128, 65)`, `new PlotBounds("", 0, 0, 1)` → `(..., 1, 0)`, `new PlotBounds("plots", 0, 0, 0)` → `(..., 0, 0)`;
     `PlotGridTest.boundsStartAtTheGridOffset` — у трёх ожидаемых `PlotBounds` пятый аргумент `65`;
     `FakePlots.bounds` → `new PlotBounds(cell.world(), 135 * cell.gx() + 6, 135 * cell.gz() + 6, 128, 65)`;
     `WorkspaceTest.areaOfPlotBounds` — `Area.of(new PlotBounds("plots", 6, 6, 128, 65))`, ожидание то же
     (`new Area("plots", 6, 6, 128, 128)`: `Area.of` пока не трогаем).
  4. Новые проверки:
     - `PlotGridTest.constantsMatchTheGeometry`: ещё строка `assertEquals(65, PlotGrid.FLOOR_Y);`;
     - `PlotBoundsTest.theCentreAndTheFloorOfAPlot`: `PlotBounds bounds = new PlotBounds("plots", 141, 6, 128, 65);` →
       `assertEquals(205, bounds.centerX())`, `assertEquals(70, bounds.centerZ())`, `assertEquals(65, bounds.floorY())`;
     - `PlotTerrainTest.theFloorIsTheFirstAirAboveTheGrass` (пакет `dev.codingschool.core.world`, `SURFACE_Y` виден):
       `assertEquals(PlotTerrain.SURFACE_Y + 1, PlotGrid.FLOOR_Y)`; `assertEquals(Material.GRASS_BLOCK, PlotTerrain.blockAt(Part.PLOT, PlotGrid.FLOOR_Y - 1))`;
       `assertNull(PlotTerrain.blockAt(Part.PLOT, PlotGrid.FLOOR_Y))`. Импорт `dev.codingschool.core.plots.PlotGrid` добавить.
- **Готово, когда:** `./gradlew build` зелёный; новых тестов 2 (`PlotBoundsTest`, `PlotTerrainTest`) и одна
  проверка в `PlotGridTest`; `grep -rn "new PlotBounds(" plugin --include=*.java` — везде пять аргументов.
- **Проверка:** `cd plugin && ./gradlew build`
- **Коммит:** `Give plot bounds the floor height and the centre of the plot`

### ✅ K2. `Workspace.originY`, `Area` с отдельным началом координат
- **Исполнитель:** sonnet
- **Зависит от:** K1 (тот же `WorkspaceTest`)
- **Файлы:** `.../workspace/Workspace.java`, `.../workspace/WholeWorld.java`, `.../workspace/Area.java`, `T/workspace/WorkspaceTest.java`
- **Сделать:**
  1. `Workspace`: новый метод `/** World y of local y = 0. */ int originY();` после `originX()`. `toWorld(BlockPos)`:
     `new BlockPos(local.x() + originX(), local.y() + originY(), local.z() + originZ())`; `toLocal(BlockPos)`:
     `y - originY()`; так же оба `Vec3`-метода. Проверка `contains` и тексты `out_of_workspace` — без изменений.
     Javadoc интерфейса: вместо «local `(0, y, 0)` is the world column `(originX, originZ)`. Height is not
     shifted.» — «local `(0, 0, 0)` is the world block `(originX, originY, originZ)`: a plot counts from its
     centre, one block above the grass; the whole world keeps world coordinates.» Остальной текст оставить.
  2. `WholeWorld`: `originY()` → `0`.
  3. `Area` — компоненты записи `(String worldName, int minX, int minZ, int sizeX, int sizeZ, int originX, int originY, int originZ)`.
     Javadoc `@param`: `minX` — the smallest world x of the area, its west edge; `minZ` — the smallest world z,
     its north edge; `originX`/`originY`/`originZ` — world x/y/z of local 0. Компактный конструктор — те же
     проверки. Второй конструктор:
     ```java
     /** An area whose local (0, y, 0) is its north-west corner, with height not shifted. */
     public Area(String worldName, int minX, int minZ, int sizeX, int sizeZ) {
         this(worldName, minX, minZ, sizeX, sizeZ, minX, 0, minZ);
     }
     ```
     `contains` → по `minX`/`minZ`. `Area.of(PlotBounds)` в этом задании не меняется по смыслу:
     `new Area(bounds.world(), bounds.originX(), bounds.originZ(), bounds.size(), bounds.size())` (угол, высота как есть).
  4. `WorkspaceTest`, новые тесты (существующие не трогать):
     - `aFiveNumberAreaCountsFromItsCorner`: `assertEquals(new Area("world", 128, -128, 128, 128, 128, 0, -128), new Area("world", 128, -128, 128, 128))`; `assertEquals(0, new Area("world", 128, -128, 128, 128).originY())`;
     - `areaShiftsHeightAndCountsFromItsOrigin`: `Area plot = new Area("plots", 141, 6, 128, 128, 205, 65, 70);` →
       `toWorld(new BlockPos(0, 0, 0))` = `new BlockPos(205, 65, 70)`; `toWorld(new BlockPos(-64, -1, -64))` = `(141, 64, 6)`;
       `toWorld(new BlockPos(63, 254, 63))` = `(268, 319, 133)`; `toLocal(new BlockPos(141, 64, 6))` = `(-64, -1, -64)`;
       для `(-65, 0, 0)`, `(64, 0, 0)`, `(0, 0, -65)`, `(0, 0, 64)` — `ActionException` с `ErrorCode.OUT_OF_WORKSPACE`;
     - `exactPositionsAreShiftedInHeightToo`: тот же `plot`; `toWorld(new Vec3(0.5, 0.0, -0.5))` = `new Vec3(205.5, 65.0, 69.5)`;
       `toLocal(new Vec3(205.5, 65.0, 69.5))` = `new Vec3(0.5, 0.0, -0.5)`; `toWorld(new Vec3(64.0, 0.0, 0.0))` бросает `ActionException`;
     - `wholeWorldKeepsExactPositionsAndHeight`: `assertEquals(0, WholeWorld.INSTANCE.originY())`;
       `Vec3 pos = new Vec3(-30_000.5, -64.0, 12_345.25);` → `toWorld(pos)` и `toLocal(pos)` равны `pos`.
- **Готово, когда:** `./gradlew build` зелёный; в `WorkspaceTest` на 4 теста больше, старые не менялись;
  `grep -rn "Height is not shifted" plugin` пусто.
- **Проверка:** `cd plugin && ./gradlew build`
- **Коммит:** `Let a workspace shift height and count from its own origin`

### ✅ K3. Высота: проверять мировую, называть пределы в координатах ученика
- **Исполнитель:** sonnet
- **Зависит от:** K2
- **Файлы:** `.../rules/Heights.java`, `.../actions/world/blocks/FillAction.java`, `.../actions/world/blocks/GetBlockAction.java`, `.../actions/world/blocks/PlaceAction.java`, `.../actions/world/blocks/PlaceManyAction.java`, `.../actions/world/effects/DropItemAction.java`, `.../actions/world/effects/PlaySoundAction.java`, `.../actions/world/effects/SpawnParticleAction.java`, `.../actions/world/entities/EntityMoveToAction.java`, `.../actions/world/entities/EntityNearbyAction.java`, `.../actions/world/entities/EntityTeleportAction.java`, `.../actions/world/entities/SpawnEntityAction.java`, `.../actions/player/PlayerTeleportAction.java`, `T/actions/ActionsTest.java`
- **Сделать:**
  1. `Heights.check(World world, Workspace workspace, int worldY)` вместо `check(World, int)` (старую подпись
     удалить). Проверка — как была, по мировой `worldY`. Текст: `"y must be from " + (world.getMinHeight() - workspace.originY()) + " to " + (world.getMaxHeight() - 1 - workspace.originY()) + " in world '" + world.getName() + "'"`
     (у `WholeWorld` текст прежний). Javadoc: проверяет мировую высоту; пределы в тексте — в координатах
     рабочей области, как их пишет ученик.
  2. 13 вызовов (`grep -rn "Heights.check" plugin/mcide/src/main`): вторым аргументом `call.workspace()`
     (в `PlaceManyAction` — `one.workspace()`). В `PlayerTeleportAction`: `Heights.check(destinationWorld, call.workspace(), (int) Math.floor(target.y()))`
     — мировая `y` из `target`, а не локальная `y` из аргументов. Ответ `PlayerTeleportAction` (локальные `x`, `y`, `z` из аргументов) не менять.
  3. `ActionsTest`, два теста после `teleportStaysWithinTheWorldsHeight` (мир `"world"` в MockBukkit — от −64 до 319):
     - `heightIsCheckedInTheWorldAndToldInLocalNumbers`: `Area plot = new Area("world", 0, 0, 128, 128, 64, 65, 64);`
       `run(new PlaceAction(), call("{\"x\": 0, \"y\": 254, \"z\": 0, \"block\": \"stone\"}", plot))` и то же с `"y": -129`
       → `Material.STONE` в `world.getBlockAt(64, 319, 64)` и в `world.getBlockAt(64, -64, 64)`; для `"y": 255` и
       `"y": -130` — `ActionException` с `OUT_OF_WORLD` и `getMessage()` = `"y must be from -129 to 254 in world 'world'"`;
       в «весь мир» `call("{\"x\": 0, \"y\": 320, \"z\": 0, \"block\": \"stone\"}")` — `getMessage()` = `"y must be from -64 to 319 in world 'world'"`;
     - `teleportOnAShiftedAreaChecksTheWorldsHeight`: `PlayerMock steve = server.addPlayer("Steve"); steve.teleport(new Location(world, 0, 10, 0));`
       тот же `plot`; `JsonObject result = run(new PlayerTeleportAction(), call("{\"player\": \"Steve\", \"x\": 0.5, \"y\": 0, \"z\": -0.5}", plot));`
       → у Steve `x` 64.5, `y` 65.0, `z` 63.5; `result.get("y").getAsDouble()` = 0.0. Затем для `"y": 255` и `"y": -130`
       (x 0.5, z -0.5) — `OUT_OF_WORLD`, Steve остался на `y` 65.0 (без исправления п. 2 `y 255` прошёл бы проверку).
- **Готово, когда:** `./gradlew build` зелёный; в `ActionsTest` на 2 теста больше, старые не менялись;
  `grep -rn "Heights.check(" plugin/mcide/src/main | grep -v "workspace()"` находит только объявление в `Heights.java`;
  `grep -rn "Math.floor(y)" plugin/mcide/src/main` пусто.
- **Проверка:** `cd plugin && ./gradlew :mcide:test --tests "dev.codingschool.mcide.actions.ActionsTest"`, затем `./gradlew build`
- **Коммит:** `Check the world height and name the limits in the student's coordinates`

### ✅ K4. Плот считает координаты от центра над травой ⚠ контракт
- **Исполнитель:** sonnet
- **Зависит от:** K1, K3
- **Файлы:** `.../workspace/Area.java`, `T/workspace/WorkspaceTest.java`, `T/inspect/InspectorTest.java`
- **Сделать:** (смысл координат в запросе с `plot` — решение Максима 2026-12-07; формат протокола не меняется)
  1. `Area.of(PlotBounds bounds)` → `new Area(bounds.world(), bounds.originX(), bounds.originZ(), bounds.size(), bounds.size(), bounds.centerX(), bounds.floorY(), bounds.centerZ())`.
     Javadoc: the square of a plot from Core as a workspace; local `(0, 0, 0)` is the plot's centre column, the
     first block above its ground (`PlotBounds.floorY`), so x and z go from −size/2 to size/2 − 1.
  2. Ожидания с плотом (новые числа — решение Максима, правило 7 тут не нарушается):
     - `WorkspaceTest.areaOfPlotBounds`: `Area.of(new PlotBounds("plots", 6, 6, 128, 65))` = `new Area("plots", 6, 6, 128, 128, 70, 65, 70)`;
     - `WorkspaceTest.aRequestsPlotIsItsWorkspace`: ожидание `new Area("plots", 141, -129, 128, 128, 205, 65, -65)`;
     - `WorkspaceTest.aPlayerSeesTheirPlotOrTheWholeWorld`: ожидание `new Area("plots", 141, 6, 128, 128, 205, 65, 70)`;
     - `InspectorTest.theInspectorShowsCoordinatesOfThePlayersPlot`: угол → `"plots: stone  x -64  y -1  z -64"`;
       бордюр → `"plots: stone  x -65  y -1  z -64  (вне твоего плота)"`; лобби → `"stone  x -200  y -1  z -65  (вне твоего плота)"`;
     - `InspectorTest.thePluginShowsCoordinatesOfThePlayersPlot`: `"plots: stone  x -64  y -1  z -64"`.
     `aPlayerWithoutAPlotSeesWorldCoordinates` и тесты с `Area` из пяти чисел не менять.
  3. Новый `WorkspaceTest.aPlotCountsFromItsCentreAboveTheGrass`: `Area plot = Area.of(new FakePlots().bounds(new PlotCell("plots", 1, 0)));`
     → `toWorld(new BlockPos(0, 0, 0))` = `(205, 65, 70)`; `toWorld(new BlockPos(-64, -1, -64))` = `(141, 64, 6)`;
     `toWorld(new BlockPos(63, 254, 63))` = `(268, 319, 133)`; `(64, 0, 0)` и `(-65, 0, 0)` — `OUT_OF_WORKSPACE`.
- **Готово, когда:** `./gradlew build` зелёный; тестов McIde на 1 больше; в изменённых старых тестах поменялись
  только ожидаемые числа из п. 2.
- **Проверка:** `cd plugin && ./gradlew build`
- **Коммит:** `Count plot coordinates from the centre, one block above the grass`

### ✅ K5. Тест: инспектор — центр плота и трава под ним
- **Исполнитель:** haiku
- **Зависит от:** K4
- **Файлы:** `T/inspect/InspectorTest.java`
- **Сделать:** один тест сразу после `aPlayerWithoutAPlotSeesWorldCoordinates`.
  - **Имя:** `theCentreOfThePlotIsZero`
  - **Подготовка (уже есть):** поля `server`, `player` (язык `ru-RU`); хелперы `listen(PlayerWorkspaces)`,
    `rightClick(block, hand)`, `nextActionBar()`; импорты `FakePlots`, `PlotCell`, `PlayerWorkspaces`, `World`,
    `Block`, `Material`, `EquipmentSlot` уже есть. Клетка `("plots", 1, 0)` у `FakePlots` — центр в мировых
    `(205, 65, 70)`. В тесте:
    ```java
    World plots = server.addSimpleWorld("plots");
    FakePlots fake = new FakePlots();
    fake.assign("u1", player.getUniqueId(), new PlotCell("plots", 1, 0));
    listen(PlayerWorkspaces.of(fake));
    Block centre = plots.getBlockAt(205, 65, 70);
    centre.setType(Material.STONE);
    Block grass = plots.getBlockAt(205, 64, 70);
    grass.setType(Material.GRASS_BLOCK);
    ```
  - **Действие и ожидание** (по очереди):
    1. `rightClick(centre, EquipmentSlot.HAND);` → `assertEquals("plots: stone  x 0  y 0  z 0", nextActionBar());`
    2. `rightClick(grass, EquipmentSlot.HAND);` → `assertEquals("plots: grass_block  x 0  y -1  z 0", nextActionBar());`
  - Между частями строки — по два пробела, как в соседних тестах.
- **Готово, когда:** тест есть и проходит; других изменений нет.
- **Проверка:** `cd plugin && ./gradlew :mcide:test --tests "dev.codingschool.mcide.inspect.InspectorTest.theCentreOfThePlotIsZero"`, затем `./gradlew build`
- **Коммит:** `Test that the inspector shows the centre of the plot as zero`

### ✅ K6. Тест: `get_block` на плоту отвечает в координатах плота
- **Исполнитель:** haiku
- **Зависит от:** K4
- **Файлы:** `T/actions/ActionsTest.java`
- **Сделать:** один тест сразу после `getBlockDescribesTheBlockInLocalCoordinates`.
  - **Имя:** `getBlockOnAPlotAnswersInPlotCoordinates`
  - **Подготовка (уже есть):** поля `server`, `world` (мир `"world"`); хелперы `run(action, call)`,
    `failure(action, call)`, `call(json, workspace)` (статический импорт из `Calls`); импорты `Area`, `Material`,
    `JsonObject`, `GetBlockAction`, `ErrorCode`. Добавить импорт `dev.codingschool.api.plots.PlotBounds`. В тесте:
    ```java
    Area plot = Area.of(new PlotBounds("world", 128, 0, 128, 65));  // centre (192, 65, 64)
    world.getBlockAt(192, 64, 64).setType(Material.GLASS);
    ```
  - **Действие:** `JsonObject result = run(new GetBlockAction(), call("{\"x\": 0, \"y\": -1, \"z\": 0}", plot));`
  - **Ожидание:** `assertEquals("minecraft:glass", result.get("block").getAsString())`; `assertEquals("world", result.get("world").getAsString())`;
    `assertEquals(0, result.get("x").getAsInt())`; `assertEquals(-1, result.get("y").getAsInt())`; `assertEquals(0, result.get("z").getAsInt())`;
    и `assertEquals(ErrorCode.OUT_OF_WORKSPACE, failure(new GetBlockAction(), call("{\"x\": 64, \"y\": 0, \"z\": 0}", plot)))`.
- **Готово, когда:** тест есть и проходит.
- **Проверка:** `cd plugin && ./gradlew :mcide:test --tests "dev.codingschool.mcide.actions.ActionsTest.getBlockOnAPlotAnswersInPlotCoordinates"`, затем `./gradlew build`
- **Коммит:** `Test that get_block on a plot answers in plot coordinates`

### ✅ K7. Тест: `player.position` на плоту — от центра
- **Исполнитель:** haiku
- **Зависит от:** K6 (тот же файл)
- **Файлы:** `T/actions/ActionsTest.java`
- **Сделать:** один тест сразу после `positionReportsWhereThePlayerIs`.
  - **Имя:** `positionOnAPlotIsCountedFromItsCentre`
  - **Подготовка:** как в K6 (импорт `PlotBounds` уже добавлен K6; `PlayerMock`, `Location`, `PlayerPositionAction` импортированы):
    ```java
    Area plot = Area.of(new PlotBounds("world", 128, 0, 128, 65));  // centre (192, 65, 64)
    PlayerMock steve = server.addPlayer("Steve");
    steve.teleport(new Location(world, 192.5, 65.0, 63.25, 90f, 0f));
    ```
  - **Действие:** `JsonObject result = run(new PlayerPositionAction(), call("{\"player\": \"Steve\"}", plot));`
  - **Ожидание:** `x` = 0.5, `y` = 0.0, `z` = -0.75 (`getAsDouble()`); `block_x` = 0, `block_y` = 0, `block_z` = -1 (`getAsInt()`).
- **Готово, когда:** тест есть и проходит.
- **Проверка:** `cd plugin && ./gradlew :mcide:test --tests "dev.codingschool.mcide.actions.ActionsTest.positionOnAPlotIsCountedFromItsCentre"`, затем `./gradlew build`
- **Коммит:** `Test that the player's position on a plot counts from its centre`

### ✅ K8. Тест: `spawn_entity` на плоту — мировая точка и ответ
- **Исполнитель:** haiku
- **Зависит от:** K7 (тот же файл)
- **Файлы:** `T/actions/ActionsTest.java`
- **Сделать:** один тест сразу после `spawnEntitySpawnsAMobInTheCentreOfTheBlock`.
  - **Имя:** `spawnEntityOnAPlotAnswersInPlotCoordinates`
  - **Подготовка:** `Area plot = Area.of(new PlotBounds("world", 128, 0, 128, 65));` (импорты `SpawnEntityAction`, `Set`, `Location` уже есть).
  - **Действие:** `JsonObject result = run(new SpawnEntityAction(50, Set.of()), call("{\"x\": 0, \"y\": 0, \"z\": -64, \"entity\": \"pig\"}", plot));`
  - **Ожидание:** `result` — `x` 0.5, `y` 0.0, `z` -63.5 (`getAsDouble()`); `assertEquals(1, world.getEntities().size())`;
    `Location at = world.getEntities().get(0).getLocation();` → `at.getX()` = 192.5, `at.getY()` = 65.0, `at.getZ()` = 0.5.
- **Готово, когда:** тест есть и проходит.
- **Проверка:** `cd plugin && ./gradlew :mcide:test --tests "dev.codingschool.mcide.actions.ActionsTest.spawnEntityOnAPlotAnswersInPlotCoordinates"`, затем `./gradlew build`
- **Коммит:** `Test that spawn_entity on a plot answers in plot coordinates`

### ✅ K9. Тест: «весь мир» отвечает мировыми координатами
- **Исполнитель:** haiku
- **Зависит от:** K8 (тот же файл)
- **Файлы:** `T/actions/ActionsTest.java`
- **Сделать:** один тест в конце класса.
  - **Имя:** `theWholeWorldKeepsWorldCoordinates`
  - **Подготовка:** `call(json)` из `Calls` без рабочей области — это `WholeWorld`. В тесте:
    ```java
    world.getBlockAt(5, 64, -7).setType(Material.GLASS);
    PlayerMock steve = server.addPlayer("Steve");
    steve.teleport(new Location(world, 140.5, 20.0, -3.25));
    ```
  - **Действие:** `JsonObject block = run(new GetBlockAction(), call("{\"x\": 5, \"y\": 64, \"z\": -7}"));` и
    `JsonObject position = run(new PlayerPositionAction(), call("{\"player\": \"Steve\"}"));`
  - **Ожидание:** `block`: `"minecraft:glass"` в `block`, `x` 5, `y` 64, `z` -7 (`getAsInt()`); `position`: `x` 140.5,
    `y` 20.0, `z` -3.25 (`getAsDouble()`), `block_y` 20 (`getAsInt()`).
- **Готово, когда:** тест есть и проходит.
- **Проверка:** `cd plugin && ./gradlew :mcide:test --tests "dev.codingschool.mcide.actions.ActionsTest.theWholeWorldKeepsWorldCoordinates"`, затем `./gradlew build`
- **Коммит:** `Test that the whole world keeps world coordinates`

### ✅ K10. Объяснение `out_of_world` в McConstructor — высоты плота
- **Исполнитель:** sonnet
- **Зависит от:** —
- **Файлы:** `static/js/constructor/errors.js`, `web/src/core/constructor/errors.ts`, `tests/js/constructor/errors.test.js`, `web/tests/core/constructor/errors.test.ts`
- **Сделать:** (пара старый ↔ новый фронт, тексты символ в символ; минус — `−`, U+2212, как сейчас)
  1. Запись `out_of_world` в `EXPLANATIONS` (оба файла):
     - ru: `Слишком высоко или слишком низко: на плоту y можно от −129 до 254, а 0 — сразу над травой.`
     - pt-br: `Alto ou baixo demais: no terreno o y pode ir de −129 a 254, e 0 fica logo acima da grama.`
  2. В обоих тестах проверку `/−64 a 319/` заменить на `/−129 a 254/`.
- **Готово, когда:** `grep -rn "−64 до 319\|−64 a 319" static web/src tests/js web/tests` пусто; проверки зелёные.
- **Проверка:** `npm test`; `cd web && npm run typecheck && npm run lint && npm run format:check && npm test && npm run build`
- **Коммит:** `Explain out_of_world with the heights of a plot`

### ✅ K11. Значения и примеры блоков McConstructor — высоты плота
- **Исполнитель:** sonnet
- **Зависит от:** —
- **Файлы:** в `static/js/constructor/blocks/` и парой в `web/src/core/constructor/blocks/` (`.js` ↔ `.ts`):
  `entities/entity-move-to`, `entities/entity-teleport`, `entities/entity-walk-to`, `entities/entity`,
  `entities/spawn-entity`, `events/wait-until`, `loops/builtins`, `loops/repeat-until`, `loops/repeat-while`,
  `player/teleport`, `world/drop-item`, `world/fill`, `world/get-block`, `world/material-id`, `world/particle`,
  `world/place`, `world/play-sound`, `world/sound`, `world/spawn-particle` (38 файлов); ещё
  `static/js/constructor/program.js`, `web/src/core/constructor/program.ts`, `docs/adding-a-block.md`
- **Сделать:** меняются только числа входа `Y`/`Y1`/`Y2` в `toolbox` и `examples` и те же числа в `python`
  примеров; генераторы, тексты и остальные входы не трогать. В каждом `.ts` — то же, что в паре `.js`.
  | файл | toolbox | примеры (вход и `python`) |
  |---|---|---|
  | `world/place` | 64 → 0 | 64 → 0 (оба: `place(10, 0, -3, …)`, `place(7 / 2, 0, 0, …)`) |
  | `world/get-block` | 63 → -1 | 63 → -1 (все три: `get_block(0, -1, 0)`, `place(0, -1, 0, …)`) |
  | `world/fill` | Y1 64 → 0, Y2 66 → 2 | Y1 64 → 0, Y2 64 → 0 (`fill(0, 0, 0, 5, 0, 5, "stone")`) |
  | `world/material-id`, `world/particle`, `world/sound` | — | 64 → 0 |
  | `world/play-sound`, `world/drop-item` | 70 → 1 | 64 → 0 |
  | `world/spawn-particle` | 70 → 1 | 65 → 1 |
  | `entities/spawn-entity` | 70 → 0 | 65 → 0 |
  | `entities/entity` | — | 64 → 0 |
  | `entities/entity-move-to`, `entity-teleport`, `entity-walk-to` | 65 → 0 | 65 → 0 |
  | `events/wait-until`, `loops/repeat-until`, `loops/repeat-while`, `loops/builtins` | — | 64 → 0 |
  | `player/teleport` | 70 → 0 | 80 → 10 (`teleport(5, 10, -5)`) |

  Отрицательное число входа — `shadowNumber(-1)`; в `python` оно пишется `-1` (как `-3` в `place(10, 64, -3, …)`
  сейчас). В комментарии `program.js` / `program.ts` (строка 12) `place(0, 64, 0, "stone")` → `place(0, 0, 0, "stone")`.
  В `docs/adding-a-block.md` в примере `spawn_entity` (строки ~104, 118, 120) `64` → `0`.
  После правки: `npm test`, затем `npm run test:update` и `git diff --stat tests/js` — снапшоты не должны
  измениться (программы снапшотов не берут значения блоков). Изменились — остановиться и описать в отчёте.
- **Готово, когда:** `grep -rnE "Y[12]?: shadowNumber\((6[3-9]|70|80)\)" static/js/constructor/blocks web/src/core/constructor/blocks` пусто;
  `grep -rnE "python:.*\b(6[3-9]|70|80)\b" static/js/constructor/blocks web/src/core/constructor/blocks` находит только `give("oak_planks", 64)` (пара);
  все проверки зелёные, diff снапшотов пуст.
- **Проверка:** `npm test`; `npm run test:update` + `git diff --stat tests/js`; `cd web && npm run typecheck && npm run lint && npm run format:check && npm test && npm run build`
- **Коммит:** `Use plot heights in the default values and examples of the blocks`

### ✅ K12. Примеры с высотой в подсказках IDE и `pylib`
- **Исполнитель:** sonnet
- **Зависит от:** —
- **Файлы:** `pylib/atlantic_school/world/blocks.py`, `static/js/ide/mc-docs.js`, `web/src/core/ide/mc-docs.ts`
- **Сделать:** (`pylib/atlantic_school/world/entities.py` не трогать — там чужие незакоммиченные правки)
  1. `blocks.py`, docstring `place_many`, `Args: blocks:` — пример `[[0, 64, 0, "stone"], [1, 64, 0, "glass"]]` →
     `[[0, 0, 0, "stone"], [1, 0, 0, "glass"]]`.
  2. `mc-docs.js` / `mc-docs.ts` (пара): тот же пример в `place_many` на ru и pt-br; сниппет `wall`:
     `mc.world.place(${1:x}, ${3:y} + 64, 0, …)` → `mc.world.place(${1:x}, ${3:y}, 0, …)`.
- **Готово, когда:** `grep -rn "0, 64, 0\|y} + 64" pylib/atlantic_school static/js/ide web/src/core/ide` пусто; проверки зелёные.
- **Проверка:** `uv run pytest`; `npm test`; `cd web && npm run typecheck && npm run lint && npm run format:check && npm test && npm run build`
- **Коммит:** `Use plot heights in the examples of the IDE hints`

### ✅ K13. `command_examples.json` — высоты плота
- **Исполнитель:** sonnet
- **Зависит от:** —
- **Файлы:** `app/schemas/command_examples.json`, `web/src/api/openapi.json`, `web/src/api/schema.ts`
- **Сделать:** запросы `/api/execute` всегда идут с плотом, поэтому примеры Swagger — в координатах плота.
  Примеры написаны для суперплоского мира (трава на −61), сдвиг — **+60** для каждого `y`, `y1`, `y2`
  (−61 → −1, −60 → 0, −59 → 1, −56 → 4, −55 → 5): `world.place`, `world.place.states`, `world.fill`,
  `world.fill.hollow`, `world.place_many` (все три), `world.get_block`, `world.spawn_entity`,
  `world.spawn_entity.named`, `world.entity_teleport`, `world.entity_move_to`, `world.drop_item`,
  `world.spawn_particle`, `world.play_sound`, `player.teleport`. `world.entity_nearby`: `"y": 64` → `"y": 0`.
  Пример `world.place.nether` **удалить** (решение 7: Незера не будет). Затем `cd web && npm run gen`.
- **Готово, когда:** `grep -n '"y[12]\?": -\?6[0-9]\|-5[5-9]' app/schemas/command_examples.json` пусто
  и `grep -n nether app/schemas/command_examples.json` пусто; `uv run pytest` зелёный (в т. ч. `tests/test_openapi_spec.py`); сгенерированное в коммите.
- **Проверка:** `uv run pytest`; `cd web && npm run gen && npm run typecheck && npm run lint && npm run format:check && npm test && npm run build`
- **Коммит:** `Use plot heights in the command examples`

### ✅ K14. `plugin/README.md`: координаты плота от центра ⚠ контракт
- **Исполнитель:** sonnet
- **Зависит от:** K4
- **Файлы:** `plugin/README.md`
- **Сделать:** только эти места:
  1. «Плоты в протоколе»: в примере запроса `"y": 65` → `"y": 0`. Фразу «локальное `(0, y, 0)` — мировые
     `(135·gx + 6, y, 135·gz + 6)`» заменить: локальное `(0, 0, 0)` — центр плота, первый блок над травой:
     мировые `(135·gx + 70, 65, 135·gz + 70)`; x и z ученика — от −64 до 63, мировая `y` = локальная + 65
     (трава — `y −1`, бедрок — `y −129`, верх мира — `y 254`). Число 65 — `PlotBounds.floorY` из Core.
  2. «Действия, которые уже есть», абзац о координатах: «`(0, y, 0)` — его северо-западный угол» → «`(0, 0, 0)` —
     центр плота над травой, высота сдвинута на 65». Добавить фразу: высоту плагин проверяет мировую, а текст
     `out_of_world` называет пределы в координатах ученика (на плоту `y` от −129 до 254).
  3. JSON-ответы в описаниях действий — как у ученика на плоту: `"world": "world"` → `"world": "plots"` и
     высоты +60 в строках с `"y": -61` (→ −1), `"y": -60` / `-60.0` (→ 0 / 0.0), `"y": -59` (→ 1), `"block_y": -60` (→ 0)
     (`get_block`, `spawn_entity`, `entity_position`, `drop_item`, `spawn_particle`, `play_sound`, `player.position`);
     `entity_nearby`: `"y": 64.0` → `"y": 0.0`; `player.teleport`: `{"player": "Steve", "world": "plots", "x": 10.0, "y": 5.0, "z": -20.0}`
     (x 100 вне плота). Пример запроса в разделе «Протокол» (без `plot`, строка с `"y": -61` и `"owner"`) не трогать — это весь мир.
  4. «Инспектор блоков»: пример строки `oak_log  x 12  y 64  z -5` → `oak_log  x 12  y 0  z -5`.
  5. «Как добавить действие», п. 1: «высоту — через `Heights.check`» → «высоту — через `Heights.check(world, call.workspace(), y)` (мировая `y` из `call.blockPos`)».
- **Готово, когда:** `grep -n "северо-западный\|135·gx + 6\|\"y\": -6[01]\|\"y\": -59" plugin/README.md` находит только строку запроса в «Протоколе»; README не противоречит коду K1–K4.
- **Проверка:** —
- **Коммит:** `Describe plot coordinates from the centre in the plugin README`

## Группа E. Защита плотов

Цель: руками (Classroom, `BuildArea`) в мире `plots` можно строить и ломать только на своём плоту; бордюр, дорога,
спавн, чужие плоты закрыты при любом режиме `/build`, игроку без плота — весь мир `plots`. В лобби и других мирах
Classroom область не ограничивает (решение 4: лобби Максим закрывает правами сервера). Базовый коммит детализации —
`38cd166`.

Общее для группы (в «Файлах» `.../` = `plugin/classroom/src/main/java/dev/codingschool/classroom/`, тесты — из
`plugin/classroom/src/test/java/dev/codingschool/classroom/`):

- **Classroom видит Core только через `plugin/api`:** `Plots`, `PlotCell`, `PlotBounds` (`dev.codingschool.api.plots`).
  Классы `dev.codingschool.core.*` в Classroom (и в его тестах) не импортировать; McIde, Core и `plugin/api` группа
  не меняет. Сервис `Plots` Classroom берёт из `ServicesManager` в `onEnable`; его нет (тесты без Core) — область
  `BuildArea.EVERYWHERE`, как сейчас.
- **Какой мир — мир плотов.** У `Plots` нет метода «мир сетки», а `cellAt` пуст и на бордюре, и в чужом мире.
  Поэтому `PlotArea` (E2) узнаёт мир сетки так: в нём центр клетки спавна `(0, 0)` лежит в квадрате плота
  (`cellAt` по контракту возвращает и клетку спавна). Имя `"plots"` в коде Classroom не пишется.
- **`/build` группа не меняет.** Режимы и права как есть: по умолчанию `deny` (`manual-build-default`), `allow` даёт
  только `classroom.build.manage` (оп). Область действует при обоих режимах и для опов (обхода нет, как в README).
  `/union` (`Crew`) — не в этой группе, остаётся `Crew.ALONE`.
- **Фейк `Plots` для тестов Classroom** — `testing/FakePlots.java` (создаёт E2), свой, не из McIde: числа сетки Core
  (шаг 135, отступ 6, плот 128, `floorY` 65); `cellAt` работает только в мире `"plots"`. Клетка `("plots", 1, 0)` —
  x 141..268, z 6..133; `(0, 0)` — спавн, x и z 6..133; бордюр — x 140 и 269; дорога — x 135..139.
- **Текст вне области** (E1): ru «Здесь строить нельзя — это не твой плот» (как «вне твоего плота» в инспекторе
  McIde), pt-br и en не меняются.
- Порядок: E1 и E2 — сразу, параллельно. E3 — после E1 и E2; E4 (haiku, тот же файл) — после E3. E5 и E7 — после E1,
  параллельно друг с другом и с E3; E6 (haiku) — после E5. E8 — после E3–E7. E9 (в игре) — последним.

### E1. Подсказка вне области — про плот
- **Исполнитель:** sonnet
- **Зависит от:** —
- **Файлы:** `.../build/BuildText.java`, `plugin/classroom/src/test/java/dev/codingschool/classroom/build/BuildTextTest.java`, `plugin/classroom/src/test/java/dev/codingschool/classroom/build/BuildGuardTest.java`, `plugin/classroom/src/test/java/dev/codingschool/classroom/build/BreakGuardTest.java`
- **Сделать:**
  1. `BuildText.notYourArea`: русский текст `"Здесь строить нельзя — это не твой участок"` → `"Здесь строить нельзя — это не твой плот"`; pt-br (`"Aqui não dá para construir — este terreno não é seu"`) и en (`"You can't build here — it isn't your plot"`) не менять. Javadoc: `The line over the hotbar when a player tried to build or break outside their area: a border, a road, the spawn, someone else's plot.`
  2. `BuildTextTest`, новый тест в конце класса — `notYourAreaSpeaksOfThePlot`: `plain(BuildText.notYourArea(RU))` = `"Здесь строить нельзя — это не твой плот"`, `plain(BuildText.notYourArea(PT))` = `"Aqui não dá para construir — este terreno não é seu"`, `plain(BuildText.notYourArea(Locale.GERMAN))` = `"You can't build here — it isn't your plot"`.
  3. Механически: в `BuildGuardTest.nothingIsPlacedOutsideTheArea` и `BreakGuardTest.nothingBreaksOutsideTheArea` ожидаемая строка `"Здесь строить нельзя — это не твой участок"` → `"Здесь строить нельзя — это не твой плот"`. Больше в этих файлах ничего не менять.
- **Готово, когда:** `./gradlew build` зелёный; в `BuildTextTest` на 1 тест больше; `grep -rn "не твой участок" plugin/classroom/src` пусто.
- **Проверка:** `cd plugin && ./gradlew build`
- **Коммит:** `Say "plot" in the hint about building outside one's area`

### E2. Область стройки — свой плот (`PlotArea`)
- **Исполнитель:** sonnet
- **Зависит от:** —
- **Файлы:** `.../build/PlotArea.java` (новый), `.../build/BuildArea.java`, `plugin/classroom/src/test/java/dev/codingschool/classroom/testing/FakePlots.java` (новый), `plugin/classroom/src/test/java/dev/codingschool/classroom/build/PlotAreaTest.java` (новый)
- **Сделать:**
  1. `build/PlotArea` — `public final class PlotArea implements BuildArea`, конструктор `public PlotArea(Plots plots)`.
     ```java
     @Override
     public boolean mayBuildAt(Player player, Block block) {
         String world = block.getWorld().getName();
         Optional<PlotCell> cell = plots.cellAt(world, block.getX(), block.getZ());
         if (cell.isPresent()) {
             return !plots.isSpawn(cell.get()) && plots.ofPlayer(player.getUniqueId()).equals(cell);
         }
         return !holdsPlots(world);
     }

     /** Whether the plot grid lives in this world: there the middle of the spawn cell is a plot's square. */
     private boolean holdsPlots(String world) {
         PlotBounds spawn = plots.bounds(new PlotCell(world, 0, 0));
         return plots.cellAt(world, spawn.centerX(), spawn.centerZ()).isPresent();
     }
     ```
     Javadoc класса: в мире плотов игрок строит и ломает руками только на своём плоту (`Plots.ofPlayer`); бордюры,
     дороги, спавн, чужие плоты и весь мир плотов для игрока без плота закрыты. Другие миры (лобби) Classroom не
     ограничивает: их закрывают права сервера. Плот берётся из реестра Core, который наполняет `plot.assign` от API:
     пока API не подключилось после перезапуска сервера, свой плот тоже закрыт. Главный поток (`Plots` — только он).
  2. `BuildArea`: Javadoc интерфейса — «later their own plot and the plots of their union» → «in the plots world their
     own plot ({@link PlotArea}), later also the plots of their union»; у `EVERYWHERE` — `Everywhere: the rule
     without Core's plots (tests that load Classroom alone).`
  3. `testing/FakePlots` — `public final class FakePlots implements Plots`, Javadoc: `{@link Plots} for Classroom's
     tests: the numbers of Core's grid, the registry is a map.` Реализация:
     - `bounds(cell)` → `new PlotBounds(cell.world(), 135 * cell.gx() + 6, 135 * cell.gz() + 6, 128, 65)`;
     - `cellAt(world, x, z)`: не `"plots"` → `Optional.empty()`; `int lx = Math.floorMod(x, 135), lz = Math.floorMod(z, 135);` если `lx < 6 || lx > 133 || lz < 6 || lz > 133` → `Optional.empty()`; иначе `Optional.of(new PlotCell("plots", Math.floorDiv(x, 135), Math.floorDiv(z, 135)))`;
     - `isSpawn(cell)` → `"plots".equals(cell.world()) && cell.gx() == 0 && cell.gz() == 0`;
     - `ofOwner` / `ofPlayer` — из `HashMap<String, PlotCell>` и `HashMap<UUID, PlotCell>`;
     - `assign(owner, player, cell)`: `isSpawn` → `IllegalArgumentException("the spawn cell is nobody's plot")`; иначе положить в обе карты.
  4. `PlotAreaTest` (пакет `dev.codingschool.classroom.build`, MockBukkit, `mock()`/`unmock()` как в `BuildGuardTest`).
     Поля: `server`, `World plotsWorld = server.addSimpleWorld("plots")`, `World lobby = server.addSimpleWorld("world")`,
     `PlayerMock steve = server.addPlayer("Steve")`, `PlayerMock alex = server.addPlayer("Alex")`,
     `FakePlots plots = new FakePlots()`, в `setUp` — `plots.assign("u1", steve.getUniqueId(), new PlotCell("plots", 1, 0))`,
     `PlotArea area = new PlotArea(plots)`. Тесты:
     - `theOwnPlotIsOpenToItsEdges`: для Steve `true` у блоков `plotsWorld` `(141, 65, 6)`, `(268, 65, 133)`, `(200, 10, 70)`;
     - `bordersRoadsTheSpawnAndOtherPlotsAreClosed`: для Steve `false` у блоков `plotsWorld` `(140, 65, 6)` (бордюр), `(269, 65, 6)` (бордюр), `(137, 65, 70)` (дорога), `(70, 65, 70)` (спавн), `(276, 65, 6)` (плот `(2, 0)`), `(141, 65, -129)` (плот `(1, -1)`);
     - `aPlayerWithoutAPlotBuildsNowhereInThePlotsWorld`: для Alex `false` у `(141, 65, 6)` и `(70, 65, 70)` мира `plotsWorld`;
     - `otherWorldsAreLeftAlone`: `true` у блоков `lobby` `(141, 65, 6)`, `(140, 65, 6)`, `(70, 65, 70)` и для Steve, и для Alex.
- **Готово, когда:** `./gradlew build` зелёный; 4 новых теста в `PlotAreaTest`; `grep -rn "dev.codingschool.core\|\"plots\"" plugin/classroom/src/main` пусто.
- **Проверка:** `cd plugin && ./gradlew :classroom:test --tests "dev.codingschool.classroom.build.PlotAreaTest"`, затем `./gradlew build`
- **Коммит:** `Let players build by hand only on their own plot`

### E3. Classroom берёт область из `Plots`
- **Исполнитель:** sonnet
- **Зависит от:** E1, E2
- **Файлы:** `.../ClassroomPlugin.java`, `plugin/classroom/src/test/java/dev/codingschool/classroom/ClassroomPluginTest.java`
- **Сделать:**
  1. `ClassroomPlugin.onEnable`: `startBuild(auditLog(), blockOwners(), buildArea())`. Новый метод по образцу `auditLog()`:
     ```java
     /** Where players build by hand: their own plot in Core's plots world; everywhere if Core's plots are missing. */
     private BuildArea buildArea() {
         Plots plots = getServer().getServicesManager().load(Plots.class);
         if (plots != null) {
             return new PlotArea(plots);
         }
         getLogger().warning("No Plots service from Core: building by hand is not limited to plots");
         return BuildArea.EVERYWHERE;
     }
     ```
     `startBuild(AuditLog audit, BlockOwners owners, BuildArea area)` передаёт `area` в `BuildGuard` и `BreakGuard`
     вместо `BuildArea.EVERYWHERE`. Javadoc `startBuild`: игрок строит руками только на своём плоту в мире плотов
     (`{@link PlotArea}`), лобби и другие миры — правам сервера; союзов ещё нет (`{@link Crew#ALONE}`). В Javadoc
     класса — что Classroom берёт ещё `Plots` у Core через `ServicesManager`.
  2. `ClassroomPluginTest`: механически `MockBukkit.mock()` → поле `private ServerMock server;` и `server = MockBukkit.mock();`.
     Хелпер (его использует и E4):
     ```java
     private BlockPlaceEvent place(PlayerMock player, Block block, Material type) {
         block.setType(type);
         BlockPlaceEvent event = new BlockPlaceEvent(block, block.getState(), block.getRelative(BlockFace.DOWN),
                 new ItemStack(type), player, true, EquipmentSlot.HAND);
         server.getPluginManager().callEvent(event);
         return event;
     }
     ```
     Новый тест `handsKeepToTheirOwnPlot`:
     `World plots = server.addSimpleWorld("plots");` `PlayerMock steve = server.addPlayer("Steve");`
     `steve.setLocale(Locale.forLanguageTag("ru-RU"));` `FakePlots fake = new FakePlots();`
     `fake.assign("u1", steve.getUniqueId(), new PlotCell("plots", 1, 0));`
     `server.getServicesManager().register(Plots.class, fake, MockBukkit.createMockPlugin(), ServicePriority.Normal);`
     `MockBukkit.load(ClassroomPlugin.class);` Затем (дверь — из списка «можно всегда», при `deny` по умолчанию её
     отменяет только область):
     - `place(steve, plots.getBlockAt(141, 65, 6), Material.OAK_DOOR).isCancelled()` → `false`;
     - `place(steve, plots.getBlockAt(140, 65, 6), Material.OAK_DOOR).isCancelled()` → `true`, затем
       `PlainTextComponentSerializer.plainText().serialize(steve.nextActionBar())` = `"Здесь строить нельзя — это не твой плот"`;
     - `place(steve, plots.getBlockAt(276, 65, 6), Material.OAK_DOOR).isCancelled()` → `true`.
- **Готово, когда:** `./gradlew build` зелёный; в `ClassroomPluginTest` на 1 тест больше; `BuildArea.EVERYWHERE` в `ClassroomPlugin` — только в `buildArea()`.
- **Проверка:** `cd plugin && ./gradlew :classroom:test --tests "dev.codingschool.classroom.ClassroomPluginTest"`, затем `./gradlew build`
- **Коммит:** `Take the building area from Core's plots in Classroom`

### E4. Тест: лобби Classroom не ограничивает
- **Исполнитель:** haiku
- **Зависит от:** E3 (тот же файл)
- **Файлы:** `plugin/classroom/src/test/java/dev/codingschool/classroom/ClassroomPluginTest.java`
- **Сделать:** один тест в конце класса.
  - **Имя:** `theLobbyIsLeftToTheBuildMode`
  - **Подготовка (уже есть в классе, E3):** поле `server` (`ServerMock`), хелпер `place(PlayerMock player, Block block, Material type)` → `BlockPlaceEvent` после вызова. Фейк `dev.codingschool.classroom.testing.FakePlots` (E2), импорты `Plots`, `PlotCell`, `ServicePriority`, `Locale`, `PlainTextComponentSerializer` в файле уже есть после E3. В тесте:
    ```java
    World lobby = server.addSimpleWorld("world");
    server.addSimpleWorld("plots");
    PlayerMock steve = server.addPlayer("Steve");
    steve.setLocale(Locale.forLanguageTag("ru-RU"));
    FakePlots fake = new FakePlots();
    fake.assign("u1", steve.getUniqueId(), new PlotCell("plots", 1, 0));
    server.getServicesManager().register(Plots.class, fake, MockBukkit.createMockPlugin(), ServicePriority.Normal);
    MockBukkit.load(ClassroomPlugin.class);
    ```
  - **Действие и ожидание** (по очереди):
    1. `assertFalse(place(steve, lobby.getBlockAt(140, 65, 6), Material.OAK_DOOR).isCancelled());` (в лобби область не действует, дверь — из списка «можно всегда»)
    2. `assertTrue(place(steve, lobby.getBlockAt(5, 65, 5), Material.STONE).isCancelled());` (камень руками запрещает режим `deny` по умолчанию, не область)
    3. `assertEquals("Строить руками сейчас нельзя — строй кодом!", PlainTextComponentSerializer.plainText().serialize(steve.nextActionBar()));`
  - Импорты, которых нет, добавить (`assertFalse`, `assertEquals`).
- **Готово, когда:** тест есть и проходит; других изменений нет.
- **Проверка:** `cd plugin && ./gradlew :classroom:test --tests "dev.codingschool.classroom.ClassroomPluginTest.theLobbyIsLeftToTheBuildMode"`, затем `./gradlew build`
- **Коммит:** `Test that Classroom leaves the lobby to the build mode`

### E5. Все действия руками в `BuildGuard` — только в своей области
- **Исполнитель:** sonnet
- **Зависит от:** E1
- **Файлы:** `.../build/BuildGuard.java`, `plugin/classroom/src/test/java/dev/codingschool/classroom/build/BuildGuardTest.java`
- **Сделать:** сейчас область проверяют только `onBlockPlace` и `onBucketEmpty`. При `allow` (его даёт оп, потом учитель на
  уроке) игрок может у соседа поджечь дом, повесить картину, поставить стойку, писать на табличке, менять блоки
  топором и костной мукой, спавнить яйцом мобов. Закрыть это областью при любом режиме.
  1. Приватный `private boolean outside(Player player, Block where)`: `player != null && !area.mayBuildAt(player, where)`;
     если вне — `hints.show(player, BuildText.notYourArea(player.locale()))` и `true`.
  2. Где проверять (в каждом обработчике **до** проверки режима; вне области — `event.setCancelled(true)` и выход):
     - `onBlockPlace`: `getBlockPlaced()` (как сейчас) и, если `event instanceof BlockMultiPlaceEvent multi`, ещё каждый `state.getBlock()` из `multi.getReplacedBlockStates()` (кровать: изголовье может выйти на бордюр);
     - `onBucketEmpty`: `event.getBlock()` (как сейчас);
     - `onHangingPlace`: `event.getEntity().getLocation().getBlock()`;
     - `onEntityPlace`: `event.getEntity().getLocation().getBlock()`;
     - `onIgnite`: `event.getBlock()`;
     - `onSignOpen` (только не `Cause.PLUGIN`, как сейчас): `event.getSign().getBlock()`;
     - `onSignChange`: `event.getBlock()`;
     - `onInteract` (только когда `changesTheWorld`, как сейчас): `event.getClickedBlock()`, а если он `null` — `player.getLocation().getBlock()`; вне области — `event.setUseItemInHand(Event.Result.DENY)` (не `setCancelled`: двери и сундуки открываются);
     - `onInteractEntity` (только яйцо призыва, как сейчас): `event.getRightClicked().getLocation().getBlock()`.
     Повторяющийся код `onBlockPlace`/`onBucketEmpty` перевести на `outside(...)`. Поведение внутри области не меняется.
  3. Javadoc класса: фразу `Outside the player's {@link BuildArea} no block is placed whatever the mode.` заменить на
     `Outside the player's {@link BuildArea} none of this is allowed, whatever the mode.`
  4. Новые тесты в `BuildGuardTest` (фикстура: область `block.getX() < 1000`, `player` с `ru-RU`, кулдаун подсказок
     через `now`):
     - `handActionsOutsideTheAreaAreCancelledEvenUnderAllow`: `settings.set(player, BuildMode.ALLOW)`;
       `ArmorStand stand = world.spawn(new Location(world, 1000, 10, 0), ArmorStand.class)` →
       `new EntityPlaceEvent(stand, player, world.getBlockAt(1000, 9, 0), BlockFace.UP, EquipmentSlot.HAND)` отменён,
       `nextActionBar()` = `"Здесь строить нельзя — это не твой плот"`;
       `new BlockIgniteEvent(world.getBlockAt(1000, 10, 0), BlockIgniteEvent.IgniteCause.FLINT_AND_STEEL, player)` отменён;
       бревно `world.getBlockAt(1000, 10, 0)` → `OAK_LOG`, `rightClick(Action.RIGHT_CLICK_BLOCK, Material.BONE_MEAL, log).useItemInHand()` = `Event.Result.DENY`;
       для сравнения те же поджог и костная мука в `(0, 10, 0)` не отменены (`isCancelled()` = `false`, `useItemInHand()` = `Event.Result.DEFAULT`);
     - `aBedCannotReachOutOfTheArea`: `ALLOW`; `Block foot = world.getBlockAt(999, 10, 0)`, `Block head = world.getBlockAt(1000, 10, 0)`, у обоих `setType(Material.RED_BED)`;
       `new BlockMultiPlaceEvent(List.of(foot.getState(), head.getState()), world.getBlockAt(999, 9, 0), new ItemStack(Material.RED_BED), player, true, EquipmentSlot.HAND)` → отменён, подсказка `"Здесь строить нельзя — это не твой плот"`.
- **Готово, когда:** `./gradlew build` зелёный; в `BuildGuardTest` на 2 теста больше; старые тесты не менялись.
- **Проверка:** `cd plugin && ./gradlew :classroom:test --tests "dev.codingschool.classroom.build.BuildGuardTest"`, затем `./gradlew build`
- **Коммит:** `Keep every hand action of the build guard inside the player's area`

### E6. Тест: табличку вне области не подписать и при `allow`
- **Исполнитель:** haiku
- **Зависит от:** E5 (тот же файл)
- **Файлы:** `plugin/classroom/src/test/java/dev/codingschool/classroom/build/BuildGuardTest.java`
- **Сделать:** один тест в конце класса.
  - **Имя:** `aSignOutsideTheAreaIsNotWrittenEvenUnderAllow`
  - **Подготовка (уже есть в классе):** поля `world`, `player` (язык `ru-RU`), `settings`; хелперы `call(event)` (вызывает событие и возвращает его), `nextActionBar()`. Область в `setUp` — `block.getX() < 1000`. Все нужные импорты (`SignChangeEvent`, `Side`, `Component`, `List`) уже есть. В тесте:
    ```java
    settings.set(player, BuildMode.ALLOW);
    Block sign = world.getBlockAt(1000, 10, 0);
    sign.setType(Material.OAK_SIGN);
    ```
  - **Действие:** `SignChangeEvent event = call(new SignChangeEvent(sign, player, List.of(Component.text("hi")), Side.FRONT));`
  - **Ожидание:** `assertTrue(event.isCancelled());` и `assertEquals("Здесь строить нельзя — это не твой плот", nextActionBar());`
- **Готово, когда:** тест есть и проходит.
- **Проверка:** `cd plugin && ./gradlew :classroom:test --tests "dev.codingschool.classroom.build.BuildGuardTest.aSignOutsideTheAreaIsNotWrittenEvenUnderAllow"`, затем `./gradlew build`
- **Коммит:** `Test that a sign outside the area is not written under allow`

### E7. Сущности вне области не ломаются и при `allow`
- **Исполнитель:** sonnet
- **Зависит от:** E1
- **Файлы:** `.../build/BreakGuard.java`, `plugin/classroom/src/test/java/dev/codingschool/classroom/build/BreakGuardTest.java`
- **Сделать:** блоки `BreakGuard` уже проверяет областью (`mayBreak`), а картины, рамки, стойки и вагонетки — только режимом:
  при `allow` их можно сломать на чужом плоту.
  1. `guardEntity(Cancellable event, Player player, Entity target)`: `player == null` → ничего; иначе если
     `!area.mayBuildAt(player, target.getLocation().getBlock())` → отменить, подсказка `BuildText.notYourArea`; иначе
     как сейчас (при `deny` — отменить, `BuildText.breakHint`). Вызовы: `onHangingBreak` — `event.getEntity()`,
     `onArmorStandHit` — `event.getEntity()`, `onVehicleDestroy` — `event.getVehicle()`.
  2. Javadoc класса: последняя фраза — вне области не ломается ничего, ни блоки, ни сущности, при любом режиме.
  3. Новый тест в `BreakGuardTest` после `armorStandsAreNotBrokenUnderDeny` — `entitiesOutsideTheAreaAreNotBrokenEvenUnderAllow`:
     `settings.set(steve, BuildMode.ALLOW)`; `ArmorStand stand = world.spawn(new Location(world, 1000, 10, 0), ArmorStand.class)`;
     `hit(stand).isCancelled()` → `true`; `nextActionBar()` = `"Здесь строить нельзя — это не твой плот"`.
- **Готово, когда:** `./gradlew build` зелёный; в `BreakGuardTest` на 1 тест больше; старые тесты не менялись.
- **Проверка:** `cd plugin && ./gradlew :classroom:test --tests "dev.codingschool.classroom.build.BreakGuardTest"`, затем `./gradlew build`
- **Коммит:** `Keep paintings, armor stands and vehicles outside the area unbroken`

### E8. `plugin/README.md` и чек-лист: область — свой плот
- **Исполнитель:** sonnet
- **Зависит от:** E3, E5, E7
- **Файлы:** `plugin/README.md`, `docs/manual-test-checklist.md`
- **Сделать:** только места про область стройки; остальной текст не трогать.
  1. `plugin/README.md`, раздел «Classroom: `/build`»: «Classroom ставится рядом с McIde (`depend: [McIde]`)» →
     `depend: [Core, McIde]`. Пункт «**Область** (`BuildArea`)» переписать: в мире `plots` — только свой плот
     (`PlotArea`, плот из реестра Core через `Plots`); бордюр, дорога, спавн, чужие плоты закрыты, игроку без плота
     закрыт весь мир `plots`; в лобби и других мирах Classroom область не ограничивает — там действует только режим
     `/build`, а стройку в лобби закрывают права сервера; область действует при обоих режимах, на все действия
     руками (ставить, ломать, вёдра, огонь, таблички, картины, стойки, яйца) и для опов; без сервиса `Plots`
     (Classroom без Core, тесты) — везде; плот появляется в реестре после `plot.assign`, поэтому сразу после
     перезапуска сервера, пока API не подключилось, свой плот тоже закрыт. Текст подсказки — «Здесь строить
     нельзя — это не твой плот». `Crew` — как было (только сам игрок, потом `/union`).
  2. `docs/manual-test-checklist.md`, раздел 7: после 7.11 строки (столбцы old/new пустые):
     - `7.12` | Ученик с плотом (перенесён на плот `mc.teleport(0, 0, 0)` из IDE), `/build allow` ему: поставить и сломать камень на своём плоту | Ставится и ломается
     - `7.13` | Тот же ученик: поставить блок на бордюре, на дороге, на спавне, на соседнем плоту; поджечь там траву | Отменено, «Здесь строить нельзя — это не твой плот»
     - `7.14` | `/build deny` ему: поставить дверь на своём плоту и на бордюре | На плоту ставится, на бордюре — нет
     - `7.15` | Игрок без плота в мире `plots` (`/execute in minecraft:plots run tp @s 205 66 70` от опа), `/build allow` | Ничего не ставится и не ломается
     - `7.16` | В лобби (`world`) при `/build deny` поставить дверь | Ставится: лобби Classroom не ограничивает
- **Готово, когда:** `grep -n "не твой участок\|Сейчас везде, потом" plugin/README.md` пусто; README не противоречит коду E2–E7.
- **Проверка:** —
- **Коммит:** `Describe building by hand on one's own plot in the plugin README`

### E9. Ручная проверка в игре
- **Исполнитель:** opus
- **Зависит от:** E1–E8
- **Файлы:** — (только отчёт; найденное — новые задания)
- **Сделать:** `cd plugin && ./gradlew build`, `docker compose restart mc`; в логе mc Classroom включился и **не** пишет
  `No Plots service from Core`. Пройти строки 7.12–7.16 чек-листа с учеником, у которого есть плот (после D11),
  и с игроком без учётной записи. Ещё: `docker compose restart mc` при выключенном `api` → свой плот закрыт для рук,
  после `docker compose start api` и повтора `plot.assign` — открыт.
- **Готово, когда:** всё совпало; итог записать в это задание (как в D11), столбец `new` чек-листа заполнить.
- **Коммит:** —

## Группа F. Сброс плота (FAWE) 📝 детализировать
- **Цель:** кнопка «Сбросить плот» в старых `/ide` и `/blocks` (П7; подтверждение, тексты ru/pt-br в `shared/ui-text.js` и паре в `web/src/core`) → `POST /api/plot/reset` (JWT, лимит частоты в Redis, ответ после окончания сброса; таймаут запроса к плагину — отдельный, длиннее `plugin_timeout`) → `plot.reset` (⚠ контракт) → McIde: стоп очереди владельца (`TaskScheduler`: отмена заданий одного владельца) → Core: асинхронная вставка `plugins/Core/schematics/default.schem` через FastAsyncWorldEdit на весь плот −64..320 → в главном потоке снять метки блоков (`BlockOwners`) в плоту и убрать существ ученика на плоту → аудит `plot.reset`. Вставка — за интерфейсом (шов), MockBukkit-тесты подменяют её без FAWE. Отдельное задание — как получить `default.schem` (сохранить с чистого плота генератора B6 через FAWE или сгенерировать из `PlotTerrain`) и где он лежит в репозитории/на сервере. Ручная проверка скорости сброса в игре (opus): секунды, сервер не замирает.
- **Границы:** `plugin/core` (сброс, зависимость `compileOnly` на FAWE/WorldEdit API + репозиторий EngineHub/IntellectualSites, `depend` на FastAsyncWorldEdit в `plugin.yml`), `plugin/api` (интерфейс сброса), `plugin/mcide` (`tasks/TaskScheduler`, действие `plot.reset`, `server/RequestHandler`, если `plot.reset` пойдёт мимо очереди), `app/` (ручка, лимит, `McClient` таймаут, `ErrorCode` новых кодов), `static/` (`ide.html`, `blocks.html`, `js/shared/`), `web/src/core` (пара общего кода), `tests/`.
- **Зависит от:** B8, D
- **Почему отложено:** сброс берёт плот владельца из реестра D; как McIde ждёт асинхронную вставку (вне `TaskScheduler` или задача-ожидание) и в каком виде придёт схематика, станет ясно после B и D.

## ✅ Группа G. Команды `/plot`
Сделано вне оркестрации (Opus, 2026-12-08), по ответам Максима в тот же день: отметки и союз хранятся в файле Core,
союз — **руками и кодом**, приглашение — в памяти Core (меняет Q7 в `PLAN.md`). Описание — `plugin/README.md`, «Core: `/plot`».
- **Команды** (`core/command/PlotCommand`, тексты `PlotText` ru/pt-br/en, Tab): `home`, `tp|visit <ник>`, `list` (кнопки),
  `spawn`, `info`, `open`/`close` (закрытие выгоняет гостей на спавн), `union [ник]` (кнопки, 60 с, `PlotInvites`),
  `accept`/`deny`, `kick`, `leave`. Права `core.plot` (все), `core.plot.tp.any` (оп, учителя). `/plot claim` не делаем.
- **Телепорт** — центр плота (локальные `0, 0`), `y` = `max(65, верх столба + 1)`.
- **Хранение:** `PlotRegistry` сохраняет записи (`PlotRecord`: хозяин, игрок, клетка, `closed`, участники) через
  `PlotStore` → `YamlPlotStore` (`plugins/Core/plots.yml`); `plot.assign` из БД перезаписывает, смена хозяина или клетки
  сбрасывает отметки.
- **`plugin/api`:** `Plots.mayWork(player, cell)` (хозяин или союз), `Plots.crewOf(player)`.
- **McIde:** `Workspaces.of(plots, online)` / `PlayerWorkspaces.of(plots, online)` — игрок, стоящий на плоту своего союза,
  работает там (код и инспектор); `RequestHandler` зовёт `forRequest(plot, player)`.
- **Classroom:** `Crew` = `Plots.crewOf` (под `deny` ломать блоки союза). `BuildArea` — в группе E: свой плот **и плоты союза**
  (`Plots.mayWork`).
- **Осталось:** изоляция урока (Classroom закрывает плоты через интерфейс в `plugin/api`, фаза 5) и групповые уроки
  (Максим думает); ручная проверка в игре (вместе с E9).

## Группа H. Указатели осей вокруг игрока 📝 детализировать
- **Цель:** Core показывает вокруг игрока парящие подписи `X+`/`X−`/`Z+`/`Z−` (решение Максима 2026-12-07, `PLAN_plots.md`, раздел «Указатели осей вокруг игрока»): `TextDisplay`, видимые только своему игроку, не сохраняются в мир, следуют за игроком.
- **Границы:** `plugin/core` (новый пакет), тесты MockBukkit; McIde и Classroom не трогать.
- **Зависит от:** — (можно после E)
- **Почему отложено:** открытые вопросы в `PLAN_plots.md` (расстояние, переключение, миры, число рядом).

## Группа Z. Закрытие (оркестратор)
- хвосты аудита D (`docs/audits/plots-D.md`): строки длиннее 120 в `McIdePlugin.java` и `Request.java`, `<p>` в Javadoc `McIdePlugin`, порядок импорта в `InspectorTest`, комментарий в `FakePlots` (числа скопированы с `PlotGrid`, вытеснения нет); по решению Максима — проверка, что клетка плота в мире `plots` (находка 5). Коммит `e74165b` (`from_env()` в настройках) — работа Максима вне темы.
- хвосты аудита C-fix (`docs/audits/plots-C.md`, находки 7–8): `McClient.close` — сначала закрыть `ws` и дождаться чтения, потом отменить обработчики; в `test_parallel_joins_all_get_plots` проверить, что все вызовы — `plot.assign`;
- аудит групп и итоговый (`docs/audits/plots-<группа>.md`, `plots-final.md`);
- статусы: `docs/PLAN.md` (2.3, 2.4, фазы 3–4, шаг 5), `docs/PLAN_plots.md`, R4 в `docs/PLAN_mcide_refactor.md`;
- `CLAUDE.md` (структура: `plugin/core`, `api` в jar Core, таблица `plots`, `no_plot`), `plugin/README.md` (пакеты Core, рабочая область по плоту, аргумент `world`), `docs/architecture.md`, если затронут путь команды;
- Незер и Энд (решение 7): отключить на сервере (`ALLOW_NETHER=false` у `mc` в `docker-compose.yml`, Энд — `allow-end: false` в `bukkit.yml`; данные `mc/` — только с разрешения Максима), примеры с `world_nether` в docstring `BaseWorldArg.world` и `mc-docs` заменить; тесты плагина с `world_nether` — просто второй мир, их не трогать;
- `mc-docs` (строка ~162): «world: без него — основной мир» устарело после C4 — «без него — мир твоего плота»;
- раздел «Контракт», п. 1 и заглушка G (`/plot home`: «угол, y 65») — после K это центр плота, `y 0`;
- хвосты аудита K (`docs/audits/plots-K.md`, находки 2–4): пробел после запятой в `PlotGridTest` (`65),PlotGrid`), порядок импорта `PlotBounds` в `ActionsTest`; по желанию — `PlotBounds.originX/originZ` → `minX/minZ` (у `Area` origin — центр);
- готовые файлы → `docs/plans/done/`.
