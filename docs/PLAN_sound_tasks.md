# Звук: модуль `mc.world.sound` по заданиям

Просьба Максима (2026-12-05): функции звука в `mc` вынести из модуля, где ставятся блоки, в отдельный модуль из двух функций: «сыграть ноту» и «сыграть звук». Одно задание = один коммит. Статус файла: утверждён Максимом (2026-12-05), значение `instrument="harp"` по умолчанию остаётся.

## Где звук сейчас (разведка по коду, 2026-12-05)

| Часть | Где | С блоками вместе? |
|---|---|---|
| Пакет ученика | `pylib/atlantic_school/world.py:198` — `play_sound(x, y, z, sound, volume=1, pitch=1, world=None)` | **да**: тот же модуль, что `place`, `fill`, `get_block` (и `spawn_entity`, `drop_item`, `spawn_particle`) |
| API | `app/schemas/args/world/effects.py` (`PlaySoundArgs`), `app/schemas/commands/world/effects.py` (`PlaySound` в `EFFECT_COMMANDS`), `app/services/world/effects.py` (`EffectsService`) | нет: разнесено группой C фазы S |
| Плагин | `plugin/mcide/.../actions/world/effects/PlaySoundAction.java` (`world.play_sound`) | нет: `actions/world/effects/` |
| McConstructor | `static/js/constructor/blocks/world/play-sound.js`, `sound.js`, список `static/js/shared/sounds.js` (+ пары в `web/src/core/`) | **да**: категория «Мир», рядом с «поставить блок» |
| Подсказки IDE | `MC_DOCS.*.play_sound` в `static/js/ide/mc-docs.js` / `web/src/core/ide/mc-docs.ts` | — |

Функции «сыграть ноту» нет нигде.

## Цель

```python
import atlantic_school as mc

mc.world.sound.play_note(0, 64, 0, "C4")                       # до первой октавы на пианино
mc.world.sound.play_note(0, 64, 0, "F#5", instrument="bell")    # самая высокая нота, колокольчик
mc.world.sound.play_sound(0, 64, 0, "entity.cat.ambient")       # как раньше
mc.world.play_note(...); mc.play_note(...); mc.play_sound(...)  # короткие имена тоже работают
```

В McConstructor появляется категория «Звук»:
- блок «звук ⟨мяу ▼⟩ тон N в x y z» — переезжает из «Мира», тип тот же;
- новый блок «нота ⟨C4 ▼⟩ на ⟨пианино ▼⟩ в x y z».

## Решения Максима (2026-12-05)

1. **Модуль — `pylib/atlantic_school/world/sound.py`** (`mc.world.sound`), `__all__ = ["play_note", "play_sound"]`. Модуль появляется в задании B2 фазы S: там `world.py` становится пакетом, и `play_sound` переезжает сразу в `world/sound.py`, а не в `world/effects.py` (см. «Перед стартом»). Короткие имена `mc.world.play_sound`, `mc.play_sound`, `mc.play_note` и `from atlantic_school import *` работают, программы McConstructor не меняются.
2. **Две разные функции.** `play_sound` принимает звук (`sound`) и тон (`pitch`), как сейчас. `play_note` принимает ноту (`note`) и инструмент, без `sound` и `pitch`: тон задаёт нота.
3. **Нота — `Literal`, английская нотация с октавой.** Все 25 нот нотного блока, от `"F#3"` до `"F#5"`:
   ```python
   Note = Literal["F#3", "G3", "G#3", "A3", "A#3", "B3",
                  "C4", "C#4", "D4", "D#4", "E4", "F4", "F#4", "G4", "G#4", "A4", "A#4", "B4",
                  "C5", "C#5", "D5", "D#5", "E5", "F5", "F#5"]
   ```
   Почему `Literal`, а не `Enum`: так уже сделаны `PlaceMode` и `FillMode`; манифест подсказок сам показывает варианты (`options`), и в `/ide` после `note="` появляется список; ученик пишет обычную строку `"C4"`; в имени члена `Enum` не может быть `#`. Ноты другой октавы или не из списка (`"H4"`, `"C6"`, `"c4"`) дают `WrongValueError` (`code="invalid_argument"`, `field="note"`), в сообщении — все варианты. Не строка — `WrongTypeError` (`not_a_text`).
4. **Нота играет в точке (x, y, z)**, как `play_sound`: `play_note(x, y, z, note, instrument="harp", volume=1, world=None)`.

## Решения плана (Максим может поменять)

