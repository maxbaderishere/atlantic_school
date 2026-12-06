# Сущности и SDK по заданиям

Общий план — фаза S в `docs/PLAN.md` (раздел 2.17, вопросы Q19–Q24). Одно задание = один коммит. Базовый коммит планирования — `6cc5466`.

**Цель.** Модуль ученика переименован в `atlantic_school` (дистрибутив PyPI `atlantic-school`, ученик пишет `import atlantic_school as mc`) и разложен по областям: `world/{blocks,entities,effects}.py`, `player.py`, потом `game/` (SDK). Бэкенд и плагин разложены так же. Ученик управляет **только своими** существами: владелец записан в `PersistentDataContainer` существа, плагин сверяет его с `owner` запроса. Первые команды существ: позиция, телепорт, имя, свечение, заморозка, «идти к» (с ожиданием в самом модуле), удалить, жив ли, свои существа рядом. Блоки McConstructor для существ. Дальше — заглушки: подсказки IDE для `atlantic_school` и подпакетов, события, SDK `game`.

**После темы** начинается фаза D (`docs/PLAN_desktop_client_tasks.md`). Она ждёт служебные модули в корне пакета: `pylib/atlantic_school/_client.py`, `_errors.py`, `_checks.py`, `errors.py`, `utils.py` (с `wait`). Эта тема их не переносит.

**Перед стартом.** Фаза 3 React (`docs/PLAN_react_phase3_tasks.md`, группы F и G) меняет `web/src/core/**` и `web/tests/core/**`, особенно конструктор. Группу A этой темы начинать после закрытия F0 фазы 3 (сверка `static/js` → `web/`). Иначе две сессии будут переносить одни и те же правки. Если G фазы 3 ещё идёт, задания F этой темы сначала сверяют `web/src/core/constructor/define.ts` с правилами G (см. правило 5).

## Правила (читать перед каждым заданием)

1. **Решения приняты, не пересматривать** (Максим, 2026-12-05):
   - пакет — `pylib/atlantic_school`; в docstring-ах и `docs/` примеры пишутся через `mc.` (`mc.place(...)`), а пути модулей в коде и в служебных комментариях — настоящие (`atlantic_school._client`);
   - старые проекты с `import mc` работают **только в браузере**: псевдоним `sys.modules["mc"]` ставит воркер (A1). Верхнеуровневого пакета `mc` в `pylib/` нет;
   - `atlantic_school/__init__.py` поднимает наверх короткие имена основ (`mc.place`, `mc.spawn_entity`, `mc.Entity`…), и `from atlantic_school import *` даёт их же. SDK (`game`) наверх **не** поднимается;
   - зависимости модулей только вниз: `game` → `world`/`player` → `_client`/`_checks`/`models`/`errors`;
   - исключение (Максим, 2026-12-06): `_scripts.py` — среда выполнения программ McConstructor, она стоит над `world` и импортирует из `world.entities` (`Entity`, `_movement`);
   - команды существ — в группе протокола `world` с приставкой `entity_` (`world.entity_move_to`). Старые имена (`world.spawn_entity` и др.) не меняются;
   - классы SDK хранят `Entity` в поле, а не наследуют его (`Entity` — frozen dataclass на `str`).
2. **Оба фронта.** Пока идёт переезд на React, правка файла `static/js/**` делается в том же коммите и в его паре `web/src/core/**` (таблица «Куда что переносится» в `docs/PLAN_react_phase3_tasks.md`), правка `tests/js/**` — в паре `web/tests/core/**`. Пары `run_program.py` остаются одинаковыми байт в байт: `git diff --no-index tests/js/constructor/run_program.py web/tests/core/constructor/run_program.py` пустой.
3. **Новая команда** — по «Соглашениям» `CLAUDE.md`. Образец — коммит `93a1f84` (`world.spawn_particle`): `git show 93a1f84 --stat`. Для команды существа набор файлов такой (в заданиях E он перечислен полностью):
   - плагин: `actions/world/entities/Entity<Имя>Action.java`, строка в `EntityActions.register`, тест в `EntityActionsTest.java`, раздел в `plugin/README.md`;
   - API: `<Имя>Args` в `app/schemas/args/world/entities.py`, команда в `app/schemas/commands/world/entities.py` и в кортеже `ENTITY_COMMANDS` там же (C1 делает так, что `WorldCommand` и маршрут в `EntityService` берутся из кортежа), пример в `app/schemas/command_examples.json`;
   - пакет: метод `Entity` или функция в `pylib/atlantic_school/world/entities.py` (функция — ещё и в `__all__`), тест в `tests/test_pylib_client.py`;
   - тексты подсказок: `static/js/ide/mc-docs.js` и `web/src/core/ide/mc-docs.ts` (у метода — `MC_DOCS[locale].Entity.members.<метод>`);
   - `cd web && npm run gen`, закоммитить `web/src/api/openapi.json` и `web/src/api/schema.ts`.
4. **Существо ученика.** Плагин ищет существо только через `OwnedEntities.find(call)` (D1): разбор `uuid`, `Bukkit.getEntity`, сверка владельца. Работа с существом идёт в `Task.instant(...)` (одна единица `Budget`). Координаты читаются через `call.blockPos(...)`, высота — `Heights.check`, в ответ пишутся через `Results.exact` / `call.workspace().toLocal(...)`. Имя существа проверяется так же, как в `SpawnEntityAction` (`Texts.visible`, `Limits.maxEntityNameLength`), а в API — `visible_text`. Каркас — после рефакторинга McIde (`docs/PLAN_mcide_refactor.md`, R1–R3): `Action.start(Call)`, `Args` в `protocol/`, правила в `rules/`.
5. **McConstructor.** Блок — модуль `defineBlock` и строка в `blocks/index.js` (`docs/adding-a-block.md`), тексты ru и pt-br. В генераторах блоков нет блокирующих вызовов (`mc.wait`, `move_to(..., wait=True)`): ждать можно только через `yield from` и `pause` из `atlantic_school._scripts`. Если группа G фазы 3 React уже сделана, в `web/` выпадающий список в shadow-входе задаётся только хелпером на `shadowOption`, а предупреждения Blockly в тестах — ошибка (правило G6 в `CLAUDE.md`). `examples[].python` и снапшоты читать глазами после `npm run test:update`.
6. **Новый код ошибки** — сначала `app/schemas/errors.py`, затем всё, что требуют `tests/test_error_codes.py` и «Соглашения» `CLAUDE.md` (`ErrorCode.java`, `_CLIENT_ERROR_STATUS`, `STUDENT_ERRORS`, класс в `errors.py`, текст в `mc-docs`, объяснение в `constructor/errors.js` и `errors.ts`).
7. **Проверки перед коммитом** (все зелёные, иначе не коммитить), по тому, что задание меняет:
   | Что меняется | Команды |
   |---|---|
   | `app/`, `src/`, `main.py`, `pylib/`, `tests/` | `uv run pytest` |
   | `static/js/`, `tests/js/` | `npm test` |
   | `web/` | `cd web && npm run typecheck && npm run lint && npm run format:check && npm test && npm run build` |
   | схемы или ручки API | ещё `cd web && npm run gen`, закоммитить `web/src/api/openapi.json` и `web/src/api/schema.ts`, затем проверка `web/` |
   | `plugin/` | `cd plugin && ./gradlew build` |
8. **Коммит.** `git add` только путей из «Файлов», никогда `git add -A` / `git add .`; `git mv` для переносов. Сообщение на английском, в конце пустая строка и `Co-Authored-By:` модели исполнителя (`docs/orchestration.md`, «Коммиты»).
9. **Не подгонять.** Если код не похож на описание (имени, файла или теста нет), остановиться, ничего не коммитить и описать расхождение в отчёте.

## Контракт команд существ (группы D, E)

Ответы плагина — `data` в `CommandResult`. `uuid` в аргументах — строка UUID (`Field(pattern=r"^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$")`). Аргументы всех команд, кроме `entity_nearby`, наследуют `EntityArg(BaseArg)` с полем `uuid` (без `world`: мир — тот, где существо).

| Команда | Аргументы | Ответ | Метод / функция пакета |
|---|---|---|---|
| `world.entity_position` | `uuid` | `{x, y, z, yaw, pitch, world}` (локальные координаты) | `Entity.position() -> PosUnpacked` (`(x, y, z, yaw, pitch)`, как `get_player_pos`); `Entity.is_alive()` (позиция есть — `True`, `entity_gone` — `False`) |
| `world.entity_teleport` | `uuid`, `x`, `y`, `z` (`int`) | `{}` | `Entity.teleport(x, y, z)`; в центр блока (`+0.5` по x и z), координаты округляются вниз (`whole`) |
| `world.entity_set_name` | `uuid`, `name: str \| None` | `{"name": str \| null}` | `Entity.set_name(name)`; `None` убирает имя; имя видно всегда (`setCustomNameVisible(true)`) |
| `world.entity_glow` | `uuid`, `on: bool = True` | `{}` | `Entity.glow(on=True)` (`setGlowing`) |
| `world.entity_freeze` | `uuid`, `on: bool = True` | `{}` | `Entity.freeze(on=True)` (`LivingEntity.setAI(!on)`) |
| `world.entity_move_to` | `uuid`, `x`, `y`, `z` (`int`) | `{}`; нет пути → `no_path` | `Entity.move_to(x, y, z, wait=False)` |
| `world.entity_status` | `uuid` | `{"movement": "idle" \| "walking" \| "arrived" \| "stuck"}` | служебная `_movement(entity) -> str` в `world/entities.py`; `Entity.move_to(wait=True)`, `_scripts.walk_to`. Отдаёт `arrived`/`stuck` один раз, поэтому больше никто её не зовёт |
| `world.entity_remove` | `uuid` | `{}` | `Entity.remove()` |
| `world.entity_nearby` | `x`, `y`, `z` (`int`), `radius: int` (1..`MAX_ENTITY_RADIUS`), `world` | `{"entities": [{"uuid", "entity", "x", "y", "z"}]}`, только свои, по расстоянию | `entities_near(x, y, z, radius=16, world=None) -> list[Entity]` (в `__all__`) |

