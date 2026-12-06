# Предметы в мире: `mc.world.items` по заданиям

Решение Максима (2026-12-05): всё, что Paper API умеет с предметами **в мире**, получает в `mc.world.items` сигнатуру. Пока функция бросает `NotImplementedError`, с API их свяжем потом, по одной. Предметы, которые выдаются игроку (`give`, `clear_inventory`, `get_inventory`), остаются в `player.py` и сюда не входят. Одно задание = один коммит.

**Модуль.** `pylib/atlantic_school/world/items.py` создаёт задание B2 фазы S (`docs/PLAN_entities_sdk_tasks.md`), и в нём сразу `drop_item`. Эта тема начинается после B2 и B3 фазы S.

## Решения плана (Максим может поменять)

1. **Заготовки не входят в `__all__`**, пока их не свяжут с API. Так ученик не видит в подсказках и блоках функцию, которая только падает. Проверка IDE (`mcide_check`) показывает `mc.world.items.toss_item` как неизвестное имя. Вызвать заготовку можно полным путём, `mc.world.items.toss_item(...)`. Функция попадает в `__all__` и `mc-docs` в том задании, которое связывает её с API.
2. **Заготовка ничего не проверяет и не отправляет:** тело — одна строка `raise NotImplementedError("mc.world.items.<имя> is not ready yet")`. Docstring пишется уже сейчас: первая строка и `Args:` — то, что потом увидит ученик.
3. **Что создаёт сущность (предмет на земле, в воздухе, в рамке), возвращает `Entity`** из `world/entities.py`. Его методы из группы E фазы S (`teleport`, `glow`, `remove`, `is_alive`…) работают и для предметов. Владелец записывается в PDC, как у существ (`OwnedEntities`).
4. **Имена — как у похожих функций:**
   - `items_near` — как `entities_near` фазы S;
   - `clear_items` и `clear_container` возвращают «сколько убрано», как `clear_inventory`;
   - `get_container` возвращает `{id: количество}`, как `get_inventory`.

## Сигнатуры

| Функция | Что делает | Paper API 1.21.4 |
|---|---|---|
| `drop_item` ✅ | предмет лежит ровно в центре блока (уже есть) | `World.dropItem` |
| `toss_item` | предмет вылетает со случайным разлётом, как из сломанного блока | `World.dropItemNaturally` |
| `lay_item` | предмет-украшение: лежит и не исчезает; подобрать — никто, только ты или все | `World.dropItem` + `Item.setUnlimitedLifetime`, `setCanPlayerPickup`, `setCanMobPickup`, `setOwner` |
| `items_near` | какие предметы лежат рядом | `World.getNearbyEntitiesByType(Item.class, ...)`, `Item.getItemStack` |
| `clear_items` | убрать предметы, лежащие рядом | то же + `Entity.remove` |
| `show_item` | предмет висит в воздухе, можно увеличить | `World.spawn(..., ItemDisplay.class)`, `setItemStack`, `setTransformation` |
| `frame_item` | рамка с предметом на стене | `World.spawn(..., ItemFrame.class / GlowItemFrame.class)`, `setItem`, `setFacingDirection` |
| `put_into_container` | положить в сундук, бочку, воронку, печь, раздатчик, проигрыватель, кафедру, горшок… | `BlockState` → `Container` / `TileStateInventoryHolder` → `getInventory().addItem` |
| `clear_container` | вынуть из контейнера всё или один вид предметов | `Inventory.remove`, `clear` |
| `get_container` | что лежит в контейнере | `Inventory.getContents` |
| `dispense` | раздатчик стреляет, выбрасыватель выбрасывает один предмет | `Dispenser.dispense`, `Dropper.drop` |
| `put_on_campfire` | положить еду жариться на костёр | `Campfire.setItem` |

**Не входят:**
- поломка блока с выпадением предмета — это уже делает `place(..., mode="destroy")`;
- события предметов (`ItemSpawnEvent`, `EntityPickupItemEvent`…) — их берёт группа H фазы S.

Код для задания A1, docstring-и — по-английски, как во всём пакете:

