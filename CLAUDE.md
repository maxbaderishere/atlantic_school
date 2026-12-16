# coding_school_api

Школьная инфраструктура для уроков программирования в Minecraft. Ученик пишет Python в браузерной IDE, и код управляет миром Paper-сервера. План и статусы — в `docs/PLAN.md` (после каждого этапа обновлять статусы там). Устройство IDE — в `docs/architecture.md`, плагина — в `plugin/README.md`.

**Работа по планам:** большая работа идёт по схеме `docs/orchestration.md`: Opus планирует (`planner`), оркестрирует и проводит аудит (`auditor`), задания делает Sonnet (`task-executor`), отдельные сценарии тестов — Haiku (`test-writer`). Агенты — `.claude/agents/`. В каждой группе задания с тестами на сценарии идут раньше заданий с логикой (см. «Сначала тесты» в «Соглашениях»).

**Приоритет:** проект делается в первую очередь для брата Максима, поэтому блочный язык по типу Scratch важен (фаза B в `docs/PLAN.md`).

## Стек

- **Бэкенд:** Python 3.14, FastAPI, Pydantic v2 + pydantic-settings, PyJWT, redis-py (asyncio), `websockets`; зависимости через `uv`.
- **Плагин McIde:** Java 21, Paper API 1.21.4, Java-WebSocket (перепакован через shadow), Gradle; тесты на JUnit 5 + MockBukkit 4.45.x (последняя линия на paper-api 1.21.4, не обновлять выше без обновления сервера).
- **IDE:** без сборки, ES-модули в `static/js/`; Pyodide, Monaco и Blockly 13 с jsDelivr. Тесты фронтенда — `node --test` (Node 22+), Blockly из npm той же версии (`package.json` ↔ `BLOCKLY_VERSION` в `static/js/config.js`).
- **Новый фронт** (`web/`, переезд по `docs/PLAN_react_migration.md`): Vite 8 + React 19 + TypeScript 5.9 strict, react-router 8, Vitest 5 + Testing Library, ESLint + Prettier. Типы API — `openapi-typescript` из `web/src/api/openapi.json`. Сборку `web/dist` по `/next/*` в Docker отдаёт сервис `web`, без Docker — FastAPI (`app/modules/pages/web_router.py`), пока старые страницы не заменены. Интерфейс — Astryx (`@astryxdesign/core`) с темой `school` на основе `neutral`, шрифт Inter Variable из npm. Python IDE (`/next/ide`) — Monaco из npm в своём чанке `monaco` (воркер через Vite `?worker`), шрифт редактора JetBrains Mono Variable из npm. Расписание (`/next/teacher`) — FullCalendar 7 из npm, только бесплатные плагины.
- **McConstructor** (`/blocks`): блочный язык на Blockly. Блоки → Python → тот же воркер и пакет `atlantic_school` (в коде ученика — `mc`), бэкенд о блоках не знает.
- **Инфраструктура:** `docker-compose.yml`: `mc` (`itzg/minecraft-server`, Paper 1.21.4, offline-mode, LuckPerms, FastAsyncWorldEdit), `api`, `redis`, `db`;
  `web` (`web/Dockerfile`, Caddy, `web/Caddyfile`) — вход сайта в Docker на :8080: сборка `web/` по `/next/*`, остальное в `api`; образы `api` и `web` собираются и перезапускаются отдельно;
  `caddy` (профиль `proxy`, `Caddyfile`, → `web`) и `ngrok` (→ `web`) — HTTPS на сервере, без него нет `SharedArrayBuffer`; развёртывание — `docs/deploy.md`.

## Путь команды

```
IDE: Pyodide-воркер ──sync XHR + Bearer JWT──▶ POST /api/execute ──▶ проверка токена ──▶ слот в очереди (Redis)
  ──▶ CommandDispatcher ──▶ WorldService/PlayerService (player = ник из токена)
  ──▶ McClient (WebSocket, owner = публичный id пользователя) ──▶ McIde: RequestHandler ──▶ очередь владельца
  ──▶ TaskScheduler: round robin, бюджет блоков на тик ──▶ Action.start → Task.step в главном потоке
```