**Владелец.** `SpawnEntityAction` пишет в PDC существа ключ `mcide:owner` (`PersistentDataType.STRING`) = `owner` запроса (id пользователя из JWT). `OwnedEntities.find(args)`: `uuid` не разбирается → `bad_request`; `Bukkit.getEntity(uuid)` вернул `null` или `!entity.isValid()` → `entity_gone`; владелец в PDC другой или его нет → `not_your_entity`. Существа, созданные до этой темы, владельца не имеют и ученику недоступны.

**Движение.** `entity_move_to`: существо не `Mob` → `no_path` («this entity cannot walk»); `Navigator.start(mob, target)`: `Pathfinder.findPath(loc)` вернул `null` или `!canReachFinalPoint()` → `no_path`, иначе `moveTo(path)`, цель (мировые координаты центра блока) — в PDC `mcide:target` строкой `"x,y,z"`, ответ сразу. `entity_status`: `Navigator.walking(mob)` → `walking`; иначе цель есть и расстояние от существа до цели по горизонтали ≤ 1.5, по высоте ≤ 2 → `arrived` (цель стирается); иначе цель есть → `stuck` (цель стирается); иначе `idle`.

**Ожидание в пакете.** `move_to(..., wait=True)`: после `entity_move_to` цикл `wait(0.5)` → `_movement` → `arrived` — вернуть; `stuck` — `NoPathError(code="entity_stuck", field=None)`; `idle` — вернуть (цель стёрли раньше); `walking` — дальше. Без счётчика попыток: «Стоп» прерывает `wait`. Долгих запросов на сервере нет.

**Коды ошибок** (D1):

| Код | Где | HTTP | Ошибка ученика |
|---|---|---|---|
| `not_your_entity` | плагин (`NOT_YOUR_ENTITY`) | 403 | `NotYourEntityError(MinecraftError)` |
| `entity_gone` | плагин (`ENTITY_GONE`) | 404 | `EntityGoneError(NotFoundError)` |
| `no_path` | плагин (`NO_PATH`) | 400 | `NoPathError(MinecraftError)` |
| `entity_stuck` | пакет (`ClientErrorCode`) | — | `NoPathError` |

---

## Группа A. Переименование `mc` → `atlantic_school`

Поведение не меняется: IDE, McConstructor и тесты работают как раньше, имя `mc` в коде ученика по-прежнему определено прелюдией. Подсказки для строки `import atlantic_school as mc` и для подпакетов — группа G.

### A1. Пакет `pylib/atlantic_school`, псевдоним `mc` в воркере ✅
- **Исполнитель:** sonnet
- **Зависит от:** — (F0 фазы 3 React закрыт)
- **Файлы:** `pylib/mc/**` → `pylib/atlantic_school/**` (`git mv`), `pylib/atlantic_school/_legacy.py` (новый), `pylib/mcide_check.py`, `pylib/mcide_hints.py`, `app/assets/bundle.py`, `app/assets/mc_api.py`, `app/schemas/errors.py` (только docstring), `app/schemas/projects.py`, `.dockerignore`, `Dockerfile` (только комментарий), `static/js/worker/py-worker.js`, `web/src/core/worker/py-worker.ts`, `static/js/python-project.js`, `web/src/core/python-project.ts`, `static/js/config.js`, `web/src/core/config.ts`, `static/js/editor.js` (только комментарий), `static/js/protocol.js`, `web/src/core/protocol.ts`, `static/js/runner.js`, `web/src/core/runner.ts`, `static/js/ide/mc-api.js`, `web/src/core/ide/mc-api.ts`, `static/js/ide/completion.js`, `web/src/core/ide/completion.ts`, `static/js/ide/mc-docs.js`, `web/src/core/ide/mc-docs.ts` (в последних шести — только комментарии с путём `pylib/mc`), `tests/js/constructor/run_program.py`, `web/tests/core/constructor/run_program.py`, `tests/js/constructor/contract.test.js`, `web/tests/core/constructor/contract.test.ts`, `tests/js/constructor/run.test.js`, `web/tests/core/constructor/run.test.ts` (только комментарии), `tests/js/ide/mc-api-fixture.js`, `web/tests/core/ide/mc-api-fixture.ts`, `tests/js/ide/python-project.test.js`, `web/tests/core/python-project.test.ts`, `tests/test_assets.py`, `tests/test_assets_mc_api.py`, `tests/test_command_wrappers.py`, `tests/test_error_codes.py`, `tests/test_mcide_check.py`, `tests/test_mcide_hints.py`, `tests/test_projects.py`, `tests/test_pylib_client.py`, `tests/test_pylib_scripts.py`
- **Сделать:**
  1. `git mv pylib/mc pylib/atlantic_school`. Во всех модулях пакета `from mc...` / `import mc...` → `atlantic_school`. В docstring-ах и комментариях пакета пути модулей (`mc._errors.MCError`, `mc._client`) → `atlantic_school._errors.MCError` и т. п.; примеры кода ученика (`mc.world.place(...)`, `mc.errors.OutOfWorldError`) не трогать. Docstring `__init__.py`: ученик пишет `import atlantic_school as mc`, в браузере прелюдия делает это сама; `from atlantic_school import *` даёт все короткие имена (так импортируют программы McConstructor).
  2. `pylib/atlantic_school/_legacy.py`, `__all__: list[str] = []`, модульный docstring: зачем (старые проекты IDE с `import mc` и `from mc.world import place`), что зовёт только воркер браузера, пакет PyPI сам его не зовёт. Функция `alias_mc() -> None`: импортирует `atlantic_school`, `atlantic_school._scripts`, `atlantic_school._report`; затем для каждого ключа `sys.modules`, равного `atlantic_school` или начинающегося с `atlantic_school.`, кладёт тот же модуль под `"mc" + имя[len("atlantic_school"):]`. Повторный вызов ничего не ломает.
  3. Прелюдия и описание ошибки в `py-worker.js` и `py-worker.ts`: `PRELUDE` = `import atlantic_school as mc` (одна строка, как раньше); `DESCRIBE_ERROR` — `from atlantic_school._report import describe`. В `init`, сразу после `unpackArchive`, один раз выполнить `from atlantic_school._legacy import alias_mc\nalias_mc()` через `pyodide.runPython` в **отдельном** словаре globals (не в словаре программы ученика: туда попадает только `mc`). Комментарии шапки (шаги 3, 6, `mcToken`) — новые имена модулей; комментарий над `PRELUDE` — ученик пишет `mc.world.place(...)` или `import atlantic_school as mc` сам; старый `import mc` работает через `alias_mc`.
  4. `app/assets/bundle.py`: папка пакета `pylib_dir / "atlantic_school"`, записи архива `atlantic_school/<путь>`. Имена файлов для браузера (`mc.zip`, `mc-api.json`) и их URL **не менять**. Docstring модуля — новые пути. `app/assets/mc_api.py`: docstring и пример запуска (`python app/assets/mc_api.py pylib/atlantic_school`), параметр `build(package_dir: Path)`. Имя первого модуля манифеста остаётся `"mc"`: это имя, под которым пакет виден в коде ученика (прелюдия). Чтение подпакетов — B1.
  5. `app/schemas/projects.py` `RESERVED_MODULES`: добавить `"atlantic_school"` (`"mc"` оставить: файл `mc.py` закрыл бы псевдоним). То же в запасном списке `reserved_modules` в `static/js/python-project.js` и `web/src/core/python-project.ts`. Тесты списка (`tests/test_projects.py`, `python-project.test.js/ts`), если они сверяют список целиком, дополнить.
  6. `pylib/mcide_check.py`: `PACKAGE = "mc"` остаётся (имя в коде ученика), рядом `MODULE = "atlantic_school"` с docstring «the package `mc` stands for». `public_names()` ищет `find_spec(MODULE)`, ключи словаря — по-прежнему `"mc"`, `"mc.world"`… В `_definitions`: `import atlantic_school as mc` и `import mc` не считаются новой привязкой `mc` (проверка членов `mc.` не выключается); `from atlantic_school import *` и `from atlantic_school.<модуль> import *` — известные звёздочки (модуль переводится в ключ `mc...` перед поиском в `public`). Docstring модуля дополнить одной фразой об этом.
  7. `pylib/mcide_hints.py`: `PRELUDE = "import atlantic_school as mc\n"`; `find_spec("atlantic_school")`; в `_visible` пакет определяется по `where.split(".")[0] == "atlantic_school"`, ключ в `self._public` — `where` с заменой первой части на `mc`.
  8. `run_program.py` (оба, одинаково): `PRELUDE = "import atlantic_school as mc\n"`; после `fake_browser()` — `from atlantic_school._legacy import alias_mc` и `alias_mc()`; импорты `_scripts` и `describe` — из `atlantic_school`. Программы конструктора пока генерируют `from mc import *`: они работают через псевдоним, их перевод — A2.
  9. Тесты и фикстуры: пути `pylib/mc` → `pylib/atlantic_school`; фикстуры `mc` (`test_pylib_client.py`) и `scripts` (`test_pylib_scripts.py`) импортируют `atlantic_school as package` и чистят из `sys.modules` и `atlantic_school*`, и `mc*` (псевдонимы). В `test_mcide_hints.py` строки кода ученика `from mc.world import ...` → `from atlantic_school.world import ...` (Jedi не знает псевдонима; см. группу G). Проверки не ослаблять: если тест сверял `"mc"` как имя пакета в коде ученика, оно остаётся `"mc"`.
- **Готово, когда:**
  - `git grep -nE "pylib/mc\b|\"mc/|from mc[ .]|import mc\b|\bmc\._(client|errors|checks|scripts|report)" -- ':!docs' ':!CLAUDE.md'` находит только: генерацию конструктора и её комментарии (`program.js/ts`, `generator-helpers.js/ts`, `blocks/events/wait.js/ts`), `program-map.test.js/ts`, `programs.test.js.snapshot` (это A2); `_legacy.py`; код ученика в тестах подсказок и проверки (`completion.test.*`, `diagnostics.test.*`, `test_mcide_check.py`), где `mc` — имя из прелюдии;
  - `uv run python app/assets/mc_api.py pylib/atlantic_school` печатает манифест; `tests/test_assets_mc_api.py` зелёный без правки ожиданий (манифест не изменился);
  - все проверки зелёные, число тестов в `uv run pytest`, `npm test` и `web` то же, что до задания.
