# Рефакторинг плагина McIde — план

**Зачем.** За фазу S в McIde стало 21 действие, а группа E плана существ (`PLAN_entities_sdk_tasks.md`)
добавит ещё 7. Каждое новое действие копирует одни и те же куски кода, а пара решений каркаса не
переживёт плоты и `/stopcode`. Ниже — что нашлось при чтении `plugin/README.md` и кода
`plugin/mcide` (2026-12-05), и порядок исправлений.

**Правила рефакторинга.**
- Протокол не меняется: те же имена действий, аргументы, ответы и коды ошибок. OpenAPI, пакет
  `atlantic_school` и фронт не трогаем. Исключения — только баги, они помечены «меняет поведение».
- Тексты ошибок (`message`) остаются дословно прежними: их видит ученик.
- Порядок: сначала страховка (контрактный тест, пропущенные тесты), потом переносы без изменения
  поведения, потом новое.
- Один шаг — один коммит. `cd plugin && ./gradlew build` зелёный, тестов не становится меньше. Старые
  тесты меняются только механически: импорты, `new Args(...)` → фабрика `call(...)`.
- Classroom по-прежнему видит McIde только через `plugin/api`.

## Что не так

| # | Проблема | Где | Чем грозит |
|---|---|---|---|
| 1 | **`player.teleport` не проверяет высоту.** В API `TeleportArgs.y: int` без границ, в плагине `getDouble` без `Blocks.checkHeight`. У `world.entity_teleport` такая проверка есть. | `app/schemas/args/player.py:24`, `actions/player/PlayerTeleportAction.java` | `mc.teleport(0, -1000, 0)` бросает игрока в пустоту, при `y = 100000` он разбивается насмерть. Это баг. |
| 2 | **Успешный путь частиц и звука не проверяется.** Два теста всегда skipped: MockBukkit не реализует `spawnParticle` и `playSound`. | `ActionsTest.java:534,574`, `docs/bugs-found.md` | Если ответ `spawn_particle` или `play_sound` сломается, ни один тест этого не заметит. |
| 3 | **Нет теста, что API и плагин знают одни и те же действия.** Для кодов ошибок такая сверка есть (`test_error_codes.py`), для действий — нет. | `actions/ActionRegistry.java`, `app/schemas/commands/` | Забытая строка в реестре обнаружится только в игре: `unknown_action` → 502. |
| 4 | **`Args` отвечает за четыре вещи.** Он читает JSON, ищет мир через статический `Bukkit`, переводит координаты рабочей области и несёт метки блоков и владельца. У него три конструктора; `owner` — `Optional`, хотя в боевом пути владелец есть всегда (`null` бывает «только в тестах»). `RequestHandler` создаёт `Args` с `WholeWorld` только ради чтения токена. | `actions/Args.java`, `server/RequestHandler.java:87,109` | Каждая новая сквозная вещь (`run_id` для `/stopcode`, урок, плот) добавит ещё поле и ещё конструктор, и тестовый путь будет всё сильнее отличаться от боевого. |
| 5 | **Одинаковый код в каждом действии.** Разбор id через реестр скопирован 5 раз (`Items`, `Effects`, `PlaySound`, `SpawnParticle`, `SpawnEntity`; в последнем нет `strip()`). Проверка «от 1 до N» — 10 копий, у каждой свой текст. Видимый текст (длина → `Texts.plain` → не пусто) — 2 копии, E2 добавит третью. Ответ `world, x, y, z` через `toLocal` собирается вручную в 8 файлах, точные координаты передаются как `double[]`. | `actions/**` | E2–E5 скопируют всё это ещё 7 раз. Любая правка правила (тот же `strip`) — в пяти местах. |
| 6 | **В пакете `actions` вперемешку каркас и правила игры.** В корне `actions/` лежат и `Action`, `Args`, `ActionRegistry`, и правила `Items`, `Effects`, `Texts`. `actions/world/Blocks` — «помощники всех областей»: его проверку высоты вызывают и существа, и эффекты. `ActionRegistry.defaults` — один список на 21 строку (скоро 28) вместе с разбором конфига. | `actions/`, `actions/world/Blocks.java`, `ActionRegistry.java` | Непонятно, куда класть новый код. Реестр — место конфликтов при параллельных заданиях. Бэкенд уже разложен по областям (`*_COMMANDS`), а плагин — только наполовину. |
| 7 | **`McIdeConfig` — 17 позиционных полей и ни одного теста.** Правила «переменная окружения важнее файла», `none`, «плохой id» ничем не проверены. E5 добавит 18-е поле. | `McIdeConfig.java` | Ошибка в разборе лимита незаметно разведёт плагин и API, а лимиты у них должны совпадать. |
| 8 | **Рабочая область не знает мира.** `Workspace` проверяет только x и z, а мир задаёт аргумент `world` отдельно (`Args.world()`). | `workspace/Workspace.java`, `Args.world()`, `EntityTeleportAction` | Сейчас не проявляется: у всех `WholeWorld`. Но как только появятся плоты (`Area`), ученик сможет строить «на своём плоту» в `world_nether` по тем же координатам. |
| 9 | **У одного ученика два разных ключа.** Блоки помечены UUID игрока, который выводится из ника (`PlayerIds`). Существа помечены id пользователя API (`mcide:owner` = `"42"`). Очереди и `Workspaces` берут id API, а `PlayerWorkspaces` и инспектор — UUID. Связь id ↔ UUID плагин видит только внутри запроса. | `marks/PlayerIds.java`, `actions/world/entities/OwnedEntities.java`, `workspace/` | Classroom не сможет спросить про игрока «чьё это существо». Для плотов нужен «один реестр на оба ключа». Смена ника отвязывает от ученика его блоки, а существа остаются за ним. Решение — в разделе «Ключ ученика». |

