# Аудит: react-phase3, группа final (f4c2326..2d115f1)

Итог: ✅ можно закрывать (после F1)

Аудировались только коммиты фазы 3 и их пути: `web/src/core/**`, `web/tests/core/**`, `web/package.json`, а также их пары в `static/js` и `tests/js`. Коммиты параллельной сессии (entities SDK, команды `mc`) проверены только там, где они меняли пары фазы 3. Группы D и E прошли аудит раньше (`docs/audits/react-phase3-D.md`, `-E.md`), здесь по ним только сквозные проверки. Группу G и F1 не аудировал.

## Прогон
Все проверки шли в чистом git worktree на 2d115f1 в scratchpad. `node_modules` — junction на основные, после проверки junction сняты, worktree удалён.
- `cd web && npm run typecheck` — прошло
- `cd web && npm run lint` — прошло, 0 замечаний
- `cd web && npm run format:check` — прошло
- `cd web && npm test -- --reporter=verbose` — 16 файлов, 521 прошли / 0 упало / 0 пропущено. Первый прогон шёл одновременно с `npm test` (корень) и `pytest`, и тогда упал 1 тест по таймауту плюс 7 ошибок запуска воркеров vitest; см. nit 1. Отдельный прогон зелёный.
- `cd web && npm run build` — прошло. В `dist/assets` только `index-*.js`: `web/src/core` пока никто не импортирует.
- Временная сборка (в worktree, без коммита: в `main.tsx` добавлен импорт `core/runner.ts` и `core/ide/lang-client.ts`, потом `git checkout`) дала отдельные `py-worker-*.js` и `lang-worker-*.js`. В обоих есть `pyodide.mjs`, `pyodide.asm` нет, Blockly нет. Проверка B2/B3 выполнена.
- `cd web && npm run gen` — `openapi.json` / `schema.ts` отличаются от закоммиченных только концами строк, содержательной разницы нет.
- `uv run pytest` — 316 прошли / 0 упало / 0 пропущено
- `npm test` (корень) — 518 прошли / 0 упало / 0 пропущено

## Механика
- Коммиты фазы 3: A1 e63cba1, A2 e296521, A3 2d6527d, A4 a939f41, B1 6a22901, B2 d0ad5ac, B3 519faa6, C1 cbbc512, C2 54deeff, C3 f809873, C4 a3e98de, C5 c175975, D1–D4 (аудит D), D5 49d8afb + 5267237, E1–E8 и E2a (аудит E), F0 3263961. Плюс коммиты статусов 4f374a6, a454baa, 488d649, 26050f7, 82729dc, 2d115f1. По коммиту на задание, сообщения на английском и совпадают с заданными, у всех есть `Co-Authored-By:`.
- Ни один коммит фазы 3 не трогал `static/`, `tests/js/`, корневой `package.json`, `pylib/`, `app/`. Эти пути в диапазоне меняла только параллельная сессия.
- Вне `web/src/core` и `web/tests` коммиты фазы меняли только:
  - `web/src/api/client.ts` (C3, по заданию);
  - `web/eslint.config.js` (C3, C4): для `tests/**` выключено `require-await` и включено `ignoreRestSiblings`. `src` не ослаблен, а «Общее» E п. 6 на это правило опирается;
  - `docs/bugs-found.md` (A, C4, C5);
  - `web/package.json` и lock (D3, E1).
  - У A–C в заданиях нет поля «Файлы». Единственное смещение — `worker/pyodide.ts` появился уже в B1 (nit 2).
- `web/package.json`: `"blockly": "13.5.0"`, `"jsdom": "^30.1.3"`, `"monaco-editor": "^0.58.0"` (о нём nit 3 аудита D).
- `any`, `@ts-ignore`, `@ts-expect-error`, `eslint-disable`, `.only`, `innerHTML`, `dangerouslySetInnerHTML` в `web/src/core` и `web/tests/core` не найдены. Найдено только слово «any» в строке сообщения Python в `diagnostics.test.ts:36`. `skip` бывает только условным: `ctx.skip` в `examples.test.ts` (нет python) и `describe.skipIf(SKIP)` в `run.test.ts`, оба по плану. В прогоне ни один не сработал.
- Обычный (не `import type`) импорт `blockly` или `monaco-editor` в `web/src` не найден.

