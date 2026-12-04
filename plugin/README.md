# McIde — плагин для coding_school_api

Плагин для Paper 1.21.4. Он поднимает WebSocket-сервер, принимает от API команды учеников в JSON,
ставит их в очередь ученика, выполняет в мире через Bukkit API и возвращает результат тоже в JSON.

```
IDE ученика ──HTTP + JWT──▶ coding_school_api ──WebSocket──▶ McIde ──очереди, round robin──▶ мир
```

Пакеты (`dev.codingschool.mcide`):

| Пакет | Что внутри |
|---|---|
| `server` | `ApiServer` (WebSocket) и `RequestHandler` — интерпретатор протокола: проверяет токен, находит действие, ставит задание в очередь |
| `tasks` | `Task`, `Budget`, `Job`, `TaskScheduler` — очереди учеников и их выполнение по тикам |
| `actions` | действия `world.*` и `player.*`: каждое превращает запрос в `Task` |
| `workspace` | перевод координат ученика в мировые: сейчас весь мир (`WholeWorld`), потом плоты (`Area`); `Workspaces` — по пользователю API, `PlayerWorkspaces` — по игроку |
| `protocol` | формат запросов, ответов и коды ошибок |
| `inspect` | инспектор блоков: ПКМ пустой рукой показывает над хотбаром id и координаты блока, `/inspect` |

## Сборка и установка

Нужна только Docker, Java и Gradle ставить не надо:

```sh
cd plugin
docker run --rm -v "$PWD:/home/gradle/project" -w /home/gradle/project gradle:jdk21 gradle build --no-daemon
```

Если на машине есть JDK 21, можно собрать и без Docker: `./gradlew build`.

Тесты (JUnit 5 + MockBukkit 4.45, последняя линия на paper-api 1.21.4) запускаются при сборке, отдельно —
`./gradlew test`.

Готовый файл — `build/libs/mc-ide-<версия>.jar`. Папка `build/libs` подключена в
`docker-compose.yml`, и при старте контейнер `mc` сам копирует jar в `/data/plugins`. Поэтому после
сборки достаточно перезапустить сервер: `docker compose restart mc`.

Токен задаётся в `.env` рядом с `docker-compose.yml`, например `PLUGIN_TOKEN=длинная-случайная-строка`.
API должно использовать этот же токен.

> **Переход с CodingSchoolBridge.** Раньше плагин назывался CodingSchoolBridge. Удалите старый jar
> `mc/plugins/coding-school-bridge-0.1.0.jar`, иначе оба плагина попытаются занять порт 8765. Настройки
> теперь лежат в `mc/plugins/McIde/`, а старую папку `mc/plugins/CodingSchoolBridge/` можно удалить.

Настройки лежат в `mc/plugins/McIde/config.yml`, файл создаётся при первом запуске:

| Ключ | По умолчанию | Что делает |
|---|---|---|
| `host` | `0.0.0.0` | адрес, на котором слушает WebSocket |
| `port` | `8765` | порт |
| `token` | `""` | токен, который API должен прислать в `auth`. Переменная окружения `PLUGIN_TOKEN` важнее этого ключа |
| `max-fill-blocks` | `32768` | сколько блоков `world.fill` может изменить за один запрос |
| `max-message-length` | `256` | самый длинный текст `player.message` |
| `max-entity-name-length` | `50` | самое длинное имя моба в `world.spawn_entity` |
| `forbidden-entities` | `[wither, ender_dragon]` | какие сущности `world.spawn_entity` не спавнит |
| `max-queue-size` | `8` | сколько запросов одного ученика могут ждать или выполняться одновременно |
| `max-blocks-per-tick` | `4096` | сколько блоков все задания вместе читают или меняют за тик |
| `blocks-per-turn` | `512` | сколько блоков задание одного ученика использует за ход, прежде чем ход перейдёт к следующему |

У каждого ключа есть переменная окружения, и она важнее файла: `PLUGIN_HOST`, `PLUGIN_PORT`,
`PLUGIN_TOKEN`, `MAX_FILL_BLOCKS`, `MAX_MESSAGE_LENGTH`, `MAX_ENTITY_NAME_LENGTH`,
`FORBIDDEN_ENTITIES` (через запятую, `none` — разрешить всех), `MAX_QUEUE_SIZE`, `MAX_BLOCKS_PER_TICK`,
`BLOCKS_PER_TURN`. **Лимиты удобнее менять в `.env`**:
`docker-compose.yml` передаёт их и плагину, и API, поэтому API проверяет те же значения и отвечает
422 раньше, чем плагин откажет. После правки: `docker compose restart mc && docker compose up -d api`.

