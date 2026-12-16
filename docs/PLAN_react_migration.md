# План: переезд фронта на React + TypeScript

План для Claude Code. Работать по фазам строго по порядку (исключение: фаза 6 идёт раньше фазы 5, решение Максима 2026-12-09), статусы отмечать здесь (✅ сделано · 🟡 частично · ⬜ не начато), итоги фаз переносить в `docs/PLAN.md`.

Первый черновик (с уже сделанными фазами про стеки «когда нажали» и мультифайловые проекты) лежит в истории git, коммит `84c9aa6`.

## Зачем

1. **Один фреймворк на весь фронт.** Сейчас это ~7,5 тыс. строк ванильного JS в `static/js/`: четыре HTML-страницы, общий `app-shell.js`, типы в JSDoc, тексты через `data-text`. Новый фронт — одно приложение на **Vite + React + TypeScript (strict)**.
2. **Бэкенд — источник правды, фронт идёт за ним.** Добавил на бэке поле, команду или код ошибки → запустил `npm run gen` → TypeScript показывает **ошибками компиляции** все места фронта, которые нужно дописать. Сейчас то же держится на ручной дисциплине и отдельных тестах (`test_mc_api.py`, контрактный тест реестра блоков, совпадение `BLOCKLY_VERSION`).

## Правила работы

1. Перед каждой фазой показать Максиму короткий список шагов и дождаться «ок».
2. Каждый шаг — отдельный небольшой коммит (правило репозитория: коммитить каждое изменение).
3. Переезд = перенос 1-в-1. Новых фич не добавлять. Найденные баги записывать в `docs/bugs-found.md`, молча не чинить.
4. API бэкенда меняется только в фазе 1 (контракты) и только так, как там описано. Всё остальное — сначала спросить.
5. Старый фронт (`static/*.html`, `static/js/`, `static/css/`) не удалять, пока Максим не подтвердит паритет по чек-листу (фаза 7).
6. Шаг сделан, только когда зелёные `uv run pytest`, `npm test`, `npm run typecheck`, `npm run lint`, `npm run build`.
7. Неизменные инварианты (из `CLAUDE.md`): главный поток не блокируется, Python и sync XHR только в воркере; COOP/COEP на всех ответах, CDN только в CORS-режиме; вывод ученика — только текстом (в React — обычный `{text}`, никакого `dangerouslySetInnerHTML`); токены не хранятся, страница зовёт `/api/auth/refresh`; Python ученику в McConstructor не показывается (кнопки «Python» в коде пока нет, хотя `docs/PLAN.md` её упоминает: переезд её не добавляет).
8. Если код расходится с планом — остановиться и спросить, не подгонять.

## Что остаётся как есть

- `pylib/mc`, `pylib/mcide_*.py`, архивы `mc.zip` / `mcide.zip` (раздаёт FastAPI по `/static/...`, как сейчас).
- Протокол «страница ⇄ воркер», планировщик скриптов блоков (`pylib/mc/_scripts.py`), генерация Python из блоков. Python, который генерируют блоки, должен остаться **байт-в-байт** тем же: снапшоты `programs.test.js.snapshot` переносятся без `--update`.
- Pyodide грузится с jsDelivr внутри воркера (он большой, в бандл не кладём).

## Принятые решения (подтверждены Максимом 2026-12-04)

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
| `pylib/mc` (`__all__`, сигнатуры) | не генерируется: читается из самого модуля в браузере, см. раздел ниже | — | — (тексты на ru/pt-br проверяет тест, работа подсказок от них не зависит) |
| Команды (`app/schemas/commands`) | pytest | — | тест: у каждой команды есть обёртка в `pylib/mc` и пример (`command_examples.json` уже есть) |

Одна команда `npm run gen` запускает генерацию из OpenAPI; тест `tests/test_generated.py` (по образцу `test_mc_api.py`) падает, если сгенерированные файлы устарели.

## Подсказки `mc` без захардкоженного списка (требование Максима, 2026-12-04)

**Требование.** Новая функция в `pylib/mc` должна сама появиться в подсказках IDE: в автодополнении, подсказке аргументов и описании при наведении. Без генерации файлов и правок фронта.