## Структура

```
main.py                 FastAPI-приложение: lifespan создаёт сервисы модулей (McClient, Redis, БД, TokenService, LoginGuard,
                        лимитер, диспетчер) и подключает их роутеры
app/
  cli.py                python -m app.cli create-user / set-password / set-role; openapi_spec.py — openapi.json для web (npm run gen)
  core/                 общее для модулей: config.py (Settings, DatabaseSettings, AuthSettings, Limits, PROJECT_ROOT),
                        db/ (Base, engine, sessionmaker, init_db; models.py — реестр таблиц всех модулей для Alembic),
                        dependencies.py (get_db, DbDep), schemas.py (CommandResult — ответ команд и тело ошибок),
                        errors.py (ErrorCode — все коды data.code: API, плагин, mc), exceptions.py (иерархия AppError),
                        exception_handlers.py (ошибки → HTTP-статусы), isolation.py (COOP/COEP)
  infrastructure/       McClient (WebSocket к плагину: держит соединение, события плагина → обработчик), protocols.py (Mc)
  modules/              по пакету на область; модуль = router, service, repository, models, schemas, dependencies.py;
                        в другой модуль ходят через его сервисы, протоколы и зависимости, не через репозитории и таблицы
    auth/               /api/auth (register, registration, login, refresh, logout, me): tokens (access JWT HS256, User = id + ник),
                        passwords (Argon2id), service (вход, ротация refresh), invites, login_guard (попытки входа); CurrentUserDep
    users/              таблица users (role, name), UserService, roles.py (Role, Actor), whitelist (синхронизация с сервером)
    people/             /api/people (админ): имена и роли; PeopleService — правила смены роли, его же зовёт CLI set-role
    schedule/           /api/groups, /api/lessons: группы, уроки, участники и отзывы; overlap.py — пересечения, series.py — серии,
                        lock.py — общая блокировка записи (только Postgres)
    projects/           /api/projects: таблица, сервис, schemas.py (конверт данных)
    plots/              /api/plot: таблица, PlotService (клетка по спирали, PlotLookup), assignment (player.join → плот →
                        plot.assign), reset (сброс плота)
    execution/          POST /api/execute: schemas/args|commands (дискриминаторы type → name, extra="forbid"),
                        command_examples.json (примеры всех команд: Swagger, тест покрытия), dispatcher, services/
                        (PluginService, world/, player), queue_limiter (Redis), assets/ (mc.zip, mcide.zip и манифест mc
                        из pylib/ на старте сервера, mc_api.py — манифест, router.py отдаёт их)
    pages/              страницы / (выбор режима), /blocks, /ide, /login; web_router.py — сборка web/ по /next/*
pylib/atlantic_school/  пакет ученика (в Pyodide; в коде ученика — `mc`); сервер сам собирает из него /static/mc.zip и манифест /static/mc-api.json
pylib/mcide_hints.py    подсказки IDE от Jedi (языковой воркер, свой Pyodide); mcide_check.py — ошибки до запуска; оба → /static/mcide.zip
migrations/             Alembic (async, render_as_batch); в Docker api запускает alembic upgrade head
static/                 home.html, blocks.html, ide.html, login.html, css, js/ (app-shell, main, login, auth, editor, console,
                        runner, protocol, python-project, worker/py-worker, home, shared/ (materials, locale, ui-text,
                        locale-switcher, projects-api, project-session, project-panel))
  js/ide/               подсказки Python-IDE: mc-api.js (загрузка манифеста mc с сервера), mc-docs.js (тексты ru/pt-br),
                        completion.js (логика без Monaco), jedi-hints.js (ответы Jedi), lang-client.js (воркер Jedi),
                        hints.js (провайдеры Monaco, выбор слоя), reference.js + docs-panel.js (панель «Документация»: справочник mc
                        по модулям из того же манифеста); план — docs/PLAN_ide_hints.md
  js/constructor/       McConstructor: registry, toolbox, categories, program (генерация + строка → блок), define,
                        generator-helpers, renderer ("mc": значки блока справа), errors (объяснения), error-marker (стрелка), project (шов под сохранение);
                        ученик видит только блоки, Python генерируется при запуске;
                        blocks/<категория>/<блок>.js — модуль на блок, blocks/index.js — строка на блок;
                        операции — отдельные блоки без выпадающего списка; тело цикла — g.loopBody (yield в начале прохода);
                        списки — с 1 через pylib/atlantic_school/_lists.py (g.lists())
tests/                  pytest: ручка, токены, лимитер, McClient, CLI, страницы
tests/js/               node --test: примеры блоков, снапшоты программ, контрактный тест реестра, run.test.js
                        (блоки → Python → настоящий pylib/atlantic_school с подменённым сервером), ошибки, проекты, тексты
web/                    React-фронт: src/api (openapi.json, schema.ts — генерируются, types.ts, client.ts),
                        src/core — ядро без React, пары static/js (протокол, воркеры, runner, auth, shared, ide, constructor);
                        src/shared — i18n.tsx (LocaleProvider, useText: язык без перезагрузки), app-link.tsx (ссылки Astryx через роутер), theme-mode.tsx (светлая, тёмная или системная тема, хранится в localStorage);
                        src/components — RunButtons (зелёный Старт, красный Стоп: варианты run и stop темы school), Console, ProjectPanel, ProjectsDialog, AccountMenu, LocaleSwitcher, ResetPlotButton;
                        src/features — app (AppLayout: главная шапка AppHeader над каждой страницей — школа и личный кабинет),
                        auth (SessionProvider, RequireSession, LoginPage), home (CodeBackdrop — фон из строк кода), teacher (панель учителя /teacher: вкладки «Расписание» — schedule/, «Группы», «Люди»; FullCalendar — только в schedule/ScheduleCalendar.tsx, свой чанк), ide (Ide: состояние — хук useIdeSession;
                        IdeHeader светлее главной — слева Старт, Стоп, «Очистить плот» и статус сохранения, справа урок и проект; канвас — children; карточка задания
                        урока справа — aside; пока Python и редактор не готовы, IDE inert под IdeLoading — тёмная полупрозрачная
                        карточка (вариант loading темы school) со спиннером, а при ошибке — «Перезагрузить»; run-session.ts — запуск без React),
                        python (/ide: PythonPage; python-editor.ts — редактор без React: модель на файл, подсказки, подчёркивания,
                        объяснение ошибки и переход к строке запущенного файла; monaco-kit.ts — единственный импорт Monaco и шрифта;
                        FileTabs — вкладки и файлы, DocsPanel — «Документация» из core/ide/reference.ts, python-errors.ts — тексты ошибок для Python), status; src/themes/school — тема Astryx (schoolTheme.ts, остальное генерирует CLI);
                        tests (Vitest), tests/core — пары tests/js;
                        scripts/vitest.mjs — запуск vitest (Windows: регистр буквы диска)
plugin/                 Gradle multi-project, jar-ы в plugin/build/libs; тесты каждой части в <часть>/src/test:
  api/                  общее для плагинов (dev.codingschool.api): сервисы, журнал аудита (audit/), Locales, plots/ (интерфейсы плотов); вшит в jar Core
  core/                 Core: мир школы — сетка и реестр плотов (plots/, сохраняется в plugins/Core/plots.yml),
                        мир plots и его генератор (world/), команда /plot: дом, тп, закрыть, союз (command/);
                        McIde и Classroom зависят от него; план — docs/PLAN_plots.md
  mcide/                McIde: config/, server/, tasks/, actions/ (каркас; world/{blocks,entities,effects}/, player/),
                        rules/ (правила игры), workspace/, protocol/
  classroom/            Classroom: правила школы в игре (/build, потом урок), depend Core, McIde; план — docs/PLAN_classroom.md
docs/                   PLAN.md, architecture.md, design.md (дизайн «Слои», токены — static/css/school.css), deploy.md, adding-a-block.md, mc-ide-summaries.md, orchestration.md;
                        audits/ (отчёты аудитора), plans/done/ (готовые планы тем и файлы заданий)
mc/                     данные сервера в Docker — не трогать, не в git
server/                 старый локальный Paper — легаси, в работе не используется
```