5. **Протокол, API и плагин не меняются.** `play_note` — функция пакета поверх той же команды `world.play_sound`:
   - звук: `block.note_block.<instrument>`;
   - тон: `2 ** ((i - 12) / 12)`, где `i` — место ноты в `Note` (0…24), как щелчки нотного блока. Тон получается от 0.5 до 2.0, ровно то, что уже принимают `PlaySoundArgs` и `PlaySoundAction`.

   Поэтому не нужны ни новая команда, ни новый код ошибки, ни `npm run gen`, ни пересборка плагина. Схемы и действие звука в API и плагине остаются в `world/effects`: там звук уже отделён от блоков.
6. **Инструменты — 16 инструментов нотного блока** с id Minecraft:
   ```python
   Instrument = Literal["harp", "basedrum", "snare", "hat", "bass", "flute", "bell", "guitar", "chime",
                        "xylophone", "iron_xylophone", "cow_bell", "didgeridoo", "bit", "banjo", "pling"]
   ```
   По умолчанию `"harp"` (пианино), проверка через `_checks.choice` (`field="instrument"`).
7. **McConstructor: категория «Звук»** (`sound`, «Звук» / «Som», цвет Scratch `#cf63cf`, `order: 27` — между «Миром» и «Прочим»).
   - Типы блоков `mc_play_sound` и `mc_sound` не меняются: они записаны в сохранённых проектах.
   - В списке «нота» все 25 нот снизу вверх, подписи одинаковые на всех языках (`C4`, `C#4`…).
   - Звуки `block.note_block.*` в списке `shared/sounds.js` остаются, иначе сохранённые проекты потеряют значение.
8. **Подсказки IDE:** до группы G фазы S подсказки знают `mc.world.play_note` и `mc.play_note`, а третий уровень `mc.world.sound.` — нет (так устроен манифест после B1 фазы S). Проверка IDE (`mcide_check`) `mc.world.sound.play_note` понимает уже после B1.

## Перед стартом (оркестратор)

- **Вместе с этим файлом** поправлены `docs/PLAN_entities_sdk_tasks.md` («Цель», B2, B3) и `docs/PLAN.md` (фаза S). Теперь B2 создаёт `world/sound.py` с `play_sound` и `world/items.py` с `drop_item` (тоже решение Максима 2026-12-05), а в `world/effects.py` остаётся только `spawn_particle`. Перенос `play_sound` из модуля блоков делает **B2 фазы S**, здесь его нет.
- **Группа A — после B1, B2 и B3 фазы S.** Если A нужна раньше, сначала сделать B1–B3 фазы S: они не зависят от остальной фазы, кроме уже готовой A1.
- **Группа B — после группы A и G3–G6 фазы 3 React** (`docs/PLAN_react_phase3_tasks.md`). G3 переписывает `web/src/core/constructor/blocks/world/sound.ts` на `shadowOption`, а B1 этот файл переносит. G5 меняет `define.ts`, G6 вводит правило про выпадающие списки. Если B нужно раньше, оркестратор сначала дописывает новые пути в «Файлы» G3.

## Правила (читать перед каждым заданием)

1. **Решения выше приняты**, не пересматривать. API, плагин и протокол не меняются. Если заданию кажется, что нужна новая команда, остановиться и написать об этом в отчёте.
2. **Оба фронта.** Пока идёт переезд на React, файл `static/js/**` правится в том же коммите, что его пара в `web/src/core/**`, а `tests/js/**` — вместе с `web/tests/core/**` (таблица «Куда что переносится» в `docs/PLAN_react_phase3_tasks.md`).
3. **McConstructor** — по `docs/adding-a-block.md`, тексты ru и pt-br. В `web/` значение выпадающего списка в shadow-входе задаётся только хелпером на `shadowOption` (правило G6 в `CLAUDE.md`), в `static/js/` — как `shadowSound` в `blocks/world/sound.js`. `examples[].python` и снапшоты читать глазами после `npm run test:update`.
4. **Проверки перед коммитом** (все зелёные, иначе не коммитить):
   | Что меняется | Команды |
   |---|---|
   | `pylib/`, `app/`, `tests/` | `uv run pytest` |
   | `static/js/`, `tests/js/` | `npm test` |
   | `web/` | `cd web && npm run typecheck && npm run lint && npm run format:check && npm test && npm run build` |
   | `plugin/` (только тест) | `cd plugin && ./gradlew build` |