**Как сейчас (проверено 2026-12-04).** Jedi в языковом воркере читает настоящий `mc.zip`, то есть сам по себе он динамический. Подчёркивание ошибок (`mcide_check.public_names`) тоже читает `__all__` из `mc.zip`. Но всё дерево `mc` (`mc.`, `mc.world.`, `from mc.world import`, `mc.world.place(`, наведение) отвечает только статичный слой. Он берёт список из `static/js/ide/mc-api.js`, а это закоммиченный снимок `pylib/mc`. Jedi для дерева `mc` не спрашивают вообще (`staticKnows()` в `completion.js`, проба: `staticKnows("mc.world.") === true`, список — ровно 4 имени из `mc-api.js`). Отсюда:
- новая функция без `uv run python -m tools.mc_api` в подсказках не появится, хотя запустится;
- функция в `mc-api.js` без текста в `mc-docs.js` роняет подсказку (`MC_DOCS[locale][name]` → `undefined.summary`).
Держится это сейчас только на тестах `test_mc_api.py` и `completion.test.js`.

**Как сделано (2026-12-04, Максим: «mc_api.py берёт функции из самого модуля»).** ✅
1. `app/assets/mc_api.py` (бывший `tools/mc_api.py`) читает `pylib/mc` через `ast`: `__all__`, сигнатуры, `Literal`, а также docstring-и (первый абзац и `Args:`/`Attributes:`). Сервер строит манифест на старте и отдаёт его как `/static/mc-api.json`. Закоммиченного снимка больше нет.
2. Там же на старте сервер собирает `mc.zip` и `mcide.zip` (`app/assets/bundle.py`, отдаёт `app/routers/assets_router.py` с `ETag`). Шаги `python -m zipfile` в `Dockerfile` и `CLAUDE.md` убраны. Сломанный `pylib/mc` не даёт серверу стартовать.
3. `static/js/ide/mc-api.js` теперь только загружает манифест. `completion.js` получает его через `useMcApi()`. Если перевода в `mc-docs.js` нет, показывается docstring. Без манифеста `staticKnows()` = false, и дерево `mc` отвечает Jedi.
4. Приёмка: `tests/test_assets.py` (в копии `pylib` появляется `build_tower`, она попадает в `mc.zip` и манифест, Jedi её дополняет и даёт подпись) и `completion.test.js` (новая функция без текстов в `mc-docs.js` есть в `mc.`, `mc.world.`, `from mc.world import`, в подписи и при наведении).

Вариант «манифест строит языковой воркер» отклонён: с сервера подсказки работают сразу, не дожидаясь Pyodide, а источник тот же — файлы, из которых собран `mc.zip`.