Попутно (мелочи): импорты не по алфавиту (аудит C, находка 4); ключ `mcide:owner` создаётся как
`new NamespacedKey("mcide", ...)`, а `mcide:block_owners` — через плагин.

## Целевая структура

```
mcide/
  McIdePlugin, McIdeAudit
  config/            McIdeConfig = ServerSettings + Limits + QueueSettings; Env — шов вместо System.getenv
  server/            ApiServer, RequestHandler, Session            (меняется только сборка Call)
  protocol/          Request, Responses, ErrorCode, ActionException
  tasks/             Task, Budget, Job, TaskScheduler                (без изменений)
  actions/           каркас: Action, Args (только JSON), Call (аргументы + владелец, ник, рабочая
                     область, метки), ActionRegistry (+ Builder), Results (world/x/y/z в ответе)
    world/blocks/    BlockActions (регистрация области), Place, Fill, GetBlock, Blocks (set, describe)
    world/entities/  EntityActions, SpawnEntity, EntityPosition, EntityTeleport, OwnedEntities
    world/effects/   EffectActions, DropItem, SpawnParticle, PlaySound
    player/          PlayerActions, Player*Action, Players
  rules/             правила игры без запроса: Ids (id из реестра), Items, Effects, EntityTypes, Texts, Heights
  workspace/         Workspace (+ мир), WholeWorld, Area, Workspaces, PlayerWorkspaces, BlockPos, Vec3
  marks/, inspect/   без изменений
```

`Action.start(Call call)`:
- `call.args()` — типизированное чтение JSON: `getInt`, `intIn`, `optIntIn`, …, без Bukkit. Тем же
  `Args` `RequestHandler` читает токен.
- `call.world()`, `call.blockPos(...)`, `call.toLocal(...)`, `call.marker()`.
- `call.owner()` — не `Optional`: у собственных запросов API владелец `"api"`.

Тесты собирают `Call` одной фабрикой.

## Шаги

Исполнители указаны как предложение, окончательно их назначит planner.

### R0. Страховка и баги — до любых переносов

- **R0.1 Контракт имён действий** (sonnet). pytest `tests/test_plugin_actions.py`: строки
  `"<type>.<name>"` из регистрации действий в `plugin/mcide/src/main/java/**` дают то же множество,
  что и команды API (из union команд, как в `test_world_service.py`). Образец — `test_error_codes.py`.
- **R0.2 Частицы и звук под тестом** (sonnet). В тестах — `RecordingWorld extends WorldMock`, который
  записывает вызовы `spawnParticle` и `playSound`. Два skipped-теста переходят на него; строка в
  `docs/bugs-found.md` удаляется.
- **R0.3 `player.teleport` только в пределах высоты мира** — *меняет поведение* (sonnet). Плагин:
  `Blocks.checkHeight(player.getWorld(), floor(y))` → `out_of_world`, как у `entity_teleport`, плюс
  тест. API не трогаем: высота зависит от мира. В пакете `OutOfWorldError` уже есть; дописать его в
  docstring `teleport` и в `mc-docs`, если там перечислены ошибки.