```python
Pickup = Literal["nobody", "me", "everyone"]
Facing = Literal["north", "south", "east", "west", "up", "down"]


def toss_item(x: float, y: float, z: float, item: str, count: float = 1,
              world: str | None = None) -> None:
    """Drop items at (x, y, z) with a random toss, as if a block broke there.

    Args:
        x: X coordinate; rounded down to a whole block.
        y: Y coordinate; rounded down to a whole block.
        z: Z coordinate; rounded down to a whole block.
        item: Item id, e.g. ``"apple"`` or ``"diamond"``.
        count: How many, from 1 to 64; rounded down to a whole number.
        world: Name of the world; the default world when omitted.
    """
    raise NotImplementedError("mc.world.items.toss_item is not ready yet")


def lay_item(x: float, y: float, z: float, item: str, count: float = 1, pickup: Pickup = "nobody",
             world: str | None = None) -> Entity:
    """Lay an item at (x, y, z) as a decoration: it lies still and never disappears.

    Args:
        x, y, z: Where; rounded down to a whole block.
        item: Item id, e.g. ``"diamond_sword"``.
        count: How many, from 1 to 64; rounded down to a whole number.
        pickup: Who may pick it up: ``"nobody"``, ``"me"`` or ``"everyone"``.
        world: Name of the world; the default world when omitted.

    Returns:
        The item lying in the world, to move or remove it later.
    """


def items_near(x: float, y: float, z: float, radius: float = 16,
               world: str | None = None) -> dict[str, int]:
    """Return the items lying around (x, y, z): how many of each.

    Returns:
        A dict item id -> count, e.g. ``{"apple": 3}``, ids as ``drop_item`` takes them.
    """


def clear_items(x: float, y: float, z: float, radius: float = 16, item: str | None = None,
                world: str | None = None) -> int:
    """Remove the items lying around (x, y, z); all of them, or only one kind of item.

    Returns:
        How many items were removed.
    """


def show_item(x: float, y: float, z: float, item: str, size: float = 1,
              world: str | None = None) -> Entity:
    """Show an item hanging in the air at (x, y, z); nobody can pick it up.

    Args:
        size: How big: 1 is the size of a block, 2 is twice as big.
    """


def frame_item(x: float, y: float, z: float, item: str, facing: Facing = "north", glow: bool = False,
               world: str | None = None) -> Entity:
    """Hang an item frame with an item at (x, y, z), on the side of the block next to it.

    Args:
        facing: Where the frame looks: ``"north"``, ``"south"``, ``"east"``, ``"west"``, ``"up"`` or ``"down"``.
        glow: A glowing frame, seen in the dark.
    """


def put_into_container(x: float, y: float, z: float, item: str, count: float = 1,
                       world: str | None = None) -> int:
    """Put items into the container at (x, y, z): a chest, barrel, hopper, furnace, jukebox, ...

    Returns:
        How many fitted; the rest is not put anywhere.
    """


def clear_container(x: float, y: float, z: float, item: str | None = None,
                    world: str | None = None) -> int:
    """Take items out of the container at (x, y, z); all of them, or only one kind of item.

    Returns:
        How many items were taken out.
    """


def get_container(x: float, y: float, z: float, world: str | None = None) -> dict[str, int]:
    """Return what is in the container at (x, y, z): how many of each item."""


def dispense(x: float, y: float, z: float, world: str | None = None) -> bool:
    """Make the dispenser or dropper at (x, y, z) shoot or throw out one item.

    Returns:
        ``False`` when it is empty.
    """


def put_on_campfire(x: float, y: float, z: float, item: str, world: str | None = None) -> bool:
    """Put food on the campfire at (x, y, z) to cook, like ``"beef"`` or ``"potato"``.

    Returns:
        ``False`` when all four places of the campfire are taken.
    """
```

В блоке выше у части функций `Args:` и тело сокращены для чтения. В коде у **каждой** функции полный `Args:` (x, y, z — как у `drop_item`, `world` — «Name of the world; the default world when omitted.», `radius` — «How far to look, in blocks.», `item` у `clear_*` — «Only this item, e.g. ``"dirt"``; everything when omitted.») и одна строка `raise NotImplementedError(...)`.

---

## Группа A. Заготовки