Без токена плагин не запускается, и в логе сервера будет ошибка.

## Очереди и задания

Запрос ученика не выполняется сразу. `RequestHandler` создаёт задание (`Job`) и ставит его в конец
очереди владельца, которого назвало поле `owner`. В каждой очереди задания идут строго по порядку.

Каждый тик `TaskScheduler` обходит очереди по кругу (round robin):

- **Ход ученика.** Задание из головы его очереди работает, пока не потратит `blocks-per-turn` единиц.
  Если работа в очереди осталась, ученик встаёт в конец круга.
- **Конец тика.** Тик заканчивается, когда за него потрачено `max-blocks-per-tick` единиц или работы
  больше нет. Порядок круга сохраняется до следующего тика.
- **Единицы.** Один блок, который задание читает или меняет, — одна единица. Действие без блоков —
  тоже одна.

Поэтому большой `world.fill` одного ученика растягивается на несколько тиков и не задерживает
остальных. Цикл без `wait()` тоже не подвешивает сервер.

**Сколько ждать.** Задание создаётся (`Action.start`: разбор и проверка аргументов) только когда оно
дошло до головы очереди, в главном потоке. Если у ученика уже `max-queue-size` заданий, новый запрос
сразу получает `queue_full`. API проверяет тот же лимит раньше, в Redis, и отвечает 429. Модуль `mc`
тогда ждёт `Retry-After` и повторяет запрос.

## Протокол

У API одно постоянное соединение. Каждый запрос несёт `id`, ответ возвращает тот же `id`,
поэтому запросы можно отправлять параллельно.

```jsonc
// запрос: owner — id ученика из его JWT, по нему выбирается очередь
{"id": 1, "action": "world.get_block", "args": {"x": 0, "y": -61, "z": 0}, "owner": "42"}

// успех
{"id": 1, "ok": true, "data": {...}, "error": null}

// ошибка
{"id": 1, "ok": false, "data": null, "error": {"code": "out_of_world", "message": "y must be from -64 to 319 in world 'world'"}}
```

Первым сообщением в соединении должен идти `auth`:

```json
{"id": 1, "action": "auth", "args": {"token": "..."}}
```

Пока токен не принят, на любой другой запрос плагин отвечает `unauthorized`. После неверного
токена он закрывает соединение.

Запрос без `owner` попадает в общую очередь `api`: это для запросов самого API, не ученика.

**Имя действия совпадает с командой API**: `action = "<type>.<name>"`. Запрос к API
`{"type": "world", "name": "place", "args": {...}}` превращается в действие `world.place`, и аргументы
передаются без изменений. Поэтому `args` в Pydantic-схеме должны точно совпадать с аргументами из
таблиц ниже.

## Действия, которые уже есть

У всех действий в мире есть необязательный аргумент `world` — имя мира, например `world`,
`world_nether` или `world_the_end`. Если его не передать, используется основной мир.

Координаты в запросах и ответах — это **координаты рабочей области** ученика (`workspace.Workspace`).
Сейчас у всех рабочая область — весь мир, и координаты совпадают с мировыми. Когда появятся плоты,
`(0, y, 0)` будет углом плота, а блоки за его пределами дадут `out_of_workspace`.

`player.*` действуют на игрока из аргумента `player`. API подставляет его само, это ник ученика из JWT,
поэтому ученик управляет только своим игроком.

### `world.place` — поставить блок (как `/setblock`)

| Аргумент | Тип | Обязательный | Описание |
|---|---|---|---|
| `x`, `y`, `z` | int | да | координаты |
| `block` | str | да | id блока, можно с состояниями: `stone`, `minecraft:oak_log[axis=x]` |
| `mode` | `replace` \| `destroy` \| `keep` | нет, `replace` | `destroy` ломает старый блок так, что из него выпадают предметы, `keep` ставит блок только на место воздуха |
| `world` | str | нет | мир |

Ответ: `{"changed": true}`. Если блок уже был таким же или сработал `keep`, придёт
`{"changed": false}`, и это **не ошибка**.

### `world.fill` — заполнить область (как `/fill`)

