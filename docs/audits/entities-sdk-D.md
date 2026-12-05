# Аудит: entities-sdk, группа D (c780b6f..7c3b547)

Итог: ❌ есть important (одна, мелкая: нет объяснения для `entity_stuck` в McConstructor)

## Прогон
- `uv run pytest` — 316 прошло, 0 упало, 0 пропущено (в том числе `test_error_codes.py` и новые строки `test_pylib_client.py`)
- `npm test` — 517 прошло, 0 упало, 0 пропущено
- `cd web && npm run typecheck` / `npm run lint` / `npm run format:check` — ок; `npm test` — 16 файлов, 520 прошло; `npm run build` — ок
- `cd web && npm run gen` — `git status` чистый: `web/src/api/openapi.json` и `schema.ts` совпадают с бэкендом
- `cd plugin && ./gradlew build` — BUILD SUCCESSFUL; 184 теста, 0 упало, 2 пропущено. `EntityActionsTest`: 8 из 8. Пропущены `ActionsTest.spawnParticleAnswersTheParticleInLocalCoordinates` и `playSoundIsHeardNearTheBlock` (MockBukkit `UnimplementedOperationException`). Это старая находка, она уже записана в `docs/bugs-found.md`.

## Механика
- Коммиты: e63050d (оркестратор уточнил D1: пакет в `pylib/mc`), ef3b68e (D1, Sonnet), 78764be (D2, Haiku), 43fd610 и 7c3b547 (статусы). У каждого задания свой коммит. Сообщения на английском, с `Co-Authored-By:` нужной модели.
- D1 меняет 18 файлов, и все они есть в «Файлах» задания. D2 меняет только `EntityActionsTest.java`. Коммиты статусов меняют только `docs/PLAN_entities_sdk_tasks.md`. Чужих изменений нет.
- Пункт 1 «на что обратить внимание». Пакет правился в `pylib/mc/errors.py` и `pylib/mc/_errors.py`, как велит примечание к заданию. `pylib/atlantic_school` не создавался.
- Пункт 2 «на что обратить внимание». Коды согласованы: `ErrorCode.java` (`NOT_YOUR_ENTITY`, `ENTITY_GONE`, `NO_PATH`, с javadoc), `PluginErrorCode` и `ClientErrorCode` (`entity_stuck`) в `app/schemas/errors.py`, `_CLIENT_ERROR_STATUS` (403 / 404 / 400, как в контракте). `STUDENT_ERRORS` содержит все 4 кода, `entity_stuck` тоже превращается в `NoPathError`. Классы в `errors.py` с правильными предками (`EntityGoneError(NotFoundError)`), `__all__` по алфавиту. Тексты в `mc-docs` есть на ru и pt-br в обоих фронтах, таблица кодов в `plugin/README.md` тоже. `test_error_codes.py` зелёный.
- Пункт 3 «на что обратить внимание» (public в `OwnedEntities`). Это приемлемо. Задание само кладёт тест в `plugin/mcide/src/test/java/dev/codingschool/mcide/actions/EntityActionsTest.java`, то есть в пакет `dev.codingschool.mcide.actions`, а `OwnedEntities` лежит в `...actions.world.entities`. Поэтому `find` и `OWNER` должны быть public. `mark` и `TARGET` снаружи пакета никто не использует, но и вреда от них нет: Classroom по правилам не обращается к классам McIde. Подробнее — находка 2.

## Смысл
- D1 сделан по всем 8 пунктам, кроме одной детали в п. 7 (находка 1). Проверено:
  - `Args`: поле `owner`, конструктор на 4 аргумента, старые конструкторы передают `null`, есть `owner()` и `optBoolean`;
  - `RequestHandler` передаёт `request.owner()`;
  - `OwnedEntities.find` следует контракту: порядок проверок `bad_request` → `entity_gone` (`null` или `!isValid()`) → `not_your_entity` (владельца нет или он другой), сообщения дословно из задания;
  - `SpawnEntityAction` ставит метку после спавна, импорты отсортированы (нит аудита C закрыт);
  - тесты D1 покрывают все 6 случаев из задания и ещё случай «спавн без владельца — метки нет».
