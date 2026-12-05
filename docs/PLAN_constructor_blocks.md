# McConstructor: новые категории и новые команды, план

Задача Максима (2026-12-04): разложить блоки по категориям по смыслу, добавить «ждать пока» и
новые команды мира и игрока, каждую с блоком. Статусы: ✅ сделано · 🟡 частично · ⬜ не начато.

**Решения Максима (2026-12-04):**
- Время и погода меняются только для самого ученика (`player.set_time`, `player.set_weather`).
  Мировых версий нет, и для учителя тоже: не плодим команды, которые доступны только одной роли.
- `add_xp` добавляет **уровни**.
- `get_inventory` в Python возвращает словарь `{предмет: сколько}`.
- Запрещённый предмет — своя ошибка `ForbiddenItemError`.
- Запрещены командные и служебные блоки, порталы Ада и Энда и всё подобное (список в 3.0).
- Эффекты снимает отдельная функция `clear_effects()`.

Правило: **каждый пункт — отдельный коммит** после зелёных тестов (`uv run pytest`, `npm test`,
`cd plugin && ./gradlew build`).

---

## Часть 1. Категории

### Было
`События`: когда нажали. `Мир`: поставить, заполнить, блок в x y z, телепорт, где я, написать в чат,
ждать, материал, блок по id.

### Станет

| Категория | id | Блоки |
|---|---|---|
| События | `events` | когда нажали, **ждать N сек.** (из «Мира»), **ждать пока ⟨условие⟩** (новый) |
| Игрок | `player` (новая) | **телепортироваться**, **где я** (из «Мира»), потом блоки команд игрока из части 3 (в том числе время и погода) |
| Мир | `world` | поставить, заполнить, блок в x y z, материал, блок по id, потом «выбросить предмет», «частицы», «создать существо» |
| Прочее | `other` (новая) | **написать в чат** (из «Мира») |
| Логика, Циклы, Математика, Переменные | без изменений | |

Порядок в тулбоксе: События → Игрок → Мир → Прочее → Логика → Циклы → Математика → Переменные.
Названия: «Игрок» / «Jogador», «Прочее» / «Outros». У новых категорий свои цвета (не hue Blockly).

### Что сделать
Сделано 2026-12-04: снапшоты Python не изменились, цвета «Игрока» `#9966ff`, «Прочего» `#0fbd8c`.

1. ✅ `categories.js`: записи `player` и `other`, сдвинуть `order`.
2. ✅ Перенести модули: `blocks/world/teleport.js`, `where-am-i.js` → `blocks/player/`;
   `message.js` → `blocks/other/`; `wait.js` → `blocks/events/`. Поменять `category` и `order`,
   пути в `blocks/index.js`.
3. ✅ **Имена типов блоков (`mc_teleport`, `mc_wait`…) не меняются**: сохранённые проекты хранят
   типы, а не категории, поэтому они открываются как раньше. Проверить на сохранённом проекте.
4. ✅ `npm test` (контрактный тест, снапшоты — Python не должен измениться), `docs/adding-a-block.md`
   и `docs/architecture.md`, если там перечислены категории.

### Блок «ждать пока ⟨условие⟩»
5. ✅ `blocks/events/wait-until.js`, тип `mc_wait_until`, вход `CONDITION` с `check: "Boolean"`.
   Генератор:
   ```python
   while not (условие):
       yield from pause(0.05)
   ```
   Пауза, а не голый `yield`: иначе при условии на переменных `run_scripts` крутится вхолостую и
   грузит воркер. 0.05 с ≈ один тик сервера. Пустой вход → `False` (ждёт до «Стопа»), как в Scratch.
   Помощник `g.waitUntil(cond)` в `generator-helpers.js` рядом с `g.pause`, интервал — `WAIT_UNTIL_CHECK`.
6. ✅ Пример, снапшот, `run.test.js`: два стека, один ждёт переменную, которую меняет второй.

---

## Часть 2. Как добавляется каждая команда (чек-лист)

По `CLAUDE.md` → «Новая команда». Для каждой команды из части 3:

1. **Плагин.** `Action` в `plugin/.../actions/<type>/`, `Task.instant(...)` (одна единица бюджета),
   регистрация в `ActionRegistry.defaults()` под `"<type>.<name>"`. Координаты — `args.blockPos(...)`,
   в ответ — `args.workspace().toLocal(...)`. Тест на MockBukkit.
2. **API.** `<Name>Args` в `app/schemas/args/<type>.py` (`extra="forbid"`, ограничения через `Field`),
   команда `name: Literal[...]` в `app/schemas/commands/<type>.py`, union в `__init__.py`,
   `case` в `WorldService` / `PlayerService`, пример в `app/schemas/command_examples.json`, тест схемы.