| Аргумент | Тип | Обязательный | Описание |
|---|---|---|---|
| `x1`, `y1`, `z1`, `x2`, `y2`, `z2` | int | да | противоположные углы области |
| `block` | str | да | id блока, как у `place` |
| `mode` | `replace` \| `destroy` \| `keep` \| `hollow` \| `outline` | нет, `replace` | `hollow` строит оболочку и заполняет её внутри воздухом, `outline` строит только оболочку |
| `world` | str | нет | мир |

Ответ: `{"changed": 26, "volume": 27}`. Больше `max-fill-blocks` блоков за раз нельзя, иначе
придёт ошибка `too_many_blocks`.

### `world.get_block` — какой блок стоит в координатах

| Аргумент | Тип | Обязательный |
|---|---|---|
| `x`, `y`, `z` | int | да |
| `world` | str | нет |

Ответ:
```json
{"world": "world", "x": 0, "y": -61, "z": 0,
 "block": "minecraft:oak_log", "states": {"axis": "y"}, "data": "minecraft:oak_log[axis=y]"}
```

### `world.spawn_entity` — заспавнить моба (как `/summon`)

| Аргумент | Тип | Обязательный | Описание |
|---|---|---|---|
| `x`, `y`, `z` | int | да | блок, в центре которого появится моб |
| `entity` | str | да | id сущности: `pig`, `minecraft:zombie`, … |
| `name` | str | нет | имя над мобом, как от бирки, не длиннее `MAX_ENTITY_NAME_LENGTH` (50) символов |
| `world` | str | нет | мир |

Спавнить можно только живых мобов: TNT, молнии, предметы, снаряды и игроки не подходят.
Ещё запрещены сущности из `FORBIDDEN_ENTITIES`, по умолчанию `wither` и `ender_dragon` — они разносят всё вокруг. На всё это придёт `unknown_entity`.

`name` работает как бирка: имя видно над мобом, и моб не исчезает, когда игроки уходят далеко.
Текст выводится как есть, как в `player.message`: коды `§` удаляются, переводы строк заменяются пробелами.

Ответ:
```json
{"uuid": "6f1c…", "entity": "minecraft:pig", "name": "Хрюша", "world": "world", "x": 0.5, "y": -60.0, "z": 0.5}
```
Без `name` в ответе будет `"name": null`.

### `player.position` — где стоит игрок

| Аргумент | Тип | Обязательный | Описание |
|---|---|---|---|
| `player` | str | да | точный ник игрока, который сейчас на сервере (ставит API) |

Ответ:
```json
{"player": "Steve", "world": "world", "x": 12.53, "y": -60.0, "z": -3.2,
 "yaw": 90.0, "pitch": 0.0, "block_x": 12, "block_y": -60, "block_z": -4}
```
`x`, `y`, `z` — точная позиция в виде дробных чисел. `block_*` — блок, в котором стоит игрок;
эти координаты удобно передавать в `place` и `get_block`. `yaw` — поворот по горизонтали
(0 — юг, 90 — запад), `pitch` — наклон головы (−90 — вверх, 90 — вниз).

### `player.teleport` — переместить игрока

| Аргумент | Тип | Обязательный | Описание |
|---|---|---|---|
| `player` | str | да | точный ник игрока, который сейчас на сервере (ставит API) |
| `x`, `y`, `z` | число | да | куда переместить; точка должна быть в рабочей области |

Игрок остаётся в том мире, где он сейчас, и смотрит туда же, куда смотрел.

Ответ:
```json
{"player": "Steve", "world": "world", "x": 100.0, "y": 70.0, "z": -20.0}
```

### `player.message` — отправить сообщение игроку

| Аргумент | Тип | Обязательный | Описание |
|---|---|---|---|
| `player` | str | да | точный ник игрока, который сейчас на сервере (ставит API) |
| `text` | str | да | текст сообщения, не длиннее `MAX_MESSAGE_LENGTH` (256) символов |

Сообщение видит только этот игрок, остальным оно не показывается. Текст выводится как есть:
коды форматирования `§` удаляются, а переводы строк и другие управляющие символы заменяются
пробелами. Так сообщение нельзя раскрасить под системное или растянуть на несколько строк.

Ответ:
```json
{"player": "Steve"}
```

## Инспектор блоков

