# Фаза 3 по заданиям: ядро без React → `web/src/core/`

Задания для исполнителя. Одно задание = один коммит. Выполнять строго по порядку номеров. Общий план — `docs/PLAN_react_migration.md`, фаза 3.

## Правила (читать перед каждым заданием)

1. **Перенос 1-в-1.** Логика, имена функций и экспортов, тексты, комментарии — как в старом файле. Меняются только типы: JSDoc → TypeScript. Ничего не улучшать и не «чинить».
2. **Старое не трогать.** `static/`, `tests/js/`, корневой `package.json`, `pylib/`, `app/` — только читать. Пишем только в `web/` (и `docs/bugs-found.md`).
3. **Нашёл баг в старом коде** — перенеси как есть, допиши строку в `docs/bugs-found.md` (создать, если нет): файл, что не так, как проверить.
4. **Не получается перенести 1-в-1** (тип не выражается, тест не проходит без смены логики, файл не похож на описание) — остановись, ничего не коммить, опиши проблему в ответе.
5. **Типы.** Без `any` и без `// @ts-ignore`. Где тип неизвестен — `unknown` и проверка. JSDoc `@typedef` → `export type` / `export interface` в том же модуле. Импорты — с расширением `.ts`, как в `web/src`: `import { X } from "./protocol.ts"`. Только типы — `import type`.
6. **Тесты.** Тест старого модуля из `tests/js/...` копируется в `web/tests/core/...` (тот же путь, `.test.ts`). Правки в тесте — только механические:
   - `import { test, describe } from "node:test"` → `from "vitest"`; `assert` из `node:assert/strict` оставить;
   - пути импортов → на новые файлы в `web/src/core/`;
   - `test(name, { skip: X }, fn)` → `test.skipIf(X)(name, fn)`;
   - корень репозитория: `import { ROOT } from "../paths.ts"` (файл `web/tests/paths.ts` создаёт задание 1);
   - тесту нужен `node:child_process` или `node:fs` → первая строка файла `// @vitest-environment node`.
   Проверки (`assert...`) не удалять и не ослаблять.
7. **Проверка перед коммитом** (всё зелёное, иначе не коммитить):
   ```sh
   cd web && npm run typecheck && npm run lint && npm run format:check && npm test && npm run build
   ```
   `format:check` упал → `npm run format`, проверить снова.
8. **Коммит.** Параллельно в репозитории работает другая сессия: `git add` только своих путей, никогда `git add -A` / `git add .`. Сообщение — на английском, в конце пустая строка и строка `Co-Authored-By:` с моделью исполнителя. Пример: `Port protocol and config to web/src/core`.
9. **Отчёт** после задания: что перенесено, номер коммита, записи в `bugs-found.md`, вопросы.

## Куда что переносится

| Старый файл (`static/js/`) | Новый файл (`web/src/core/`) |
|---|---|
| `protocol.js`, `config.js` | `protocol.ts`, `config.ts` |
| `shared/locale.js`, `ui-text.js`, `materials.js`, `items.js`, `effects.js`, `particles.js`, `sounds.js` | `shared/*.ts` |
| `shared/projects-api.js`, `project-session.js` | `shared/projects-api.ts`, `shared/project-session.ts` |
| `python-project.js`, `runner.js`, `auth.js` | `python-project.ts`, `runner.ts`, `auth.ts` |
| `worker/*.js` | `worker/*.ts` |
| `ide/*.js` | `ide/*.ts` |
| `constructor/...` | `constructor/...` |

**Не переносятся в фазе 3** (это интерфейс, фазы 4–6): `app-shell.js`, `console.js`, `editor.js`, `main.js`, `home.js`, `login.js`, `shared/locale-switcher.js`, `shared/project-panel.js`, `constructor/main.js`, `constructor/blockly-loader.js`, `constructor/error-marker.js`.

---

## Группа A. Основа

### A1. `protocol`, `config`, общие пути тестов ✅
- `protocol.js` → `core/protocol.ts`. Объекты сообщений (`ToWorker`, `FromWorker`, …) — `as const`; typedef-ы (`ErrorDetails` и др.) — экспортируемые типы. В `ErrorDetails` поле `code` — `ErrorCode | null` (`ErrorCode` из `web/src/api/types.ts`).
- `config.js` → `core/config.ts`: **только** `PYODIDE_URL`, `MC_ZIP_URL`, `MC_API_URL`, `HINTS_ZIP_URL`. `MONACO_URL`, `BLOCKLY_*` не переносить: Monaco и Blockly будут из npm.
- Создать `web/tests/paths.ts`: `export const ROOT = path.resolve(import.meta.dirname, "../..");` (корень репозитория).

### A2. `shared/locale` ✅
- `shared/locale.js` → `core/shared/locale.ts`. `Locale` — union из `LOCALES` (`(typeof LOCALES)[number]`).
- Своего теста нет: `locale` проверяет `ui-text.test.js`, он переезжает в A3.

### A3. `shared/ui-text` ✅
- `shared/ui-text.js` → `core/shared/ui-text.ts`, **без** `applyPageTexts` (работает с DOM и `data-text`; в React его заменит фаза 4). Записать это одной строкой в отчёт.
- Тексты — `Record<Locale, …>`: забытый язык должен давать ошибку компиляции.
- Тест: `tests/js/shared/ui-text.test.js` → `web/tests/core/shared/ui-text.test.ts`. Части про `applyPageTexts`, если есть, не переносить и назвать в отчёте.

### A4. `shared/materials`, `shared/items` ✅
- Перенести оба файла. `name: Record<Locale, string>`.
- Тестов своих нет (их проверяет контрактный тест конструктора, группа E).

---

## Группа B. Воркеры

Общее для B: в воркере `self` типизирован как `Window` (в `tsconfig` библиотека DOM). `self.postMessage(msg)` и `self.onmessage = (event: MessageEvent<...>) => …` работают и так; `lib` в `tsconfig` не менять.

### B1. `worker/lang-queue`, `worker/project-files` ✅
- Перенести оба файла. Python-код внутри строк не менять ни на символ.
- Тест на `pickLatest` лежит в `jedi.test.js` и переезжает в D3.

### B2. Тип Pyodide и `worker/py-worker` ✅
- Создать `core/worker/pyodide.ts`: интерфейс `Pyodide` **только** с теми методами и полями, которые вызывают `py-worker.js` и `lang-worker.js` (найти по `pyodide.`), и функция:
  ```ts
  export async function loadPyodideFrom(url: string): Promise<Pyodide> {
    const module = (await import(/* @vite-ignore */ `${url}pyodide.mjs`)) as { loadPyodide: (options?: object) => Promise<Pyodide> };
    return module.loadPyodide(/* те же аргументы, что в старом коде */);
  }
  ```
- `worker/py-worker.js` → `core/worker/py-worker.ts`, загрузка Pyodide через `loadPyodideFrom(PYODIDE_URL)`.
- Проверка, кроме общей: после `npm run build` в `web/dist/assets/` есть отдельный файл воркера, а в нём строка `pyodide.mjs` (Pyodide не попал в сборку, грузится с CDN).

### B3. `worker/lang-worker` ✅
- Перенести так же, как B2. Проверка сборки — та же.

---

## Группа C. Запуск, вход, проекты

### C1. `runner` ✅
- **Исполнитель:** sonnet
- `runner.js` → `core/runner.ts`. Единственное отличие: вместо `WORKER_URL` —
  `new Worker(new URL("./worker/py-worker.ts", import.meta.url), { type: "module" })`.
- Состояние модуля (переменные верхнего уровня) оставить как есть.

### C2. `auth` ✅
- **Исполнитель:** sonnet
- `auth.js` → `core/auth.ts` 1-в-1 на `fetch`. Типы тел ответа — из `web/src/api/schema.ts` (`components["schemas"][...]`, нужные имена найти в `schema.ts`), а не руками.
- Тип `Session` экспортировать.

### C3. `projects-api` на сгенерированном клиенте ✅
- **Исполнитель:** sonnet
- Создать `web/src/api/client.ts`:
  ```ts
  import createClient from "openapi-fetch";
  import type { paths } from "./schema.ts";
  export type FetchWithAuth = (url: string, init?: RequestInit) => Promise<Response>;
  export function createApiClient(fetchWithAuth: FetchWithAuth) {
    return createClient<paths>({
      fetch: async (request) =>
        fetchWithAuth(request.url, {
          method: request.method,
          headers: Object.fromEntries(request.headers),
          body: request.body ? await request.text() : undefined,
        }),
    });
  }
  ```
- `shared/projects-api.js` → `core/shared/projects-api.ts` с тем же внешним видом: `createProjectsApi(fetchWithAuth)` возвращает `{ list, get, create, update, remove }`, `ProjectsApiError(status, code, message)`. Внутри — вызовы `client.GET/POST/PATCH/DELETE` вместо `call(...)`. Разбор ошибок как в старом `call`:
  - исключение `fetch` → `ProjectsApiError(0, "network", сообщение)`;
  - ответ не `ok` → `ProjectsApiError(response.status, error?.data?.code ?? null, error?.error ?? "HTTP <status>")`.
- Тип `code`: `ErrorCode | "network" | null` (`ErrorCode` из `web/src/api/types.ts`). `ProjectLanguage`, `ProjectSummary`, `SavedProject` — из `schema.ts`.
- Тест `tests/js/shared/projects-api.test.js` перенести **без изменения проверок**: он и доказывает, что поведение то же.