3. **Лимиты** с двух сторон: `Limits` в `app/config.py` ↔ `McIdeConfig.java` + `config.yml`,
   строка в `.env.example` и `docker-compose.yml`.
4. **Новые коды ошибок:** `ErrorCode.java` → `PluginErrorCode` в `app/schemas/errors.py` →
   `_CLIENT_ERROR_STATUS` в `app/exception_handlers.py` → класс в `pylib/mc/errors.py` и
   `STUDENT_ERRORS` в `pylib/mc/_errors.py` → объяснение в `static/js/constructor/errors.js`.
   `tests/test_error_codes.py` напомнит, если что-то забыто.
5. **pylib.** Функция в `pylib/mc/<type>.py`, имя в `__all__`, проверки через `_checks.py`,
   docstring: первая строка и `Args:` видит ученик. Тексты ru/pt-br в `static/js/ide/mc-docs.js`.
   Тест в `tests/` с подменённым сервером.
6. **Блок.** Модуль в `blocks/<категория>/`, строка в `blocks/index.js`, `python: [...]`, тексты и
   docs ru/pt-br, пример. Выпадающие списки (предметы, частицы, эффекты, погода) — данные в
   `static/js/shared/`, как `materials.js`. `npm run test:update` и прочитать diff снапшотов.
7. **Документы.** Таблица действий в `plugin/README.md`, `docs/PLAN.md` (фаза B и раздел 1).

---

## Часть 3. Новые команды

Общий запрещённый список предметов нужен для `player.give` и `world.drop_item`, поэтому он идёт первым.

### 3.0 ✅ Запрещённые предметы — `FORBIDDEN_ITEMS`
- ✅ `McIdeConfig.forbiddenItems` по образцу `FORBIDDEN_ENTITIES` (переменная через запятую, `none`
  — пусто, иначе список из `config.yml`). Проверяет только плагин.
- По умолчанию (решение Максима: командные и служебные блоки, порталы и всё такое):
  - командные: `command_block`, `chain_command_block`, `repeating_command_block`, `command_block_minecart`;
  - служебные: `structure_block`, `structure_void`, `jigsaw`, `barrier`, `light`, `debug_stick`,
    `knowledge_book`, `petrified_oak_slab`;
  - порталы Ада и Энда: `nether_portal`, `end_portal`, `end_gateway`, `end_portal_frame`, `ender_eye`
    (активирует рамку портала Энда);
  - неразрушимые и генерации мира: `bedrock`, `reinforced_deepslate`, `spawner`, `trial_spawner`, `vault`;
  - яйца призыва — отдельным правилом (все `*_spawn_egg`): мобов спавнит код (`docs/plans/done/PLAN_build.md`).

  `nether_portal`, `end_portal`, `end_gateway` в 1.21.4 и так не предметы (их отсечёт
  `Material.isItem()` с `unknown_item`), но в списке они явно: на случай, если ваниль это поменяет.
- Общий помощник `actions/Items.java`: разбор id (`diamond` / `minecraft:diamond`) через
  `Registry.MATERIAL`, `Material.isItem()`, проверка запретов. Ошибки: `unknown_item` (нет такого
  предмета или это не предмет, например `water`) → `UnknownItemError`; `forbidden_item` (запрещён) →
  своя `ForbiddenItemError` («этот предмет нельзя получить кодом»), обе — `MinecraftError`.
- ✅ `MAX_ITEM_COUNT` (по умолчанию 64): сколько предметов за один вызов, в API и плагине.

### 3.1 ✅ `player.set_time` — время суток, только для себя
- Args: `time: int | None` (0–23999, тики); `None` — вернуть обычное время сервера.
  pylib `set_time(time)` ещё принимает `"day"`, `"noon"`, `"night"`, `"midnight"`
  (1000 / 6000 / 13000 / 18000), как `/time set`, и `reset_time()` → `time=None`.
- Плагин: `Player.setPlayerTime(time, false)` — время у ученика замирает на этом значении
  (у остальных идёт как шло); `None` → `resetPlayerTime()`. Ответ: `{player, time}`.
- Время ученика сбрасывается при перезаходе (Bukkit его не хранит) — это нормально, записать в docstring.
- Блоки «Игрок»: «моё время суток ⟨ночь ▼⟩» (второй вариант в тулбоксе — с числом), «утро/полдень/ночь/полночь ▼», «обычное время».
- Число в `set_time` берётся по модулю 24000 (30000 → 6000), как сутки; неизвестное название → `WrongValueError` с `invalid_argument`.