Игрок кликает **правой кнопкой пустой рукой** по блоку, и над хотбаром появляется строка, например
`oak_log  x 12  y 64  z -5`. id написан так, как его возвращает `mc.get_block` (без `minecraft:`),
а координаты — те, что ученик пишет в коде: их переводит рабочая область игрока
(`PlayerWorkspaces`). Сейчас это мировые координаты. С плотами это будут координаты плота
игрока, а блок вне плота будет показан серым с пометкой «вне твоего плота».

- Если блок не в основном мире, перед id написано имя мира.
- С предметом в руке инспектор молчит. Сам клик не отменяется (дверь откроется), а отменённый
  клик, например на защищённом блоке, всё равно показывается.
- Пока кнопка зажата, тот же блок повторно показывается не чаще раза в 500 мс.
- `/inspect` включает и выключает инспектор для себя, `/inspect on|off` задаёт явно. По
  умолчанию он включён. Выбор хранится в данных игрока и переживает перезаход и рестарт.
- Право `mcide.inspect` есть у всех (`default: true`); через LuckPerms его можно отобрать.
- Инспектору не нужны ни API, ни токен: он работает, даже если WebSocket-сервер не запустился.
- Тексты на ru, pt-br и en по языку клиента игрока.

## Коды ошибок

| Код | Когда возникает | HTTP-статус в API |
|---|---|---|
| `bad_request` | не JSON, нет аргумента или у него неверный тип | 502 (API пропустило то, что должно было отклонить с 422) |
| `unauthorized` | не было `auth` или токен неверный | 502 (ошибка конфигурации API) |
| `unknown_action` | такого действия нет | 502 (API и плагин разошлись) |
| `unknown_block` | id блока не распознан | 400 |
| `unknown_entity` | id сущности не распознан или такую сущность спавнить нельзя | 400 |
| `world_not_found` | нет мира с таким именем | 404 |
| `out_of_world` | `y` за пределами высоты мира | 400 |
| `player_not_found` | игрока нет на сервере | 404 |
| `too_many_blocks` | область больше `max-fill-blocks` | 400 |
| `out_of_workspace` | координаты вне рабочей области ученика | 400 |
| `queue_full` | у ученика уже `max-queue-size` запросов | 429 + `Retry-After` |
| `internal_error` | ошибка в самом плагине, подробности в логе сервера | 502 |

## Как добавить действие

1. **Плагин.** Создайте класс, реализующий `Action`, в `actions/<тип>/`. Метод `start(Args)` читает и
   проверяет аргументы через `Args`: `getInt`, `getDouble`, `getString`, `optString`, `optChoice`,
   `world()`. Координаты блоков читайте через `blockPos("x", "y", "z")`: так они пройдут через рабочую
   область ученика. Координаты в ответе переводите обратно через `args.workspace().toLocal(...)`.
   Чтобы вернуть ошибку, бросьте `ActionException(ErrorCode.X, "...")`.
   `start` возвращает `Task`. Для работы в один приём подходит `Task.instant(() -> {...})`. Если работа
   большая, напишите свой `Task`: он тратит по единице `Budget` на блок и продолжает на следующем ходу
   (пример — `FillAction`). И `start`, и `step` выполняются в главном потоке сервера, поэтому Bukkit API
   в них можно вызывать без опасений.
2. Зарегистрируйте действие в `ActionRegistry.defaults()` под именем `"<type>.<name>"`.
3. **API.** Добавьте `<Name>Args` в `app/schemas/args/<type>.py` и команду в
   `app/schemas/commands/<type>.py`, у которой `name: Literal["<name>"]`. Если это новый `type`,
   нужен ещё сервис.

## Что ещё умеет Bukkit API — кандидаты в действия

Ниже возможности Bukkit/Paper API, из которых получаются новые команды. **Ничего из этого ещё не
реализовано.** Имена и аргументы — предложение, по ним можно сразу писать схемы.

### Мир (`world.*`)

