# План: переезд фронта на React + TypeScript

План для Claude Code. Работать по фазам строго по порядку, статусы отмечать здесь (✅ сделано · 🟡 частично · ⬜ не начато), итоги фаз переносить в `docs/PLAN.md`.

Первый черновик (с уже сделанными фазами про стеки «когда нажали» и мультифайловые проекты) лежит в истории git, коммит `84c9aa6`.

## Зачем

1. **Один фреймворк на весь фронт.** Сейчас это ~7,5 тыс. строк ванильного JS в `static/js/`: четыре HTML-страницы, общий `app-shell.js`, типы в JSDoc, тексты через `data-text`. Новый фронт — одно приложение на **Vite + React + TypeScript (strict)**.
2. **Бэкенд — источник правды, фронт идёт за ним.** Добавил на бэке поле, команду, код ошибки или аргумент `mc` → запустил `npm run gen` → TypeScript показывает **ошибками компиляции** все места фронта, которые нужно дописать. Сейчас то же держится на ручной дисциплине и отдельных тестах (`test_mc_api.py`, контрактный тест реестра блоков, совпадение `BLOCKLY_VERSION`).

## Правила работы

1. Перед каждой фазой показать Максиму короткий список шагов и дождаться «ок».
2. Каждый шаг — отдельный небольшой коммит (правило репозитория: коммитить каждое изменение).
3. Переезд = перенос 1-в-1. Новых фич не добавлять. Найденные баги записывать в `docs/bugs-found.md`, молча не чинить.
4. API бэкенда меняется только в фазе 1 (контракты) и только так, как там описано. Всё остальное — сначала спросить.
5. Старый фронт (`static/*.html`, `static/js/`, `static/css/`) не удалять, пока Максим не подтвердит паритет по чек-листу (фаза 7).
6. Шаг сделан, только когда зелёные `uv run pytest`, `npm test`, `npm run typecheck`, `npm run lint`, `npm run build`.
7. Неизменные инварианты (из `CLAUDE.md`): главный поток не блокируется, Python и sync XHR только в воркере; COOP/COEP на всех ответах, CDN только в CORS-режиме; вывод ученика — только текстом (в React — обычный `{text}`, никакого `dangerouslySetInnerHTML`); токены не хранятся, страница зовёт `/api/auth/refresh`; Python ученику в McConstructor не показывается (кроме кнопки «Python» только для чтения).
8. Если код расходится с планом — остановиться и спросить, не подгонять.

## Что остаётся как есть

- `pylib/mc`, `pylib/mcide_*.py`, архивы `mc.zip` / `mcide.zip` (раздаёт FastAPI по `/static/...`, как сейчас).
- Протокол «страница ⇄ воркер», планировщик скриптов блоков (`pylib/mc/_scripts.py`), генерация Python из блоков. Python, который генерируют блоки, должен остаться **байт-в-байт** тем же: снапшоты `programs.test.js.snapshot` переносятся без `--update`.
- Pyodide грузится с jsDelivr внутри воркера (он большой, в бандл не кладём).

## Принятые решения (подтвердить в фазе 0)

| Вопрос | Решение | Почему |
|---|---|---|
| Сборка | Vite, папка `web/` в корне репозитория | Быстрый dev-сервер, воркеры через `new URL(..., import.meta.url)` |
| Страницы | Одно SPA, `react-router`: `/`, `/login`, `/ide`, `/blocks`; редакторы — lazy-чанки | Общий каркас, вход и язык один раз; Monaco грузится только на `/ide`, Blockly только на `/blocks` |
| Blockly | из npm (`blockly`, версия только в `package.json`) | Уже в npm для тестов; уходит дублирование `BLOCKLY_VERSION` |
| Monaco | из npm (`monaco-editor`) + воркеры через Vite; своя обёртка (`ref` + `useEffect`) | `hints.js` регистрирует провайдеры на экземпляре monaco; CDN-загрузчик под COEP — лишняя хрупкость |
| Данные с сервера | TanStack Query | Кэш, повтор, инвалидация после сохранения проекта |
| Общее состояние клиента | React context (сессия, язык) + `useSyncExternalStore` поверх `runner` | Состояния мало; Zustand/Redux не нужны |
| API-клиент | `openapi-typescript` + `openapi-fetch`, middleware с access-токеном и refresh | Типы запросов/ответов генерируются, руками не пишутся |
| Тесты фронта | Vitest (+ React Testing Library для компонентов) | Тот же API, что `node --test`, плюс jsdom |
| Тексты | `Record<Locale, …>` в TS вместо `data-text` | Забытый язык — ошибка компиляции |