- **Проверка:** `uv run pytest`; `npm test`; проверка `web/`; `git diff --no-index tests/js/constructor/run_program.py web/tests/core/constructor/run_program.py` пустой.
- **Коммит:** `Rename the student's package to atlantic_school, keep import mc in the browser`

### A2. Программы McConstructor импортируют `atlantic_school` ✅
- **Исполнитель:** sonnet
- **Зависит от:** A1
- **Файлы:** `static/js/constructor/program.js`, `web/src/core/constructor/program.ts`, `static/js/constructor/generator-helpers.js`, `web/src/core/constructor/generator-helpers.ts`, `static/js/constructor/blocks/events/wait.js`, `web/src/core/constructor/blocks/events/wait.ts`, `tests/js/constructor/program-map.test.js`, `web/tests/core/constructor/program-map.test.ts`, `tests/js/constructor/programs.test.js.snapshot`
- **Сделать:**
  1. `RUNTIME_IMPORT` → `"from atlantic_school import *\nfrom atlantic_school._scripts import pause, run_scripts"`. `RUNTIME_NAMES` → `["pause", "run_scripts", "mc", "atlantic_school"]` (переменная ученика не займёт ни одно из имён). Комментарии в шапке `program.*` и в `generator-helpers.*`, `wait.*` — `atlantic_school._scripts`.
  2. `program-map.test.*`: две строки импорта в ожидании — новые.
  3. `npm run test:update`, прочитать diff `programs.test.js.snapshot`: меняются **только** две строки импорта в каждой из пяти записей. Иначе остановиться.
  4. `web/tests/core/constructor/programs.test.ts` сравнивает со старым `.snapshot` и править его не нужно: он должен пройти сам.
- **Готово, когда:** `git grep -nE "from mc[ .]|mc\._scripts" -- static/js web/src tests/js web/tests` пусто; все проверки зелёные; число тестов то же.
- **Проверка:** `npm test`; проверка `web/`; `uv run pytest`
- **Коммит:** `Import atlantic_school in the programs McConstructor generates`

### A3. Сценарий: старый проект с `import mc` работает в браузере ✅
- **Исполнитель:** haiku
- **Зависит от:** A1
- **Файлы:** `tests/test_pylib_client.py`
- **Сделать:** один тест в конец файла.
  - **Имя:** `test_an_old_project_still_imports_mc`
  - **Подготовка:** фикстура `mc` (в этом файле: пакет `atlantic_school`, импортированный с поддельными модулями браузера; после A1 она сама убирает `mc*` и `atlantic_school*` из `sys.modules` после теста). `from atlantic_school._legacy import alias_mc` внутри теста.
  - **Действие:** `alias_mc()`; `scope: dict[str, Any] = {}`; `exec("import mc\nfrom mc.world import place\nfrom mc._scripts import run_scripts", scope)`.
  - **Ожидание:** `scope["mc"] is mc`; `scope["place"] is mc.place`; `scope["run_scripts"] is sys.modules["atlantic_school._scripts"].run_scripts`; `sys.modules["mc.world"] is sys.modules["atlantic_school.world"]`.
- **Готово, когда:** тест проходит.
- **Проверка:** `uv run pytest tests/test_pylib_client.py::test_an_old_project_still_imports_mc -v`
- **Коммит:** `Test that an old project with import mc still runs`

### A4. Документы и `CLAUDE.md`: новое имя пакета ✅
- **Исполнитель:** sonnet
- **Зависит от:** A2
- **Файлы:** `CLAUDE.md`, `docs/architecture.md`, `docs/adding-a-block.md`, `plugin/README.md` (если там есть `pylib/mc`)
- **Сделать:** `pylib/mc` → `pylib/atlantic_school`, модули `mc._x` → `atlantic_school._x`, «модуль `mc`» → «пакет `atlantic_school` (в коде ученика — `mc`)». В «Соглашениях» `CLAUDE.md` (пункты «Новая команда», «Новый код ошибки», `pylib/mc`) — новые пути; одной фразой: ученик пишет `import atlantic_school as mc`, в браузере прелюдия делает это сама, `import mc` старых проектов — псевдоним воркера (`_legacy.py`). Примеры `mc.place(...)` не трогать. Структуру подпакетов не описывать (это B, закрытие).
- **Готово, когда:** `git grep -n "pylib/mc\b" -- CLAUDE.md docs/architecture.md docs/adding-a-block.md plugin/README.md` пусто. Diff `CLAUDE.md` оркестратор показывает Максиму.
- **Проверка:** прочитать diff; кода нет.
- **Коммит:** `Document the atlantic_school package name`

---

## Группа B. Подпакеты `atlantic_school` ✅

После группы манифест для IDE **того же формата**: у функций и классов `module` — подмодуль верхнего уровня (`"world"`, `"player"`), список модулей — верхнего уровня. Подсказки `mc.world.blocks.` — группа G.

### B1. Манифест, проверка IDE и тесты читают подпакеты ✅
- **Исполнитель:** sonnet
- **Зависит от:** A1
- **Файлы:** `app/assets/mc_api.py`, `pylib/mcide_check.py`, `tests/test_assets_mc_api.py`, `tests/test_mcide_check.py`, `tests/test_command_wrappers.py`, `tests/test_error_codes.py`, `tests/js/constructor/contract.test.js`, `web/tests/core/constructor/contract.test.ts`
- **Сделать:** пакет пока плоский, поведение не меняется; читатели учатся подпакетам заранее.
  1. `mc_api.build(package_dir)`: подмодуль из `init_order` — либо `<имя>.py`, либо папка `<имя>/__init__.py`. У папки свой `init_order` (те же `__all__ += x.__all__`), и функции и классы её модулей идут в манифест в этом порядке, рекурсивно, с `module` = имя подмодуля **верхнего уровня**. `Aliases` собираются из всех не служебных модулей рекурсивно (`rglob("*.py")`, без имён на `_`, кроме `__init__.py`). `Module` — только верхний уровень, `doc` папки — из её `__init__.py`. `module_all` для `__init__.py` папки не вызывается.
  2. `mcide_check.public_names(package_dir: Path | None = None)` (по умолчанию — найденный `find_spec(MODULE)`): для модуля `x.py` ключ `mc.x` = его `__all__`; для папки `x/` — ключ `mc.x` = объединение `__all__` её модулей плюс имена её подмодулей, и ключи `mc.x.<sub>` = `__all__` подмодуля. `mc` = подмодули верхнего уровня ∪ все имена из `__all__` модулей (без имён подмодулей второго уровня). `_unknown_members` по-прежнему проверяет только `mc.<имя>` и `mc.<подмодуль>.<имя>`.
  3. Тесты: `test_command_wrappers.wrapped_commands` и `test_wrappers_are_public` — `rglob`, обёртка называется путём модуля (`world.blocks.place`), файл ищется по нему; `test_error_codes` — `pylib_sources` через `rglob`; `mcNames()` в `contract.test.*` — `readdirSync(dir, { recursive: true })`, только `.py`.
  4. Новые тесты на временном пакете (`tmp_path`): папка `pkg/` с `__init__.py` (`from pkg import errors, world` … `__all__ += world.__all__`), `world/__init__.py` (`from pkg.world import blocks` + `__all__ += blocks.__all__`), `world/blocks.py` (`__all__ = ["place"]`, `def place(x: int) -> None: """Place."""`), `errors.py` (`__all__ = []`):
     - `tests/test_assets_mc_api.py::test_a_subpackage_is_read_as_its_top_module`: в манифесте функция `place` с `module == "world"`, модули `["mc", "errors", "world"]` по порядку;
     - `tests/test_mcide_check.py::test_public_names_read_a_subpackage`: `public_names(tmp_path / "pkg")["mc.world"] == {"place", "blocks"}`, `["mc.world.blocks"] == {"place"}`, `"place" in ["mc"]`, `"blocks" not in ["mc"]`.
- **Готово, когда:** новые тесты прошли; манифест `pylib/atlantic_school` не изменился (`test_assets_mc_api.py` зелёный без правки ожиданий); все проверки зелёные.
- **Проверка:** `uv run pytest`; `npm test`; проверка `web/`
- **Коммит:** `Read subpackages of atlantic_school in the hints manifest, the IDE check and the tests`

### B2. `world/` — пакет: `blocks`, `entities`, `effects` ✅
- **Итог (2026-12-05, `deff6a4`):** `__all__` пакета тот же (сверено скриптом на `HEAD` до и после). `mc-docs` не менялись: `Entity` описан по имени класса, текст `world` уже про существ. Тесты подсказок поправлены только в порядке и модуле `Entity`: статическое меню `mc.world.` идёт в порядке манифеста (блоки → существа → эффекты, затем `Entity`), а не по алфавиту (`completion.test.js/ts`); Jedi после `mc.world.` предлагает ещё `blocks`, `effects`, `entities` и даёт `full_name` по месту определения — `mc.world.blocks.place` (`test_mcide_hints.py`). Это тема группы G.
- **Исполнитель:** sonnet
- **Зависит от:** B1
- **Файлы:** `pylib/atlantic_school/world.py` → `pylib/atlantic_school/world/blocks.py` (`git mv`), `pylib/atlantic_school/world/__init__.py`, `pylib/atlantic_school/world/entities.py`, `pylib/atlantic_school/world/effects.py` (новые), `pylib/atlantic_school/models.py`, `pylib/atlantic_school/__init__.py` (только docstring), `tests/test_mcide_hints.py`, `tests/test_assets.py` (путь `world.py`), `static/js/ide/mc-docs.js`, `web/src/core/ide/mc-docs.ts`, `tests/js/ide/completion.test.js`, `web/tests/core/ide/completion.test.ts` (только если сверяют порядок или модуль `Entity`)
- **Сделать:**
  1. `world/blocks.py`: `place`, `fill`, `get_block`, `PlaceMode`, `FillMode`, `_MINECRAFT_PREFIX`; `__all__ = ["fill", "get_block", "place"]`; docstring — блоки.
  2. `world/entities.py`: `Entity` (переезжает из `models.py` без изменений; базовый `Model` — из `atlantic_school.models`), `spawn_entity`; `__all__ = ["Entity", "spawn_entity"]`; docstring — существа: создать, потом управлять только своими.
  3. `world/effects.py`: `drop_item`, `spawn_particle`, `play_sound`; `__all__ = ["drop_item", "play_sound", "spawn_particle"]`.
  4. `world/__init__.py`: docstring (первая строка — то, что увидит ученик в подсказке `mc.world`: блоки, существа, частицы и звуки), `from atlantic_school.world import blocks, effects, entities`, звёздочки из трёх, `__all__: list[str] = []` и `__all__ += blocks.__all__`, `entities`, `effects` — в этом порядке. Код функций и docstring-и не менять.
  5. `models.py`: `__all__ = ["Model", "Pos"]`, docstring `Model` — «Pos, Entity» оставить.
  6. В `__init__.py` пакета `__all__` собирается как раньше (`world.__all__` уже содержит `Entity` и все функции) — проверить, что `from atlantic_school import *` даёт те же имена, что до задания.
  7. Тексты подсказок: если `mc-docs` описывают `Entity` в разделе модуля `models` — перенести на место `world`; текст модуля `world` — дополнить «существа». Тесты подсказок, где ожидание — порядок или модуль `Entity` (`"models"` → `"world"`), поправить **только** в этом; каждую правку назвать в отчёте.