- D2 сделан дословно по заданию. Тест проверяет поведение (код `NOT_YOUR_ENTITY` и то, что существо осталось `isValid()`). Он почти повторяет `findRefusesAnEntityOfSomeoneElse` из D1, но так и было задумано в плане.
- Инварианты не задеты. Главного потока IDE и вывода ученика правка не касается. Токены не хранятся. `skip`, `.only`, `@ts-ignore`, `type: ignore` и `any` нигде нет. Снапшоты не менялись.

## Находки
| # | Уровень | Задание | Где | Что не так | Как проверить | Предлагаемое задание для исправления |
|---|---|---|---|---|---|---|
| 1 | important | D1 | `static/js/constructor/errors.js:126`, `web/src/core/constructor/errors.ts` (запись `no_path`) | По п. 7 задания текст «Существо не может туда пройти…» нужен для `no_path` **и** `entity_stuck`. Сделана только запись `byCode("no_path")`. Ученик McConstructor с застрявшим существом получит `NoPathError` с `code="entity_stuck"` (`pylib/mc/_errors.py:69`) и увидит общий текст вместо объяснения. Тестов на эти коды в `errors.test.*` нет. | Через `node` вызвать `explainError({type:"NoPathError",code:"entity_stuck",message:"",field:null,name:null,line:null},"ru")` из `static/js/constructor/errors.js`. Ответ: «Программа остановилась с ошибкой (NoPathError).» Для `code:"no_path"` текст правильный. | sonnet. В записи `no_path` в `static/js/constructor/errors.js` и `web/src/core/constructor/errors.ts` заменить `when` на проверку обоих кодов (`(d) => d.code === "no_path" \|\| d.code === "entity_stuck"` или `byCode` с несколькими кодами). В `tests/js/constructor/errors.test.js` и `web/tests/core/constructor/errors.test.ts` добавить тест: `not_your_entity`, `entity_gone`, `no_path`, `entity_stuck` дают свои объяснения, а не `FALLBACK`. Можно сделать в E3 (там появляется `entity_stuck`), но лучше отдельным коммитом до F2. |
| 2 | nit | D1 | `plugin/mcide/src/main/java/dev/codingschool/mcide/actions/world/entities/OwnedEntities.java:22,25,31` | В задании поля и методы `static` без `public`. Сделаны `public`, потому что тест лежит в другом пакете (так велит путь в задании). Для `find` и `OWNER` это нужно, для `mark` и `TARGET` — нет: они нужны только `world.entities` (Spawn и будущие действия E). | Посмотреть файл: снаружи `actions.world.entities` используются только `find` и `OWNER` (поиск `OwnedEntities\.` по `plugin/`). | Не обязательно. Если хочется сузить: sonnet, `OwnedEntities.java`, у `mark` и `TARGET` убрать `public`. Можно сделать вместе с E1. |
| 3 | nit | D1 | `plugin/mcide/src/main/java/dev/codingschool/mcide/actions/Args.java:33`, `plugin/README.md` («Владелец существа») | Javadoc говорит, что `owner` равен `null` у запроса без владельца. Но `Request.parse` подставляет `API_OWNER = "api"` (`protocol/Request.java:69-70`), поэтому в боевом пути `owner()` всегда задан. Существо, созданное запросом самого API, получит владельца `"api"`, а не останется без владельца. Сейчас это безвредно, только поясняется неточно. Не проверено, есть ли у API собственные запросы `world.spawn_entity`. | Прочитать `Request.java:67-76` и `RequestHandler.java:85-88`. | haiku. Уточнить javadoc `Args(…, owner)`: в запросах от `RequestHandler` владелец всегда есть, у собственных запросов API это `"api"`, а `null` бывает только в тестах и у старых конструкторов. |