5. **Коммит.** `git add` только путей из «Файлов» (`git mv` для переносов), никогда `git add -A` / `git add .`. Сообщение на английском, в конце пустая строка и `Co-Authored-By:` модели исполнителя (`docs/orchestration.md`, «Коммиты»).
6. **Не подгонять.** Если код не похож на описание (имени, файла или теста нет), остановиться, ничего не коммитить и описать расхождение в отчёте.

---

## Группа A. Пакет: `play_note` в `mc.world.sound`

### A1. `play_note`: нота нотного блока
- **Исполнитель:** sonnet
- **Зависит от:** B2 и B3 фазы S (`world/sound.py` с `play_sound` уже есть)
- **Файлы:** `pylib/atlantic_school/world/sound.py`, `static/js/ide/mc-docs.js`, `web/src/core/ide/mc-docs.ts`, `tests/test_pylib_client.py`
- **Сделать:**
  1. В `world/sound.py`:
     - `Note` и `Instrument` — как в решениях 3 и 6, в этом порядке. В `__all__` не входят, как `PlaceMode`;
     - `_MIDDLE_NOTE = 12` с docstring-строкой (`"F#4": тон 1, звук как есть`), как у `_MINECRAFT_PREFIX`.
  2. Функция:
     ```python
     def play_note(x: float, y: float, z: float, note: Note, instrument: Instrument = "harp",
                   volume: float = 1, world: str | None = None) -> None:
         """Play a note at (x, y, z), like a note block; players up to 16 blocks away hear it.

         Args:
             x: X coordinate; rounded down to a whole block.
             y: Y coordinate; rounded down to a whole block.
             z: Z coordinate; rounded down to a whole block.
             note: A note and its octave, from ``"F#3"`` (lowest) to ``"F#5"`` (highest),
                 e.g. ``"C4"``, ``"A4"`` or ``"C#5"``.
             instrument: ``"harp"`` (piano), ``"bell"``, ``"flute"``, ``"guitar"``, ``"bass"``, ...
             volume: From 0 (silent) to 1 (full).
             world: Name of the world; the default world when omitted.
         """
     ```
     Тело:
     - `notes = get_args(Note)`; `choice(note, "note", notes)`;
     - `choice(instrument, "instrument", get_args(Instrument))`;
     - `play_sound(x, y, z, f"block.note_block.{instrument}", volume=volume, pitch=2 ** ((notes.index(note) - _MIDDLE_NOTE) / 12), world=world)`.

     `execute` напрямую не вызывать: координаты, громкость и мир проверяет `play_sound`, и `field` ошибок у них тот же.
  3. `__all__ = ["play_note", "play_sound"]`. Docstring модуля: первая строка — `Sounds: notes like a note block's and any Minecraft sound.`
  4. `mc-docs` (обе пары), `MC_DOCS.ru.play_note`:
     - summary: «Играет ноту в точке (x, y, z), как нотный блок. Её слышат игроки рядом, до 16 блоков.»;
     - params: `note` — «нота и октава от "F#3" до "F#5", например "C4", "A4" или "C#5"»; `instrument` — «инструмент: "harp" (пианино), "bell", "flute", "guitar", "bass"…»; `x`, `y`, `z`, `volume`, `world` — как у `play_sound`.

     pt-br — то же по-португальски.
  5. Тест в `tests/test_pylib_client.py` рядом с `test_play_sound_sends_the_volume_and_pitch`: `test_play_note_sends_the_note_block_sound`. `mc.play_note(0, 64.7, 0, "F#4")` отправляет `{"type": "world", "name": "play_sound", "args": {"x": 0, "y": 64, "z": 0, "sound": "block.note_block.harp", "volume": 1, "pitch": 1}}`.
- **Готово, когда:**
  - `mc.play_note is mc.world.play_note is mc.world.sound.play_note`;
  - в манифесте (`mc_api.build`) у `play_note` параметр `note` с `options` из 25 нот, `instrument` — из 16 инструментов;
  - `public_names()["mc.world.sound"] == {"play_note", "play_sound"}` (`pylib/mcide_check.py`);
  - тест текстов подсказок зелёный в обоих фронтах; все проверки зелёные.
- **Проверка:** `uv run pytest`; `npm test`; проверка `web/`
- **Коммит:** `Add mc.world.sound.play_note: a note of a note block`