## Как бэкенд будет «тянуть» фронт за собой

Источники правды и что из них генерируется:

| Источник на бэке | Генератор | Результат во фронте | Что ловит TypeScript |
|---|---|---|---|
| Pydantic-схемы и ручки FastAPI (`auth`, `projects`, `execute`, `python-rules`) | `uv run python -m tools.openapi` → `web/src/api/openapi.json` → `openapi-typescript` | `web/src/api/schema.ts` | новое/переименованное поле, новый `ProjectLanguage`, новая ручка |
| Коды ошибок (новый `app/schemas/errors.py`: `ErrorCode = Literal[...]`) | через OpenAPI (поле `data.code` в теле ошибки) | тип `ErrorCode` | `EXPLANATIONS` и тексты ошибок — `Record<ErrorCode, …>`: новый код без объяснения не соберётся |
| `pylib/mc` (`__all__`, сигнатуры) | `tools/mc_api.py`, вывод в TS | `web/src/core/ide/mc-api.ts` (`as const`) | `mc-docs.ts` типизирован `Record<McName, Docs>`: новая функция без текстов не соберётся |
| Команды (`app/schemas/commands`) | pytest | — | тест: у каждой команды есть обёртка в `pylib/mc` и пример (`command_examples.json` уже есть) |

Одна команда `npm run gen` запускает всё; тест `tests/test_generated.py` (по образцу `test_mc_api.py`) падает, если сгенерированные файлы устарели.

Итоговый рецепт «Новая команда» в `CLAUDE.md` после переезда: плагин → схемы → pylib → `npm run gen` → починить то, что подсветил `tsc` (тексты в `mc-docs.ts`, объяснения ошибок, по желанию блок).

## Целевая структура

```
web/
  index.html  vite.config.ts  tsconfig.json  eslint.config.js
  src/
    main.tsx  App.tsx  routes.tsx
    api/            openapi.json, schema.ts (генерируются), client.ts (openapi-fetch + auth middleware)
    core/           без React, тестируется в Vitest/Node:
      protocol.ts   контракт страница ⇄ воркеры (бывший protocol.js)
      runner.ts     запуск/стоп/вывод, подписка для useSyncExternalStore
      auth.ts       refresh, сессия
      projects/     project-session.ts, python-project.ts, конверт data
      worker/       py-worker.ts, lang-worker.ts, lang-queue.ts, project-files.ts
      constructor/  registry, define, program, generator-helpers, errors, blocks/<категория>/<блок>.ts
      ide/          completion, diagnostics, jedi-hints, lang-client, mc-api.ts (ген.), mc-docs.ts
    shared/         i18n (locale, ui-text, useText), materials
    components/     Toolbar, RunStopButtons, Console, PythonStatus, ProjectPanel, LocaleSwitcher
    features/
      shell/        EditorShell: бывший app-shell.js (вход, Run/Stop, язык, проекты)
      auth/         LoginPage (вход + регистрация), RequireSession
      home/         HomePage (выбор режима)
      ide/          IdePage, MonacoEditor, FileTabs, hints/markers
      blocks/       BlocksPage, BlocklyWorkspace, ErrorMarker, PythonView
  tests/            Vitest; бывшие tests/js/** переезжают сюда
```