## Команды

```sh
cp .env.example .env                        # заполнить RCON_PASSWORD, PLUGIN_TOKEN, JWT_SECRET (>= 32 символов), POSTGRES_PASSWORD;
                                            # DATABASE_URL — для API/Alembic/CLI вне Docker, без значения по умолчанию
uv sync                                     # зависимости бэкенда, включая dev

uv run pytest                               # тесты API
npm install && npm test                     # тесты блоков McConstructor; npm run test:update — обновить снапшоты
cd web && npm install                       # новый фронт: npm run dev (http://localhost:5173/next/, API с :8000 или MCIDE_API),
                                            # npm test, npm run typecheck, npm run lint, npm run build, npm run gen (типы API)
cd plugin && ./gradlew build                # сборка плагинов (McIde, Classroom) + тесты (JDK 21+); или в Docker, см. plugin/README.md

docker compose up -d                        # mc + api + redis + db + web (api сам применяет миграции); сайт — http://localhost:8080/
docker compose up -d --build web            # пересобрать только фронт (api не трогается); --build api — только бэкенд
docker compose restart mc                   # подхватить новый jar плагина
docker compose --profile proxy up -d --build # на сервере: + caddy с HTTPS (DOMAIN, COOKIE_SECURE=true в .env)

# API локально (mc и redis в Docker)
uv run uvicorn main:app --reload            # IDE на http://localhost:8000/; mc.zip, mcide.zip и манифест mc
                                            # сервер собирает из pylib/ сам (--reload перезапускает после правок)
uv run alembic upgrade head                 # миграции на локальной БД (db в Docker)
uv run python -m app.cli create-user --username maks --nick Steve   # пароль спросит дважды
uv run python -m app.cli set-role --username maks --role admin      # первый админ; учителей назначает админ на сайте
uv run alembic revision --autogenerate -m "..."   # новая миграция после правки app/modules/*/models.py
cd web && npm run gen                       # после правки API: openapi.json (бэкенд) + schema.ts (тесты напомнят)
```