## Полнота: пары из таблицы «Куда что переносится»
- `git ls-files static/js` — 83 файла. Без 11 файлов из списка «Не переносятся» остаются 72. `web/src/core` — 73 файла: те же 72 пути (с `.ts`) и новый `worker/pyodide.ts` (B2). **72 пары, ни одной лишней или пропущенной.** Отсюда 49 модулей `constructor/blocks/**` и `blocks/index`. Блока существ в `static/js/constructor` на 2d115f1 нет, переносить нечего.
- Сравнение без типов и комментариев по всем 72 парам: `ts.transpileModule` с `removeComments`, затем prettier, затем diff, как в аудитах D и E.
  - **54 пары совпадают полностью.** Среди них `mc-docs` (D5 + F0), `errors` (синхронизирован коммитами параллельной сессии 2162555 и 4a0f409), `project-session`, `lang-queue`, `project-files`, `materials`, `items`, `effects`, `particles`, `sounds`, `protocol`, `categories`, `define`, `generator-helpers`, `toolbox`, `jedi-hints` и все блоки.
  - 18 пар отличаются только заведомыми отступлениями:
    - группа D (`completion`, `diagnostics`, `hints`, `lang-client`, `mc-api`) и группа E (`program`, `project`, `registry`, `workspace`) — те же отличия, что описаны в аудитах D и E, новых нет;
    - группы A–C разобраны ниже.
- Какие старые файлы менялись после коммита переноса своей пары (`git log --diff-filter=A` нового файла → `git diff <он> HEAD -- <старый>`): только `ide/mc-docs.js` и `constructor/errors.js`. Обе пары на 2d115f1 совпадают. Из тестов после переноса менялись `completion.test.js` (89c80c7, 34c9d9d) и `errors.test.js` (4a0f409). Те же коммиты внесли те же правки в пары `web/tests/core`, проверки совпадают строка в строку. `programs.test.js.snapshot` после E7 не менялся.

### Группы A–C (раньше не аудировались)
Отличия после удаления типов:
- `config`: нет `MONACO_URL`, `BLOCKLY_VERSION`, `BLOCKLY_URL` (по A1). `PYODIDE_URL`, `MC_ZIP_URL`, `MC_API_URL`, `HINTS_ZIP_URL` совпадают.
- `shared/locale`: `LOCALES.includes(x)` вынесен в type guard `isLocale` (то же выражение), `${String(locale)}` в сообщении. Поведение то же.
- `shared/ui-text`: объект `ru` вынесен в константу `RU`, чтобы вывести тип `UiText`. Ключи и тексты те же. `applyPageTexts` не перенесён (по A3), его комментарии в шапке заменены одной строкой.
- `python-project`: `value` переименован в `project`/`version` (те же проверки в том же порядке). `FALLBACK_RULES.file_name_pattern`: `"\.py"` → `".py"`. В JS это одна и та же строка (`"\."` === `"."`), запись в `bugs-found.md` есть.
- `runner`: `new Worker(new URL("./worker/py-worker.ts", import.meta.url), { type: "module" })` вместо `WORKER_URL` (по C1). Состояние модуля то же.
- `auth`: совпадает, отличается только перенос строки.
- `worker/py-worker`, `worker/lang-worker`: загрузка через `loadPyodideFrom(PYODIDE_URL, options)`. Внутри `loadPyodide({ indexURL: url, ...options })` — те же аргументы, что в старом коде. В lang-worker `void init()` и `const message = error?.message ?? error` — то же самое.
- `shared/projects-api` (C3, переписан на `openapi-fetch`, сравнивал запуском). Старый и новый модуль вызывал из Node 24 с подменённым `fetch`: `list`, `get`, HTML-ответ 500, пустой ответ 502. URL, метод, отсутствие тела у GET, `ProjectsApiError(500|502, null, "HTTP <status>")` совпали. Разница одна: у нового GET в `init` есть `headers: {}`, у старого нет `headers`. На запрос это не влияет. `client.ts` отходит от шаблона задания в трёх местах: `baseUrl`-заглушка (Request вне браузера требует абсолютный URL), `Content-Type` с заглавной (его проверяет старый тест), тело через `request.text()`. Все три объяснены в комментариях, поведение то же.
- Комментарии `//` в 18 файлах A–C и E2a совпадают со старыми, кроме `config` и `ui-text` (убраны строки о непереносимых `BLOCKLY_*` и `applyPageTexts`).
- Тесты A–C: в `projects-api` (4 теста / 13 assert), `project-session` (13/44) и `python-project` (5/20) число тестов и `assert.*` то же, правки механические (`!`, `as`, типы подделок). Строки с `assert` в `project-session` отличаются только `!` и приведением `error as Error & { code?: string }`. В `ui-text` 3 теста против 4: не перенесён тест «every data-text and data-label of the pages has a text». Он читает `static/*.html`, а `data-text` — механизм `applyPageTexts` (A3). Старый тест по-прежнему идёт в корневом `npm test`.