### C4. `project-session` ✅
- **Исполнитель:** sonnet
- `shared/project-session.js` → `core/shared/project-session.ts`. Типы `ProjectAdapter`, `ProjectSession`, `SaveStatus` экспортировать.
- Тест `tests/js/shared/project-session.test.js` перенести.

### C5. `python-project` ✅
- **Исполнитель:** sonnet
- `python-project.js` → `core/python-project.ts`. Тип правил имён (`PythonRules`) — из `schema.ts`, если такой ответ там есть.
- Тест `tests/js/ide/python-project.test.js` → `web/tests/core/python-project.test.ts`.

---

## Группа D. Подсказки IDE

Задания строго по порядку: каждое следующее импортирует файлы предыдущего (D4 — типы Monaco из D3).

### D1. `ide/mc-api`, `ide/mc-docs` ✅
- **Исполнитель:** sonnet
- **Зависит от:** A1, A2
- **Файлы:** `web/src/core/ide/mc-api.ts`, `web/src/core/ide/mc-docs.ts`
- `ide/mc-api.js` → `core/ide/mc-api.ts`. Типы `McParam`, `McFunction`, `McAttribute`, `McClass`, `McModule`, `McApi` — вручную по typedef-ам старого файла (это формат `app/assets/mc_api.py`; поля сверить с dataclass-ами там). Список функций `mc` нигде не писать.
- `ide/mc-docs.js` → `core/ide/mc-docs.ts`, тексты — `Record<Locale, …>`.
- Тестов в этом задании нет: фикстура `mc-api-fixture.js` импортирует `completion.js` и переезжает в D2.
- **Коммит:** `Port ide/mc-api and ide/mc-docs to web/src/core`

### D2. `ide/completion` ✅
- **Исполнитель:** sonnet
- **Зависит от:** D1
- **Файлы:** `web/src/core/ide/completion.ts`, `web/tests/core/ide/mc-api-fixture.ts`
- `ide/completion.js` (большой, ~790 строк) → `core/ide/completion.ts`. Только типы.
- Тестовая фикстура: `tests/js/ide/mc-api-fixture.js` → `web/tests/core/ide/mc-api-fixture.ts` (`spawnSync("python", ["-I", path.join(ROOT, "app/assets/mc_api.py"), ...])`). Это не тест, `// @vitest-environment node` ставят тесты, которые её импортируют (D3).
- Тестов в этом задании нет: `completion.test.js` импортирует ещё `hints.js`, он переезжает в D3.
- **Коммит:** `Port ide/completion and the mc-api test fixture to web/src/core`

### D3. `ide/jedi-hints`, `ide/lang-client`, `ide/hints` (типы Monaco) ✅
- **Исполнитель:** sonnet
- **Зависит от:** D2, B3
- **Файлы:** `web/package.json`, `web/package-lock.json`, `web/src/core/ide/jedi-hints.ts`, `web/src/core/ide/lang-client.ts`, `web/src/core/ide/hints.ts`, `web/tests/core/ide/completion.test.ts`, `web/tests/core/ide/jedi.test.ts`
- Поставить пакет только ради типов: `cd web && npm install -D monaco-editor@0.58.0` (версия как в старом `MONACO_URL`). В коде — **только** `import type * as monaco from "monaco-editor"`; обычный импорт Monaco появится в фазе 5.
- Перенести `jedi-hints.js`, `lang-client.js`, `hints.js`. Объект `monaco` по-прежнему приходит параметром.
- `lang-client`: параметр `createWorker` по умолчанию —
  `() => new Worker(new URL("../worker/lang-worker.ts", import.meta.url), { type: "module" })`.
- `useMcApi` — не хук React, но ESLint (`react-hooks/rules-of-hooks`) считает его хуком: в тестах импортировать под алиасом, как в `web/tests/core/ide/mc-api-fixture.ts` (`useMcApi as registerMcApi`). Линтер не отключать.
- Тесты `completion.test.js` и `jedi.test.js` перенести (14 и 10 тестов). Подделке Monaco в тесте можно дать тип через `as unknown as typeof monaco`.
- **Коммит:** `Port jedi-hints, lang-client and hints to web/src/core with their tests`

### D4. `ide/diagnostics` ✅
- **Исполнитель:** sonnet
- **Зависит от:** D3
- **Файлы:** `web/src/core/ide/diagnostics.ts`, `web/tests/core/ide/diagnostics.test.ts`
- Перенести `ide/diagnostics.js` (`monaco` — тоже только `import type`).
- Тест `tests/js/ide/diagnostics.test.js` перенести (5 тестов).
- **Коммит:** `Port ide/diagnostics and its test to web/src/core`

### D5. Догнать `ide/mc-docs` до `45128c8` и `93a1f84` ✅
- **Исполнитель:** sonnet
- **Зависит от:** D1
- **Файлы:** `web/src/core/ide/mc-docs.ts`
- После переноса D1 коммит `45128c8` (`player.clear_inventory`) дописал тексты в `static/js/ide/mc-docs.js`. Перенести в `mc-docs.ts` все изменения старого файла после `de82784`: `git diff de82784 HEAD -- static/js/ide/mc-docs.js`. Тексты — символ в символ, на те же места.
- Если в рабочей копии есть незакоммиченные правки `static/js/ide/mc-docs.js` (другая сессия) — не трогать их, переносить только закоммиченное, упомянуть в отчёте.
- **Готово, когда:** у старого и нового файла после удаления типов (`ts.transpileModule` + prettier, как в аудите D) нет разницы.
- **Проверка:** `cd web && npm run typecheck && npm run lint && npm run format:check && npm test && npm run build`
- **Коммит:** `Sync web/src/core/ide/mc-docs with clear_inventory docs`
- **Дополнение (2026-12-05):** первый коммит `3c6712e` перенёс только `45128c8`. После него закоммичен `93a1f84` (`world.spawn_particle`, `UnknownParticleError`), и тест `every mc name, argument and class member has a text in every language` красный. Перенести `git diff 3c6712e HEAD -- static/js/ide/mc-docs.js` вторым коммитом `Sync web/src/core/ide/mc-docs with spawn_particle docs`. Сравнение из «Готово, когда» сделать обязательно, `npm test` — весь зелёный.

---

## Группа E. McConstructor

Максим дал «ок» на группу 2026-12-05. Задания по порядку: каждое следующее импортирует файлы предыдущих. E6 и E7 зависят только от E5, файлы у них не пересекаются.

Старые файлы — `static/js/constructor/` (без `main.js`, `blockly-loader.js`, `error-marker.js`: это интерфейс, фаза 6), тесты — `tests/js/constructor/`. Новые — `web/src/core/constructor/` и `web/tests/core/constructor/`, пути внутри те же.

**Числа (файлы, тесты) даны на коммите 5e6d58a.** Конструктор параллельно меняет другая сессия: на 2026-12-05 в рабочей копии лежат незакоммиченные блоки `player/clear-inventory.js`, `player/remove-item.js` и новый тест в `run.test.js`. Переносится то, что есть в `HEAD` на момент задания. Перед E3, E5–E8 выполнить `git log --oneline 5e6d58a..HEAD -- static/js/constructor tests/js/constructor`. Если вывод не пустой, считать ожидаемые числа по старым тестам на `HEAD`: `node --test tests/js/constructor/<файл>.test.js` (из корня), строки `ℹ tests` / `ℹ pass`. В отчёте назвать, какие числа получились. Если `git status --short -- static/js/constructor tests/js/constructor` показывает чужие незакоммиченные правки, `node --test` посчитает и их: тогда не угадывать, а остановиться и спросить оркестратора. Новые модули `blocks/player/*` и `blocks/world/*` идут в E3, остальные — в E4. Незакоммиченные чужие файлы не переносить и не трогать.

Общее для E (вдобавок к «Правилам» в начале файла):

1. **Blockly из npm, 13.5.0** (как в корневом `package.json`), ставит E1. Типы — из пакета, не `any`.
2. **В `web/src/core/constructor/` Blockly импортируется только как тип**: `import type * as BlocklyModule from "blockly"`, `import type { Order, pythonGenerator, PythonGenerator } from "blockly/python"`. Сам Blockly, как и раньше, приходит параметром (`BlocklyKit`, аргумент `Blockly`). Обычный `import * as Blockly from "blockly"` — только в `web/tests/core/constructor/harness.ts`. Так Blockly не попадает в сборку до фазы 6, а блоки остаются «данными без Blockly», как написано в `define.js`.
3. **Типы вместо `any` и `object` из JSDoc:**
   - блок в генераторе — `BlocklyModule.Block`, рабочая область — `BlocklyModule.Workspace`, генератор — `PythonGenerator`, `Order` — `typeof Order` (в `Helpers` и `BlocklyKit`), приоритет в параметрах — `number`;
   - JSON Blockly (`object` в typedef-ах: блоки примеров, `definition`, `toolbox`, состояние рабочей области) — `export type BlocklyJson = Record<string, unknown>` в `define.ts`;
   - `block.getFieldValue(...)` в Blockly возвращает `any`: писать `block.getFieldValue("ID") as string` (иначе ESLint `no-unsafe-*`).