Готово, когда: `./gradlew build` проходит без skipped-тестов, `uv run pytest` зелёный.

### R1. `Args` делится на `Args` и `Call` (поведение не меняется)

- **R1.1** (sonnet; если упадёт — оркестратор). Появляются `Call` и владелец запроса. `Args`
  оставляет себе только JSON: без `Bukkit`, `Workspace`, `BlockMarker` и `owner`. Сигнатура
  `Action.start(Call)`. Правятся все 21 действие, `OwnedEntities.find(Call)` и `Players.find(Call)`.
  `RequestHandler` собирает `Call`, а токен читает через `Args`. Тесты переходят на фабрику
  механически.
- **R1.2** (sonnet). Документы: в `plugin/README.md` — «Как добавить действие», в `CLAUDE.md` —
  «Новая команда», п. 1, и «Координаты» (`call.blockPos`, `call.toLocal`).

### R2. Общие правила вместо копий (поведение не меняется)

- **R2.1** `rules/Ids.parse(registry, id, code, what)` — единственное место разбора id. Через него
  идут `Items`, `Effects`, `PlaySound`, `SpawnParticle`, `SpawnEntity` и `McIdeConfig.keys`.
  Единственное отличие от нынешнего поведения — `strip()` у id сущности; тест на `" pig "`.
- **R2.2** `Args.intIn(name, min, max)`, `optIntIn(name, fallback, min, max)`, `optDoubleIn(...)` с
  нынешним текстом `'<name>' must be from <min> to <max>`. На них переходят все 10 проверок.
- **R2.3** `Texts.visible(args, name, maxLength)`: длина → `plain` → не пусто. Через него идут
  `SpawnEntity.name` и `PlayerMessage.text`; задание E2 потом возьмёт его же.
- **R2.4** `Vec3` вместо `double[]` в `Workspace.toWorld/toLocal`. Ответы собираются через
  `Results.block(json, world, local)` и `Results.exact(json, local)` (8 файлов).

### R3. Пакеты и реестр по областям (поведение не меняется)

- **R3.1** Переносы через `git mv`: `Items`, `Effects`, `Texts` → `rules/`; `Blocks.checkHeight` →
  `rules/Heights`; `Blocks` (set, describe) → `actions/world/blocks/`; проверка «можно ли спавнить» из
  `SpawnEntityAction` → `rules/EntityTypes`, чтобы задания E могли её использовать. Импорты — по
  алфавиту.
- **R3.2** Реестр по областям: `ActionRegistry.Builder`; `BlockActions.register(builder, limits)`, а
  также `EntityActions`, `EffectActions` и `PlayerActions`. `defaults` только вызывает эти четыре.
  Повторное имя действия — исключение при старте, плюс тест на это. Если формат строк регистрации
  поменялся, R0.1 обновляет регулярное выражение.
- **R3.3** `McIdeConfig` делится на `ServerSettings`, `Limits` и `QueueSettings`. Значения читаются
  через шов `Env` (функция «имя → значение») вместо `System.getenv`. Новый `McIdeConfigTest`:
  переменная важнее файла, пустая переменная → значение из файла, `none`, плохой id, неположительное
  число. `config.yml` и имена переменных не меняются.
- **R3.4** Документы: `plugin/README.md` (таблица пакетов, «Как добавить действие»), `CLAUDE.md`
  (структура `plugin/`, «Новая команда», п. 1), `docs/PLAN.md` 2.4.

### R4. Рабочая область отвечает за мир — до плотов

Меняет поведение только `Area`, а её пока никому не выдают. Для `WholeWorld` всё остаётся как есть.
- `Workspace.world(requested)` возвращает мир или отказывает: `world_not_found` / `out_of_workspace`.
  `WholeWorld` ведёт себя как нынешний `Args.world()`; у `Area` появляется поле мира, и другой мир
  она не пускает. `call.world()` работает через неё.
- Для действий в мире, где уже стоит игрок или существо, — `call.checkWorld(world)` с тем же отказом.
- Тесты: `Area` в `world` не пускает в `world_nether`; `entity_teleport` существа, которое стоит в
  чужом мире, — `out_of_workspace`.
- Инспектор учитывает мир: блок в другом мире показывается как «вне твоего плота».

## Ключ ученика (проблема 9)