### A2. Сценарий: ноты и инструменты дают нужный звук и тон
- **Исполнитель:** haiku
- **Зависит от:** A1
- **Файлы:** `tests/test_pylib_client.py`
- **Сделать:** один тест в конец файла.
  - **Имя:** `test_play_note_turns_notes_into_the_pitch_of_a_note_block`
  - **Подготовка:** фикстура `mc`; `FakeXhr.script = [("/api/execute", 200, ok({}), {})] * 4`.
  - **Действие:**
    - `mc.play_note(0, 64, 0, "F#3")`;
    - `mc.world.sound.play_note(0, 64, 0, "C4", instrument="bell")`;
    - `mc.play_note(0, 64, 0, "A4", "flute", volume=0.5)`;
    - `mc.play_note(0, 64, 0, "F#5")`.
  - **Ожидание:** по `FakeXhr.sent`:
    - `sound`: `block.note_block.harp`, `block.note_block.bell`, `block.note_block.flute`, `block.note_block.harp`;
    - `pitch`: `0.5`, `pytest.approx(2 ** -0.5)`, `pytest.approx(2 ** 0.25)`, `2.0`;
    - `volume` третьего вызова — `0.5`.
- **Готово, когда:** тест проходит.
- **Проверка:** `uv run pytest tests/test_pylib_client.py::test_play_note_turns_notes_into_the_pitch_of_a_note_block -v`
- **Коммит:** `Test the pitch and sound of mc.play_note`

### A3. Сценарий: неверная нота или инструмент — ошибка до отправки
- **Исполнитель:** haiku
- **Зависит от:** A1
- **Файлы:** `tests/test_pylib_client.py`
- **Сделать:** один тест в конец файла.
  - **Имя:** `test_play_note_refuses_a_wrong_note_or_instrument`
  - **Подготовка:** фикстура `mc`; `FakeXhr.script = []`.
  - **Действие и ожидание** (`pytest.raises`):
    - `play_note(0, 64, 0, "H4")`, `play_note(0, 64, 0, "C6")`, `play_note(0, 64, 0, "c4")` — `mc.errors.WrongValueError`, `code == "invalid_argument"`, `field == "note"`;
    - `play_note(0, 64, 0, "C4", instrument="piano")` — `WrongValueError`, `field == "instrument"`;
    - `play_note(0, 64, 0, 60)` — `mc.errors.WrongTypeError`, `code == "not_a_text"`, `field == "note"`.

    После всех вызовов `FakeXhr.sent == []`.
- **Готово, когда:** тест проходит.
- **Проверка:** `uv run pytest tests/test_pylib_client.py::test_play_note_refuses_a_wrong_note_or_instrument -v`
- **Коммит:** `Test that mc.play_note refuses a wrong note or instrument`

---

## Группа B. McConstructor: категория «Звук» и блок «нота»

### B1. Категория «Звук», блоки звука переезжают из «Мира»
- **Исполнитель:** sonnet
- **Зависит от:** A1; G3–G6 фазы 3 React
- **Файлы:**
  - категории: `static/js/constructor/categories.js`, `web/src/core/constructor/categories.ts`;
  - `git mv` в `blocks/sound/`: `static/js/constructor/blocks/world/{play-sound,sound}.js` → `static/js/constructor/blocks/sound/`, `web/src/core/constructor/blocks/world/{play-sound,sound}.ts` → `web/src/core/constructor/blocks/sound/`;
  - индексы: `static/js/constructor/blocks/index.js`, `web/src/core/constructor/blocks/index.ts`;
  - импорты `shadowSound`, если они есть в тестах (`grep -rn "world/sound" tests/js web/tests`).
- **Сделать:**
  1. Категория `{ id: "sound", order: 27, colour: "#cf63cf", name: { ru: "Звук", "pt-br": "Som" } }`.
  2. У двух блоков `category: "sound"` и `order` 20 (`mc_play_sound`) и 25 (`mc_sound`): выше встанет блок «нота» из B2. Пути импортов поправить. Типы `mc_play_sound`, `mc_sound`, поля, входы, генераторы и тексты не менять.
- **Готово, когда:**
  - все проверки зелёные;
  - `npm run test:update` и `cd web && npm run test:update` (если есть) не дают diff снапшотов: Python программ не меняется;
  - сохранённый проект с `mc_play_sound` открывается как раньше (существующие тесты проектов зелёные).
- **Проверка:** `npm test`; проверка `web/`
- **Коммит:** `Give the sound blocks their own category`