- **Готово, когда:** `sorted(atlantic_school.__all__)` совпадает со списком до задания (проверить скриптом с подделкой `js`, как фикстура `mc`); `mc.world.blocks.place is mc.place`; все проверки зелёные, число тестов то же.
- **Проверка:** `uv run pytest`; `npm test`; проверка `web/`
- **Коммит:** `Split atlantic_school.world into blocks, entities and effects`

### B3. Сценарий: короткие и длинные имена — одно и то же ✅
- **Исполнитель:** haiku
- **Зависит от:** B2
- **Файлы:** `tests/test_pylib_client.py`
- **Сделать:** один тест в конец файла.
  - **Имя:** `test_the_world_package_keeps_the_short_names`
  - **Подготовка:** фикстура `mc` (пакет `atlantic_school`).
  - **Действие:** `scope: dict[str, Any] = {}`; `exec("from atlantic_school import *", scope)`.
  - **Ожидание:** `mc.world.blocks.place is mc.place`; `mc.world.entities.Entity is mc.Entity`; `mc.world.effects.play_sound is mc.world.play_sound`; `{"place", "spawn_entity", "Entity", "play_sound", "message"} <= set(scope)`; `"blocks" not in mc.__all__`.
- **Готово, когда:** тест проходит.
- **Проверка:** `uv run pytest tests/test_pylib_client.py::test_the_world_package_keeps_the_short_names -v`
- **Коммит:** `Test that the world subpackages keep the short names`

---

## Группа C. Бэкенд и плагин по областям (без изменения поведения) ✅

Решение Максима: `WorldService` — фасад над `BlockService`, `EntityService`, `EffectsService`; схемы и действия плагина разложены так же. Имена команд протокола, OpenAPI и ответы не меняются.

### C1. Схемы `world` — пакеты `blocks`, `entities`, `effects` ✅
- **Исполнитель:** sonnet
- **Зависит от:** —
- **Файлы:** `app/schemas/args/world.py` → `app/schemas/args/world/{__init__,base,blocks,entities,effects}.py`, `app/schemas/commands/world.py` → `app/schemas/commands/world/{__init__,base,blocks,entities,effects}.py`, `app/schemas/commands/__init__.py`, `web/src/api/openapi.json`, `web/src/api/schema.ts` (только если `npm run gen` их изменил — не должен)
- **Сделать:**
  1. Аргументы: `BaseWorldArg` → `args/world/base.py`; `PlaceArgs`, `FillArgs`, `GetBlockArgs` → `blocks.py`; `SpawnEntityArgs` → `entities.py`; `DropItemArgs`, `SpawnParticleArgs`, `PlaySoundArgs` → `effects.py`. `args/world/__init__.py` реэкспортирует всё (`__all__`), так что `from app.schemas.args.world import PlaceArgs` работает. Классы и docstring-и не менять.
  2. Команды: `BaseWorldCommand` → `commands/world/base.py`; классы — по тем же трём модулям; в каждом модуле кортеж: `BLOCK_COMMANDS: tuple[type[BaseWorldCommand], ...] = (Place, Fill, GetBlock)`, `ENTITY_COMMANDS = (SpawnEntity,)`, `EFFECT_COMMANDS = (DropItem, SpawnParticle, PlaySound)`, с docstring-ом «новая команда области добавляется сюда». `commands/world/__init__.py` реэкспортирует классы и кортежи.
  3. `app/schemas/commands/__init__.py`: `WorldCommand = Annotated[Union[*BLOCK_COMMANDS, *ENTITY_COMMANDS, *EFFECT_COMMANDS], Discriminator("name")]` (тот же порядок классов, что сейчас).
  4. `cd web && npm run gen`.
- **Готово, когда:** `git diff --exit-code web/src/api` после `npm run gen` — без изменений (OpenAPI тот же); `uv run pytest` зелёный.
- **Проверка:** `uv run pytest`; `cd web && npm run gen && git diff --exit-code web/src/api`
- **Коммит:** `Split the world command schemas into blocks, entities and effects`

### C2. `WorldService` — фасад над тремя сервисами ✅
- **Исполнитель:** sonnet
- **Зависит от:** C1
- **Файлы:** `app/services/world.py` → `app/services/world/{__init__,blocks,entities,effects}.py`, `tests/test_world_service.py` (новый)
- **Сделать:**
  1. `blocks.py`: `BlockService(PluginService)`, `async def execute(self, cmd: BlockCommand, caller: User) -> CommandResult` → `return await self._run(cmd, caller)`; `entities.py` — `EntityService`, `effects.py` — `EffectsService` так же. `BlockCommand` и др. — `Union[*BLOCK_COMMANDS]` в модуле схем (добавить туда, если C1 не добавил) или аннотация через кортеж; docstring-и описывают данные ответа, как нынешний `WorldService.execute`.
  2. `world/__init__.py`: `class WorldService` (реализует `CommandService` из `app/services/protocols.py`), `__init__(self, plugin: Mc)` создаёт три сервиса и словарь `self._routes: dict[type, CommandService]` из кортежей `BLOCK_COMMANDS`, `ENTITY_COMMANDS`, `EFFECT_COMMANDS`; `execute(cmd, caller)` → `self._routes[type(cmd)].execute(cmd, caller)`. Ни `match` по классам, ни строк с именами команд. Импорт `from app.services.world import WorldService` (`main.py`, `tests/conftest.py`) работает без правок.
  3. `tests/test_world_service.py`: (а) каждый класс из `get_args(get_args(WorldCommand)[0])` есть в `_routes` ровно один раз; (б) команда каждого кортежа уходит в свой сервис — подменить `execute` трёх сервисов записью вызовов и прогнать по одной команде из `command_examples.json` на область (`world.place`, `world.spawn_entity`, `world.play_sound`).
- **Готово, когда:** новые тесты прошли; `uv run pytest` зелёный без правок старых тестов.
- **Проверка:** `uv run pytest`
- **Коммит:** `Make WorldService a facade over block, entity and effect services`

### C3. Действия плагина: `actions/world/{blocks,entities,effects}/` ✅
- **Исполнитель:** sonnet
- **Зависит от:** —
- **Файлы:** `plugin/mcide/src/main/java/dev/codingschool/mcide/actions/world/{PlaceAction,FillAction,GetBlockAction}.java` → `actions/world/blocks/`, `SpawnEntityAction.java` → `actions/world/entities/`, `{DropItemAction,SpawnParticleAction,PlaySoundAction}.java` → `actions/world/effects/` (`git mv`), `actions/world/Blocks.java`, `actions/ActionRegistry.java`, `plugin/mcide/src/test/java/dev/codingschool/mcide/actions/ActionsTest.java`, `plugin/mcide/src/test/java/dev/codingschool/mcide/actions/CodeMarksTest.java`, `plugin/README.md` (пути классов, если есть)
- **Сделать:** перенести классы, поменять `package` и импорты. `Blocks` остаётся в `actions/world/`, но им пользуются подпакеты: класс и методы, которые зовут из подпакетов, становятся `public` (javadoc класса: общий для действий мира). Логика не меняется, тесты — только импорты.
- **Готово, когда:** `cd plugin && ./gradlew build` зелёный, число тестов то же.
- **Проверка:** `cd plugin && ./gradlew build`
- **Коммит:** `Group the world actions of McIde into blocks, entities and effects`

---

## Группа D. Свои существа: владелец и коды ошибок ✅