## Соглашения

- **Сначала тесты, потом логика.** Новое поведение начинается с тестов на сценарии ученика или пользователя: что он делает и что видит. Тесты коммитятся до кода и помечаются как ожидаемо падающие: pytest — `@pytest.mark.xfail(strict=True, reason="<задание>")`, Vitest — `it.fails(...)`. Так проверки остаются зелёными, а ложный «зелёный» тест сразу видно. Коммит с логикой снимает метку, и с этого момента тесты должны проходить. Тест не должен ломать typecheck и сборку: то, чего ещё нет, он находит по имени (тип блока в реестре, функция в `mc`), а не через импорт. JUnit так не умеет, поэтому в плагине тест и код идут одним коммитом, но тест пишется первым. Снапшоты (`npm run test:update`) проверяют форму кода, а не сценарий, и тестом-сценарием не считаются.
- Код, комментарии, docstring-и (Google style) и сообщения коммитов — на английском. Документация в `docs/` и `plugin/README.md` — на русском.
- **Плагины.** McIde — код учеников в мире, Classroom — правила школы. Classroom зависит от McIde и общается с ним только через интерфейсы `plugin/api` в `ServicesManager`, не через классы McIde; McIde о Classroom не знает.
- **Модули бэкенда.** Новая область — пакет в `app/modules/<область>/` с теми же файлами (`router.py`, `service.py`, `repository.py`, `models.py`, `schemas.py`, `dependencies.py`), `__init__.py` с описанием области; сервисы создаёт и роутер подключает `main.py`. Другой модуль используется через его сервис, протокол или зависимость, не через репозиторий и таблицы. Общее для всех — только в `app/core/`. Новая таблица — в `models.py` модуля и строкой в реестр `app/core/db/models.py`, иначе её не увидят `init_db` и Alembic.
- **Кто вызывает.** Каждая команда выполняется от имени пользователя из JWT. Player-команды не принимают `player` от клиента: `PlayerService` подставляет ник из токена. В плагин запрос уходит с `owner` = `public_id` пользователя (случайный UUID из `users`, claim `pid` в access JWT): порядковый `users.id` в мир не попадает.
- **Новая команда:**
  1. Плагин: класс `Action` в `plugin/mcide/.../actions/<type>/` (у `world` — в папке области: `world/{blocks,entities,effects}/`). Его `start(Call)` (аргументы в `call.args()`, владелец, рабочая область, метки блоков) возвращает `Task`: `Task.instant(...)` или свой многошаговый `Task`. Зарегистрировать в `register` своей области (`BlockActions`, `EntityActions`, `EffectActions`, `PlayerActions`) под `"<type>.<name>"`.
  2. API: `<Name>Args` в `app/modules/execution/schemas/args/<type>.py` и команда с `name: Literal["<name>"]` в `app/modules/execution/schemas/commands/<type>.py`, плюс в union в `__init__.py`.
  3. pylib: обёртка в `pylib/atlantic_school/<type>.py` и её имя в `__all__` (тест `test_command_wrappers.py`). Подсказки IDE увидят её сами; первая строка docstring и `Args:` — их текст, пока нет перевода в `mc-docs.js`.
  4. `cd web && npm run gen`.
  5. По желанию блок McConstructor: `docs/adding-a-block.md`.

  Поля `args` передаются плагину как есть, поэтому имена должны совпадать.