### 3.2 ✅ `player.set_weather` — погода, только для себя
- Args: `weather: Literal["clear", "rain"] | None`; `None` — снова погода сервера.
  У игрока бывает только ясно или осадки (`WeatherType.CLEAR` / `DOWNFALL`): **грозы для одного
  игрока в Bukkit нет**, поэтому `thunder` не предлагаем.
- Плагин: `Player.setPlayerWeather(...)` / `resetPlayerWeather()`. Ответ: `{player, weather}`.
- pylib `set_weather(weather)`, `reset_weather()`. Блоки «Игрок»: «моя погода ⟨ясно ▼⟩», «обычная погода».

### 3.3 ✅ `world.drop_item` — выбросить предмет
- Args: `x, y, z`, `item: str`, `count: int = 1` (1–`MAX_ITEM_COUNT`).
- Плагин: `Items.parse` + запреты, `checkHeight`, `World.dropItem(центр блока, ItemStack)` без
  разлёта (`dropItem`, не `dropItemNaturally`). Стаки больше `maxStackSize` делятся на несколько.
  Ответ: `{world, x, y, z, item, count}`.
- Блок «Мир»: «выбросить ⟨N⟩ ⟨предмет⟩ в x y z». Вход `ITEM` принимает и блок «материал» —
  блоки тоже предметы.
- Нужен список популярных предметов `static/js/shared/items.js` (алмаз, яблоко, меч, лук, стрелы,
  факел, ведро воды…) и блок-значение «предмет ▼» + «предмет по id».

### 3.4 ✅ `world.spawn_particle` — частицы (имя по решению Максима, 2026-12-05)
- Args: `x, y, z`, `particle: str`, `count: int = 1` (1–`MAX_PARTICLES`, например 100),
  `spread: float = 0` (разброс по всем осям, до 5 блоков).
- Плагин: `Registry.PARTICLE_TYPE`, только частицы без данных (`particle.getDataType() == Void.class`),
  иначе `unknown_particle`. `World.spawnParticle(...)` в центре блока. Цветная пыль (`dust` с цветом)
  — потом, отдельным аргументом.
- Блок «Мир»: «частицы ⟨сердечки ▼⟩ в x y z ×N». Список `static/js/shared/particles.js`
  (heart, flame, happy_villager, cloud, note, portal, explosion, totem_of_undying…).
- Новый код ошибки `unknown_particle`.
- ⚠ Проверить, что `spawnParticle` реализован в MockBukkit 4.45; если нет — тест через свой мок мира.

### 3.5 ✅ `player.give` — дать предмет себе
- Args: `item: str`, `count: int = 1` (1–`MAX_ITEM_COUNT`). `player` подставляет `PlayerService`.
- Плагин: `Items.parse` + запреты, `inventory.addItem(...)`; что не влезло — бросить под ноги, как
  `/give`. Ответ: `{player, item, count}`.
- pylib `give(item, count=1)`. Блок «Игрок»: «дать себе ⟨N⟩ ⟨предмет⟩».

### 3.6 ✅ `player.clear_inventory` — очистить инвентарь
- Args: `item: str | None` — только этот предмет; весь инвентарь, если не задан. Броня и вторая рука
  тоже. Ответ: `{player, removed}` (сколько предметов убрано).
- pylib `clear_inventory(item=None)`. Блок «Игрок»: «очистить инвентарь» и «убрать из инвентаря ⟨предмет⟩».

### 3.7 ✅ `player.get_inventory` — что в инвентаре
- Args: нет. Плагин отдаёт слоты: `[{slot, item, count}]` (пустые пропускает) — подробно, на будущее.
- pylib `get_inventory()` → `dict[str, int]` (решение Максима): короткий id → сколько всего
  (как `get_block`, без `minecraft:`), например `{"diamond": 3, "torch": 64}`.
- Блок «Игрок»: «сколько у меня ⟨предмет⟩» → `get_inventory().get(предмет, 0)`; целый словарь
  в блоках не нужен. Если тест `python` не пропустит `.get`, — `count_item(item)` в pylib.

### 3.8 ✅ `player.get_xp` и `player.add_xp` — опыт в уровнях
- `get_xp`: ответ `{level, progress, total}`. pylib `get_xp()` → уровень (`int`, зелёная цифра).
- `add_xp`: Args `levels: int` — **уровни** (решение Максима); может быть отрицательным, ниже 0 не
  опускается; по модулю до `MAX_XP_LEVELS`, например 100. Плагин `giveExpLevels`.