### D5, E2a, F0
- D5 (49d8afb, 5267237): только `web/src/core/ide/mc-docs.ts`. На 2d115f1 `mc-docs` совпадает со старым полностью (вместе с правками параллельной сессии 89c80c7, 34c9d9d, 2162555 и F0).
- E2a (da4c8d0): `effects`, `particles`, `sounds` совпадают полностью, комментарии тоже. Аудит E сверял и значения через `deepEqual`.
- F0 (3263961): одна пара `ide/mc-docs.ts` (+22/−22, дошли тексты `Entity`/`Model`/`spawn_entity`). Других пар с расхождениями на 2d115f1 нет. `constructor/errors` синхронизировала сама параллельная сессия. Новых файлов в переносимых папках `static/js` после E нет. Задание выполнено: все 72 пары сходятся.

## Число тестов: 521 против 518
| Файл | старый `node --test` | новый vitest |
|---|---|---|
| constructor/contract | 354 | 354 |
| constructor/errors | 7 | 7 |
| constructor/examples | 59 | 59 |
| constructor/program-map | 5 | 5 |
| constructor/programs | 5 | 6 (+1: «the old snapshot file has exactly these programs», E7) |
| constructor/project | 5 | 5 |
| constructor/run | 28 | 28 |
| ide/completion | 14 | 14 |
| ide/diagnostics | 5 | 5 |
| ide/jedi | 10 | 10 |
| python-project | 5 | 5 |
| shared/project-session | 13 | 13 |
| shared/projects-api | 4 | 4 |
| shared/ui-text | 4 | 3 (−1: тест `data-text` страниц, A3) |
| **итого tests/js ↔ web/tests/core** | **518** | **518** |
| `StatusPage.test.tsx` (2) и `api-schema.test.ts` (1) — фазы 1–2, пары нет | — | 3 |
| **всего** | **518** | **521** |

Совпадение 518 = 518 по ядру случайное: +1 в programs и −1 в ui-text взаимно гасятся. Разница 521 − 518 = 3 — это тесты `web/`, у которых нет старой пары. Число `assert.*` по всем 14 парам и двум вспомогательным файлам совпадает. Исключения: programs 5 → 6 (+1 `deepEqual` нового теста) и ui-text 10 → 9 (−1 `assert.ok` не перенесённого теста).

## Статусы и что осталось
- В `docs/PLAN_react_phase3_tasks.md` у A1–A4, B1–B3, C1–C5, D1–D5, E1–E8, E2a, F0 стоит ✅, и у каждого есть свой коммит (D5 — два). У F1 и G1–G6 статуса нет. Знаков ⛔ и 📝 в файле нет.
- `docs/PLAN_react_migration.md`: фаза 3 — 🟡.
- До закрытия фазы остаётся F1:
  - проверить в браузере `runner` на `/next/` (временно подключить, без коммита): запуск, `print`, «Стоп» для `while True` и `mc.wait`. Сборка воркеров с `pyodide.mjs` с CDN уже подтверждена выше;
  - статусы в `PLAN_react_migration.md` и `PLAN.md`;
  - `CLAUDE.md`: в «Структуре» у `web/` нет `src/core`;
  - повторный `npm test` и `uv run pytest`.
- Учесть дальше (уже записано в `docs/bugs-found.md`, не новая находка): таймер автосохранения в `project-session.ts:79` (`{ set: setTimeout, clear: clearTimeout }`) в браузере даст `Illegal invocation`. F1 его не заметит (`runner` без проектов), он всплывёт, когда фаза 4 подключит проекты.

## Находки
| # | Уровень | Задание | Где | Что не так | Как проверить | Предлагаемое задание для исправления |
|---|---|---|---|---|---|---|
| 1 | nit | E5 | `web/tests/core/constructor/examples.test.ts` («the expected Python of every example is valid Python») | У vitest таймаут теста по умолчанию 5000 мс, у старого `node:test` таймаута нет. Тест запускает `python` на всех примерах: один он идёт 1,2 с, а под нагрузкой (параллельно корневой `npm test` и `pytest`) упал с `TestTimeoutError: Test timed out in 5000ms` (5206 мс). Проверки не ослаблены, но общая проверка может покраснеть случайно. | `cd web && npm test` одновременно с `npm test` в корне и `uv run pytest` | haiku, после фазы: в `web/tests/core/constructor/examples.test.ts` дать этому тесту `{ timeout: 30_000 }` (третий аргумент `test`). Тот же запас можно дать `describe` в `run.test.ts`, тоже со `spawnSync`. |
| 2 | nit | B1/B2 | коммит 6a22901 | `web/src/core/worker/pyodide.ts` (по плану — B2) создан уже в B1: `project-files.ts` нужен тип `Pyodide`. B2 (d0ad5ac) дописал в него `loadPyodideFrom`. Порядок разумный, но в отчёте B1 отступление не видно. | `git show --stat 6a22901` | Не требуется. |