- **Координаты** в плагине читаются через `call.blockPos(...)` и пишутся в ответ через `call.workspace().toLocal(...)`: это точка расширения под плоты (`workspace/`). Сейчас у всех `WholeWorld`.
- **Очередь.** Работа в плагине идёт только через `TaskScheduler`: `Task.step` тратит не меньше одной единицы `Budget`. Блок, который задание читает или меняет, — одна единица. Если `step` вернул false, бюджет должен быть исчерпан. Лимит очереди (`MAX_QUEUE_SIZE`) проверяют и API (Redis, 429), и плагин (`queue_full`).
- Лимиты для учеников задаются в `.env` и проверяются с двух сторон: в API (`Limits`) и в плагине (`config/Limits`, читает `McIdeConfig`, тест `McIdeConfigTest`). Очистка видимого текста должна совпадать: `app/modules/execution/schemas/args/text.py` ↔ `Texts.java` (тесты `test_text.py` ↔ `TextsTest`).
- Новый код ошибки (плагина, API или `mc`) — сначала в `ErrorCode` (`app/core/errors.py`), тест `test_error_codes.py` сверяет его с `ErrorCode.java`, `app/core/exceptions.py` и `pylib/atlantic_school`. Код плагина, который вызван учеником, нужно ещё добавить в `_CLIENT_ERROR_STATUS` в `app/core/exception_handlers.py`, иначе он станет 502, и в `STUDENT_ERRORS` в `pylib/atlantic_school/_errors.py` (какую ошибку `mc.errors` получит ученик), иначе он станет просто `MinecraftError`.
- `pylib/atlantic_school`: ученик пишет `import atlantic_school as mc`, в браузере прелюдия делает это сама, а `import mc` старых проектов — псевдоним воркера (`_legacy.py`). Функции синхронные, без `await`. Имена не перекрывают builtins. В каждом модуле есть `__all__` без служебных имён. Аргументы проверяются через `_checks.py`. **Ошибки:** ученик получает и ловит ошибки `mc.errors` (`WrongTypeError`, `OutOfWorldError`…, все — `MinecraftError` с `code` и `field`). Служебный `atlantic_school._errors.MCError` несёт код от API и плагина и не выходит наружу: `_client.execute` превращает его в ошибку ученика по `STUDENT_ERRORS` (`raise ... from None`). `mc.zip` и манифест подсказок сервер строит из `pylib/atlantic_school` на старте (`app/modules/execution/assets/`): новая функция в `__all__` сразу видна в подсказках IDE с текстом из docstring, ничего не генерируется руками. Служебный модуль (`__service__ = True`, как `models`) подсказки знают, а панель «Документация» не показывает; служебные аргументы (`__service_params__` в модуле, как `world`) не видны нигде. Ничего про `mc` не хардкодить во фронте — только читать манифест. Тексты на языке ученика — в `static/js/ide/mc-docs.js` (тест напомнит, но подсказки работают и без них), поэтому docstring-и `pylib/atlantic_school`: первая строка и `Args:` — то, что увидит ученик.
- Главный поток IDE никогда не блокируется: Python и синхронные XHR работают только в воркере. Контракт «страница ⇄ воркер» описан только в `static/js/protocol.js`. Вывод ученика вставляется через text nodes, не через `innerHTML`.
- Все ответы получают COOP/COEP: ресурсы с CDN грузить только в CORS-режиме, иначе пропадут `SharedArrayBuffer`, «Стоп» и `wait()`.
- **Вход.** `/api/auth/login` (форма OAuth2: логин + пароль) отдаёт access JWT на 15 минут и ставит refresh-токен в HttpOnly-куку `mcide_refresh` (path `/api/auth`). `/api/auth/register` (JSON) создаёт пользователя и сразу входит так же; форма — `/login#register`. Страница не хранит токены: при загрузке она зовёт `/api/auth/refresh` (`static/js/auth.js`). Refresh вращается при каждом использовании, повтор старого после 30 с отзывает всю цепочку. В БД лежит только SHA-256 refresh-токена. Swagger: Authorize → логин и пароль.
- **Роли и панель учителя.** Роль одна (`users.role`), на ручках панели её проверяют `StaffDep` (учитель или админ) и `AdminDep` (`app/modules/auth/dependencies.py`) — по базе на каждом запросе, не по токену. `admin` даёт и снимает только CLI. Учитель достаёт только своё: фильтр по владельцу стоит в самом запросе, чужое — 404 с тем же телом, что у несуществующего. Любая запись в расписание, группы и роли сначала берёт `ScheduleLock`, потом читает строки заново; пересечения решает только `OverlapChecker`. Новую ручку панели без проверки роли поймает `tests/test_panel_security.py`.
- **McConstructor.** Блок — один модуль `defineBlock({...})` и строка в `blocks/index.js`; в общем коде нет `switch` по типам блоков. Генераторы вызывают только существующие функции `mc` (поле `python`, проверяет тест). Тексты на всех языках из `shared/locale.js` (ru, pt-br), тексты интерфейса — `shared/ui-text.js` и `data-text` в HTML. Входы блоков называются как аргументы функции `mc` заглавными (`x` → `X`): по ним `field` ошибки `mc` находит вход. Новое понятное объяснение ошибки — запись в `constructor/errors.js`. Координаты не округляются в генераторах: это делает `mc`. Ученик Python не видит, но после правки генератора — `npm run test:update` и прочитать diff снапшотов. Стеки «когда нажали» работают одновременно: каждый — генератор, `yield` после блока-команды с `python` и в начале прохода цикла, ждать — `g.pause()` (`yield from pause`), планировщик — `pylib/atlantic_school/_scripts.py`. Блокирующие вызовы (`mc.wait`) в генераторах блоков нельзя: они остановят все скрипты.
  Неверное описание или значение блока — понятная ошибка для разработчика (на английском), а не молчаливая подмена. В `web/` (старый `static/js` — до фазы 7): `defineBlock` проверяет описание (`define.ts`); значение выпадающего списка в shadow-входе задаётся только хелпером на `shadowOption` (`shadowMaterial`, `shadowItem`…): новый блок с выпадающим списком получает такой хелпер, литерал `{ shadow: { type: "mc_…", fields } }` не писать; предупреждение Blockly при загрузке блоков в тестах — ошибка (`failOnBlocklyWarnings` в `web/tests/core/constructor/harness.ts`).