4. **Закрытые поля Blockly** (проверено на `tsc` с blockly 13.5.0):
   - `definitions_` и `RESERVED_WORDS_` у генератора `protected`. В `program.ts` — локальный тип и приведение, логика та же:
     ```ts
     /** Fields of Blockly's generator that its typings keep protected. */
     interface GeneratorInternals {
       definitions_: Record<string, string>;
       RESERVED_WORDS_: string;
     }
     const internals = generator as unknown as GeneratorInternals;
     ```
   - `Names.safeName` в типах `private`, поэтому `class extends Blockly.Names { safeName() {} }` не компилируется (TS2415). В `unicodeNames` — подкласс без тела и метод на его прототипе, это тот же метод на том же месте:
     ```ts
     function unicodeNames(Blockly: typeof BlocklyModule): typeof BlocklyModule.Names {
       class UnicodeNames extends Blockly.Names {}
       (UnicodeNames.prototype as unknown as { safeName(name: string): string }).safeName = function (name) { /* тело как в старом safeName */ };
       return UnicodeNames;
     }
     ```
5. **`noUncheckedIndexedAccess`.** Где старый код считает, что значение есть (группы регулярки, `owners.at(-1)` после проверки длины, `forBlock[type]`, `nameDB_`), ставить `!`, как в `web/src/core/runner.ts`. Новых запасных значений (`?? ""`) и новых веток не добавлять. Если значение может отсутствовать, `!` даст ту же ошибку, что и старый код.
6. **ESLint** (`recommendedTypeChecked` для `src`):
   - `require-await`: `async`-функция без `await` в `src` — ошибка. Где старый `async` нужен только ради промиса, писать `new Promise((resolve) => { …старое тело…; resolve(значение); })`: тело выполняется сразу, а исключение в нём становится отклонённым промисом, как в `async`. Не `Promise.resolve(...)`: тогда исключение будет брошено синхронно. В `tests/**` правило выключено.
   - `restrict-template-expressions`: `unknown` в шаблонной строке — `${String(x)}`.
   - `rules-of-hooks`: функций `use*` в конструкторе нет; если появится имя на `use`, импортировать под алиасом, как `useMcApi as registerMcApi` в D3. Линтер не отключать.
7. **Тесты.** Механические правки из правила 6 «Правил» плюс:
   - `t.after(fn)` → `onTestFinished(fn)` из `vitest`;
   - `t.skip(msg); return;` внутри теста → параметр контекста: `test(name, (ctx) => { … ctx.skip(msg); … })` (`skip` бросает исключение, `return` не нужен);
   - `describe(name, { skip: X }, fn)` → `describe.skipIf(X)(name, fn)`;
   - корень репозитория — `import { ROOT } from "../../paths.ts"` вместо `HERE`/`fileURLToPath`;
   - **первая строка каждого теста, который импортирует `harness.ts`**: `// @vitest-environment node`. Старые тесты шли в Node без DOM, и Blockly в Node сам поднимает свой jsdom (`blockly/core-node.js`). `errors.test.ts` харнесс не импортирует, ему эта строка не нужна;
   - `any` из `JSON.parse` и `spawnSync` — через `as <Тип>`, тип описать в тесте по JSDoc старого;
   - имена тестов и `describe` — слово в слово (числа тестов в «Готово, когда» сверяются с `node --test` старых файлов);
   - комментарии и имена тестов, где написано `.js` (`blocks/index.js`, `registry.js`), не править: правило 1.
8. **Проверка каждого задания:** общая команда из правила 7 «Правил». Задания с тестами ещё запускают свои файлы с `--reporter=verbose`, чтобы сверить число тестов. Если прошло меньше или есть пропущенные, задание не готово.

### E1. Blockly 13.5.0 и jsdom 30 в `web/` ✅
- **Исполнитель:** sonnet
- **Зависит от:** —
- **Файлы:** `web/package.json`, `web/package-lock.json`
- **Сделать:**
  1. `blockly@13.5.0` требует peer `jsdom >=27.4.0 <31.0.0`, а в `web/` стоит `jsdom ^31.0.1`. Поэтому `npm install blockly@13.5.0` в `web/` падает с `ERESOLVE` (проверено). Опустить jsdom до линии 30: та же версия 30.1.3 лежит в корневом `package-lock.json`, и с ней идут старые тесты Blockly.
     ```sh
     cd web
     npm install -D "jsdom@^30.1.3"
     npm install blockly@13.5.0 --save-exact
     ```
     `--force` и `--legacy-peer-deps` не использовать, `.npmrc` не создавать.
  2. Убедиться, что в `web/package.json` стоит `"blockly": "13.5.0"` (в `dependencies`, без `^`) и `"jsdom": "^30.1.3"` (в `devDependencies`), а в `package-lock.json` нет ошибок peer.
  3. Если и с jsdom 30 `npm install` или старые тесты `web/` не проходят — остановиться и описать (решение Максима).
- **Готово, когда:** обе команды прошли без ошибок и предупреждений `ERESOLVE`. `node -p "require('./node_modules/blockly/package.json').version"` в `web/` печатает `13.5.0`. Все проверки `web/` зелёные, число тестов то же, что до задания (57).
- **Проверка:** общая (правило 7 «Правил»).
- **Коммит:** `Add blockly 13.5.0 to web and pin jsdom to 30 for its peer range`

### E2. База конструктора: `categories`, `define`, `generator-helpers`, `program` ✅
- **Исполнитель:** sonnet
- **Зависит от:** E1
- **Файлы:** `web/src/core/constructor/categories.ts`, `web/src/core/constructor/define.ts`, `web/src/core/constructor/generator-helpers.ts`, `web/src/core/constructor/program.ts`
- **Сделать:**
  1. `categories.js` → `categories.ts`. `Category` — экспортируемый интерфейс, `name: Record<Locale, string>`; `CATEGORIES: readonly Category[]`. Других мест, где описаны категории, не заводить.
  2. `define.js` → `define.ts`. Typedef-ы `BlockDocs`, `BlockExample`, `BlockDescriptor` — экспортируемые интерфейсы с теми же полями и комментариями. Плюс `export type BlocklyJson = Record<string, unknown>` («Общее» п. 3). Типы полей:
     - `definition?: BlocklyJson | ((context: { locale: Locale }) => BlocklyJson)`;
     - `generator?: (block: BlocklyModule.Block, g: Helpers) => string | [string, number]`;
     - `toolbox?: BlocklyJson | BlocklyJson[] | ((locale: Locale) => BlocklyJson | BlocklyJson[])`;
     - `messages?: Record<Locale, Record<string, string>>`, `docs: Record<Locale, BlockDocs>`;
     - `BlockExample`: `blocks?: BlocklyJson[]`, `workspace?: BlocklyJson`, `python: string`.

     `defineBlock(descriptor: BlockDescriptor): Readonly<BlockDescriptor>`. `shadowNumber`, `shadowText`, `shadowMaterial` и `plug` возвращают `BlocklyJson`. Из `blockly` — только `import type`.
  3. `generator-helpers.js` → `generator-helpers.ts`. `Helpers` — экспортируемый интерфейс; `Order: typeof Order`, `builtin: () => string | [string, number]`. `createHelpers(generator: PythonGenerator, Order: typeof Order): Readonly<Omit<Helpers, "builtin">>`.
  4. `program.js` → `program.ts`. `Program` — экспортируемый интерфейс. `configureGenerator(Blockly: typeof BlocklyModule, generator: PythonGenerator, reservedNames: string[])`, `generateProgram(workspace: BlocklyModule.Workspace, generator: PythonGenerator, entryTypes: ReadonlySet<string>): Program`. `definitions_` и `RESERVED_WORDS_` — через `GeneratorInternals`, `unicodeNames` — через прототип («Общее» п. 4). `generator.nameDB_!` и `owners.at(-1)!` — п. 5.
- **Готово, когда:** четыре файла есть, `blockly` в них импортируется только как `import type`, нет `any` и `@ts-ignore`, логика совпадает со старыми файлами строка в строку (кроме типов и приведений из «Общего»). Общая проверка зелёная. Тестов в задании нет: генерацию проверяют тесты из E5 и E7.
- **Проверка:** общая.
- **Коммит:** `Port constructor categories, define, generator-helpers and program to web/src/core`

### E2a. `shared/effects`, `shared/particles`, `shared/sounds` ✅
- **Исполнитель:** sonnet
- **Зависит от:** A4
- **Файлы:** `web/src/core/shared/effects.ts`, `web/src/core/shared/particles.ts`, `web/src/core/shared/sounds.ts`
- **Сделать:** справочники для выпадающих списков, их добавили после планирования (`c3f8684`, `ce51fe7`); блоки E3 `player/effect`, `world/particle`, `world/sound` их импортируют. Перенести три файла из `static/js/shared/` так же, как A4 (`materials`, `items`): typedef → `export interface`, `name: Record<Locale, string>`, `Object.freeze` и порядок записей — как в старом, id и тексты — символ в символ, комментарии — те же.
- **Готово, когда:** три файла есть, экспорты и их значения совпадают со старыми. Общая проверка зелёная.
- **Проверка:** общая.
- **Коммит:** `Port shared/effects, shared/particles and shared/sounds to web/src/core`

### E3. Блоки, часть 1: `events`, `player`, `world` ✅
- **Исполнитель:** sonnet
- **Зависит от:** E2, E2a
- **Файлы:** все модули из `static/js/constructor/blocks/events/`, `player/`, `world/` в `HEAD`, тем же путём в `web/src/core/constructor/blocks/` с `.ts`. На 5e6d58a их 19:
  `events/when-run.ts`, `events/wait.ts`, `events/wait-until.ts`,
  `player/teleport.ts`, `player/where-am-i.ts`, `player/set-time.ts`, `player/time-of-day.ts`, `player/reset-time.ts`, `player/set-weather.ts`, `player/reset-weather.ts`, `player/give.ts`,
  `world/place.ts`, `world/fill.ts`, `world/get-block.ts`, `world/drop-item.ts`, `world/material.ts`, `world/material-id.ts`, `world/item.ts`, `world/item-id.ts`