| Действие | Аргументы | Bukkit API | Ответ |
|---|---|---|---|
| `world.get_highest_block` | `x`, `z` | `World.getHighestBlockAt(x, z)` | блок, как в `get_block`; удобно, чтобы строить на поверхности |
| `world.get_region` | `x1..z2` | цикл по `getBlockAt` | список блоков; нужен лимит по объёму |
| `world.get_time` / `world.set_time` | `time`: int (0–24000) или `day`/`night` | `World.getTime()`, `setTime()` | `{"time": 6000}` |
| `world.set_weather` | `weather`: `clear` \| `rain` \| `thunder`, `duration`: секунды | `setStorm()`, `setThundering()`, `setWeatherDuration()` | — |
| `world.explode` | `x`, `y`, `z`, `power`: float, `fire`: bool, `break_blocks`: bool | `World.createExplosion(...)` | — |
| `world.lightning` | `x`, `y`, `z`, `effect_only`: bool | `strikeLightning()` / `strikeLightningEffect()` | — |
| `world.particle` | `x`, `y`, `z`, `particle`: `flame`, `heart`, …, `count`: int | `World.spawnParticle(...)` | — |
| `world.sound` | `x`, `y`, `z`, `sound`: `entity.experience_orb.pickup`, …, `volume`, `pitch` | `World.playSound(...)` | — |
| `world.drop_item` | `x`, `y`, `z`, `item`: `diamond`, `amount`: int | `World.dropItemNaturally(...)` | — |
| `world.get_biome` | `x`, `y`, `z` | `World.getBiome(x, y, z)` | `{"biome": "minecraft:plains"}` |

### Игроки (`player.*`)

| Действие | Аргументы | Bukkit API | Ответ |
|---|---|---|---|
| `player.list` | — | `Bukkit.getOnlinePlayers()` | `{"players": ["Steve", "Alex"]}` |
| `player.title` | `player`, `title`, `subtitle`? | `Player.showTitle(Title)` | — |
| `player.actionbar` | `player`, `text` | `Player.sendActionBar(Component)` | — |
| `player.give` | `player`, `item`, `amount` | `Player.getInventory().addItem(ItemStack)` | `{"given": 64}` (то, что не влезло, не выдаётся) |
| `player.get_inventory` | `player` | `PlayerInventory.getContents()` | список `{slot, item, amount}` |
| `player.clear_inventory` | `player` | `PlayerInventory.clear()` | — |
| `player.get_health` / `player.set_health` | `player`, `health`: 0–20 | `getHealth()` / `setHealth()` | `{"health": 20.0}` |
| `player.set_food` | `player`, `food`: 0–20 | `setFoodLevel()` | — |
| `player.set_gamemode` | `player`, `gamemode`: `survival` \| `creative` \| `adventure` \| `spectator` | `setGameMode(GameMode)` | — |
| `player.effect` | `player`, `effect`: `speed`, `jump_boost`, …, `seconds`, `level` | `addPotionEffect(PotionEffect)` | — |
| `player.target_block` | `player`, `distance`: int | `Player.getTargetBlockExact(distance)` | блок, на который смотрит игрок, или `null` |
| `player.get_xp` / `player.give_xp` | `player`, `amount` | `getLevel()`, `giveExp()` | — |

### Сервер (`server.*`)

| Действие | Аргументы | Bukkit API |
|---|---|---|
| `server.worlds` | — | `Bukkit.getWorlds()` → имена миров и их пределы высоты |

`server.broadcast` (сообщение всем игрокам) ученикам давать не стоит: им легко заспамить общий
чат и выдать себя за сервер. Сообщения отправляются только одному игроку, через `player.message`.

### События: плагин сам сообщает API

Протокол к этому готов: плагин отправляет `{"event": "...", "data": {...}}` без `id`, а `McClient` в
API уже принимает такие сообщения (сейчас только пишет их в лог). Кандидаты:

| Событие | Bukkit event | `data` |
|---|---|---|
| `player.join` / `player.quit` | `PlayerJoinEvent`, `PlayerQuitEvent` | `player` |
| `player.chat` | `AsyncChatEvent` (Paper) | `player`, `text` |
| `block.break` / `block.place` | `BlockBreakEvent`, `BlockPlaceEvent` | `player`, `x`, `y`, `z`, `block` |
| `player.interact` | `PlayerInteractEvent` | `player`, `action`, блок |
| `player.death` | `PlayerDeathEvent` | `player`, `killer`? |

Для событий плагину нужен `Listener`, который отправляет JSON всем авторизованным соединениям.
В API понадобится место, куда эти события доставлять: WebSocket к ученику, очередь или хранилище.
Это стоит решить до того, как писать код.

### Чего Bukkit API не даёт

- Блоки, предметы и сущности — только ванильные и только из этой версии (1.21.4). Модов нет.
- Всё, что делается через Bukkit API, должно выполняться в главном потоке. Тяжёлые операции
  (огромный `fill`, чтение большой области) подвешивают сервер, поэтому у них должны быть лимиты.