### B2. Списки нот и инструментов, блок «нота»
- **Исполнитель:** sonnet
- **Зависит от:** A1, B1
- **Файлы:**
  - списки (новые): `static/js/shared/notes.js`, `static/js/shared/instruments.js`, `web/src/core/shared/notes.ts`, `web/src/core/shared/instruments.ts`;
  - блоки (новые): `static/js/constructor/blocks/sound/{note,instrument,play-note}.js`, `web/src/core/constructor/blocks/sound/{note,instrument,play-note}.ts`;
  - индексы: `static/js/constructor/blocks/index.js`, `web/src/core/constructor/blocks/index.ts`;
  - ошибки: `static/js/constructor/errors.js`, `web/src/core/constructor/errors.ts`, тесты `tests/js/constructor/errors.test.js`, `web/tests/core/constructor/errors.test.ts`;
  - снапшоты, если изменятся.
- **Сделать:**
  1. **`shared/notes.js`:** `NOTES` — 25 нот `Note` из `world/sound.py` в том же порядке, снизу вверх (`"F#3"` … `"F#5"`), строками: `export const NOTES = Object.freeze(["F#3", "G3", ...])`. Подпись в списке — сама нота, одинаковая на всех языках.
  2. **`shared/instruments.js`:** `INSTRUMENTS` — 16 записей `{ id: "harp", name: { ru: "пианино", "pt-br": "piano" } }`. Формат строки `{ id: "..."` — тот же, что в `sounds.js` (его читают тест плагина B4 и тест B5). id — ровно варианты `Instrument`. Порядок «самое понятное первым»: пианино (`harp`), колокольчик (`bell`), флейта (`flute`), гитара (`guitar`), ксилофон (`xylophone`), бас (`bass`), барабан (`basedrum`), малый барабан (`snare`), тарелочки (`hat`), колокольчики (`chime`), вибрафон (`iron_xylophone`), коровий колокольчик (`cow_bell`), диджериду (`didgeridoo`), 8-бит (`bit`), банджо (`banjo`), электропианино (`pling`). Названия pt-br подобрать по смыслу.
  3. **Блоки:**
     - `mc_note`: выпадающий список `NOTE` из `NOTES`, `output: "String"`, генератор — `g.quote(...)`. Shadow-хелпер `shadowNote(note)`;
     - `mc_instrument`: выпадающий список `INSTRUMENT` из `INSTRUMENTS`, `output: "String"`, генератор — `g.quote(...)`. Shadow-хелпер `shadowInstrument(id)`;
     - `mc_play_note` (`python: ["play_note"]`, категория `sound`): входы `NOTE` и `INSTRUMENT` (`check: "String"`), `X`, `Y`, `Z`. Генератор `play_note(${x}, ${y}, ${z}, ${note}, instrument=${instrument})\n`, умолчания как у `play-sound.js` (`"C4"`, `"harp"`). Сообщение: ru «нота %1 на %2 в x %3 y %4 z %5», pt-br «nota %1 com %2 em x %3 y %4 z %5». toolbox: `shadowNote("C4")`, `shadowInstrument("harp")`, `X 0`, `Y 70`, `Z 0`. docs ru/pt-br: «Играет ноту, как нотный блок. Ноты — от F#3 (самая низкая) до F#5 (самая высокая), C4 — до первой октавы.» Пример: `play_note(0, 64, 0, "C4", instrument="harp")\nyield\n`.

     Порядок в категории: «нота» выше «звука», у новых блоков `order` 10 (`mc_play_note`), 15 (`mc_note`), 16 (`mc_instrument`).
  4. **`constructor/errors.js` (и `.ts`):** объяснение `unknown_note` **перед** `invalid_argument`, `when: (details) => details.code === "invalid_argument" && details.field === "note"`. Так бывает, если во вход «нота» вставили текст или переменную.
     - ru: «Такой ноты нет. Нота — буква и октава, от F#3 до F#5, например C4 или A#4.»;
     - pt-br — то же.
- **Готово, когда:**
  - контрактный тест и примеры блоков зелёные в обоих фронтах;
  - блок «нота» с текстом `"H4"` во входе `NOTE` показывает новое объяснение со стрелкой на вход (одна строка ожидания в `errors.test.*` на фронт);
  - все проверки зелёные.
- **Проверка:** `npm test`; проверка `web/`
- **Коммит:** `Add the note block to McConstructor`