## Повторная проверка: D-fix (задание D3, f212a48..fc50d2b)

Итог: ✅ можно закрывать. Находки 1–3 закрыты.

Проверялся только коммит fc50d2b. Коммит 43bf57a (`web/src/core/ide/mc-docs.ts`, фаза 3 React) сделала параллельная сессия, он сюда не входит. e009d67 меняет только статус D3 в `docs/PLAN_entities_sdk_tasks.md`.

### Прогон (HEAD e009d67)
- `uv run pytest` — 316 прошло, 0 упало, 0 пропущено
- `npm test` — 518 прошло, 0 упало, 0 пропущено (на 1 больше, чем было: новый тест в `errors.test.js`)
- `node -e` с `explainError({type:"NoPathError",code:"entity_stuck",...},"ru")` из `static/js/constructor/errors.js` — «Существо не может туда пройти: пути нет, или оно не умеет ходить, или застряло. Выбери другое место.»
- `cd web && npm run typecheck` / `npm run lint` / `npm run format:check` — ок
- `cd web && npm test` — при полном прогоне 9 файлов, 482 прошло, и 7 ошибок `[vitest-pool-runner]: Timeout waiting for worker to respond`: машину нагружала параллельная сессия, и 7 файлов не запустились. Эти 7 файлов я прогнал отдельно: `tests/core/constructor/errors.test.ts` — 7 прошло, остальные 6 — 32 прошло. Всего 16 файлов, 521 тест, 0 упало. На правку это не влияет.
- `cd plugin && ./gradlew build` — BUILD SUCCESSFUL; 184 теста, 0 упало, 2 пропущено (те же, что раньше, уже есть в `docs/bugs-found.md`)

### Механика
- Один коммит, 7 файлов, все из «Файлов» D3. Сообщение совпадает с заданием, есть `Co-Authored-By: Claude Sonnet 5.5`.

### Находки 1–3
| # | Статус | Проверено |
|---|---|---|
| 1 | закрыта | `static/js/constructor/errors.js:126` и `web/src/core/constructor/errors.ts:133`: у записи `no_path` теперь `when: (details) => byCode("no_path")(details) \|\| byCode("entity_stuck")(details)`, копии записи нет. В обоих фронтах добавлен одинаковый тест: 4 кода дают не тот текст, что без кода; `entity_stuck` дает то же, что `no_path`; текст начинается с «Существо не может туда пройти». Тест проверяет поведение: без правки п. 1 `entity_stuck` получает запасной текст, и тест падает. |
| 2 | закрыта | `OwnedEntities.java:25,31`: `TARGET` и `mark` теперь package-private. Снаружи пакета их никто не вызывает: `grep "OwnedEntities\.(mark\|TARGET)"` по `plugin/` находит только `SpawnEntityAction.java:60` в том же пакете. Сборка зелёная. |
| 3 | закрыта | Javadoc `Args.java:33-34` и абзац «Владелец существа» в `plugin/README.md` теперь говорят, что `null` бывает только в тестах и у старых конструкторов, а собственные запросы API приходят с `"api"` (`Request.parse`). |

### Новые находки
| # | Уровень | Задание | Где | Что не так | Как проверить | Предлагаемое задание для исправления |
|---|---|---|---|---|---|---|
| 4 | nit | D3 | `tests/js/constructor/errors.test.js:37-45`, `web/tests/core/constructor/errors.test.ts:49-57` | По п. 2 задания каждый код должен давать «свою» запись. Тест проверяет только, что текст не запасной. Если `not_your_entity` и `entity_gone` случайно попадут в одну запись, тест этого не заметит. Сейчас записи у них разные (`errors.js:109,117`). | Прочитать тест. | Не обязательно. haiku, те же два файла: проверить, что тексты `not_your_entity`, `entity_gone` и `no_path` попарно различны. |