### D1. Владелец существа в PDC, `OwnedEntities` ✅
- **Исполнитель:** sonnet
- **Зависит от:** C3
- **Примечание оркестратора:** группа D идёт до A (A ждёт F0 фазы 3), поэтому правки пакета — в `pylib/mc/`; при переименовании в A файлы переедут вместе с ними. Попутно отсортировать импорты в `SpawnEntityAction.java` (нит аудита C).
- **Файлы:** `plugin/mcide/src/main/java/dev/codingschool/mcide/actions/Args.java`, `.../server/RequestHandler.java`, `.../actions/world/entities/SpawnEntityAction.java`, `.../actions/world/entities/OwnedEntities.java` (новый), `.../protocol/ErrorCode.java`, `plugin/mcide/src/test/java/dev/codingschool/mcide/actions/EntityActionsTest.java` (новый), `app/schemas/errors.py`, `app/exception_handlers.py`, `pylib/mc/errors.py`, `pylib/mc/_errors.py`, `tests/test_pylib_client.py`, `static/js/ide/mc-docs.js`, `web/src/core/ide/mc-docs.ts`, `static/js/constructor/errors.js`, `web/src/core/constructor/errors.ts`, `web/src/api/openapi.json`, `web/src/api/schema.ts`, `plugin/README.md`
- **Сделать:**
  1. `Args`: поле `owner` (`String`, `null` у запросов без владельца), конструктор `Args(JsonObject json, Workspace workspace, BlockMarker marker, String owner)`; старые конструкторы зовут его с `null`. `public Optional<String> owner()`. `RequestHandler` передаёт `request.owner()`. Плюс `public Optional<Boolean> optBoolean(String name)` по образцу `optString` (нужен E2).
  2. `ErrorCode.java`: `NOT_YOUR_ENTITY`, `ENTITY_GONE`, `NO_PATH` с javadoc (Контракт). `app/schemas/errors.py`: три кода в `PluginErrorCode`, `entity_stuck` в `ClientErrorCode`. `_CLIENT_ERROR_STATUS`: 403, 404, 400 (Контракт).
  3. `OwnedEntities` (final, без состояния; javadoc — правило «только свои»): `static final NamespacedKey OWNER = new NamespacedKey("mcide", "owner")`, `TARGET = new NamespacedKey("mcide", "target")`; `static void mark(Entity entity, String owner)`; `static Entity find(Args args) throws ActionException` по «Контракту» (сообщения: `"'uuid' is not a UUID"`, `"The entity is gone: it died, was removed or is far away"`, `"This entity is not yours: you can only control the ones your code spawned"`).
  4. `SpawnEntityAction`: после спавна, если `args.owner()` есть, — `OwnedEntities.mark(entity, owner)`.
  5. `EntityActionsTest` (MockBukkit, как `ActionsTest`): помощник `private static Args owned(String json, String owner)` = `new Args(JsonParser…, WholeWorld.INSTANCE, BlockMarker.NONE, owner)` и `private Entity spawnAs(String owner)` (через `SpawnEntityAction` с `{"x":0,"y":64,"z":0,"entity":"pig"}`, возвращает существо по `uuid` ответа). Тесты: спавн с владельцем пишет `mcide:owner`; `find` своего — то же существо; чужого — `NOT_YOUR_ENTITY`; без владельца в PDC — `NOT_YOUR_ENTITY`; неизвестный UUID — `ENTITY_GONE`; `"uuid": "abc"` — `BAD_REQUEST`. `find` проверять через маленький `Action` в тесте: `args -> { OwnedEntities.find(args); return Task.instant(JsonObject::new); }` (или как удобнее; без новых классов в `main`).
  6. Пакет: классы `NotYourEntityError(MinecraftError)`, `EntityGoneError(NotFoundError)`, `NoPathError(MinecraftError)` с docstring-ами в стиле файла (что случилось, что сделать, `Code: ...`), в `__all__` по алфавиту; `STUDENT_ERRORS`: `not_your_entity`, `entity_gone`, `no_path`, `entity_stuck`. `tests/test_pylib_client.py`: строки в параметры `test_a_refused_command_raises_the_students_error_with_its_code_and_field` для трёх кодов плагина (статусы 403, 404, 400).
  7. Тексты: `mc-docs` (ru, pt-br) для трёх классов, оба фронта; объяснения в `constructor/errors.js` и `errors.ts` (`byCode(...)`, ru и pt-br, по-детски: «Это существо создал не ты…», «Существа больше нет…», «Существо не может туда пройти…» — для `no_path` и `entity_stuck`).
  8. `plugin/README.md`: владелец существа в PDC, три кода. `cd web && npm run gen`.
- **Готово, когда:** `test_error_codes.py` зелёный; все проверки зелёные.
- **Проверка:** `cd plugin && ./gradlew build`; `uv run pytest`; `npm test`; проверка `web/`
- **Коммит:** `Mark spawned entities with their owner and add the entity error codes`

### D2. Сценарий: существо другого ученика не находится ✅
- **Исполнитель:** haiku
- **Зависит от:** D1
- **Файлы:** `plugin/mcide/src/test/java/dev/codingschool/mcide/actions/EntityActionsTest.java`
- **Сделать:** один тест в конец класса.
  - **Имя:** `anEntityOfAnotherStudentIsNotYours`
  - **Подготовка:** помощники `spawnAs(String owner)` и `owned(String json, String owner)` уже есть в классе (D1), там же — способ вызвать `OwnedEntities.find` (повторить его как в соседнем тесте про чужое существо). `Entity pig = spawnAs("7");`
  - **Действие:** `find` с `owned("{\"uuid\": \"" + pig.getUniqueId() + "\"}", "8")`.
  - **Ожидание:** `ActionException` с `code() == ErrorCode.NOT_YOUR_ENTITY`; после этого `pig.isValid()` — `true` (существо не тронуто).
- **Готово, когда:** тест проходит.
- **Проверка:** `cd plugin && ./gradlew :mcide:test --tests "dev.codingschool.mcide.actions.EntityActionsTest.anEntityOfAnotherStudentIsNotYours"`
- **Коммит:** `Test that a student cannot reach another student's entity`

---

## Группа D-fix. Исправления после аудита D ✅

Отчёт — `docs/audits/entities-sdk-D.md`.

### D3. Объяснение `entity_stuck` в McConstructor и мелочи D1 ✅
- **Исполнитель:** sonnet
- **Зависит от:** D2
- **Файлы:** `static/js/constructor/errors.js`, `web/src/core/constructor/errors.ts`, `tests/js/constructor/errors.test.js`, `web/tests/core/constructor/errors.test.ts`, `plugin/mcide/src/main/java/dev/codingschool/mcide/actions/world/entities/OwnedEntities.java`, `plugin/mcide/src/main/java/dev/codingschool/mcide/actions/Args.java`, `plugin/README.md`
- **Сделать:**
  1. (находка 1, important) В `errors.js` и `errors.ts` запись `id: "no_path"` должна срабатывать и на код `entity_stuck` (п. 7 задания D1): `when` по обоим кодам, без копии записи. Если в файле есть помощник для нескольких кодов — использовать его, иначе написать по образцу `byCode`.
  2. В `tests/js/constructor/errors.test.js` и `web/tests/core/constructor/errors.test.ts` (пары 1-в-1) — тест: для каждого из кодов `not_your_entity`, `entity_gone`, `no_path`, `entity_stuck` `explainError` даёт свою запись, не запасной текст (`FALLBACK`); `no_path` и `entity_stuck` — одну и ту же.
  3. (находка 2, nit) `OwnedEntities.java`: убрать `public` у `mark` и `TARGET`, если снаружи пакета их никто не использует (проверить поиском).
  4. (находка 3, nit) javadoc `Args.owner` и абзац «Владелец существа» в `plugin/README.md`: `null` бывает только в тестах и у старых конструкторов; собственные запросы API приходят с владельцем `"api"` (`Request.parse`).
- **Готово, когда:** `explainError({type:"NoPathError",code:"entity_stuck",...},"ru")` даёт текст «Существо не может туда пройти…»; новые тесты зелёные в обоих фронтах; сборка плагина зелёная.
- **Проверка:** `npm test`; `cd web && npm run typecheck && npm run lint && npm run format:check && npm test`; `cd plugin && ./gradlew build`
- **Коммит:** `Explain entity_stuck in the constructor and tidy OwnedEntities`

## Группа E. Команды существ ✅

Каждое задание — по правилу 3, набор файлов перечислен. Базовая схема `EntityArg` и проверка обёрток-методов появляются в E1.

### E1. `entity_position` и `entity_teleport` ✅
- **Исполнитель:** sonnet
- **Зависит от:** D1, C2, B2
- **Файлы:** `.../actions/world/entities/EntityPositionAction.java`, `.../actions/world/entities/EntityTeleportAction.java` (новые), `.../actions/ActionRegistry.java`, `EntityActionsTest.java`, `plugin/README.md`, `app/schemas/args/world/entities.py`, `app/schemas/commands/world/entities.py`, `app/schemas/command_examples.json`, `pylib/atlantic_school/world/entities.py`, `tests/test_pylib_client.py`, `tests/test_command_wrappers.py`, `static/js/ide/mc-docs.js`, `web/src/core/ide/mc-docs.ts`, `web/src/api/openapi.json`, `web/src/api/schema.ts`
- **Сделать:**
  1. API: `EntityArg(BaseArg)` с `uuid` (паттерн из «Контракта», docstring), `EntityPositionArgs(EntityArg)`, `EntityTeleportArgs(EntityArg)` (`x`, `y`, `z: int`); команды `EntityPosition` (`name: Literal["entity_position"]`), `EntityTeleport`; оба — в `ENTITY_COMMANDS`. Примеры в `command_examples.json` (`summary` по-русски, как соседние).
  2. Плагин: два действия по «Контракту» через `OwnedEntities.find`; телепорт — `pos = args.blockPos("x","y","z")`, `Blocks.checkHeight(entity.getWorld(), pos.y())`, `entity.teleport(new Location(world, x + 0.5, y, z + 0.5, yaw, pitch))` (взгляд сохраняется). Позиция — локальные координаты через `toLocal`. Тесты в `EntityActionsTest`: позиция своего существа; телепорт меняет `getLocation()`; телепорт выше мира — `OUT_OF_WORLD`.
  3. Пакет: методы `Entity.position(self) -> PosUnpacked` и `Entity.teleport(self, x: float, y: float, z: float) -> None` (аргументы — `whole`, как у `teleport` игрока), docstring-и для ученика (первая строка + `Args:`/`Returns:`). Тесты в `test_pylib_client.py`: тело запроса `{"type": "world", "name": "entity_teleport", "args": {"uuid": ..., "x": 5, "y": 64, "z": -3}}` для `teleport(5.7, 64, -2.5)`; `position()` возвращает кортеж из ответа.
  4. `tests/test_command_wrappers.py`: `wrapped_commands` находит и вызовы `execute` в методах классов модуля (`ClassDef` → `FunctionDef`), обёртка называется `world.entities.Entity.teleport`; `test_wrappers_are_public` для метода проверяет, что класс в `__all__`, а метод не начинается с `_`.
  5. Тексты `mc-docs`: `Entity.members.position`, `Entity.members.teleport` (ru, pt-br), оба фронта. `cd web && npm run gen`.
- **Готово, когда:** все проверки зелёные; `test_every_command_has_a_wrapper_and_back` видит обе команды.
- **Проверка:** `cd plugin && ./gradlew build`; `uv run pytest`; `npm test`; проверка `web/`
- **Коммит:** `Add Entity.position and Entity.teleport for the student's own entities`