- **Сделать:**
  - В `static/js/constructor/blocks/` на 5e6d58a 26 файлов: 25 модулей блоков и `index.js`, около 1450 строк. Перенос разбит на два коммита: здесь 19 модулей (около 920 строк), в E4 — остальные 6 и `index.ts`. Граница выбрана по импортам: `player/give` и `world/drop-item` импортируют `shadowItem` из `world/item`, `player/set-time` — `shadowTimeOfDay` из `player/time-of-day`. Все эти зависимости остаются внутри E3.
  - Каждый `blocks/<категория>/<блок>.js` → `.ts` по тому же пути. Тексты, примеры (`examples[].python`, вплоть до символа), порядок полей, комментарии — без изменений. Импорты: `../../define.ts`, `../../../shared/materials.ts`, `../../../shared/items.ts`, `../world/item.ts`, `./time-of-day.ts`.
  - Аргументы `(block, g)` типизируются сами из `BlockDescriptor`, аннотации не нужны. `block.getFieldValue(...)` — `as string` («Общее» п. 3). Таблицы по языкам (`WEATHERS`, `TIMES` и т. п.) — `Record<Locale, …>` или `as const`, чтобы `name[locale]` давал `string`.
  - Экспорты помимо `default` (`shadowItem`, `shadowTimeOfDay` и др.) — те же, с типами.
  - `blocks/index.ts` в этом задании **не** создавать (E4): пока модули никто не импортирует, их проверяют только `typecheck` и `lint`.
- Параметры функций `shadow*` (`id`, `effect`, `particle`, `sound`, `time` и т. п.) получают типы (`string` и т. п.), тело то же. Импорты справочников — `../../../shared/effects.ts`, `particles.ts`, `sounds.ts` (E2a).
- **Готово, когда:** на каждый старый модуль этих трёх папок есть `.ts` (на 5e6d58a — 19, на 4e7d197 — 31: в `player/` добавились `add-effect`, `add-xp`, `clear-effects`, `clear-inventory`, `effect`, `item-count`, `remove-item`, `xp-level`, в `world/` — `particle`, `play-sound`, `sound`, `spawn-particle`; список выше — неполный, переносить по `git ls-files`), в каждом `export default defineBlock({...})` или массив таких, как в старом. Общая проверка зелёная.
- **Проверка:** общая.
- **Коммит:** `Port constructor blocks: events, player and world`

### E4. Блоки, часть 2: `other`, `logic`, `loops`, `math`, `variables` и `blocks/index.ts` ✅
- **Исполнитель:** sonnet
- **Зависит от:** E3
- **Файлы** (в `web/src/core/constructor/blocks/`; на 5e6d58a — 7; новые модули других папок, если появятся в `HEAD`, — тоже сюда): `other/message.ts`, `logic/builtins.ts`, `loops/builtins.ts`, `math/builtins.ts`, `math/int-divide.ts`, `variables/builtins.ts`, `index.ts`
- **Сделать:**
  - Перенести шесть модулей так же, как в E3. `*/builtins.ts` экспортируют `default` массив `defineBlock(...)`, как старые. Вспомогательные функции примеров (`say`, `compare`, `show` и т. п.) — с типами параметров (`BlocklyJson`, `string`, `number`), тело то же.
  - `blocks/index.js` → `blocks/index.ts`: те же строки `export` (на 5e6d58a их 25) `export { default as <имя> } from "./<категория>/<блок>.ts";`, в том же порядке и с теми же пустыми строками и комментарием сверху.
- **Готово, когда:** файлы есть. Строки `export` в `index.ts` совпадают со старым `index.js` в `HEAD` с точностью до `.js` → `.ts`. Каждый модуль `web/src/core/constructor/blocks/**` (кроме `index.ts`) упомянут в `index.ts`, и их столько же, сколько в старой папке. Общая проверка зелёная.
- **Проверка:** общая, плюс сравнить списки: `git ls-files static/js/constructor/blocks` и `find web/src/core/constructor/blocks -name "*.ts" | sort` (из корня; `git ls-files`, чтобы не считать чужие незакоммиченные файлы) — те же пути с точностью до расширения.
- **Коммит:** `Port the remaining constructor blocks and blocks/index`

### E5. `registry`, `toolbox`, тестовая обвязка и тесты реестра ✅
- **Исполнитель:** sonnet
- **Зависит от:** E4
- **Файлы:** `web/src/core/constructor/registry.ts`, `web/src/core/constructor/toolbox.ts`, `web/tests/core/constructor/harness.ts`, `web/tests/core/constructor/contract.test.ts`, `web/tests/core/constructor/examples.test.ts`, `web/tests/core/constructor/program-map.test.ts`
- **Сделать:**
  1. `registry.js` → `registry.ts`:
     ```ts
     export interface BlocklyKit {
       Blockly: typeof BlocklyModule;
       generator: PythonGenerator;
       Order: typeof Order;
     }
     ```
     `BLOCKS: readonly Readonly<BlockDescriptor>[]`, `BLOCK_BY_TYPE: ReadonlyMap<string, Readonly<BlockDescriptor>>`, `ENTRY_TYPES: ReadonlySet<string>`. В `installBlocks`: `builtin` (`generator.forBlock[block.type]`) может быть `undefined` только у блока без генератора Blockly. Его `g.builtin()` не вызывает, поэтому `builtin!.call(...)` (п. 5). Если сужение `block.generator` теряется внутри замыкания, сохранить его в `const` перед замыканием. Других изменений нет.
  2. `toolbox.js` → `toolbox.ts`. Возвращаемый тип описать экспортируемыми типами в этом же файле (например, `Toolbox` с `kind: "categoryToolbox"` и `contents`), не `object`.
  3. `tests/js/constructor/harness.js` → `web/tests/core/constructor/harness.ts`. Здесь, и только здесь, настоящий импорт: `import * as Blockly from "blockly"`, `import { Order, pythonGenerator } from "blockly/python"`, `import * as ruMessages from "blockly/msg/ru"`. Строку `setLocale` записать так (проверено на `tsc`: в типах `blockly/msg/ru` нет `default`, а поле `default` модуля мешает передать его как есть):
     ```ts
     const messages = ruMessages as unknown as { default?: Record<string, string> };
     Blockly.setLocale(messages.default ?? (ruMessages as unknown as Record<string, string>));
     ```
     Типы параметров: `BlocklyJson`, `BlockExample`, `Program`. `typesIn(json: unknown)` сужает `node` через `typeof`/`Array.isArray`, как старый.
  4. Тесты перенести (`// @vitest-environment node` в каждом, «Общее» п. 7):
     - `contract.test.js` → `contract.test.ts`, **267 тестов** на 5e6d58a (37 блоков × 7 + 8). Помимо механических правок, ещё три:
       - `ROOT` из `../../paths.ts`. `BLOCKS_DIR = path.join(ROOT, "web/src/core/constructor/blocks")`. Тест «every block module is listed in blocks/index.js» читает `index.ts`, берёт файлы `.ts`, кроме `index.ts`, и ищет в индексе `"./<файл>"` (с `.ts`). Имя теста не менять;
       - тест «the tests use the Blockly version the page loads». В `web/src/core/config.ts` нет `BLOCKLY_VERSION`: Blockly берётся из npm (A1). Поэтому проверить, что `devDependencies.blockly` корневого `package.json` (это версия старой страницы, равная её `BLOCKLY_VERSION`), `dependencies.blockly` из `web/package.json` и `version` из `web/node_modules/blockly/package.json` равны между собой: два `assert.equal`. Имя теста то же;
       - `[["materials", MATERIALS], ["items", ITEMS]]` → с `as const`. Результаты `exec(...)[1]` и `.match(...)` в тесте про `FORBIDDEN_ITEMS` — через `!`.
     - `examples.test.js` → `examples.test.ts`, **45 тестов** на 5e6d58a (44 примера + проверка, что Python примеров валиден). `t.skip(...)` → `ctx.skip(...)`.
     - `program-map.test.js` → `program-map.test.ts`, **5 тестов**.
- **Готово, когда:** общая проверка зелёная; `cd web && npm test -- tests/core/constructor --reporter=verbose`: contract 354, examples 59, program-map 5 (пересчитано на 368b89c `node --test`; если старые тесты с тех пор менялись — числа на `HEAD`), все прошли, **0 пропущенных** (на машине есть `python`, тест «the expected Python of every example is valid Python» выполнился). В `src/core/constructor/` Blockly по-прежнему только `import type` (`grep -rn "from \"blockly" web/src/core/constructor` — только строки `import type`).
- **Проверка:** общая + `cd web && npm test -- tests/core/constructor --reporter=verbose`
- **Коммит:** `Port the constructor registry, toolbox and test harness with the contract, example and line-map tests`