- Новая команда — ещё и пример в `app/modules/execution/schemas/command_examples.json` (тест проверяет, что у каждой команды он есть).
- **Секреты** (пароли, токены, `DATABASE_URL`) только из `.env`, без значений по умолчанию в коде; в `config.py` — `SecretStr`.
- **Проекты.** `projects.data` — конверт `{format, version, ...}`, `format` = язык проекта. `PATCH` с новыми `data` требует `revision` (409 `project_changed`, если проект изменили). Имена файлов Python: идентификатор + `.py`, не модуль stdlib/`mc` (`RESERVED_MODULES`), правила для IDE — `GET /api/projects/python-rules`. Блоки хранятся как
  `Blockly.serialization.workspaces.save()`, Python из них не хранится. Бэкенд проверяет только конверт и размер;
  меняешь формат — подними `version` и научи `readProject()` / `readPythonProject()` читать старый.
  Страница даёт `ProjectAdapter` (`save`, `open`, `reset`, `onChange`) в `startPage({ project })`.
- Тесты API подменяют зависимости через `app.dependency_overrides` (`tests/conftest.py`). Lifespan в тестах не запускается, Redis подменяет `fakeredis`, БД — SQLite в памяти (`aiosqlite`). Миграции проверяет `tests/test_migrations.py`.