### E2. `entity_set_name`, `entity_glow`, `entity_freeze` ✅
- **Исполнитель:** sonnet
- **Зависит от:** E1
- **Файлы:** `.../actions/world/entities/EntitySetNameAction.java`, `EntityGlowAction.java`, `EntityFreezeAction.java` (новые), `.../actions/world/entities/EntityActions.java`, `EntityActionsTest.java`, `plugin/README.md`, `app/schemas/args/world/entities.py`, `app/schemas/commands/world/entities.py`, `app/schemas/command_examples.json`, `pylib/atlantic_school/world/entities.py`, `pylib/atlantic_school/_checks.py`, `tests/test_pylib_client.py`, `tests/test_execute.py`, `static/js/ide/mc-docs.js`, `web/src/core/ide/mc-docs.ts`, `web/src/api/openapi.json`, `web/src/api/schema.ts`
- **Сделать:** по «Контракту». `name` в API — `visible_text` с `limits.max_entity_name_length`, как `SpawnEntityArgs.name`; в плагине — `Texts.visible(..., "name", limits.maxEntityNameLength())`, как в `SpawnEntityAction` (лимит передаёт `EntityActions.register`). `set_name(None)` → `customName(null)`, `setCustomNameVisible(false)`. `freeze` для не-`LivingEntity` — `bad_request` («this entity cannot be frozen»). Методы пакета `set_name(name: str | None)`, `glow(on: bool = True)`, `freeze(on: bool = True)`; `on` проверяется новой функцией `_checks.flag(value: object, name: str) -> bool`: не-`bool` → `WrongTypeError(..., code="invalid_argument", field=name)` (docstring в стиле соседних). Тесты: плагин — имя ставится и видно, `None` убирает; `setGlowing`; `hasAI()` после `freeze(true)` — `false`. `test_execute.py`: пустое имя из `§` — 422 (как у `spawn_entity`, найти соседний тест). Пакет — тела запросов трёх методов; `glow("yes")` — `WrongTypeError`.
- **Готово, когда:** все проверки зелёные.
- **Проверка:** `cd plugin && ./gradlew build`; `uv run pytest`; `npm test`; проверка `web/`
- **Коммит:** `Name, light up and freeze the student's own entities`

### E3. `entity_move_to` и `entity_status`, ожидание в пакете ✅
- **Итог (`e372e45`):** блокер исполнителя — `test_wrappers_are_public` требовал `_movement` в `__all__`. Решение оркестратора: служебная функция на `_` допустима, если её вызывает публичная функция или метод модуля (правка теста в E3). `OwnedEntities.TARGET` остался `public` (нужен тестам). Поиск пути — встроенный `Pathfinder` Paper через `PaperNavigator`; `Navigator` — шов для тестов.
- **Исполнитель:** sonnet
- **Зависит от:** E2
- **Файлы:** `.../actions/world/entities/Navigator.java`, `PaperNavigator.java`, `EntityMoveToAction.java`, `EntityStatusAction.java` (новые), `.../actions/world/entities/OwnedEntities.java`, `.../actions/world/entities/EntityActions.java`, `EntityActionsTest.java`, `plugin/README.md`, `app/schemas/args/world/entities.py`, `app/schemas/commands/world/entities.py`, `app/schemas/command_examples.json`, `pylib/atlantic_school/world/entities.py`, `tests/test_pylib_client.py`, `static/js/ide/mc-docs.js`, `web/src/core/ide/mc-docs.ts`, `web/src/api/openapi.json`, `web/src/api/schema.ts`
- **Сделать:**
  1. `Navigator` (интерфейс, javadoc: шов, чтобы тесты не зависели от поиска пути MockBukkit): `boolean start(Mob mob, Location target)` (false — пути нет), `boolean walking(Mob mob)`. `PaperNavigator` — `mob.getPathfinder()`: `findPath(target)`; `null` или `!canReachFinalPoint()` → false; иначе `moveTo(path)` → true; `walking` — `hasPath()`. `EntityActions.register` передаёт `new PaperNavigator()` в оба действия.
  2. `EntityMoveToAction(Navigator)`, `EntityStatusAction(Navigator)` — по «Контракту» (цель в PDC `OwnedEntities.TARGET`, сравнение расстояний — в мировых координатах). В тестах — поддельный `Navigator` (поля `boolean reachable`, `boolean walking`, список вызовов). Тесты: путь есть → ответ `{}`, `TARGET` записан, `start` вызван с центром блока; пути нет → `NO_PATH`; не `Mob` (например, `armor_stand`, если его можно заспавнить через MockBukkit, иначе `world.spawn(..., ArmorStand.class)` с `mark`) → `NO_PATH`; статус: `walking=true` → `walking`; `walking=false` и существо в цели (телепорт тестом) → `arrived` и `TARGET` стёрт; не в цели → `stuck`; без цели → `idle`.
  3. Пакет (`world/entities.py`): `_POLL_SECONDS = 0.5`; служебная функция `_movement(entity: Entity) -> str` (команда `entity_status`, возвращает `movement`); метод `Entity.move_to(self, x, y, z, wait: bool = False) -> None` (`wait` — через `_checks.flag` из E2). `is_alive` — в E4. Docstring `move_to` для ученика: без `wait` существо пошло, программа идёт дальше; с `wait=True` — ждёт, пока дойдёт; не может пройти — `NoPathError`. `wait` — через `atlantic_school.utils.wait` (браузер: «Стоп» прерывает). Алгоритм — «Ожидание в пакете». Тест в `test_pylib_client.py`: `move_to(5, 64, 5)` без `wait` — один запрос `entity_move_to`, `mc.waits == []`.
  4. Тексты `mc-docs`: `Entity.members.move_to`. `cd web && npm run gen`.
- **Готово, когда:** все проверки зелёные. Поиск пути вживую проверяется на закрытии (Z).
- **Проверка:** `cd plugin && ./gradlew build`; `uv run pytest`; `npm test`; проверка `web/`
- **Коммит:** `Walk the student's own entities to a block with Entity.move_to`

### E4. `entity_remove` и `Entity.is_alive` ✅
- **Исполнитель:** sonnet
- **Зависит от:** E3
- **Файлы:** `.../actions/world/entities/EntityRemoveAction.java` (новый), `.../actions/world/entities/EntityActions.java`, `EntityActionsTest.java`, `plugin/README.md`, `app/schemas/args/world/entities.py`, `app/schemas/commands/world/entities.py`, `app/schemas/command_examples.json`, `pylib/atlantic_school/world/entities.py`, `tests/test_pylib_client.py`, `static/js/ide/mc-docs.js`, `web/src/core/ide/mc-docs.ts`, `web/src/api/openapi.json`, `web/src/api/schema.ts`
- **Сделать:** `entity_remove` → `entity.remove()`. Пакет: `Entity.remove()`; `Entity.is_alive() -> bool` — `_movement(self)` без ошибки → `True`; `EntityGoneError` → `False`; остальные ошибки (`NotYourEntityError`) проходят. Docstring: «False — существо умерло, его убрали или оно далеко (чанк не загружен)». Тесты: плагин — после `remove` `isValid()` ложно, повторный `remove` — `ENTITY_GONE`; пакет — тело запроса `remove`; `is_alive()` на ответ `{"movement": "idle"}` — `True`. `mc-docs` — `Entity.members.remove`, `is_alive`. `cd web && npm run gen`.
- **Готово, когда:** все проверки зелёные.
- **Проверка:** `cd plugin && ./gradlew build`; `uv run pytest`; `npm test`; проверка `web/`
- **Коммит:** `Remove the student's own entities and tell whether one is alive`

### E5. `entity_nearby` и `MAX_ENTITY_RADIUS` ✅
- **Итог (`89be3f7`):** первый исполнитель оборвался на лимите API, второй доделал. Блокер — проверка `mc.world.entities == {Entity, spawn_entity}` в `test_mcide_hints.py` (из B2); оркестратор заменил равенство на «содержит».
- **Исполнитель:** sonnet
- **Зависит от:** E4
- **Файлы:** `.../actions/world/entities/EntityNearbyAction.java` (новый), `.../actions/world/entities/EntityActions.java`, `.../config/Limits.java`, `.../config/McIdeConfig.java`, `plugin/mcide/src/test/java/dev/codingschool/mcide/config/McIdeConfigTest.java`, `plugin/mcide/src/main/resources/config.yml`, `EntityActionsTest.java`, `plugin/README.md`, `app/config.py`, `.env.example`, `docker-compose.yml`, `app/schemas/args/world/entities.py`, `app/schemas/commands/world/entities.py`, `app/schemas/command_examples.json`, `pylib/atlantic_school/world/entities.py`, `tests/test_pylib_client.py`, `tests/test_execute.py`, `static/js/ide/mc-docs.js`, `web/src/core/ide/mc-docs.ts`, `web/src/api/openapi.json`, `web/src/api/schema.ts`
- **Сделать:** лимит `MAX_ENTITY_RADIUS` (по умолчанию 32) — по образцу `MAX_PARTICLES` (коммит `93a1f84`: `Limits` в API; в плагине теперь поле `config/Limits`, чтение в `McIdeConfig.load` и строка в `McIdeConfigTest.theJarsFileGivesEverySetting`; `config.yml`, `docker-compose.yml` в общем блоке `x-limits`/переменных, `.env.example`). `EntityNearbyArgs(BaseWorldArg)`: `x`, `y`, `z: int`, `radius: int = Field(16, ge=1, le=limits.max_entity_radius)`. Плагин: `world.getNearbyEntities(центр, r, r, r)`, только с владельцем = `call.owner()` и в шаре радиуса `r`, сортировка по расстоянию, координаты — `Results.exact`. Пакет: функция `entities_near(x, y, z, radius=16, world=None) -> list[Entity]` в `__all__` модуля `entities`; `radius` — `whole`. Тесты: плагин — своё рядом есть, чужое и далёкое — нет, порядок по расстоянию; API — `radius` больше лимита → 422; пакет — список `Entity` из ответа. `mc-docs` — `entities_near` с параметрами. `cd web && npm run gen`.
- **Готово, когда:** все проверки зелёные; новая функция видна в манифесте (`uv run python app/assets/mc_api.py pylib/atlantic_school` содержит `"entities_near"`).
- **Проверка:** `cd plugin && ./gradlew build`; `uv run pytest`; `npm test`; проверка `web/`
- **Коммит:** `Find the student's own entities nearby with entities_near`