Итоговый рецепт «Новая команда» в `CLAUDE.md` после переезда: плагин → схемы → pylib (функция сразу видна в подсказках IDE) → `npm run gen` → починить то, что подсветил `tsc` (объяснения ошибок) → тексты в `mc-docs.ts` (тест напомнит) → по желанию блок.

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
      ide/          completion, diagnostics, jedi-hints, lang-client, mc-api.ts (загрузка манифеста `mc` с сервера), mc-docs.ts
    shared/         i18n (locale, ui-text, useText), materials
    components/     Toolbar, RunStopButtons, Console, PythonStatus, ProjectPanel, LocaleSwitcher
    features/
      app/          AppLayout + AppHeader: главная шапка каждой страницы (школа, личный кабинет / «Войти» и язык)
      ide/          Ide (бывший EditorShell, бывший app-shell.js): IdeHeader (проект, Старт/Стоп, «Очистить плот»),
                    канвас (children: Blockly или Monaco, у Python — консоль снизу), aside — карточка задания урока справа;
                    run-session.ts; IdePage, MonacoEditor, FileTabs, hints/markers (фаза 5)
      auth/         LoginPage (вход + регистрация), RequireSession
      home/         HomePage (выбор режима)
      blocks/       BlocksPage, BlocklyWorkspace, ErrorMarker, PythonView
  tests/            Vitest; бывшие tests/js/** переезжают сюда
```

`EditorPage` из `app-shell.js` становится пропсами `Ide` (до 2026-12-09 — `EditorShell`): страница отдаёт `load`, `getFiles`, `getEntry`, `explainError`, `project` (`ProjectAdapter`) — тот же контракт, только типизированный.

---

## Фаза 0. Отправная точка (код не меняется) ✅ (2026-12-04)

- `docs/manual-test-checklist.md`: ручной чек-лист всего, что работает сейчас. Минимум: вход, регистрация, выход, refresh после перезагрузки; главная → оба режима; IDE: запуск, `print`, ошибка с объяснением, «Стоп» во время `wait()`, вкладки файлов и `import`, подсказки Jedi, подчёркивание ошибок до запуска, 429 при переполненной очереди; блоки: два стека «когда нажали» одновременно, «ждать», ошибка со стрелкой на блоке, кнопка «Python»; проекты: создать, открыть, автосохранение, 409 при правке в двух вкладках, переименование; переключение ru ↔ pt-br с сохранением работы.
- Git-тег `frontend-vanilla-baseline`.
- ✅ Таблица «Принятые решения» подтверждена Максимом.
- ✅ Чек-лист и тег сделаны.

## Фаза 1. Контракты на бэкенде (до React, полезно само по себе) ✅ (2026-12-04)

1. ✅ `app/openapi_spec.py` (`uv run python -m app.openapi_spec`): выгружает `app.openapi()` в `web/src/api/openapi.json` без запуска сервера.
2. ✅ `app/schemas/errors.py`: `ErrorCode` (три списка: плагин, API, `mc`) — все коды, которые видит клиент (коды плагина из `_CLIENT_ERROR_STATUS`, `queue_full`, `project_changed`, `name_taken`, коды проверок `_checks.py` вроде `not_a_number`…). Тело ошибки (`CommandResult` и ошибки проектов/входа) описано схемой с `code: ErrorCode | None`, ручки ссылаются на неё в `responses=`, чтобы код попал в OpenAPI. Сделано через `FastAPI(responses=ERROR_RESPONSES)`: у каждой операции есть `4XX`/`5XX` с `ErrorResult`.
3. ✅ Тесты: `test_error_codes.py` (`ErrorCode.java`, `src/exceptions.py`, `code="..."` в `app/` и `pylib/mc`, `STUDENT_ERRORS`, `_CLIENT_ERROR_STATUS`, enum в OpenAPI), `test_command_wrappers.py` (команды ⇄ обёртки в `__all__`), `test_openapi_spec.py`.
4. ✅ Поведение API не меняется (проверяют существующие тесты). В OpenAPI вместо стандартного `422` теперь `4XX` с `ErrorResult`: это и есть фактический ответ (`_validation`).
5. ✅ Подсказки `mc` без захардкоженного списка: раздел выше. `CLAUDE.md` обновлён (команды и рецепт «Новая команда»).

## Фаза 2. Каркас `web/` ✅ (2026-12-04)

1. ✅ Vite 8 + React 19 + TS 5.9 strict, react-router 8, ESLint 10 (typescript-eslint, react-hooks, запрет `dangerouslySetInnerHTML`), Prettier, Vitest 5 + Testing Library. **Свой `web/package.json`**, корневой `package.json` остаётся для старых тестов до фазы 3. TypeScript 5.9, а не 7: typescript-eslint и openapi-typescript пока не поддерживают версии новее 6.0.
2. ✅ `vite.config.ts`: `base` `/next/`, прокси `/api`, `/static`, `/docs`, `/openapi.json` на `:8000` (или `MCIDE_API`), COOP/COEP в `server.headers` и `preview.headers`. Проверено curl-ом на dev-сервере.
3. ✅ npm-скрипты: `dev`, `build`, `preview`, `test`, `test:update`, `typecheck`, `lint`, `format`, `format:check`, `gen` (= `gen:spec` бэкенда + `gen:types`). Vitest запускается через `scripts/vitest.mjs`: на Windows из `c:\...` он грузил себя дважды. Тест `tests/api-schema.test.ts` падает, если `schema.ts` устарел.
4. ✅ FastAPI отдаёт `web/dist` по `/next/*` (`app/routers/web_router.py`): файлы сборки, `assets/*` с `immutable`, остальные пути — `index.html`. Тесты — `tests/test_web.py`.
5. ✅ `Dockerfile`: стадия `node:24-slim` (`npm ci && npm run build`), в образ попадает только `dist`. Образ собран.
6. ✅ Заглушка `StatusPage` на `/next/` показывает `crossOriginIsolated`. Заголовки COOP/COEP проверены curl-ом на uvicorn и на Vite. В браузере стоит один раз открыть `/next/` и увидеть «да».

Попутно: схема OpenAPI была невалидной. Pydantic пишет вложенный union команд с объектами в `discriminator.mapping`, на этом падал генератор типов. `app/openapi_spec.install()` убирает такие `mapping` и в `/openapi.json`, и в выгрузке; тест есть.

## Фаза 3. Ядро без React → `web/src/core/` (TS) ✅

**Итог (2026-12-05).** Все 72 модуля из `static/js/` (кроме интерфейса фаз 4–6) перенесены в `web/src/core/` 1-в-1, плюс `worker/pyodide.ts` (тип Pyodide и `loadPyodideFrom`). Тесты `tests/js/**` → `web/tests/core/**`: число тестов и `assert` в каждой паре совпадает (кроме +1 в `programs`, проверка ключей снапшота, и −1 в `ui-text`, тест `data-text` страниц); Python блоков совпадает со старыми снапшотами без обновления; `run.test` идёт через настоящий `pylib/mc`. Blockly 13.5.0 и `monaco-editor` (только типы) — из npm, в сборку не попадают. Проверено в браузере (headless Chrome, `/next/` с временной пробной страницей): изоляция есть, Pyodide с CDN, `print` доходит, «Стоп» прерывает `while True` (~20 мс) и `mc.wait` (~50 мс). Аудиты — `docs/audits/react-phase3-{D,E,final}.md`. После фазы — группа G файла заданий (понятные ошибки блоков, `signatureAt`, таймаут теста). Пункт 4 про `Record<ErrorCode, …>` — по-прежнему отдельной задачей.

Переносить модулями с тестами, по коммиту на группу. JSDoc-типы → TS-типы, логика не меняется.

По заданиям для исполнителя: `docs/PLAN_react_phase3_tasks.md`.

Переход `EXPLANATIONS` на `Record<ErrorCode, …>` (пункт 4) — отдельной задачей после фазы 3: это изменение логики, а не перенос.

1. `protocol`, `config` (только `PYODIDE_URL`, `MC_ZIP_URL`, `HINTS_ZIP_URL`), `shared/locale`, `ui-text`, `materials`.
2. Воркеры: `py-worker`, `lang-worker`, `lang-queue`, `project-files`. Подключение `new Worker(new URL('./py-worker.ts', import.meta.url), { type: 'module' })`; импорт Pyodide с CDN — `import(/* @vite-ignore */ url)`. Проверить вручную запуск и «Стоп» (SharedArrayBuffer).
3. `runner`, `auth` (через сгенерированный клиент), `projects` (`projects-api` заменяется `client.ts`; `project-session`, `python-project`).
4. McConstructor без UI: `registry`, `define`, `program`, `generator-helpers`, `errors` (теперь `Record<ErrorCode, …>`), все `blocks/**`. Blockly из npm.
5. Подсказки IDE: `completion`, `diagnostics`, `jedi-hints`, `lang-client`, `mc-api` (загрузка манифеста с сервера), `mc-docs`. Типы манифеста (`McApi`) описать в TS вручную: это формат `app/assets/mc_api.py`, а не список функций.
6. Тесты `tests/js/**` → Vitest. Снапшоты программ совпадают со старыми без обновления; `run.test.js` (блоки → Python → настоящий `pylib/mc`) работает как раньше.

## Фаза 4. Каркас интерфейса ✅

**Итог (2026-12-09).** Интерфейс на Astryx 0.7.21: тема `school` на основе `neutral` со шрифтом Inter Variable с кириллицей (`@fontsource-variable/inter`, из npm, а не с CDN из-за COEP). `LocaleProvider`/`useText` меняет язык без перезагрузки, выбор языка запоминается. Сессия — `SessionProvider`/`RequireSession`: если проверка входа не прошла, показывается понятная ошибка и кнопка «Попробовать ещё раз». `LoginPage` с регистрацией (ru, pt-br) и `?next=`. `HomePage`. `EditorShell` с компонентами `RunButton`, `PythonStatus`, `Console`, `ProjectPanel`, `ProjectsDialog`, `AccountMenu`, `LocaleSwitcher`; логика запуска без React — `features/shell/run-session.ts`. На тестах web: 963 теста. Проверено в headless Chrome на отдельном API: изоляция, Inter, смена языка и темы, вход и регистрация, «Стоп» на `while True` и `mc.wait`, Ctrl+S и автосохранение, конфликт 409, узкое окно, недоступный API. Аудиты — `docs/audits/react-phase4-{A,B,CD,E,final}.md`, задания — `docs/plans/done/PLAN_react_phase4_tasks.md`.

Перенесено в фазу 6 (сначала стояло «в фазу 5», но фаза 6 теперь идёт раньше, см. ниже): сборка — один чанк больше 500 kB, нужны ленивые маршруты (`React.lazy`) для редакторов. Маршрута редактора под `RequireSession` в `routes.tsx` пока нет. Отдельные тесты иногда упираются в таймаут под нагрузкой и проходят при повторе: если станет мешать, поднять `testTimeout` для тяжёлых файлов. Красный цвет ошибок консоли уже берётся из токена темы (`--color-error`), отдельная настройка не нужна.


1. i18n: `LocaleProvider`, `useText()`; язык меняется **без перезагрузки страницы**, тексты переключаются сразу, работа не теряется (решение Максима 2026-12-09; старый фронт перезагружал страницу).
   Интерфейс — на дизайн-системе Astryx (`@astryxdesign/core`, тема на основе `neutral` со шрифтом Inter с кириллицей), а не перенос `school.css` (решение Максима 2026-12-09). Задания — `docs/plans/done/PLAN_react_phase4_tasks.md`.
2. Сессия: `SessionProvider` (refresh при загрузке), `RequireSession` → редирект на `/login`; `LoginPage` с вкладкой регистрации (`/login#register`), `nextPage()`.
3. `HomePage`.
4. `EditorShell` + компоненты: Toolbar, RunStopButtons (Run активна, когда готовы Python и редактор и ничего не запущено; Stop ждёт конца программы), Console, PythonStatus, ProjectPanel, LocaleSwitcher.
5. Тесты компонентов на RTL для логики кнопок и панели проектов.

## Фаза 5. Python IDE (`/next/ide`) ✅

**Итог (2026-12-11).** `/next/ide` — Python IDE на Astryx: Monaco из npm в ленивом чанке `monaco` (воркер через Vite `?worker`, шрифт JetBrains Mono из npm), тёмная тема `school` как раньше; модель на файл, вкладки, новый файл, переименовать и удалить (правила из `loadPythonRules()`, без TanStack Query); подсказки `mc` и Jedi, подчёркивание ошибок до запуска, смена языка без перезагрузки; панель «Документация» (`core/ide/reference.ts`); проекты Python. Сверх старой страницы (решения Максима 2026-12-10): ошибка запуска объясняется на языке ученика словами Python (`features/python/python-errors.ts`), ниже весь трейсбек, курсор сам переходит к строке в запущенном файле. Карточка на главной ведёт сюда. Проверено в headless Chrome (без мира; пункты с миром — после выкладки). Аудиты — `docs/audits/react-phase5-{A,B,C,D,E,final}.md`, задания — `docs/plans/done/PLAN_react_phase5_tasks.md`.

**Идёт после фазы 6** (решение Максима 2026-12-09: конструктор — приоритет). Что раньше считалось задачей фазы 5, но нужно и конструктору, делает фаза 6: ленивый маршрут редактора под `RequireSession`, разбиение сборки, `EditorPage.dispose` (редактор завершается при уходе со страницы и в `StrictMode`). Фаза 5 повторяет это для `/ide` по образцу `/blocks`.

1. `MonacoEditor`: модель на файл (undo не смешивается), воркеры Monaco через Vite.
2. Вкладки файлов, правила имён из `python-rules` (TanStack Query).
3. Подсказки (`hints`) и подчёркивание ошибок до запуска (`diagnostics`) — на языковом воркере.
4. Запуск, вывод, объяснение ошибки, переход к строке.
5. `ProjectAdapter` Python-проекта.

## Фаза 6. McConstructor (`/next/blocks`) ⬜

**Идёт раньше фазы 5** (решение Максима 2026-12-09: конструктор — приоритет). Поэтому сюда перешли пункты из итога фазы 4: ленивый маршрут (`React.lazy`) под `RequireSession` и разбиение сборки (пункт 5). `ProjectAdapter`, сохранение и открытие проектов — через готовые `EditorShell`, `ProjectPanel` и `core/shared/project-session.ts`. По заданиям: `docs/PLAN_react_phase6_tasks.md`.

1. `BlocklyWorkspace`: до `inject` — `registerRenderer(Blockly)` из `core/constructor/renderer.ts` и `renderer: "mc"` в опциях (значки блока справа, как в `static/js/constructor/workspace.js`); `inject` в `useEffect`, `dispose` при размонтировании; toolbox и категории из `registry`; медиа Blockly из npm-пакета (копировать в сборку, не CDN).
2. Запуск блоков, `PythonStatus`, `ErrorMarker` (стрелка на блоке и вход по `field`).
   **Требование (из фазы 4, 2026-12-09):** язык меняется без перезагрузки страницы, а Blockly берёт свои тексты (`Blockly.setLocale`, `%{BKY_…}` в блоках и тулбоксе) один раз. Поэтому при смене `useLocale().locale` страница блоков должна заново применить тексты и пересоздать или перерисовать рабочую область (сохранить её состояние, `dispose`, `inject`, загрузить состояние обратно), не теряя программу и проект. Выбранный способ (предложение planner, 2026-12-09): область не пересоздаётся — блоки определяются заново на новом языке, тулбокс обновляется, программа перезагружается в ту же область (B2 в `docs/PLAN_react_phase6_tasks.md`).
3. `ProjectAdapter` блоков (`Blockly.serialization.workspaces.save()`, `readProject()` читает старые версии).
4. `docs/adding-a-block.md` переписать под TS (блок — `defineBlock` в `.ts` + строка в `blocks/index.ts`).
5. Маршрут `/blocks` под `RequireSession` ленивым чанком (`React.lazy`), Blockly только в нём; библиотеки — в своих чанках, предупреждения о размере сборки нет (из итога фазы 4).

## Фаза 7. Паритет и переключение ⬜

1. ✅ Паритет по `docs/manual-test-checklist.md` подтвердил Максим (2026-12-16): всё работает.
2. **Приложение остаётся на `/next/`, `/` — под лендинг Максима** (решение Максима 2026-12-16; раньше префикс собирались убрать). Старые страницы `/`, `/login`, `/ide`, `/blocks` убираются; пока лендинга нет, `/` временно (307) ведёт на `/next/`, а `/login`, `/ide`, `/blocks` — на те же страницы под `/next/`. Отдельным коммитом удаляются `static/`, `tests/js/`, корневые `package.json` и `package-lock.json`. `/static/mc.zip`, `/static/mcide.zip` и `/static/mc-api.json` остаются: сервер собирает их из `pylib/`.
3. Обновить `CLAUDE.md` (стек, структура, команды, рецепт «Новая команда» с `npm run gen`), `docs/architecture.md`, `docs/PLAN.md`.
4. Тег `frontend-react-v1`.

---

## Риски и что проверить рано

- **COEP + Vite dev/HMR + Monaco-воркеры:** проверить в фазе 2, что `crossOriginIsolated` истинно и «Стоп» работает до переноса UI.
- **Pyodide в module-воркере после сборки Vite:** импорт с CDN не должен попасть в бандл (`@vite-ignore`), проверить в `npm run build && preview`.
- **Снапшоты генерации:** любое расхождение — баг переезда, не повод обновлять снапшоты.
- **Размер бандла:** Monaco и Blockly только в lazy-чанках своих страниц.
- **Двойная поддержка** старого и нового фронта до фазы 7: правки фронта в это время делать только в `web/`, а в старом — только критичные фиксы.