### A1. Сигнатуры `mc.world.items`, бросают `NotImplementedError`
- **Исполнитель:** sonnet
- **Зависит от:** B2 и B3 фазы S (`world/items.py` с `drop_item` и `world/entities.py` с `Entity` уже есть)
- **Файлы:** `pylib/atlantic_school/world/items.py`
- **Сделать:**
  1. Перенести в `world/items.py` 11 функций из «Сигнатур» (без `drop_item`, он уже есть) и типы `Pickup`, `Facing` после `drop_item`, в порядке таблицы. Полные `Args:` — по примечанию под блоком кода. Импорты: `Literal` из `typing`, `Entity` из `atlantic_school.world.entities`.
  2. `__all__` не трогать: там только `"drop_item"`.
  3. Docstring модуля: вторым абзацем — «Functions not in ``__all__`` are drafts: they raise ``NotImplementedError`` until they are tied to the API.»
- **Готово, когда:**
  - манифест подсказок (`mc_api.build`) не изменился;
  - `mc.world.items.__all__ == ["drop_item"]`;
  - все проверки зелёные: `uv run pytest`; `npm test`, потому что `mcNames()` контрактного теста читает `.py`.
- **Проверка:** `uv run pytest`; `npm test`
- **Коммит:** `Draft the world item functions of mc.world.items`

### A2. Сценарий: заготовки бросают `NotImplementedError` и ничего не отправляют
- **Исполнитель:** haiku
- **Зависит от:** A1
- **Файлы:** `tests/test_pylib_client.py`
- **Сделать:** один тест в конец файла.
  - **Имя:** `test_the_draft_item_functions_are_not_ready`
  - **Подготовка:** фикстура `mc`; `FakeXhr.script = []`.
  - **Действие:** вызвать каждую заготовку с простыми аргументами:
    - `toss_item(0, 64, 0, "apple")`, `lay_item(0, 64, 0, "apple")`, `show_item(0, 64, 0, "apple")`, `frame_item(0, 64, 0, "apple")`;
    - `items_near(0, 64, 0)`, `clear_items(0, 64, 0)`;
    - `put_into_container(0, 64, 0, "apple")`, `clear_container(0, 64, 0)`, `get_container(0, 64, 0)`;
    - `dispense(0, 64, 0)`, `put_on_campfire(0, 64, 0, "beef")`.
  - **Ожидание:**
    - каждая бросает `NotImplementedError`, в сообщении есть её имя;
    - `FakeXhr.sent == []`;
    - ни одного из этих имён нет в `mc.__all__` и в `mc.world.__all__`.
- **Готово, когда:** тест проходит.
- **Проверка:** `uv run pytest tests/test_pylib_client.py::test_the_draft_item_functions_are_not_ready -v`
- **Коммит:** `Test that the draft item functions are not ready yet`

---

## Группа B. Связать с API 📝 детализировать
- **Цель:** каждая заготовка по очереди становится настоящей функцией:
  - плагин: `Action` в `actions/world/items/`, строка в `ActionRegistry`;
  - API: `<Name>Args`, команда в своём кортеже `*_COMMANDS`, пример в `command_examples.json`, `npm run gen`;
  - пакет: тело функции, имя в `__all__`, тексты в `mc-docs`;
  - McConstructor: блок, если нужен.

  Порядок по «Новой команде» `CLAUDE.md`.
- **Границы:**
  - бэкенд — новые области `items` в `app/schemas/{args,commands}/world/` и `app/services/world/`;
  - перенести `DropItemArgs` и `DropItemAction` из `effects` в `items` — по решению Максима;
  - плагин — `actions/world/items/`.
- **Зависит от:** A; для функций, которые возвращают `Entity`, — D и E фазы S (владелец, методы `Entity`).
- **Почему отложено:** решение Максима — сначала сигнатуры. Открытые вопросы на потом:
  - порядок функций;
  - лимиты: радиус `items_near`/`clear_items` (общий с `MAX_ENTITY_RADIUS`?), `size` у `show_item`;
  - убирает ли `clear_items` только предметы своего кода;
  - контейнеры — проверка защиты плотов (фаза 4);
  - новые коды ошибок (`not_a_container`, `no_wall` для рамки).