- Блоки «Игрок»: «мой уровень опыта» (значение) и «добавить ⟨N⟩ уровней опыта».

### 3.9 ✅ `player.effect` — эффект зелья
- Args: `effect: str`, `seconds: int` (1–`MAX_EFFECT_SECONDS`, например 300),
  `level: int = 1` (1–`MAX_EFFECT_LEVEL`, например 5).
- Плагин: `Registry.MOB_EFFECT`, `addPotionEffect(new PotionEffect(type, seconds * 20, level - 1))`.
  Новый код `unknown_effect`. `FORBIDDEN_EFFECTS` по умолчанию: `bad_omen`, `raid_omen`,
  `trial_omen` (запускают рейды и испытания для всех вокруг).
- pylib `effect(effect, seconds, level=1)`.
- **`player.clear_effects`** — отдельная команда (решение Максима): Args `effect: str | None`,
  снимает один эффект или все. pylib `clear_effects(effect=None)`. Ответ: `{player, removed}`.
- Блоки «Игрок»: «эффект ⟨скорость ▼⟩ на N сек. уровень M», «снять все эффекты».
  Список `static/js/shared/effects.js`
  (speed, jump_boost, night_vision, invisibility, levitation, slow_falling, water_breathing,
  glowing, regeneration…).

---

## Часть 4. Порядок работы (коммиты)

1. ✅ Категории: `player`, `other`, перенос четырёх блоков (часть 1, п. 1–4).
2. ✅ Блок «ждать пока» (подпись «ждать, пока ⟨условие⟩» / «esperar até», ждёт, пока условие станет верным).
3. ✅ `player.set_time` — сквозь все слои по чек-листу (часть 2) + блоки «моё время суток ⟨ночь ▼ / число⟩», «обычное время» (2026-12-04).
   Заодно: `Args.optInt`, реестр плагина на `Map.ofEntries` (в `Map.of` не больше 10 пар), `_checks.choice` для текстов
   из списка, тест подсказок берёт функции `mc.player` из манифеста.
4. ✅ `player.set_weather` + блоки «моя погода ⟨дождь ▼⟩», «обычная погода» (2026-12-04).
5. ✅ `Items.java`, `FORBIDDEN_ITEMS`, `MAX_ITEM_COUNT`, коды `unknown_item` / `forbidden_item`,
   `shared/items.js` и блоки «предмет ▼», «предмет по id» (в «Мире», рядом с материалами) (2026-12-04).
6. ✅ `player.give` + блок «дать мне N шт. ⟨предмет⟩» — одним коммитом с п. 5: без команды предметы
   нечем проверить. Тест следит, чтобы список `items.js` не пересекался с `forbidden-items`.
7. ✅ `world.drop_item` + блок «выбросить N шт. ⟨предмет⟩ в x y z» (2026-12-04). Тесты подсказок IDE берут функции `mc.world` из манифеста.
8. ✅ `player.clear_inventory` + блоки «очистить мой инвентарь», «убрать из инвентаря все ⟨предмет⟩» (2026-12-05).
9. ✅ `player.get_inventory` + блок «сколько у меня ⟨предмет⟩» (2026-12-05).
10. ✅ `player.get_xp`, `player.add_xp` + блоки «мой уровень опыта», «добавить мне N уровней опыта» (2026-12-05).
11. ✅ `player.effect`, `player.clear_effects` + блоки «эффект ⟨скорость ▼⟩ на N сек. уровень M», «снять с меня все эффекты», список `shared/effects.js`; код `forbidden_effect` для знамений (2026-12-05).
12. ✅ `world.spawn_particle` + блоки «частицы ⟨сердечки ▼⟩ ×N в x y z» и список частиц (2026-12-05).
    Тест плагина проверяет, что каждую частицу из `shared/particles.js` можно показать.
12a. ✅ `world.play_sound` (просьба Максима 2026-12-05, в исходном плане не было) + блок «звук ⟨мяу ▼⟩ тон N в x y z»
    и список звуков; тест плагина проверяет, что каждый звук из `shared/sounds.js` есть на сервере.
13. ⬜ Заодно: блок «создать существо» для уже готового `spawn_entity` (в `adding-a-block.md` он
    уже разобран как пример, но в `blocks/` его нет).
14. ⬜ Статусы в `docs/PLAN.md`, таблица в `plugin/README.md`, `docker compose restart mc` и проверка
    на живом сервере (с согласия Максима).

---

## Часть 5. Вопросы

Все вопросы закрыты решениями Максима (2026-12-04), см. начало файла. Новые — сюда.
