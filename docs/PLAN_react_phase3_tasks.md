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
| `shared/locale.js`, `ui-text.js`, `materials.js`, `items.js` | `shared/*.ts` |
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

---

## Группа E. McConstructor

> ⚠️ **Начинать только после «ок» Максима**: конструктор сейчас меняет другая сессия. Перед E1 проверить `git log -3 -- static/js/constructor` и спросить, закончены ли правки.

Общее для E: Blockly из npm. Перед E1: `cd web && npm install blockly@13.5.0 --save-exact` (версия — как в корневом `package.json`). Типы Blockly — из пакета (`import * as Blockly from "blockly"`, `import { pythonGenerator, Order } from "blockly/python"`), не `any`.

### E1. База конструктора
- Перенести `categories.js`, `define.js`, `generator-helpers.js`, `program.js`.
- `BlockDescriptor` и остальные typedef-ы → экспортируемые типы. `categories.ts` остаётся единственным местом, где описаны категории.

### E2. Блоки
- Перенести все `blocks/<категория>/<блок>.js` и `blocks/index.js`. Структура папок и порядок строк в `index.ts` — те же.
- Если файлов много, разбить на два коммита: `world` + `player`, затем остальные категории.

### E3. `registry`, `toolbox`
- Перенести оба. Тип `BlocklyKit`:
  `{ Blockly: typeof Blockly; generator: typeof pythonGenerator; Order: typeof Order }`.
- Тестовая обвязка: `tests/js/constructor/harness.js` → `web/tests/core/constructor/harness.ts`.
- Тесты `contract.test.js`, `examples.test.js`, `program-map.test.js` перенести.

### E4. `errors`, `project`, `workspace`
- `errors.js` → `core/constructor/errors.ts` как есть: `EXPLANATIONS` остаётся списком с `when`. (В общем плане написано `Record<ErrorCode, …>`: это изменение логики, Максим решил делать его отдельно, после фазы 3.)
- `project.js` → `core/constructor/project.ts`.
- `workspace.js` → `core/constructor/workspace.ts`: только `STARTER` и `replaceWorkspace`. `createWorkspace` (inject, media с CDN) — фаза 6.
- Тесты `errors.test.js`, `project.test.js` перенести.

### E5. Снапшоты программ
Формат снапшотов `node:test` Vitest не читает. Сравнивать со **старым файлом**, не создавая новых снапшотов:
- `web/tests/core/constructor/old-snapshots.ts`: читает `tests/js/constructor/programs.test.js.snapshot`, достаёт пары регуляркой ``/^exports\[`(.+?)`\] = `([\s\S]*?)`;$/gm``, снимает экранирование (`` \` `` → `` ` ``, `\${` → `${`, `\\` → `\`) и возвращает `Map<имя, текст>`.
- `programs.test.js` → `programs.test.ts`: вместо `t.assert.snapshot(code, AS_TEXT)` — `assert.equal("\n" + code + "\n", expected)`, где `expected` берётся по имени `"<имя теста> 1"`. Точную обёртку (`\n` в начале и конце) сверить с файлом.
- Отдельная проверка: число тестов = числу записей в файле снапшотов.
- **Нельзя** обновлять снапшоты или подгонять ожидаемый текст. Расхождение = ошибка переноса: остановиться и показать diff.

### E6. `run.test` (блоки → Python → настоящий `pylib/mc`)
- `tests/js/constructor/run.test.js` и `run_program.py` → `web/tests/core/constructor/`. `run_program.py` копировать без изменений, путь до `pylib` — через `ROOT`.
- `SKIP` без Python 3.12 → `test.skipIf(SKIP)`. Проверить, что на машине с Python тесты **выполнились**, а не пропущены.

---

## Группа F. Закрытие фазы (делает основная модель)

### F1. Проверка вручную и документы
- Временно, без коммита, подключить `runner` к странице `/next/` и проверить в браузере: Python запускается, `print` доходит, «Стоп» прерывает `while True` и `mc.wait`.
- Статусы фазы 3 в `docs/PLAN_react_migration.md`, итог в `docs/PLAN.md`, `CLAUDE.md` (структура `web/src/core`).
- Сверить: старые `npm test` и `uv run pytest` по-прежнему зелёные.