`EditorPage` из `app-shell.js` становится пропсами `EditorShell`: страница отдаёт `load`, `getFiles`, `getEntry`, `explainError`, `project` (`ProjectAdapter`) — тот же контракт, только типизированный.

---

## Фаза 0. Отправная точка (код не меняется) ⬜

- `docs/manual-test-checklist.md`: ручной чек-лист всего, что работает сейчас. Минимум: вход, регистрация, выход, refresh после перезагрузки; главная → оба режима; IDE: запуск, `print`, ошибка с объяснением, «Стоп» во время `wait()`, вкладки файлов и `import`, подсказки Jedi, подчёркивание ошибок до запуска, 429 при переполненной очереди; блоки: два стека «когда нажали» одновременно, «ждать», ошибка со стрелкой на блоке, кнопка «Python»; проекты: создать, открыть, автосохранение, 409 при правке в двух вкладках, переименование; переключение ru ↔ pt-br с сохранением работы.
- Git-тег `frontend-vanilla-baseline`.
- Показать Максиму таблицу «Принятые решения», получить «ок».

## Фаза 1. Контракты на бэкенде (до React, полезно само по себе) ⬜

1. `tools/openapi.py`: выгружает `app.openapi()` в `web/src/api/openapi.json` без запуска сервера (lifespan не нужен).
2. `app/schemas/errors.py`: `ErrorCode` — все коды, которые видит клиент (коды плагина из `_CLIENT_ERROR_STATUS`, `queue_full`, `project_changed`, `name_taken`, коды проверок `_checks.py` вроде `not_a_number`…). Тело ошибки (`CommandResult` и ошибки проектов/входа) описано схемой с `code: ErrorCode | None`, ручки ссылаются на неё в `responses=`, чтобы код попал в OpenAPI.
3. Тесты: ключи `_CLIENT_ERROR_STATUS` и `STUDENT_ERRORS` ⊆ `ErrorCode`; у каждой команды из union есть функция в `pylib/mc`; `openapi.json` актуален.
4. Поведение API не меняется (проверяют существующие тесты).

## Фаза 2. Каркас `web/` ⬜

1. Vite + React + TS strict, ESLint (typescript-eslint, react-hooks), Prettier, Vitest. Корневой `package.json` переезжает в `web/` (или становится workspace — решить на месте, спросить).
2. `vite.config.ts`: `server.proxy` для `/api` и `/static` на `localhost:8000`; заголовки COOP `same-origin` / COEP `require-corp` в `server.headers` и `preview.headers`.
3. npm-скрипты: `dev`, `build`, `test`, `test:update`, `typecheck`, `lint`, `gen` (openapi + `openapi-typescript` + `tools.mc_api`).
4. FastAPI: раздаёт `web/dist` (ассеты с хэшами + `index.html` на маршруты SPA). До переключения новый фронт живёт под префиксом `/next/*`, старые страницы не трогаются. Тест в `test_pages.py`.
5. `Dockerfile`: стадия `node:22` собирает `web/dist`, финальный образ копирует только `dist`.
6. Пустое приложение открывается на `/next/`, `crossOriginIsolated === true` в dev и в Docker.

## Фаза 3. Ядро без React → `web/src/core/` (TS) ⬜

Переносить модулями с тестами, по коммиту на группу. JSDoc-типы → TS-типы, логика не меняется.