### E6. Сценарий: `move_to(..., wait=True)` ждёт, пока существо дойдёт ✅ (покрыт в E3)
- **Не выполнялось отдельно:** `test_an_entity_waits_until_it_arrives` из E3 проверяет то же (три опроса, `mc.waits`).
- **Исполнитель:** haiku
- **Зависит от:** E3
- **Файлы:** `tests/test_pylib_client.py`
- **Сделать:** один тест в конец файла.
  - **Имя:** `test_move_to_with_wait_polls_until_the_entity_arrives`
  - **Подготовка:** фикстура `mc`, класс `FakeXhr` и помощник `ok(data)` — в этом файле. `UUID = "1b4e28ba-2fa1-11d2-883f-0016d3cca427"`. `FakeXhr.script = [("/api/execute", 200, ok({}), {}), ("/api/execute", 200, ok({"movement": "walking"}), {}), ("/api/execute", 200, ok({"movement": "arrived"}), {})]`.
  - **Действие:** `mc.Entity(UUID).move_to(5, 64, 5, wait=True)`.
  - **Ожидание:** `[json.loads(r["body"])["name"] for r in FakeXhr.sent] == ["entity_move_to", "entity_status", "entity_status"]`; `json.loads(FakeXhr.sent[0]["body"])["args"] == {"uuid": UUID, "x": 5, "y": 64, "z": 5}`; `mc.waits == [500.0, 500.0]` (`mc.waits` — миллисекунды `Atomics.wait`, их пишет фикстура).
- **Готово, когда:** тест проходит.
- **Проверка:** `uv run pytest tests/test_pylib_client.py::test_move_to_with_wait_polls_until_the_entity_arrives -v`
- **Коммит:** `Test that move_to with wait polls until the entity arrives`

### E7. Сценарий: застрявшее существо — `NoPathError` ✅ (покрыт в E3)
- **Не выполнялось отдельно:** `test_a_stuck_entity_raises_no_path_error` из E3 (`code == "entity_stuck"`, `field is None`).
- **Исполнитель:** haiku
- **Зависит от:** E6
- **Файлы:** `tests/test_pylib_client.py`
- **Сделать:** один тест в конец файла.
  - **Имя:** `test_move_to_with_wait_raises_when_the_entity_is_stuck`
  - **Подготовка:** как в `test_move_to_with_wait_polls_until_the_entity_arrives` (тот же `UUID`, если он вынесен в константу модуля — взять её), `FakeXhr.script = [("/api/execute", 200, ok({}), {}), ("/api/execute", 200, ok({"movement": "stuck"}), {})]`.
  - **Действие:** `mc.Entity(UUID).move_to(5, 64, 5, wait=True)` внутри `with pytest.raises(mc.errors.NoPathError) as caught:`.
  - **Ожидание:** `caught.value.code == "entity_stuck"`; `len(FakeXhr.sent) == 2`; `mc.waits == [500.0]`.
- **Готово, когда:** тест проходит.
- **Проверка:** `uv run pytest tests/test_pylib_client.py::test_move_to_with_wait_raises_when_the_entity_is_stuck -v`
- **Коммит:** `Test that move_to with wait raises when the entity is stuck`

### E8. Сценарий: `is_alive` — `False`, когда существа нет ✅ (покрыт в E4)
- **Не выполнялось отдельно:** `test_an_entity_that_is_gone_is_not_alive` из E4.
- **Исполнитель:** haiku
- **Зависит от:** E4
- **Файлы:** `tests/test_pylib_client.py`
- **Сделать:** один тест в конец файла.
  - **Имя:** `test_is_alive_is_false_when_the_entity_is_gone`
  - **Подготовка:** фикстура `mc`; `FakeXhr.script = [("/api/execute", 404, {"ok": False, "error": "The entity is gone", "data": {"code": "entity_gone"}}, {})]`; `UUID` — как в E6.
  - **Действие:** `alive = mc.Entity(UUID).is_alive()`.
  - **Ожидание:** `alive is False`; `json.loads(FakeXhr.sent[0]["body"])["name"] == "entity_status"`.
- **Готово, когда:** тест проходит.
- **Проверка:** `uv run pytest tests/test_pylib_client.py::test_is_alive_is_false_when_the_entity_is_gone -v`
- **Коммит:** `Test that is_alive is false for a gone entity`

---

## Группа F. Блоки McConstructor для существ

**Решения Q21/Q22 (Максим, 2026-12-06):** у блоков существ своя категория тулбокса «Существа» (`id: "entities"`, ru «Существа», pt-br «Criaturas», `order: 26` — сразу после «Мир», цвет `#ff8c1a`), модули блоков — в `constructor/blocks/entities/` (`blocks/<категория>/`); в списке «создать существо» — черновик из 15 мобов (F1 п. 2) без изменений. Блок «создать существо» делает эта тема (F1), не фаза 3.

Приоритет — брат Максима: группа идёт сразу после E, раньше подсказок IDE. Все блоки — в обоих фронтах (правило 2), тексты ru и pt-br, образцы: `player/where-am-i.js` (переменные), `world/spawn-particle.js` + `world/particle.js` (координаты и список с shadow-хелпером), `events/wait.js` (`g.pause`).

### F1. Существа в контракте блоков и блок «создать существо» ✅
- **Исполнитель:** sonnet
- **Зависит от:** E5, A2
- **Файлы:** `static/js/shared/entities.js`, `web/src/core/shared/entities.ts` (новые), `static/js/constructor/blocks/entities/entity.js`, `static/js/constructor/blocks/entities/spawn-entity.js` и пары в `web/src/core/constructor/blocks/entities/*.ts` (новые), `static/js/constructor/blocks/index.js`, `web/src/core/constructor/blocks/index.ts`, `static/js/constructor/registry.js`, `web/src/core/constructor/registry.ts`, `static/js/constructor/categories.js`, `web/src/core/constructor/categories.ts`, `tests/js/constructor/contract.test.js`, `web/tests/core/constructor/contract.test.ts`, `tests/js/constructor/run.test.js`, `web/tests/core/constructor/run.test.ts`, `static/js/constructor/categories.js`, `web/src/core/constructor/categories.ts` (только если нужна категория «Существа» — см. Q21)
- **Сделать:**
  1. Контракт `python` у блока: имя функции из `__all__` **или** `Entity.<метод>` (метод публичного класса из `__all__`). `mcNames()` в `contract.test.*` читает ещё методы классов (`def <имя>(self` внутри `class <Класс>` модулей пакета) как `<Класс>.<имя>`. `registry.*`: в зарезервированные имена генератора идут только имена без точки.
  2. `shared/entities.*`: справочник существ для выпадающего списка по образцу `shared/particles.*` (`id`, `name: {ru, pt-br}`), ~15 мирных и обычных мобов (`pig`, `cow`, `sheep`, `chicken`, `horse`, `wolf`, `cat`, `fox`, `rabbit`, `parrot`, `villager`, `iron_golem`, `zombie`, `skeleton`, `creeper`; список утверждён — Q21). Ни одного из `FORBIDDEN_ENTITIES` по умолчанию.
  3. Блок-значение `mc_entity` («существо ▼», `entities/entity.js`) и хелпер `shadowEntity(id)` (в `web/` — на `shadowOption`, если G3 фазы 3 сделан).
  4. Блок `mc_spawn_entity` (`entities/spawn-entity.js`, категория «Существа» — Q21): «создать [существо] в x y z и запомнить в [переменная]», `python: ["spawn_entity"]`, генератор `<переменная> = spawn_entity(x, y, z, <существо>)\n`; входы `X`, `Y`, `Z`, `ENTITY` (имена как аргументы, `CLAUDE.md`), поле `VAR` — `field_variable` с переменной по умолчанию `существо` (ru) / `criatura` (pt-br), как `VARIABLES` в `where-am-i`. Пример в `examples`.
  5. `run.test.*`: программа «создать свинью и запомнить» — запрос `world.spawn_entity` с аргументами, ответ `{"uuid": "<UUID>"}`, ошибки нет.
  6. Если параллельная сессия (F0 фазы 3) уже добавила блок спавна существа — не дублировать: остановиться и спросить оркестратора (Q22).
- **Готово, когда:** `npm test` и проверка `web/` зелёные; числа тестов выросли ровно на новые блоки (contract: +2 × 7, examples: +число примеров, run: +1).
- **Проверка:** `npm test`; проверка `web/`
- **Коммит:** `Add the spawn entity block and entity methods to the constructor's contract`

### F2. Блоки «идти к» и «идти к и ждать» ✅
- **Исполнитель:** sonnet
- **Зависит от:** F1
- **Файлы:** `pylib/atlantic_school/_scripts.py`, `tests/test_pylib_scripts.py`, `static/js/constructor/program.js`, `web/src/core/constructor/program.ts`, `static/js/constructor/blocks/entities/entity-move-to.js`, `static/js/constructor/blocks/entities/entity-walk-to.js` и пары `.ts` (новые), `static/js/constructor/blocks/index.js`, `web/src/core/constructor/blocks/index.ts`, `tests/js/constructor/run.test.js`, `web/tests/core/constructor/run.test.ts`, `tests/js/constructor/program-map.test.js`, `web/tests/core/constructor/program-map.test.ts`, `tests/js/constructor/programs.test.js.snapshot`
- **Сделать:**
  1. `_scripts.walk_to(entity, x, y, z) -> Script`: генератор для блоков: `entity.move_to(x, y, z)` (без `wait`), затем цикл `yield from pause(0.5)` → `_movement(entity)` (`atlantic_school.world.entities`) → `arrived`/`idle` — конец, `stuck` — `NoPathError(code="entity_stuck")`. Docstring: почему не `move_to(wait=True)` (он остановил бы все скрипты). Тест в `test_pylib_scripts.py`: два скрипта, один идёт (`walking`, `arrived`), второй за это время делает шаги (по образцу соседних тестов с поддельными часами).
  2. `RUNTIME_IMPORT` → `from atlantic_school._scripts import pause, run_scripts, walk_to`; `walk_to` — в `RUNTIME_NAMES`. `npm run test:update`, diff снапшота — только эта строка импорта; `program-map.test.*` — тоже.
  3. `mc_entity_move_to`: «[существо] иди к x y z», `python: ["Entity.move_to"]`, генератор `<ENTITY>.move_to(x, y, z)\n`. `mc_entity_walk_to`: «[существо] иди к x y z и жди», `python: ["Entity.move_to"]`, генератор `yield from walk_to(<ENTITY>, x, y, z)\n` (как `wait` даёт `yield from pause(...)`). Вход `ENTITY` — значение (переменная).
  4. `run.test.*`: «идти и ждать» — запросы `entity_move_to`, `entity_status` × N, ошибки нет; застрял — ошибка `entity_stuck` на этом блоке (стрелка, как в соседних тестах ошибок).