### B3. Сценарий: блок «нота» доходит до сервера звуком нотного блока
- **Исполнитель:** haiku
- **Зависит от:** B2
- **Файлы:** `tests/js/constructor/run.test.js`, `web/tests/core/constructor/run.test.ts`
- **Сделать:** один сценарий в оба файла, рядом с тестом `mc_play_sound`, по его образцу.
  - **Имя:** `the note block plays a note block's sound`
  - **Подготовка:** программа из одного блока `mc_play_note`: `NOTE` — `shadowNote("C5")`, `INSTRUMENT` — `shadowInstrument("bell")`, `X 0`, `Y 64`, `Z 0`.
  - **Ожидание:** сервер получил `{ type: "world", name: "play_sound" }` с `sound: "block.note_block.bell"` и `pitch` ≈ `Math.SQRT2` (сравнение с точностью `1e-9`).
- **Готово, когда:** сценарий проходит в обоих фронтах.
- **Проверка:** `npm test`; `cd web && npm test`
- **Коммит:** `Test that the note block reaches the server as a note block sound`

### B4. Сценарий плагина: каждый инструмент списка — звук сервера
- **Исполнитель:** haiku
- **Зависит от:** B2
- **Файлы:** `plugin/mcide/src/test/java/dev/codingschool/mcide/actions/ActionsTest.java`
- **Сделать:** один тест рядом с `everySoundOfTheStudentsListIsKnown`, по его образцу.
  - **Имя:** `everyInstrumentOfTheStudentsListIsANoteBlockSound`
  - **Действие:** `idsIn("instruments.js")`, для каждого `PlaySoundAction.parse("block.note_block." + id)`.
  - **Ожидание:** список из 16 id, ни один `parse` не бросил исключение.
- **Готово, когда:** `cd plugin && ./gradlew build` зелёный.
- **Проверка:** `cd plugin && ./gradlew build`
- **Коммит:** `Test that every instrument of the note block is a server sound`

### B5. Сценарий: ноты и инструменты блоков — те же, что в `mc.world.sound`
- **Исполнитель:** haiku
- **Зависит от:** B2
- **Файлы:** `tests/test_pylib_client.py`
- **Сделать:** один тест в конец файла.
  - **Имя:** `test_the_notes_and_instruments_of_the_blocks_are_those_of_play_note`
  - **Подготовка:** фикстура `mc`; текст `static/js/shared/notes.js` и `static/js/shared/instruments.js` (путь от корня репозитория, как в других тестах, которые читают `static/`).
  - **Ожидание:**
    - `re.findall(r'"([A-G]#?\d)"', notes)` равен `list(typing.get_args(mc.world.sound.Note))` (порядок тот же);
    - `re.findall(r'\{ id: "([a-z_]+)"', instruments)` как множество равен `set(typing.get_args(mc.world.sound.Instrument))`.
- **Готово, когда:** тест проходит.
- **Проверка:** `uv run pytest tests/test_pylib_client.py::test_the_notes_and_instruments_of_the_blocks_are_those_of_play_note -v`
- **Коммит:** `Test that the notes and instruments of the blocks match mc.world.sound`

### B6. Проверка вручную в игре
- **Исполнитель:** opus (оркестратор)
- **Зависит от:** B2
- **Сделать:** перезапустить только API (плагин не менялся). Контейнер `mc` без согласия Максима не трогать.
  - `/blocks`:
    - категория «Звук» с блоками «нота» и «звук»;
    - мелодия C4, D4, E4, F4, G4 в «повторить» с «ждать 0.3»;
    - на слух проверить три инструмента (пианино, колокольчик, барабан) и крайние ноты F#3 и F#5;
    - старый проект с блоком «звук» открывается в новой категории.
  - `/ide`:
    - `mc.world.` и `mc.` показывают `play_note` и `play_sound`;
    - `note="` предлагает 25 нот, `instrument="` — инструменты;
    - `mc.play_note(0, 64, 0, "H4")` даёт понятную ошибку.
- **Готово, когда:** всё сработало; найденное — задания в группе «Исправления».

---

## Группа Z. Закрытие (оркестратор)
- Аудит групп A и B и итоговый: `docs/audits/sound-A.md`, `sound-B.md`, `sound-final.md`.
- Документы:
  - `docs/PLAN.md`: в фазе B — «✅ категория «Звук», `mc.world.sound.play_note`» с датой;
  - `plugin/README.md`, раздел `world.play_sound`: строка о том, что `mc.play_note` играет через него `block.note_block.<инструмент>`;
  - `CLAUDE.md` — только если аудитор найдёт устаревшую строку.
- Готовый файл → `docs/plans/done/`.
