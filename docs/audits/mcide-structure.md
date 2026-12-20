# Аудит: не стал ли McIde объектом бога (2026-12-05, b8c382e)

Итог: **на уровне кода — нет.** Но McIde как плагин уже играет роль «Core»: кроме запуска кода
учеников он держит общие сервисы школы. Сейчас делить не нужно. Отделить **Core** стоит первым
шагом фазы 3 (плоты), до первой строки кода плотов. Внутри McIde будут расти три места: `Args`,
`McIdeConfig` и `ActionsTest`.

Тесты не запускались: смотрелась только структура, код не менялся.

## Цифры

- `plugin/mcide/src/main`: 63 класса, 3625 строк вместе с комментариями. Самые большие классы:
  `ChunkMarks` (214 строк), `Args` (185), `TaskScheduler` (163), `RequestHandler` (130),
  `McIdePlugin` (122). Классов длиннее 250 строк нет.
- По пакетам: `actions` 1734 строки (29 классов, по одному на действие, плюс помощники), `marks` 532,
  `tasks` 278, корень 253, `inspect` 241, `server` 240, `protocol` 196, `workspace` 151.
- В графе пакетов нет циклов, кроме двух ссылок в корневой пакет, который сам импортирует всех:
  `ActionRegistry → McIdeConfig` и `RequestHandler → McIdeAudit`.

## Что сделано хорошо

- Одно действие — один класс `Action`. `ActionRegistry` — только таблица имён. Новое действие — это
  новый класс и одна строка.
- `TaskScheduler`, `RequestHandler`, `Workspace` и `ChunkMarks` не зависят от Bukkit и тестируются
  без сервера.
- Места под будущие изменения уже закрыты интерфейсами: `Workspaces` / `PlayerWorkspaces`,
  `BlockMarker(s)`, `ChunkStorage`, `Session`.
- Classroom обращается к McIde только через `api` (`AuditLog`, `BlockOwners`) и классов McIde не видит.

## Уровень плагина: у McIde пять ролей

| Роль | Где | Кому нужна |
|---|---|---|
| Запуск кода учеников | `server`, `protocol`, `tasks`, `actions`, `workspace` | API |
| Инспектор блоков | `inspect` | игрок, который пишет код |
| Метки «чей блок» | `marks`, `BlockMarksListener` | Classroom (`/build`), потом сброс плота |
| Хозяин журнала аудита | `McIdePlugin` (сам код — в `api`) | все плагины |
| Носитель `api` | jar McIde (shadow без relocate) | все плагины |

Первые две роли — суть McIde. Остальные три — инфраструктура школы. McIde держит её только
потому, что грузится первым. Это уже заметно:

1. У Classroom `depend: [McIde]`, хотя запуск кода ему не нужен: он берёт только журнал, метки и
   классы `api`. Без McIde Classroom не загрузится.
2. `McIdePlugin.onEnable` держится на неявном правиле: всё общее нужно зарегистрировать **до**
   раннего `return`, который срабатывает при плохом конфиге или пустом токене (комментарий
   «Need neither the API nor the token»). Каждый новый общий сервис должен попасть в это место.
3. Журнал всех плагинов лежит в `plugins/McIde/audit.log`.

**Главный риск — плоты (фаза 3).** Плоты нужны и McIde (`Workspaces`, `PlayerWorkspaces`), и
Classroom (`BuildArea`, `Crew`, `/union`, изоляция урока, сброс плота схематикой). В Classroom их
положить нельзя: McIde не должен знать о Classroom. Если положить их в McIde, он станет владельцем
всей модели мира: плоты, метки, аудит, потом `readonly`, а ещё запуск кода и инспектор. Это и
будет объект бога на уровне плагинов, против которого предупреждает раздел 2.4 в `PLAN.md`.

### Рекомендация: плагин Core первым шагом фазы 3

Не сейчас. Отдельный jar ради 532 строк меток — лишняя работа и ещё одна деталь в деплое. Но
сделать его нужно **до** кода плотов, чтобы плоты сразу появились в Core, а не переезжали потом из
McIde.

```
api/        интерфейсы: AuditLog, BlockOwners, Plots (новый), Locales
core/       Core: вшивает api; журнал аудита, метки (marks/ из McIde), реестр плотов;
            потом readonly и /union
mcide/      depend: [Core]; код учеников и инспектор; BlockOwners и Plots берёт из ServicesManager
classroom/  depend: [Core]; McIde ему больше не нужен
```

Что для этого понадобится:

- `marks/` переезжает почти без изменений: он зависит только от Bukkit и `api`. В `BlockOwners`
  нужно добавить снятие метки (`clear(Block)`): McIde снимает метку, когда код ставит воздух или
  у запроса нет игрока. `BlockMarkers.forPlayer` (ник → UUID через `PlayerIds`) остаётся в McIde
  поверх сервиса.
- `Workspaces` и `PlayerWorkspaces` в McIde становятся адаптерами над `Plots` из `api`. Javadoc
  `PlayerWorkspaces` это уже предполагает: «one plot registry implements both».
- `audit.log` переедет в `plugins/Core/`. Что делать со старыми записями (оставить или перенести один
  раз), решает Максим.
