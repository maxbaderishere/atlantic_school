# Аудит: entities-sdk, группа C (fed183e..2095bff)

Итог: ✅ можно закрывать

## Прогон
- `uv run pytest`: 313 прошло, 0 упало, 0 пропущено. На базе `fed183e` (worktree) было 311, новых тестов 2, оба в `tests/test_world_service.py`.
- `npm test`: 517 прошло, 0 упало, 0 пропущено.
- `cd web && npm run gen` и `git status web/src/api`: изменений нет, OpenAPI и `schema.ts` те же, что до группы.
- `cd plugin && ./gradlew test --rerun-tasks` (и `./gradlew build`): BUILD SUCCESSFUL. api — 4 теста, 0 упало; mcide — 119 тестов, 0 упало, 2 пропущено (см. находку 1, было и до группы); classroom — 53 теста, 0 упало.
- `ruff` и `pyright` в окружении `uv` не установлены, их проверки в таблице `docs/orchestration.md` нет. Поэтому статическая типизация `Union[*TUPLE]` не проверена.

## Механика
- Коммиты: `26d3b39` (C3), `c1d8254` (C1), `d2c4e4d` (C2), каждое задание отдельным коммитом. В каждом только файлы из «Файлов» своего задания. Статусы записаны отдельными коммитами `92d6733` и `2095bff` (только `docs/PLAN_entities_sdk_tasks.md`). Сообщения на английском, совпадают с планом, в конце есть `Co-Authored-By:`.
- Переносы сделаны через `git mv`: Git видит rename с similarity 87–97 %. В Java поменялись только `package`, импорт `Blocks` и `public` у `Blocks` и четырёх его методов. Логика не менялась.
- Имена действий плагина не изменились: в `ActionRegistry.java` поменялись только импорты, ключи `"world.<name>"` прежние.
- Схемы: классы и docstring-и перенесены 1-в-1, порядок классов в `WorldCommand` прежний (Place, Fill, GetBlock, SpawnEntity, DropItem, SpawnParticle, PlaySound). Через реэкспорт в `__init__.py` по-прежнему работают старые импорты (`from app.schemas.args.world import ...`, `from app.services.world import WorldService` в `main.py` и `tests/conftest.py`).
- `WorldService` строит маршруты из кортежей `*_COMMANDS`, в нём нет ни `match`, ни строк с именами команд. Есть одно отличие от старого кода: раньше для неизвестной команды `match` молча возвращал `None`, теперь будет `KeyError`. Это недостижимо: тело проверяет discriminated union. И это строже, чем было.
- Новые коды ошибок, функции `mc` и блоки группа не добавляет, поэтому чек-листы «Соглашений» не применимы.

## Ответы на вопросы оркестратора
1. **Чистый рефакторинг.** Подтверждено: OpenAPI тот же (`npm run gen` ничего не меняет), имена действий те же, старые тесты API и плагина не правились (кроме импортов в `ActionsTest` и `CodeMarksTest`) и зелёные. Число тестов pytest выросло ровно на 2 новых.
2. **`BlockCommand`, `EntityCommand` и `EffectCommand` объявлены в модулях сервисов.** Это допустимо: план C2.1 прямо разрешает «или аннотация через кортеж». Эти псевдонимы нужны только для аннотации `execute` своих сервисов, больше их никто не использует. Источник правды остаётся один: кортеж в схеме. Задания E добавляют команды только в кортеж, и маршрут и аннотация подтягиваются сами. Перенос в `app/schemas/commands/world/<area>.py` удобнее, только если псевдоним понадобится ещё кому-то (например, тестам или другим сервисам). Сейчас это не нужно. Есть оговорка, не подтверждено, потому что pyright не запускался: статический анализатор, скорее всего, не выведет тип из `Union[*TUPLE]` для переменной-кортежа. Но та же конструкция уже есть в `WorldCommand` (так требовал C1.3), так что группа нового класса проблем не добавляет. См. nit 3.

## Находки
| # | Уровень | Задание | Где | Что не так | Как проверить | Предлагаемое задание для исправления |
|---|---|---|---|---|---|---|
| 1 | pre_existing | — (с `c3f8684`) | `plugin/mcide/src/test/java/dev/codingschool/mcide/actions/ActionsTest.java:534`, `:574` | `spawnParticleAnswersTheParticleInLocalCoordinates` и `playSoundIsHeardNearTheBlock` не выполняются: MockBukkit 4.45 бросает `UnimplementedOperationException`, и JUnit засчитывает тест как skipped. Успешный путь `SpawnParticleAction` и `PlaySoundAction` (ответ, локальные координаты, услышанный звук) в плагине не проверен, а группа как раз перенесла эти классы. | `cd plugin && ./gradlew :mcide:test --rerun-tasks`, затем `grep -l "<skipped" mcide/build/test-results/test/*.xml`: 2 testcase с `UnimplementedOperationException: Not implemented`. | sonnet: `ActionsTest.java`. Найти, какой вызов MockBukkit не реализован (`World.spawnParticle` / `playSound`). Проверять ответ действия без него: обернуть вызов мира в шов или подменить `WorldMock` подклассом, который записывает вызовы. Тесты не должны быть skipped. |
| 2 | nit | C1, C3 | `docs/PLAN.md:126` | В тексте остался старый путь `app/schemas/args/world.py`, теперь это пакет `app/schemas/args/world/`. | `git grep -n "schemas/args/world.py" -- docs` | haiku, в закрытии темы (Z, документы): `docs/PLAN.md`, путь → `app/schemas/args/world/base.py` (`BaseWorldArg`). |
| 3 | nit | C2 | `app/services/world/blocks.py:10`, `entities.py:10`, `effects.py:10` | `Union[*BLOCK_COMMANDS]` над переменной типа `tuple[type[BaseWorldCommand], ...]` для статического анализатора — неизвестный тип. Аннотация `execute` документирует, но не проверяется. Не подтверждено: pyright не установлен. | `uvx pyright app/services/world` (нужен pyright) | Не исправлять отдельно. Если в проект добавят pyright, решать вместе с `WorldCommand` в `app/schemas/commands/__init__.py`. |
| 4 | nit | C3 | `ActionRegistry.java:16-22`, `ActionsTest.java:22-28`, первые импорты перенесённых `*Action.java` | Импорты больше не по алфавиту: `world.effects.DropItemAction` стоит перед `world.blocks.*`, а `import dev.codingschool.mcide.actions.world.Blocks;` — над `com.google...`. Форматтера в сборке нет, на работу не влияет. | `git show 26d3b39 -- plugin/mcide/src/main/java/dev/codingschool/mcide/actions/ActionRegistry.java` | sonnet, попутно в D1 или E1, которые и так трогают эти файлы: отсортировать импорты. |
| 5 | nit | C2 | `tests/test_world_service.py:26`, `:35` | `assert len(commands) == len(set(commands))` проверяет то, что `Union` и так гарантирует (дубликаты схлопываются). У вложенной `record` нет аннотации возврата. Проверка (а) из плана всё равно выполнена: множество имён маршрутов равно множеству классов `WorldCommand`, а ключи словаря уникальны. | Прочитать тест. | Не нужно. |