- **Готово, когда:** все проверки зелёные; в сгенерированном коде нет `wait=True`.
- **Проверка:** `uv run pytest`; `npm test`; проверка `web/`
- **Коммит:** `Add blocks that walk an entity to a block, waiting without stopping other scripts`

### F3. Блоки «телепорт существа», «убрать существо», «существо живо?» ✅
- **Исполнитель:** sonnet
- **Зависит от:** F1
- **Файлы:** `static/js/constructor/blocks/entities/entity-teleport.js`, `entity-remove.js`, `entity-alive.js` и пары `.ts` в `web/src/core/constructor/blocks/entities/` (новые), `static/js/constructor/blocks/index.js`, `web/src/core/constructor/blocks/index.ts`, `tests/js/constructor/run.test.js`, `web/tests/core/constructor/run.test.ts`
- **Сделать:** три блока: команды `<ENTITY>.teleport(x, y, z)\n`, `<ENTITY>.remove()\n` (`python`: `Entity.teleport`, `Entity.remove`) и значение-условие `<ENTITY>.is_alive()` (`python: ["Entity.is_alive"]`, выход `Boolean`, как блоки-условия в `logic/`). По тесту в `run.test.*` на каждый блок (запросы и аргументы).
- **Готово, когда:** все проверки зелёные.
- **Проверка:** `npm test`; проверка `web/`
- **Коммит:** `Add blocks to teleport, remove and check an entity`

### F4. Блоки «светиться», «замереть», «имя существа» ✅
- **Исполнитель:** sonnet
- **Зависит от:** F1
- **Файлы:** `static/js/constructor/blocks/entities/entity-glow.js`, `entity-freeze.js`, `entity-name.js` и пары `.ts` (новые), `static/js/constructor/blocks/index.js`, `web/src/core/constructor/blocks/index.ts`, `tests/js/constructor/run.test.js`, `web/tests/core/constructor/run.test.ts`
- **Сделать:** «[существо] светиться [вкл ▼]» → `.glow(True|False)`, «[существо] замереть [вкл ▼]» → `.freeze(True|False)` (выпадающее поле самого блока, как `set-weather`, без shadow), «[существо] имя [текст]» → `.set_name(<NAME>)`. По тесту в `run.test.*` на блок.
- **Готово, когда:** все проверки зелёные.
- **Проверка:** `npm test`; проверка `web/`
- **Коммит:** `Add blocks to light up, freeze and name an entity`

### F5. Проверка вручную в игре
- **Исполнитель:** opus
- **Зависит от:** F2, F3, F4
- **Файлы:** — (находки — задания или `docs/bugs-found.md` по решению оркестратора)
- **Сделать:** собрать плагин, `docker compose restart mc`, на `/blocks`: создать свинью, «иди к и жди» по ровному полю (дошла), к блоку за стеной без прохода (`no_path` сразу) и в яму с выходом, откуда моб не выберется (`entity_stuck`), два скрипта одновременно; свечение, имя, замереть, убрать; чужое существо (второй пользователь) — понятная ошибка на блоке. Ещё: замороженный моб (`setAI(false)`) после «иди к и жди» — не остаётся ли он навсегда «в пути» (аудит E, п. 6 «Что влияет на F»). Отдельно: не перебивает ли AI моба путь (`moveTo` vs цели моба) — если да, это вопрос Максиму (Q23).
- **Готово, когда:** итог записан в отчёт оркестратора; найденное оформлено.
- **Проверка:** вручную.
- **Коммит:** —

---

## Группа G. Подсказки IDE: `atlantic_school` и подпакеты 📝 детализировать
- **Цель:** подсказки и проверка IDE понимают строку `import atlantic_school as mc` (и любое `as` / `from atlantic_school.world.entities import Entity`), подпакеты третьего уровня (`mc.world.blocks.`), методы `Entity` после переменной из `spawn_entity` и модуль `mc.game` (группа I); Jedi в языковом воркере видит старый `import mc` (псевдоним); фронт ничего не знает о структуре пакета — только манифест. Решить, ставит ли стартовый `main.py` строку `import atlantic_school as mc` явно (Q19).
- **Границы:** `app/assets/mc_api.py` (формат манифеста v2: например, полный путь модуля у функций и классов, `__all__` каждого модуля и имя пакета; формат утверждает оркестратор), `pylib/mcide_check.py`, `pylib/mcide_hints.py`, `static/js/ide/*` и `web/src/core/ide/*`, `static/js/worker/lang-worker.js` и пара, их тесты, `static/js/editor.js` (стартовый код). Пакет `atlantic_school`, API и плагин не менять.
- **Зависит от:** B, E (методы `Entity` в манифесте)
- **Почему отложено:** нужен формат манифеста v2 под дерево любой глубины, а `completion.js` (~800 строк, и его копия в `web/`) построен на двух уровнях `mc.<модуль>`. Расписывать по коду после B и E, и после решения Q19.

## Группа H. События существ 📝 детализировать
- **Цель:** ученик подписывается на события своих существ: в Python `@npc.on("hit")` / функция `on(entity, "hit")` + явный `mc.run()`; в блоках — шляпки «когда существо ударили», «когда существо умерло». События — только по своим существам (PDC-владелец), опросом внутри планировщика `_scripts.py` (команда вида `world.entity_events`, буфер событий в плагине на владельца с лимитом и выбросом старых). Плагин слушает `EntityDamageByEntityEvent` (кто ударил: игрок — ник), `EntityDeathEvent`, с фильтром по `mcide:owner`.
- **Границы:** плагин (`actions/world/entities/`, новый слушатель и буфер, `McIdePlugin` — регистрация), API (команда `world.entity_events`, схема, `ENTITY_COMMANDS`), пакет (`world/entities.py`, `_scripts.py`: опрос между шагами скриптов; `mc.run()` — в `__all__` модуля, который решит планирование), McConstructor (шляпки как новые входные блоки: `ENTRY_TYPES`, `program.js` и пара — обработчик как генератор), тесты всех частей. `world.*` других областей не трогать.
- **Зависит от:** E, F
- **Почему отложено:** не решено (Q20): «игрок рядом» — событие (`PlayerMoveEvent` с поиском своих существ в радиусе — дорого) или опрос (`entities_near`/`players_near` в цикле скрипта и блок «ждать пока игрок рядом»); формат события, лимит буфера, частота опроса, что делает `mc.run()` вне McConstructor (бесконечный цикл до «Стоп»?). Нужна разведка: как планировщик `_scripts.run_scripts` будет запускать обработчики, не ломая «Стоп» и общий порядок скриптов.

## Группа I. SDK `atlantic_school.game` — делает Максим сам
**Решение Максима (2026-12-05):** SDK Максим пишет сам. Агенты (planner, task-executor, test-writer) эту группу не детализируют и не выполняют; оркестратор её пропускает и в закрытии (Z) не ждёт. Ниже — исходные заметки, для справки.

- **Цель:** заготовка SDK для игр: `atlantic_school/game/` с классами `NPC`, `Enemy` …, которые **хранят** `Entity` в поле (композиция), используют только `world`/`player` (зависимости вниз); `mc.game.NPC` доступен, но наверх (`from atlantic_school import *`) не поднимается. Подсказки IDE для `mc.game` — через группу G.
- **Границы:** `pylib/atlantic_school/game/**`, `pylib/atlantic_school/__init__.py` (импорт подмодуля `game` без звёздочки и без `__all__ += game.__all__`), тесты `tests/test_pylib_*`, тексты `mc-docs` (если манифест к тому времени видит `game`). API и плагин — без новых команд (если SDK нужна команда — это задание группы E по правилу 3).
- **Зависит от:** E, H (события для `Enemy`)
- **Почему отложено:** состав SDK не определён: какие классы и методы первой версии (поведение `NPC` — говорить/ходить по точкам, `Enemy` — преследовать игрока, здоровье), нужен ли тест-тест в блоках. Решения Максима после E–H.

---

## Группа Z. Закрытие (оркестратор)
- Аудит каждой группы и итоговый (`docs/audits/entities-sdk-<группа>.md`, `entities-sdk-final.md`).
- Ручная проверка (`opus`) после E: `/ide` — `import atlantic_school as mc`, старый проект с `import mc` и `from mc.world import place`, `cow = mc.spawn_entity(...)`, `cow.move_to(..., wait=True)` и «Стоп» во время ожидания; `entities_near`; чужое существо.
- Документы: `CLAUDE.md` (структура `pylib/atlantic_school/{world,game}`, `app/schemas/*/world/`, `app/services/world/`, `actions/world/{blocks,entities,effects}/`; в «Новой команде» — область и кортеж `*_COMMANDS`; «только свои существа» — `OwnedEntities`), `docs/architecture.md`, `docs/adding-a-block.md` (методы `Entity.<метод>` в `python`, `walk_to`), `plugin/README.md`, статусы фазы S в `docs/PLAN.md`. Сверить пути, которых ждёт фаза D (`PLAN_desktop_client_tasks.md`, «Предусловие»).
- Готовый файл заданий → `docs/plans/done/`.
