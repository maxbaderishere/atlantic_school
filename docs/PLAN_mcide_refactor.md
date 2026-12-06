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

## Структура после R0–R3

```
mcide/
  McIdePlugin, McIdeAudit
  config/            McIdeConfig = ServerSettings + Limits + QueueSettings; Env — шов вместо System.getenv
  server/            ApiServer, RequestHandler, Session
  protocol/          Request, Args (чтение аргументов, без Bukkit), Responses, ErrorCode, ActionException
  tasks/             Task, Budget, Job, TaskScheduler                (без изменений)
  actions/           каркас: Action, Call (аргументы, владелец, рабочая область, метки), ActionRegistry
                     (+ Builder), Results (позиции в ответах)
    world/blocks/    BlockActions (регистрация области), Place, Fill, GetBlock, Blocks (parse, set, describe)
    world/entities/  EntityActions, SpawnEntity, EntityPosition, EntityTeleport, OwnedEntities
    world/effects/   EffectActions, DropItem, SpawnParticle, PlaySound
    player/          PlayerActions, Player*Action, Players
  rules/             правила игры без запроса: Ids (id из реестров), Items, Effects, Texts, Heights
  workspace/         Workspace, WholeWorld, Area, Workspaces, PlayerWorkspaces, BlockPos, Vec3
  marks/, inspect/   без изменений
```

Зависимости пакетов без циклов: `rules` и `server` зависят от `protocol`, а не от `actions`.

`Action.start(Call call)`:
- `call.args()` — типизированное чтение JSON: `getInt`, `intIn`, `optIntIn`, `optDoubleIn`, …, без
  Bukkit. Тем же `Args` `RequestHandler` читает токен.
- `call.world()`, `call.blockPos(...)`, `call.workspace()`, `call.marker()`.
- `call.owner()` — не `Optional`: `Call` без владельца не создаётся, у собственных запросов API он `"api"`.

Тесты собирают `Call` одной фабрикой (`Calls` в тестах `actions`).

## Шаги

### R0. Страховка и баги ✅ (2026-12-06)

- **R0.1 Контракт имён действий** ✅ `1d15f9d`. `tests/test_plugin_actions.py` читает регистрации
  (`"<type>.<name>", new ...Action(`) из исходников плагина и сверяет их с командами API, плюс проверяет,
  что имя не зарегистрировано дважды.
- **R0.2 Частицы и звук под тестом** ✅ `f57b167`. Частицы — `RecordingWorld extends WorldMock`
  в тестах. У звука MockBukkit не умел `Registry.SOUNDS.getKeyOrThrow`: ответ `play_sound` теперь берёт
  ключ, по которому звук нашли (тот же самый). Строка в `docs/bugs-found.md` удалена.
- **R0.3 `player.teleport` только в пределах высоты мира** ✅ `3490548` — *меняет поведение*:
  `out_of_world`, как у `entity_teleport`. Docstring `teleport` и `mc-docs` ошибок не перечисляют,
  их не трогали.

### R1. `Args` делится на `Args` и `Call` ✅ `5a57bf4`

`Action.start(Call)`, `OwnedEntities.find(Call)`; `Players.find` осталась на `Args` (ей нужен только
ник). Тест «существо, созданное без владельца» удалён: такого запроса больше не бывает. Вместо него —
`CallTest` (у `Call` всегда есть владелец), а «ничьё существо не найти» проверяется на существе,
созданном миром. `RequestHandlerTest` проверяет, что действие получает владельца запроса.

### R2. Общие правила вместо копий ✅

- **R2.1** ✅ `e12fffd`. `rules/Ids`: `key`, `find`, `keyOf` (для звуков), `unknown`. Через него идут
  `Items`, `Effects`, `PlaySound`, `SpawnParticle`, `SpawnEntity` и списки конфига. Решение Максима
  (2026-12-06): id сущности принимается только маленькими буквами и без пробелов (`Ids.findExact`);
  `Pig` и `" pig "` — `unknown_entity` с подсказкой, как написать. Раньше заглавные буквы проходили.
- **R2.2** ✅ `4c990f3`. `Args.intIn`, `optIntIn`, `optDoubleIn` (значение по умолчанию — `.orElse(...)`
  у вызывающего). Тексты целых границ прежние; у `volume` и `spread` нижняя граница теперь пишется
  `0.0` вместо `0` — это видно, только если API перестанет проверять их первым.
- **R2.3** ✅ `ff87b90`. `Texts.visible(text, name, maxLength)`. У `player.message` невидимый текст
  теперь отклоняется до поиска игрока, как слишком длинный.
- **R2.4** ✅ `ecb038b`. `Vec3` в `Workspace.toWorld/toLocal`; `Results.block` и `Results.exact`.

### R3. Пакеты и реестр по областям ✅

- **R3.1** ✅ `9ed5ad6`. `Items`, `Effects`, `Texts` → `rules/`, `Blocks.checkHeight` →
  `rules/Heights.check`, `Blocks` → `actions/world/blocks/`. **Отличия от плана:** `Args` переехал в
  `protocol/` — иначе `rules` (читают аргументы) и `actions` зависели бы друг от друга по кругу.
  `rules/EntityTypes` не делали: проверка «можно ли спавнить» нужна только `SpawnEntityAction`, задания E
  её не используют.
- **R3.2** ✅ `1aec00e`. `ActionRegistry.Builder` и `register` у `BlockActions`, `EntityActions`,
  `EffectActions`, `PlayerActions`; повтор имени — исключение при старте (`ActionRegistryTest`).
- **R3.3** ✅ `0b9ae56`. Пакет `config/`: `McIdeConfig` = `ServerSettings` + `Limits` + `QueueSettings`,
  `Env`. Области получают только `Limits`. `McIdeConfigTest` (6 тестов) идёт поверх настоящего
  `config.yml` из jar.
- **R3.4** ✅. `plugin/README.md`, `CLAUDE.md`, `docs/PLAN.md`; задания E2–E5 в
  `PLAN_entities_sdk_tasks.md` переведены на `Call`, `EntityActions`, `Texts.visible`, `config/Limits`.

Тесты McIde: было 131 (2 пропущено), стало 149 (0 пропущено); после слияния с `mcconstructor` — 166.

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

E1 (`9224449`), R0–R3 и R5 сделаны. E2–E4 сделала параллельная сессия в ветке `mcconstructor` на
старом каркасе; при слиянии (`1b7d1be`) шесть их действий переведены на `Call`, `Heights.check` и
`EntityActions`. E5 и дальше пишутся сразу на новом каркасе (задание E5 уже переписано). R4 — после
группы E, до фазы 3 (плоты). Перевод меток блоков и рабочих областей на псевдоним — вместе с плотами и
фазой 2.