- Шаги — как в `PLAN_classroom.md`: пустой Core → переезд журнала → переезд меток → `depend` в обоих
  плагинах → плоты.

## Уровень кода: что будет расти

### 1. `Args` — кандидат в объект бога (важно, до плотов)

`Action.start` получает только `Args`, поэтому туда складывают всё, что известно о запросе: JSON,
рабочую область, `BlockMarker`, владельца. С плотами, `readonly` и `run_id` там окажется ещё больше.
Признаки уже есть:

- три конструктора, и `owner` бывает `null` «только в тестах и у старых конструкторов»;
- `RequestHandler.authenticate` создаёт `new Args(request.args(), WholeWorld.INSTANCE)`, только чтобы
  прочитать строку `token`;
- «кто вызывает» лежит в разных местах: `request.player` уходит в метки, player-действия читают ник
  из `args.player`, а `request.owner` уходит и в очередь, и в `OwnedEntities`.

Предложение: вынести контекст в record `RequestContext(String owner, String player, Workspace
workspace, BlockMarker marker)`. В `Args` оставить разбор JSON и перевод координат через
`context.workspace()`. Убрать старые конструкторы и nullable `owner`, а тестам дать фабрику
контекста. Сигнатура `Action.start(Args)` не меняется: `args.context()`, а `args.workspace()` и
`args.marker()` можно пока оставить как делегаты.

### 2. Пара `blockPos` + `checkHeight` в каждом действии с координатами

Семь действий (`get_block`, `place`, `spawn_entity`, `entity_teleport`, `drop_item`,
`spawn_particle`, `play_sound`) пишут подряд `args.blockPos("x", "y", "z")` и
`Blocks.checkHeight(world, pos.y())`. `FillAction` проверяет высоту углов. Вторую строку легко
забыть, а группа E добавит `entity_move_to` и `entity_nearby`. Предложение: `args.blockIn(world, "x",
"y", "z")` делает оба шага. `checkHeight` тогда уйдёт из `Blocks`: javadoc называет этот класс
помощником для всех областей, а по имени он только про блоки.

### 3. `McIdeConfig`: 17 позиционных полей, после E5 — 18

- 12 полей имеют тип `int`. Если в `load()` перепутать два соседних, компилятор этого не заметит.
- Новая команда с лимитом трогает record, `load()`, `config.yml`, README и `ActionRegistry.defaults`.
- Тестов нет совсем: не проверены `none`, плохой id, отрицательное число и то, что переменная
  окружения важнее файла. Тестировать трудно, потому что `load` сам читает `System.getenv`. По той
  же причине `InspectorTest.thePluginRegistersTheInspectorEvenWithoutAToken` и
  `BlockMarksTest.thePluginOffersTheMarksAsAService` пропускаются, если у разработчика задан
  `PLUGIN_TOKEN`.

Предложение: передавать окружение параметром, `load(FileConfiguration yml, Function<String, String>
env)`, и добавить `McIdeConfigTest`. Поля сгруппировать: `server` (host, port, token), `queue` (три
лимита очереди) и правила по областям. `Items` и `Effects` уже есть, правила существ напрашиваются.
Пусть `McIdeConfig` строит эти правила сам, тогда `ActionRegistry.defaults` получит готовые объекты
вместо 11 отдельных настроек. `McIdeConfig` можно заодно перенести из корня в пакет `config`, и
пропадёт ссылка `actions → корень`.

### 4. Мелочи (низкий приоритет)

- Общие помощники действий лежат без правила. `Items` и `Effects` — в `actions/`, хотя `Effects` нужен
  только `player/`. `Blocks` — в `actions/world/`, `Players` — в `actions/player/`. Правило «помощник
  лежит в самом узком пакете, общем для всех, кто его использует» сделает место предсказуемым.
- `ActionsTest` — 607 строк, 42 теста на 17 действий. `EntityActionsTest` уже выделен. Остальное
  можно так же разрезать на `world/blocks`, `world/effects` и `player`.
- `RequestHandler` пока в норме: разбор, токен, аудит, постановка в очередь. Когда появятся события
  плагин → API (раздел «События» в `plugin/README.md`), рассылку сюда класть не надо: нужен отдельный
  `EventPublisher` и реестр авторизованных сессий в `ApiServer`.
- `tasks` и `workspace` зависят от `protocol` (`ActionException`, `ErrorCode`), то есть планировщик
  знает коды ошибок протокола. Пока это дешевле отдельного типа ошибок, можно оставить.

## Предлагаемые задания

| # | Что | Уровень | Когда |
|---|---|---|---|
| 1 | Плагин Core: журнал, метки, `api`; у McIde и Classroom `depend: [Core]` | важно | первым шагом фазы 3, до плотов |
| 2 | `RequestContext` из `Args`, без nullable `owner` и старых конструкторов | важно | до плотов |
| 3 | `args.blockIn(world, …)` вместо пары `blockPos` + `checkHeight` | средне | вместе с группой E |
| 4 | `McIdeConfig`: окружение параметром, `McIdeConfigTest`, группы полей | средне | в любое время |
| 5 | Разрезать `ActionsTest` по областям | низко | при следующей правке тестов действий |