### E6. `errors`, `project`, `workspace` и их тесты ✅
- **Исполнитель:** sonnet
- **Зависит от:** E5
- **Файлы:** `web/src/core/constructor/errors.ts`, `web/src/core/constructor/project.ts`, `web/src/core/constructor/workspace.ts`, `web/tests/core/constructor/errors.test.ts`, `web/tests/core/constructor/project.test.ts`
- **Сделать:**
  1. `errors.js` → `errors.ts` **как есть**: `EXPLANATIONS` остаётся списком `{ id, when, text }`, порядок и тексты те же. `Record<ErrorCode, …>` из общего плана — изменение логики. Максим решил делать его отдельно, после фазы 3. `byCode = (code: ErrorCode) => (details: ErrorDetails) => …`, `byType = (type: string) => …`. Все коды из старого файла (`not_a_number`, `signed_out`, `unavailable` и др.) есть в `ErrorCode` (`web/src/api/types.ts`), опечатку покажет `tsc`. `Explanation` — экспортируемый интерфейс, `text: Record<Locale, string>`; `FALLBACK: Readonly<Record<Locale, string>>`. `ErrorDetails` из `../protocol.ts`, `fillIn` из `../shared/ui-text.ts`, `Program` из `./program.ts`.
  2. `project.js` → `project.ts`. `Project` и `ProjectStore` — экспортируемые интерфейсы (`format: typeof PROJECT_FORMAT`, `workspace: BlocklyJson`); `PROJECT_FORMAT` — `"mcconstructor" as const` или с явным литеральным типом.
     - `readProject(value: unknown)`: после проверки `typeof value === "object"` сузить через `const project = value as { format?: unknown; version?: unknown; workspace?: unknown }`, проверки те же и в том же порядке. В сообщении — `${String(project.version)}`.
     - `createDraftStore`: `async load()` и `async save()` без `await` → `new Promise(...)` («Общее» п. 6). Тело выполняется сразу, `ProjectError` из `readProject` в `save` по-прежнему становится отклонённым промисом.
     - `storage` по умолчанию — `globalThis.sessionStorage`, тип `Pick<Storage, "getItem" | "setItem" | "removeItem">`.
  3. `workspace.js` → `workspace.ts`: **только** `STARTER` и `replaceWorkspace(Blockly: typeof BlocklyModule, workspace: BlocklyModule.Workspace, state: BlocklyJson)`. `createWorkspace` (inject, media с CDN, `ResizeObserver`) и импорт `BLOCKLY_URL` не переносить: это фаза 6. Шапку файла оставить, одной строкой отметить, что `createWorkspace` переедет в фазе 6.
  4. Тесты:
     - `errors.test.js` → `errors.test.ts`, **6 тестов**, без `// @vitest-environment node` (харнесс не импортирует). `details(fields: Partial<ErrorDetails>): ErrorDetails`.
     - `project.test.js` → `project.test.ts`, **5 тестов**, с `// @vitest-environment node`. `memoryStorage()` возвращает `Pick<Storage, "getItem" | "setItem" | "removeItem">` (в `setItem` вернуть `void`: `{ items.set(key, String(value)); }`, `removeItem` так же).
  5. В отчёте назвать, что из `workspace.js` не перенесено.
- **Готово, когда:** общая проверка зелёная; `cd web && npm test -- tests/core/constructor/errors.test.ts tests/core/constructor/project.test.ts --reporter=verbose`: 6 + 5 прошли (или числа старых тестов на `HEAD`), 0 пропущенных.
- **Проверка:** общая + команда выше.
- **Коммит:** `Port constructor errors, project and replaceWorkspace with their tests`

### E7. Снапшоты программ: сравнение со старым файлом ✅
- **Исполнитель:** sonnet
- **Зависит от:** E5
- **Файлы:** `web/tests/core/constructor/old-snapshots.ts`, `web/tests/core/constructor/programs.test.ts`
- **Сделать:** формат снапшотов `node:test` Vitest не читает, поэтому сравнивать со **старым файлом** `tests/js/constructor/programs.test.js.snapshot`. Новых снапшотов не создавать, `--update` / `test:update` не запускать.
  1. `old-snapshots.ts` (не тест, без `.test`): `export function readOldSnapshots(file: string): Map<string, string>`.
     - Прочитать файл (`utf-8`), `\r\n` → `\n` (на Windows git может отдать CRLF).
     - Достать пары регуляркой ``/^exports\[`(.+?)`\] = `([\s\S]*?)`;$/gm``.
     - Снять экранирование в тексте (и в имени), в таком порядке: `\\` → `\`, `` \` `` → `` ` ``, `\${` → `${`. Сейчас в файле этих последовательностей нет, но формат их допускает.
     - Вернуть `Map<имя, текст>`. Путь к файлу — `path.join(ROOT, "tests/js/constructor/programs.test.js.snapshot")`, его передаёт тест.
  2. `programs.test.js` → `programs.test.ts` (`// @vitest-environment node`). Программы, константы, имена тестов — слово в слово. Вместо `t.assert.snapshot(code, AS_TEXT)` — `assert.equal("\n" + code + "\n", OLD.get("<имя теста> 1"))`, `AS_TEXT` убрать. Обёртка сверена с файлом: каждая запись начинается и кончается переводом строки, пустая программа — ровно `"\n\n"`. Если записи нет (`undefined`), тест падает, а не проходит.
  3. Дописать шестой тест `"the old snapshot file has exactly these programs"`: `assert.deepEqual([...OLD.keys()].sort(), [...].sort())` со списком пяти имён из файла:
     `a checkerboard floor 1`, `a random pillar, halved 1`, `a tower next to the player 1`, `an empty program 1`, `two scripts, each a function, run side by side; blocks lying apart are left out 1`.
  4. Расхождение текста — ошибка переноса (генератора, блоков или харнесса), а не повод подправить ожидание. Остановиться, ничего не коммитить, показать diff в отчёте.
- **Готово, когда:** `cd web && npm test -- tests/core/constructor/programs.test.ts --reporter=verbose`: 6 тестов, все прошли. Старый `.snapshot` не изменён (`git status` чистый по `tests/js`). Общая проверка зелёная.
- **Проверка:** общая + команда выше.
- **Коммит:** `Compare constructor programs with the old node:test snapshots`

### E8. `run.test`: блоки → Python → настоящий `pylib/mc` ✅
- **Исполнитель:** sonnet
- **Зависит от:** E6
- **Файлы:** `web/tests/core/constructor/run.test.ts`, `web/tests/core/constructor/run_program.py`
- **Сделать:**
  1. `tests/js/constructor/run_program.py` → `web/tests/core/constructor/run_program.py` **без изменений** (копия байт в байт: путь до `pylib` он получает аргументом `sys.argv[1]`).
  2. `run.test.js` → `run.test.ts` (`// @vitest-environment node`):
     - `PYLIB = path.join(ROOT, "pylib")`, `RUNNER = path.join(import.meta.dirname, "run_program.py")`, `HERE` и `fileURLToPath` убрать;
     - `SKIP` вычисляется так же (строка или `false`), три `describe(name, { skip: SKIP }, fn)` → `describe.skipIf(SKIP)(name, fn)`;
     - результат `runPython` — тип `RunResult` по JSDoc старого (`requests: { type: string; name: string; args: Record<string, unknown> }[]`, `output: string`, `error: ErrorDetails | null`, `stopped: boolean`, `slept: number[]`), `JSON.parse(run.stdout) as RunResult`;
     - `BLOCK_BY_TYPE.get(block?.type)` → `block ? BLOCK_BY_TYPE.get(block.type) : undefined` (тот же результат, `get` не принимает `undefined`); `requests[1].args.block` и похожие — через `!`;
     - 22 теста в трёх `describe` на 5e6d58a, на 368b89c — 28 (`node --test`); имена и проверки — слово в слово.
  3. Тесты должны **выполниться**, а не пропуститься: на этой машине есть Python 3.12+. Если они пропущены, задание не готово: разобраться, почему `SKIP` истинно.
- **Готово, когда:** `cd web && npm test -- tests/core/constructor/run.test.ts --reporter=verbose`: 22 прошли (или число старого `run.test.js` на `HEAD`), 0 пропущенных. `git diff --no-index tests/js/constructor/run_program.py web/tests/core/constructor/run_program.py` пустой. Общая проверка зелёная.
- **Проверка:** общая + две команды выше (из корня репозитория для `git diff`).
- **Коммит:** `Port the constructor end-to-end run test with the real mc module`

---

## Группа F. Закрытие фазы (делает основная модель)

### F0. Сверка перенесённого со `static/js/` (решение Максима 2026-12-05) ✅
- **Исполнитель:** sonnet
- **Зависит от:** E8
- **Файлы:** файлы `web/src/core/**` и `web/tests/core/**`, чьи старые файлы менялись после переноса (список — в отчёт); при необходимости `docs/bugs-found.md`
- Пока шла фаза 3, другая сессия меняла старый фронт (`clear_inventory`, `spawn_particle`, `play_sound`, `get_inventory`, `get_xp`/`add_xp`, `effect`…). Для каждой пары «старый файл → новый файл» из таблицы «Куда что переносится» найти коммит переноса (`git log --format=%h -1 -- <новый файл>`, первый коммит переноса — `git log --diff-filter=A`) и `git diff <коммит переноса> HEAD -- <старый файл>`. Каждое изменение перенести так же, как переносили файл (1-в-1, только типы). Тесты из `tests/js/` — так же, в их пары в `web/tests/core/`.
- Пары без изменений не трогать.
- **Новые файлы** в старых папках, которые фаза 3 переносит (`constructor/blocks/**`, справочники `shared/*.js` вроде `effects`, `constructor/*.js` из таблицы, `ide/*.js`), и новые тесты к ним в `tests/js/` — перенести так же, как переносили соседей (образцы: E2a, E3). Их пути — в «Файлы» этого задания. Новые файлы вне таблицы и из списка «Не переносятся в фазе 3» — не переносить, перечислить в отчёте.
- Ожидается (решение Максима 2026-12-05): параллельная сессия меняет `world.spawn_entity` — он вернёт id существа, а в McConstructor появится блок «создать существо» с необязательной переменной для id. Это новый блок (возможно, справочник существ в `shared/` и правки общего кода конструктора: `program`, `generator-helpers`, `variables`). Всё это входит в F0, если оно уже есть в `static/js`. **Уточнение (2026-12-05):** Максим подтвердил, что рефакторинг `mc` закончен, F0 начинать. Блока существ в `static/js/constructor` на старте F0 нет — это не блокер: переносится то, что есть в `HEAD`.
- **Готово, когда:** для каждой пары сравнение без типов и комментариев (`ts.transpileModule` с `removeComments` + prettier, как в аудите D) не даёт разницы, кроме заведомых отступлений, записанных в задании переноса; число тестов в каждом перенесённом тесте = числу в старом.
- **Проверка:** `cd web && npm run typecheck && npm run lint && npm run format:check && npm test && npm run build`; `npm test` (корень)
- **Коммит:** `Sync web/src/core with changes to static/js made during phase 3` (если пар много — по коммиту на область: `ide`, `shared`, `constructor`)
- После F0 — итоговый аудит фазы (`auditor`, `final`), он же аудирует D5 и F0.