1. `protocol`, `config` (только `PYODIDE_URL`, `MC_ZIP_URL`, `HINTS_ZIP_URL`), `shared/locale`, `ui-text`, `materials`.
2. Воркеры: `py-worker`, `lang-worker`, `lang-queue`, `project-files`. Подключение `new Worker(new URL('./py-worker.ts', import.meta.url), { type: 'module' })`; импорт Pyodide с CDN — `import(/* @vite-ignore */ url)`. Проверить вручную запуск и «Стоп» (SharedArrayBuffer).
3. `runner`, `auth` (через сгенерированный клиент), `projects` (`projects-api` заменяется `client.ts`; `project-session`, `python-project`).
4. McConstructor без UI: `registry`, `define`, `program`, `generator-helpers`, `errors` (теперь `Record<ErrorCode, …>`), все `blocks/**`. Blockly из npm.
5. Подсказки IDE: `completion`, `diagnostics`, `jedi-hints`, `lang-client`; `tools/mc_api.py` пишет `mc-api.ts`, `mc-docs.ts` типизирован по нему.
6. Тесты `tests/js/**` → Vitest. Снапшоты программ совпадают со старыми без обновления; `run.test.js` (блоки → Python → настоящий `pylib/mc`) работает как раньше.

## Фаза 4. Каркас интерфейса ⬜

1. i18n: `LocaleProvider`, `useText()`; смена языка сохраняет работу (бывший `beforeLocaleChange`).
2. Сессия: `SessionProvider` (refresh при загрузке), `RequireSession` → редирект на `/login`; `LoginPage` с вкладкой регистрации (`/login#register`), `nextPage()`.
3. `HomePage`.
4. `EditorShell` + компоненты: Toolbar, RunStopButtons (Run активна, когда готовы Python и редактор и ничего не запущено; Stop ждёт конца программы), Console, PythonStatus, ProjectPanel, LocaleSwitcher.
5. Тесты компонентов на RTL для логики кнопок и панели проектов.

## Фаза 5. Python IDE (`/next/ide`) ⬜

1. `MonacoEditor`: модель на файл (undo не смешивается), воркеры Monaco через Vite.
2. Вкладки файлов, правила имён из `python-rules` (TanStack Query).
3. Подсказки (`hints`) и подчёркивание ошибок до запуска (`diagnostics`) — на языковом воркере.
4. Запуск, вывод, объяснение ошибки, переход к строке.
5. `ProjectAdapter` Python-проекта.

## Фаза 6. McConstructor (`/next/blocks`) ⬜

1. `BlocklyWorkspace`: `inject` в `useEffect`, `dispose` при размонтировании; toolbox и категории из `registry`; медиа Blockly из npm-пакета (копировать в сборку, не CDN).
2. Запуск блоков, `PythonStatus`, `ErrorMarker` (стрелка на блоке и вход по `field`).
3. Кнопка «Python» — сгенерированный код только для чтения.
4. `ProjectAdapter` блоков (`Blockly.serialization.workspaces.save()`, `readProject()` читает старые версии).
5. `docs/adding-a-block.md` переписать под TS (блок — `defineBlock` в `.ts` + строка в `blocks/index.ts`).

## Фаза 7. Паритет и переключение ⬜

1. Пройти `docs/manual-test-checklist.md` на `/next/*`, отметить результаты; Максим проверяет сам.
2. После «ок» Максима: маршруты `/`, `/login`, `/ide`, `/blocks` отдают SPA, префикс `/next` убирается; отдельным коммитом удаляются `static/*.html`, `static/js/`, `static/css/` (остаются только `mc.zip` / `mcide.zip`).
3. Обновить `CLAUDE.md` (стек, структура, команды, рецепт «Новая команда» с `npm run gen`), `docs/architecture.md`, `docs/PLAN.md`.
4. Тег `frontend-react-v1`.

---

## Риски и что проверить рано

- **COEP + Vite dev/HMR + Monaco-воркеры:** проверить в фазе 2, что `crossOriginIsolated` истинно и «Стоп» работает до переноса UI.
- **Pyodide в module-воркере после сборки Vite:** импорт с CDN не должен попасть в бандл (`@vite-ignore`), проверить в `npm run build && preview`.
- **Снапшоты генерации:** любое расхождение — баг переезда, не повод обновлять снапшоты.
- **Размер бандла:** Monaco и Blockly только в lazy-чанках своих страниц.
- **Двойная поддержка** старого и нового фронта до фазы 7: правки фронта в это время делать только в `web/`, а в старом — только критичные фиксы.