**Решение Максима (2026-12-06): главный ключ — пользователь API, но плагин и мир получают не сам
`users.id`, а псевдоним.** Ник в offline-mode ничем не подтверждён (Q1) и может смениться, а
пользователь API остаётся тем же. Связь «псевдоним ↔ UUID игрока» плагин узнаёт из запросов (`owner`
+ `player`), а в фазе 2 — при входе через лимбо. После этого на тот же ключ переходят метки блоков и
рабочие области. Отвергнуты: UUID игрока как главный ключ (после смены ника теряются и блоки, и
существа) и «оставить как есть».

**Зачем псевдоним.** `users.id` — порядковое число. Сейчас оно открытым текстом лежит в данных мира
(`mcide:owner` у существ), а потом окажется в метках блоков, бэкапах мира и `audit.log`. По нему
видно, сколько в школе учеников, и его легко сопоставить с таблицей `users`. Псевдоним закрывает
только это. От того, у кого есть доступ к БД, он не защищает, и никакая схема не защитит: у такого
человека и так вся таблица `users`. Сам id секретом не является — он уже есть в access JWT ученика
(`sub`).

**Какой псевдоним.** Максим выбрал `public_id` (2026-12-06).
- **Случайный `public_id` — выбран.** Новый столбец `users.public_id`: UUID v4, создаётся вместе
  с пользователем, у существующих пользователей его заполняет миграция. API отправляет плагину
  `owner = public_id`. Из данных мира не узнать ни `id`, ни число учеников, и нет секрета, который
  нельзя потерять.
- **HMAC от id с секретом из `.env` — отвергнут.** Скрывает то же самое, но секрет нельзя ни сменить, ни
  потерять: иначе все существа и метки разом станут ничьими. Просто хэш (`sha256("42")`) не годится:
  id перебираются за миллисекунды. Шифрование тоже не подходит: оно обратимо по определению.

### R5. Псевдоним владельца ✅ (2026-12-06)

- Столбец `users.public_id` (`Uuid`, уникальный, `uuid4` при создании) и миграция `3f8a1d2c9e47`:
  она заполняет `public_id` у существующих пользователей.
- Access JWT несёт `public_id` в claim `pid` (`User.public_id`), поэтому лишнего запроса к БД на
  каждую команду нет. Токен без `pid` (выданный до R5) получает 401, и IDE берёт новый по
  refresh-куке.
- `PluginService` отправляет `owner = public_id`.
- Тесты: `owner` в запросах `FakePlugin` (`test_execute.py`, `test_auth.py` — от входа до
  команды), токен без `pid` или с пустым `pid` отклоняется, миграция даёт разные `public_id`
  пользователям, созданным до неё.
- Документы: `CLAUDE.md`, `docs/architecture.md`, `plugin/README.md`.
- Очередь в Redis (`mcide:queue:<id>`) и `/api/auth/me` остаются на `id`: они внутренние.
- Существа, созданные до R5 (только тестовые, у них `mcide:owner` — число), ученикам больше
  недоступны.

## Не делаем сейчас

- Отмену заданий по владельцу в `TaskScheduler` (`/stopcode`, «Стоп» ученика) — это отдельная тема
  вместе с `run_id` (`PLAN.md` 2.5). Каркас `Call` её примет: появится поле `runId`.
- `TaskScheduler.sizes` не забывает владельцев. Учеников десятки, на практике утечки нет.
- Статический `Bukkit` в `Players.find` и `OwnedEntities.find`. MockBukkit подменяет его, тестам это
  не мешает.
- Проверку аргументов по JSON Schema на стороне Java (`PLAN.md` 2.13). R0.1 сверяет имена; аргументы
  — потом, если этого окажется мало.
- Константы `MAX_SPREAD`, `MAX_VOLUME`, границы `pitch` дублируют `Field(...)` в API. Это свойства
  игры, а не лимиты школы; оставляем.

## Порядок относительно плана существ

E1 уже сделано (`9224449`), R5 — тоже. R0–R3 нужно сделать **до E2**, чтобы E2–E5 сразу
писались на `Call`, `Ids`, `Texts.visible` и `EntityActions`, а E5 добавлял лимит в `Limits`. После R3 оркестратор обновляет
«Файлы» и «Сделать» в заданиях E2–E5: `Args` → `Call`, `ActionRegistry` → `EntityActions`, а
«вынести проверку имени» уже сделано (`Texts.visible`). R4 — после группы E, до фазы 3 (плоты).
Перевод меток блоков и рабочих областей на псевдоним — вместе с плотами и фазой 2.

Следующий шаг: planner в режиме «Тема» превращает этот план в `docs/PLAN_mcide_refactor_tasks.md`.