### F1. Проверка вручную и документы ✅
- Временно, без коммита, подключить `runner` к странице `/next/` и проверить в браузере: Python запускается, `print` доходит, «Стоп» прерывает `while True` и `mc.wait`.
- Статусы фазы 3 в `docs/PLAN_react_migration.md`, итог в `docs/PLAN.md`, `CLAUDE.md` (структура `web/src/core`).
- Сверить: старые `npm test` и `uv run pytest` по-прежнему зелёные.

---

## Группа G. После фазы 3: исправления из `docs/bugs-found.md` (решение Максима 2026-12-05)

### G1. `signatureAt` и встроенные имена `Object.prototype` ✅
- **Исполнитель:** sonnet
- **Зависит от:** F1
- **Файлы:** `web/src/core/ide/completion.ts`, `web/tests/core/ide/completion.test.ts`, `docs/bugs-found.md`
- В `signatureAt` брать сигнатуру через `ownBuiltin(call.name)` вместо `BUILTIN_SIGNATURES[call.name]`. Сейчас для `toString(`, `constructor(`, `hasOwnProperty(` он берёт функцию из `Object.prototype` и падает с `TypeError: builtin.indexOf is not a function` (аудит `docs/audits/react-phase3-D.md`, находка 1).
- Тест в `completion.test.ts`: `signatureAt("toString(", "ru")` не бросает и возвращает `null` (функция ученика — дело Jedi).
- Старый `static/js/ide/completion.js` не менять: он уходит в фазе 7.
- В `docs/bugs-found.md` у этой записи отметить: исправлено в новом фронте, коммит.
- **Проверка:** `cd web && npm run typecheck && npm run lint && npm run format:check && npm test && npm run build`
- **Коммит:** `Fix signatureAt for names inherited from Object.prototype`

### Общее для G2–G6: понятные ошибки блоков (решение Максима 2026-12-05)

Если блоку McConstructor дали неверное значение, он бросает понятную ошибку. Молча подменять значение или падать с невнятным `TypeError` нельзя. Поводы — находки 1 и 2 аудита `docs/audits/react-phase3-E.md`.

Порядок такой. G2 идёт первым: после него ни один тест не даёт предупреждения Blockly, и не вызывает `shadowMaterial("diamond")`. G3 и G4 делаются после G2, их можно вести параллельно (файлы не пересекаются). G5 ждёт G3, потому что оба меняют `define.ts`. G6 — последним.

Значения в сохранённых проектах учеников не проверяем: если значения нет в списке, Blockly подставит первый вариант, и так остаётся (решение Максима). `docs/adding-a-block.md` сейчас не трогаем: он описывает старый `static/js`, его перепишут в фазе 6/7.

1. **Только новый фронт.** Менять можно `web/src/core/constructor/**` и `web/tests/core/constructor/**` (точные файлы — в задании). `static/js/` и `tests/js/` не трогать: они уходят в фазе 7. Правило 1 «Правил» («перенос 1-в-1, ничего не чинить») на группу G не действует: здесь чиним, но только то, что написано в задании.
2. **Python не меняется.** Блоки генерируют тот же код, что и раньше. `examples.test.ts` и `programs.test.ts` (сравнение со старым `.snapshot`) остаются зелёными без правок ожиданий. `--update` / `test:update` не запускать.
3. **Сообщения** новых ошибок пишутся для разработчика блоков, не для ученика: на английском, в `Error`, без `ui-text` и `locale`.
4. **Проверка** каждого задания — общая команда из правила 7 «Правил» плюс команда из поля «Проверка».

### G2. «how many I have»: предмет через `shadowItem`, проверка `diamond` ✅
- **Исполнитель:** haiku
- **Зависит от:** F1
- **Файлы:** `web/tests/core/constructor/run.test.ts`
- **Сделать:** исправить один тест, `"how many I have: the slots summed, nothing is 0"` (около строки 340). Сейчас `count("diamond")` строит вход через `shadowMaterial("diamond")`. В списке материалов `diamond` нет, Blockly оставляет `stone`, и ожидание `"0"` проходит случайно. G3 сделает так, что `shadowMaterial("diamond")` бросает ошибку. Поэтому G2 идёт раньше G3.
  - **Подготовка (уже есть):** `runBlocks(blocks, responses)` в этом же файле (около строки 61) возвращает `{ requests, error, code, ... }`, где `code` — сгенерированный Python. Хелпер `shadowItem(id: string)` экспортируется из `web/src/core/constructor/blocks/world/item.ts`. `torch` и `diamond` есть в `ITEMS` (`web/src/core/shared/items.ts`).
  - **Действие:**
    1. Добавить импорт сразу после строки `import type { BlocklyJson } from "../../../src/core/constructor/define.ts";`:
       ```ts
       import { shadowItem } from "../../../src/core/constructor/blocks/world/item.ts";
       ```
    2. В тесте `"how many I have: the slots summed, nothing is 0"`:
       - в `const count = ...` заменить `shadowMaterial(id)` на `shadowItem(id)`;
       - `const { requests, error } = runBlocks(` заменить на `const { requests, error, code } = runBlocks(`;
       - сразу после `assert.equal(error, null);` вставить две строки:
         ```ts
         assert.match(code, /get_inventory\(\)\.get\("torch", 0\)/);
         assert.match(code, /get_inventory\(\)\.get\("diamond", 0\)/);
         ```
       Остальное не менять: имя теста, `slots`, ответ `"player.get_inventory"` и `assert.deepEqual(..., ["70", "0"])`. Запрос `get_inventory` предмета не несёт, поэтому `diamond` проверяется по коду: программа спрашивает именно `diamond`, а `"0"` в выводе — его количество.
    3. Другие тесты файла и импорт `shadowMaterial` не трогать: он нужен в других тестах.
  - **Ожидание:** тест проходит. При старом `shadowMaterial(id)` новая проверка на `"diamond"` падала бы: в коде был бы `get("stone", 0)`.
- **Готово, когда:** тест проходит, остальные тесты `run.test.ts` тоже проходят, их число то же, что до задания (на aa76e4a — 28), 0 пропущенных. Общая проверка зелёная.
- **Проверка:** общая + `cd web && npm test -- tests/core/constructor/run.test.ts -t "how many I have" --reporter=verbose` (1 passed) и `cd web && npm test -- tests/core/constructor/run.test.ts --reporter=verbose`
- **Коммит:** `Count diamonds through shadowItem in the constructor run test`