<!-- ASTRYX:START -->
Astryx v0.7.21 · 90+ components
CLI: run every command as `npx @astryxdesign/cli@0.7.21 <cmd>` (shown below as `astryx ...`).

SETUP (once, in app entry e.g. main.tsx) — without these, components render unstyled:
  import "@astryxdesign/core/reset.css";
  import "@astryxdesign/core/astryx.css";

WORKFLOW — start every page from a template, never from scratch:
1. `astryx build "<idea>"` — names the template to scaffold from and the parts it lacks.
2. `astryx template <name> <path>` — scaffold it; keep its frame, gap and padding; replace the content.
3. `astryx component <Name>` to read props before using one; `astryx template <Block>` prints a block example to read for a part it lacks. Astryx names differ from other libraries: buttons, badges, tokens and tabs take their text in `label` (Text, Heading and Link take children), booleans start with `is` or `has` (`isOpen`, `isDisabled`), and every input takes `value` and `onChange`.
Changing an existing page? Keep it: skip step 2 and add components inside its sections; read a block example when it helps.

RULES:
- No <div> — components handle all layout and spacing.
- Read `astryx docs layout` before changing a template's frame.
- Dense data = rows (Table, List/Item), not Card-wrapped lists. Badge = counts only.
- Style with component props first, then tokens (var(--color-*|--spacing-*|--radius-*)). No raw hex/px. No StyleX/Tailwind compiler here — don't use xstyle/utility classes directly. Some templates use StyleX and need a compiler plugin; see `astryx docs styling-overview`.
- Palettes and custom colors go through the theme, never :root overrides; so does a denser or roomier app, never gap and padding changes page by page. A change to one kind of part (the sidebar, its selected item, the gaps in a form) is a theme change too, not props on one page. Run `astryx theme add <slug>` to import; in code, extend an imported theme to customize it; `theme eject <slug>` only forks source. See `astryx docs theme`.
- SELF-CHECK: re-read the file; replace any raw <div>/<span>, imported .css/@apply, or hardcoded #hex/px with the component or a token.

`astryx help` lists every command. Key ones beyond the workflow:
  search "<query>"   find any component / hook / doc / template
  discover <words>   integrations you could add
  docs <topic>       getting-started, principles, tokens, theme … (`astryx docs` lists all)
  docs cli           commands and API reference
  docs authoring     build an integration package, and every field it holds
  upgrade --from <old version> --apply   run after a dependency bump
To remove this block, run `astryx init --remove-agents`, which removes it from the agent files at the project root and in the folder you run it in; from any other file it leaves, delete everything from ASTRYX:START to ASTRYX:END.
<!-- ASTRYX:END -->