### G3. Shadow-хелперы выпадающих списков проверяют значение ✅
- **Исполнитель:** sonnet
- **Зависит от:** G2
- **Файлы:** `web/src/core/constructor/define.ts`, `web/src/core/constructor/blocks/player/effect.ts`, `web/src/core/constructor/blocks/player/time-of-day.ts`, `web/src/core/constructor/blocks/world/item.ts`, `web/src/core/constructor/blocks/world/particle.ts`, `web/src/core/constructor/blocks/world/sound.ts`, `web/src/core/constructor/blocks/events/wait-until.ts`, `web/src/core/constructor/blocks/loops/builtins.ts`, `web/tests/core/constructor/run.test.ts`, `web/tests/core/constructor/shadows.test.ts` (новый), `docs/bugs-found.md`
- **Сделать:**
  1. **`define.ts`: общий хелпер.** Добавить после `shadowText`:
     ```ts
     /** A dropdown block for shadow inputs, and where its options come from. */
     export interface DropdownShadow {
       /** Name of the shadow function, for the error: "shadowItem". */
       helper: string;
       /** Block type with the dropdown: "mc_item". */
       type: string;
       /** Name of the dropdown field: "ITEM". */
       field: string;
       /** Values of the dropdown, the same list its definition uses. */
       options: readonly string[];
       /** Where the options are listed, for the error: "shared/items.ts". */
       source: string;
     }

     /**
      * A dropdown block the student can change in place, set to `value`. Blockly would keep the
      * first option for a value the dropdown does not have, so such a value throws instead.
      * @throws {Error} `value` is not one of `dropdown.options`.
      */
     export function shadowOption(dropdown: DropdownShadow, value: string): BlocklyJson
     ```
     Если `value` есть в `options`, вернуть `{ shadow: { type: dropdown.type, fields: { [dropdown.field]: value } } }`. Если нет, бросить `Error` с текстом **ровно такого вида** (тест сверяет строку целиком):
     ```
     <helper>("<value>"): not an option of the <type> dropdown; the options are the ids in <source>
     ```
     Значение подставлять через `JSON.stringify(value)`. Пример: `shadowMaterial("diamond"): not an option of the mc_material dropdown; the options are the ids in shared/materials.ts`.
  2. **Хелперы на `shadowOption`.** Тело каждого — вызов `shadowOption({...}, <параметр>)`, возвращаемый тип — `BlocklyJson`. Имена, параметры и экспорты не меняются, в JSDoc дописать `@throws {Error} ...`, а `@returns {object}` / `@param {string}` из старого JSDoc убрать.

     | Хелпер | Файл | `type` | `field` | `options` | `source` |
     |---|---|---|---|---|---|
     | `shadowMaterial` | `define.ts` | `mc_material` | `MATERIAL` | `MATERIALS.map((m) => m.id)` (импорт `../shared/materials.ts`) | `shared/materials.ts` |
     | `shadowItem` | `blocks/world/item.ts` | `mc_item` | `ITEM` | `ITEMS.map((i) => i.id)` | `shared/items.ts` |
     | `shadowEffect` | `blocks/player/effect.ts` | `mc_effect` | `EFFECT` | `EFFECTS.map((e) => e.id)` | `shared/effects.ts` |
     | `shadowParticle` | `blocks/world/particle.ts` | `mc_particle` | `PARTICLE` | `PARTICLES.map((p) => p.id)` | `shared/particles.ts` |
     | `shadowSound` | `blocks/world/sound.ts` | `mc_sound` | `SOUND` | `SOUNDS.map((s) => s.id)` | `shared/sounds.ts` |
     | `shadowTimeOfDay` | `blocks/player/time-of-day.ts` | `mc_time_of_day` | `TIME` | `Object.keys(TIMES)` | `TIMES in blocks/player/time-of-day.ts` |

     `options` берутся из того же списка, что и `options` выпадающего списка в `definition` этого блока. В `define.ts` после импорта `MATERIALS` блоки по-прежнему не импортируют Blockly («Общее» E п. 2).
  3. **Найти все выпадающие списки.** `grep -rn "field_dropdown" web/src/core/constructor/blocks`. На aa76e4a их 7: шесть из таблицы и `player/set-weather.ts`. У `set-weather` нет shadow-хелпера (поле самого блока), его не трогать. Если после F0 появился новый блок с выпадающим списком и shadow-хелпером (например, существа для `spawn_entity`), перевести хелпер на `shadowOption` так же, добавить его файл в коммит и строку в тест (п. 5), а в отчёте назвать. Новых хелперов для блоков, у которых их нет, не заводить.
  4. **Shadow, собранные руками.** Вместо литерала `{ shadow: { type: "mc_...", fields: {...} } }` вызвать хелпер с тем же значением. Python от этого не меняется.
     - `blocks/events/wait-until.ts` (около стр. 50): `MATERIAL: "air"` → `shadowMaterial("air")`, импорт из `../../define.ts`;
     - `blocks/loops/builtins.ts` (около стр. 56 и 97): `"stone"` → `shadowMaterial("stone")`, `"air"` → `shadowMaterial("air")`;
     - `web/tests/core/constructor/run.test.ts`: в тесте `"my time of day: ..."` `{ shadow: { type: "mc_time_of_day", fields: { TIME: "night" } } }` → `shadowTimeOfDay("night")` (импорт из `../../../src/core/constructor/blocks/player/time-of-day.ts`); в тесте `"drop items: ..."` `{ shadow: { type: "mc_item", fields: { ITEM: "apple" } } }` → `shadowItem("apple")` (импорт уже добавил G2).

     После правки `grep -rn "shadow: {" web/src/core/constructor web/tests/core/constructor` находит только `define.ts` (`shadowNumber`, `shadowText`, `shadowOption`) и, если G4 уже сделан, `harness.test.ts` (там литерал нужен специально).
  5. **Тест** `web/tests/core/constructor/shadows.test.ts`. Харнесс не импортировать, поэтому строка `// @vitest-environment node` не нужна. Таблица с одной строкой на хелпер из п. 2: функция, имя, `type`, `field`, список, `source`. Для `shadowTimeOfDay` список задать литералом `["day", "noon", "night", "midnight"]`: `TIMES` не экспортируется, экспорт не добавлять. Для каждой строки — `describe(<имя хелпера>)` с тремя тестами:
     - `"gives its dropdown block set to the value"`: `assert.deepEqual(helper(options[0]!), { shadow: { type, fields: { [field]: options[0] } } })`;
     - `"takes every option of its dropdown"`: для каждого id из списка `assert.doesNotThrow(() => helper(id))`;
     - `"throws on a value its dropdown does not have, naming the helper, the value and the list"`: `assert.throws(() => helper("no_such_value"), { message: \`${name}("no_such_value"): not an option of the ${type} dropdown; the options are the ids in ${source}\` })`.

     Плюс отдельный тест `"shadowMaterial does not take diamond: it is an item, not a block of the list"`: `assert.throws(() => shadowMaterial("diamond"), { message: 'shadowMaterial("diamond"): not an option of the mc_material dropdown; the options are the ids in shared/materials.ts' })`.
  6. **`docs/bugs-found.md`.** В строке про `run.test.js` / `run.test.ts` («how many I have») дописать в конец колонки «Что не так»: `**В web/ исправлено (G2, G3 в docs/PLAN_react_phase3_tasks.md): тест берёт shadowItem, shadow-хелперы бросают Error на значение не из списка. Старый tests/js — до фазы 7.**` Остальные строки не трогать.
- **Готово, когда:**
  - общая проверка зелёная; `shadows.test.ts` — 3 × (число хелперов) + 1 тестов (на aa76e4a 19), все прошли;
  - `examples.test.ts`, `programs.test.ts`, `contract.test.ts`, `run.test.ts` проходят без правок ожиданий, их число тестов то же, что до задания, 0 пропущенных. Python не изменился;
  - `grep` из п. 4 — только `define.ts` (и `harness.test.ts`, если G4 уже сделан);
  - `git status --short static tests/js` пустой.
- **Проверка:** общая + `cd web && npm test -- tests/core/constructor --reporter=verbose`
- **Коммит:** `Throw on a dropdown value the constructor's shadow helpers do not have`
- **Сделано:** G3 и G4 вошли в один коммит b9f9b74; `shadowEntity` (блок существ) добавлен в `shadows.test.ts` коммитом 2f43a1c, тестов там 22.

### G4. Харнесс: предупреждение Blockly при загрузке блоков — ошибка теста ✅
- **Исполнитель:** sonnet
- **Зависит от:** G2
- **Файлы:** `web/tests/core/constructor/harness.ts`, `web/tests/core/constructor/harness.test.ts` (новый), `web/tests/core/constructor/contract.test.ts`
- **Сделать:** если Blockly не может что-то загрузить, он не бросает ошибку, а пишет `console.warn` и продолжает. Так бывает со значением, которого нет в выпадающем списке (`Cannot set the dropdown's value to an unavailable option. Block type: …, Field name: …, Value: …`), с неизвестным полем или входом (`Ignoring non-existent field …`) и т. п. В тестах такие предупреждения должны быть ошибкой.
  1. **`harness.ts`.** Экспортировать функцию:
     ```ts
     /**
      * Runs `action` and throws if Blockly warned meanwhile: Blockly skips what it cannot load
      * (a dropdown value it does not have, a field or an input the block has not) with a warning.
      */
     export function failOnBlocklyWarnings<T>(action: () => T): T
     ```
     На время `action` перехватить `console.warn` через `vi.spyOn(console, "warn").mockImplementation((...args: unknown[]) => { … })` (импорт `vi` из `vitest`). Сообщения собрать в список (`args.map(String).join(" ")`), а в `finally` вызвать `spy.mockRestore()`. Не использовать `const warn = console.warn`: ESLint `unbound-method` это запретит. Если список не пуст, бросить `Error` с текстом `Blockly warned while loading blocks: ` + сообщения через `"; "`. Если `action` бросил сам, его исключение уходит дальше как есть.

     Обернуть `Blockly.serialization.workspaces.load(...)` в `toPython` и в `openWorkspace`. `workspaceToPython` / `workspaceToProgram` не оборачивать: проверяется только загрузка. Шапку файла дополнить одной строкой о том, что предупреждения Blockly при загрузке — ошибка.
  2. **`contract.test.ts`.** Тулбокс сейчас нигде не загружается в Blockly. Добавить тест сразу после `"the toolbox only lists defined blocks, in every language"`:
     `test("every toolbox entry loads without Blockly warnings, in every language", …)`. Для каждого `locale` из `LOCALES`, каждой категории `buildToolbox(BLOCKS, locale).contents` и каждой записи `category.contents ?? []`: `const { kind: _, ...block } = entry`, новая `Blockly.Workspace()`, `failOnBlocklyWarnings(() => Blockly.serialization.blocks.append(block, workspace))`, затем `workspace.dispose()` в `finally`. Импорт `failOnBlocklyWarnings` — из `./harness.ts`. Проверено скриптом на aa76e4a: все 96 записей (по 48 на язык) грузятся без предупреждений.
  3. **`harness.test.ts`** (первая строка `// @vitest-environment node`, импорт из `./harness.ts`), три теста:
     - `"a dropdown value Blockly does not have fails the test"`: `assert.throws(() => toPython(underWhenRun([{ type: "mc_place", inputs: { BLOCK: { shadow: { type: "mc_material", fields: { MATERIAL: "diamond" } } } } }])), /^Error: Blockly warned while loading blocks: Cannot set the dropdown's value to an unavailable option\. Block type: mc_material, Field name: MATERIAL, Value: diamond/)`. Литерал shadow здесь нужен специально: хелпер после G3 бросил бы свою ошибку раньше;
     - `"openWorkspace fails the same way"`: то же через `openWorkspace(...)`;
     - `"console.warn is given back after a load"`: запомнить `console.warn` до вызова, сделать `toPython(underWhenRun([]))` и упавший вызов из первого теста (внутри `assert.throws`), затем `assert.equal(console.warn, before)`.
  4. **Если какой-то тест или пример начал падать с `Blockly warned…`** (на aa76e4a после G2 таких нет: при прогоне `tests/core/constructor` с `--silent=false` было одно предупреждение, и его убирает G2). Это значит, что у теста или примера неверное значение. Исправить значение так, чтобы Python не изменился (значение, которое Blockly на самом деле подставлял, обычно первый вариант списка), и назвать это в отчёте. Если исправить, не меняя Python или ожидание, нельзя — остановиться и спросить оркестратора.
- **Готово, когда:** общая проверка зелёная. `cd web && npm test -- tests/core/constructor --reporter=verbose`: в `harness.test.ts` 3 теста, в `contract.test.ts` на 1 тест больше, чем до задания, остальные числа те же, 0 пропущенных. `npm test -- tests/core/constructor --silent=false` не показывает строк `unavailable option` и `Ignoring`.
- **Проверка:** общая + две команды выше.
- **Коммит:** `Fail constructor tests on Blockly warnings while loading blocks`

### G5. `defineBlock` проверяет описание блока ✅
- **Исполнитель:** sonnet
- **Зависит от:** G3
- **Файлы:** `web/src/core/constructor/define.ts`, `web/tests/core/constructor/define.test.ts` (новый)
- **Сделать:** сейчас неверное описание блока ловит только `contract.test.ts`. Пусть `defineBlock` проверяет при объявлении то, что `tsc` не гарантирует, и бросает `Error` с именем блока. Блоки объявляются при импорте `blocks/index.ts`, поэтому такая ошибка видна сразу: и в любом тесте, и при загрузке страницы.
  1. В `define.ts` добавить закрытую функцию `checkDescriptor(descriptor: BlockDescriptor): void` и вызвать её в `defineBlock` перед `Object.freeze`. Импорты: `CATEGORIES` из `./categories.ts`, `LOCALES` из `../shared/locale.ts` (там только данные, цикла импортов нет). Проверки идут в этом порядке, первая неудачная бросает `Error` **ровно с таким текстом** (`<type>` — `descriptor.type`):
     | # | Условие ошибки | Текст |
     |---|---|---|
     | 1 | `type` не строка или пустая строка | `defineBlock: a block needs a type` |
     | 2 | нет категории с `id === category` в `CATEGORIES` | `defineBlock("<type>"): unknown category "<category>"; the categories are in categories.ts` |
     | 3 | для какого-то `locale` из `LOCALES` (по порядку) `docs[locale]?.description?.trim()` пусто | `defineBlock("<type>"): no docs.<locale>.description` |
     | 4 | `examples` не массив или пуст | `defineBlock("<type>"): no examples; a block needs at least one` |
     | 5 | у примера `i` (с 1) нет ни `blocks`, ни `workspace` | `defineBlock("<type>"): example <i> has neither blocks nor workspace` |
     | 6 | не `builtin` и нет `definition` | `defineBlock("<type>"): a block of ours needs a definition` |
     | 7 | не `builtin` и `generator` не функция | `defineBlock("<type>"): a block of ours needs a generator` |

     Проверки «`builtin` и есть `messages`» нет: встроенный блок может заменять тексты Blockly через `messages` (`CONTROLS_IF_MSG_THEN` в `logic/builtins.ts`, JSDoc `BlockDescriptor.builtin`). Её убрали после блокера исполнителя.

     Другое не проверять. Тексты `%{BKY_…}` по языкам, `docs.args` по входам, имена `python` (нужен `pylib`), «пример содержит сам блок», определение в Blockly остаются в `contract.test.ts`: для них нужен Blockly, файлы или длинный обход JSON. Тесты `contract.test.ts`, которые теперь дублируют проверки, не удалять. JSDoc `defineBlock`: дописать `@throws {Error}` — описание неверно (см. `checkDescriptor`).
  2. **`define.test.ts`** (без харнесса, строка `@vitest-environment` не нужна). Фабрика `valid(): BlockDescriptor` = `{ type: "mc_test", category: "world", order: 1, definition: {}, generator: () => "", docs: { ru: { description: "x" }, "pt-br": { description: "x" } }, examples: [{ blocks: [], python: "" }] }`. Тесты:
     - `"a valid block is returned frozen"`: `Object.isFrozen(defineBlock(valid()))`;
     - по одному тесту на каждую строку таблицы (7), имя — `"throws: <кратко>"`, например `"throws: no examples"`. Дескриптор — `{ ...valid(), <поле>: <плохое значение> }` (для 1 — `type: ""`; 2 — `category: "nowhere"`; 3 — `docs: { ru: { description: "x" }, "pt-br": { description: " " } }`; 4 — `examples: []`; 5 — `examples: [{ python: "" }]`; 6 — `definition: undefined`; 7 — `generator: undefined`). Проверка `assert.throws(() => defineBlock(d), { message: "<текст из таблицы>" })`.
  3. Все блоки `blocks/**` проходят проверку (сверено с `contract.test.ts` на aa76e4a). Если какой-то блок не проходит, его не исправлять: остановиться и показать ошибку оркестратору.
- **Готово, когда:** общая проверка зелёная. `define.test.ts` — 8 тестов, все прошли. Числа остальных тестов конструктора те же, 0 пропущенных.
- **Проверка:** общая + `cd web && npm test -- tests/core/constructor --reporter=verbose`
- **Коммит:** `Check block descriptors in defineBlock with errors that name the block`

Прежнее задание «понятное сообщение в "has an example that uses it"» (аудит E, находка 2) снято. Блок без `examples` теперь падает в `defineBlock` с `no examples` ещё при импорте, до `contract.test.ts`, и `TypeError` в тесте недостижим.

### G6. Правила в `CLAUDE.md`: неверное значение блока — понятная ошибка ✅
- **Исполнитель:** opus
- **Зависит от:** G3, G4, G5
- **Файлы:** `CLAUDE.md`
- **Сделать:** в пункт **McConstructor** раздела «Соглашения» дописать короткое правило о трёх вещах. Неверное описание или значение блока даёт понятную ошибку для разработчика (на английском), а не молчаливую подмену. В `web/`:
  - `defineBlock` проверяет описание (`define.ts`);
  - значение выпадающего списка в shadow-входе задаётся только через хелпер на `shadowOption`; новый блок с выпадающим списком получает такой хелпер, а литерал `{ shadow: { type: "mc_…", fields } }` писать нельзя;
  - предупреждение Blockly при загрузке блоков в тестах — ошибка (`failOnBlocklyWarnings` в `harness.ts`).

  Старый `static/js` правило не меняет (фаза 7). Изменения показать Максиму: это `CLAUDE.md`.
- **Готово, когда:** правило есть, пути и имена совпадают с кодом после G3–G5.
- **Проверка:** прочитать diff; кода нет.
- **Коммит:** `Note in CLAUDE.md how the constructor rejects wrong block descriptions and values`

### G7. Таймаут медленных тестов конструктора ✅
- **Исполнитель:** haiku
- **Зависит от:** F1
- **Файлы:** `web/tests/core/constructor/examples.test.ts`
- **Сделать:** у vitest таймаут теста по умолчанию 5000 мс, у старого `node:test` его нет. Тест «the expected Python of every example is valid Python» идёт ~1,2 с, под нагрузкой (одновременно с `npm test` в корне и `uv run pytest`) упал с `TestTimeoutError` на 5206 мс (`docs/audits/react-phase3-final.md`, находка 1). Дать этому тесту третьим аргументом `{ timeout: 30_000 }` (для `test.skipIf(...)(name, fn, options)` — так же). Больше ничего не менять.
- **Готово, когда:** у теста стоит `timeout: 30_000`; проверка зелёная.
- **Проверка:** `cd web && npm run typecheck && npm run lint && npm run format:check && npm test -- tests/core/constructor/examples.test.ts`
- **Коммит:** `Give the example Python check a longer timeout`

### G8. Таймаут тестов `run.test` ✅
- **Исполнитель:** haiku
- **Зависит от:** G3 (тот же файл)
- **Файлы:** `web/tests/core/constructor/run.test.ts`
- **Сделать:** под нагрузкой полного прогона тест «add levels, then say my level» упал с `TestTimeoutError` (6062 мс при лимите vitest 5000 мс; у старого `node:test` лимита нет). Каждому из трёх `describe.skipIf(SKIP)(...)` в файле дать опции `{ timeout: 30_000 }` — **вторым аргументом**: `describe.skipIf(SKIP)("имя", { timeout: 30_000 }, () => { ... })` (в Vitest 5 опции третьим аргументом не принимаются, см. G7). Больше ничего не менять.
- **Готово, когда:** у трёх `describe` стоит `timeout: 30_000`; 28 тестов файла прошли, 0 пропущено. (Сделано: тестов в файле уже 43, после блоков списков и существ.)
- **Проверка:** `cd web && npm run typecheck && npm run lint && npm run format:check && npm test -- tests/core/constructor/run.test.ts`
- **Коммит:** `Give the constructor run tests a longer timeout`
