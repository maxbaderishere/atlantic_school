# coding_school_api

Школьная инфраструктура для уроков программирования в Minecraft. Ученик пишет код в браузере, на Python
или блоками, как в Scratch, и этот код строит и меняет мир настоящего Paper-сервера, где ученик
в это время играет.

```python
x, y, z = mc.get_player_pos()
for i in range(10):
    mc.place(x + i, y, z, "gold_block")
mc.message("Готово!")
```

## Что внутри

- **Python IDE** (`/ide`): Monaco-редактор, Python работает прямо в браузере (Pyodide в воркере),
  подсказки и проверка ошибок до запуска (Jedi), кнопка «Стоп», проекты из нескольких файлов.
- **McConstructor** (`/blocks`): блочный язык на Blockly для младших учеников. Блоки превращаются
  в тот же Python и идут тем же путём, ученик Python не видит.
- **Пакет `atlantic_school`** (в коде ученика — `mc`): блоки, существа, эффекты, игрок. Функции
  синхронные, ошибки понятные (`mc.errors`), тексты подсказок на русском и португальском.
- **API на FastAPI**: вход по логину и паролю (JWT + refresh-кука), проекты учеников, очередь
  команд каждого пользователя в Redis.
- **Плагины Paper** (`plugin/`): McIde выполняет команды учеников по очереди (round robin, бюджет блоков
  на тик), Core держит мир школы и плоты, Classroom — правила школы в игре.

## Как идёт команда

```
IDE: Pyodide-воркер ──sync XHR + Bearer JWT──▶ POST /api/execute ──▶ проверка токена ──▶ слот в очереди (Redis)
  ──▶ CommandDispatcher ──▶ WorldService / PlayerService (игрок = ник из токена)
  ──▶ McClient (WebSocket) ──▶ McIde: очередь ученика ──▶ TaskScheduler ──▶ мир
```

Подробнее: IDE — [docs/architecture.md](docs/architecture.md), плагины — [plugin/README.md](plugin/README.md).

## Стек

| Часть | Технологии |
|---|---|
| Бэкенд | Python 3.14, FastAPI, Pydantic v2, SQLAlchemy (async) + Alembic, PostgreSQL, Redis, PyJWT, Argon2id; зависимости через `uv` |
| Плагины | Java 21, Paper API 1.21.4, Gradle, JUnit 5 + MockBukkit |
| IDE | ES-модули без сборки (`static/`), Pyodide, Monaco, Blockly 13 |
| Новый фронт | `web/`: Vite + React 19 + TypeScript, Vitest; переезд по [docs/PLAN_react_migration.md](docs/PLAN_react_migration.md) |
| Сервер | Docker Compose: Paper (`itzg/minecraft-server`, LuckPerms, FastAsyncWorldEdit), api, web (React-фронт и вход сайта), redis, db, caddy (HTTPS) |

## Быстрый старт

Нужны Docker, JDK 21 (или Docker для сборки плагинов) и, для работы без Docker, `uv` и Node 22+.

1. **Настройки.** Скопировать `.env.example` в `.env` и заполнить `RCON_PASSWORD`, `PLUGIN_TOKEN`,
   `JWT_SECRET` (не короче 32 символов) и `POSTGRES_PASSWORD`. Как сгенерировать секреты, написано
   в самом `.env.example`. Там же лимиты для учеников (размер очереди, блоков за запрос и т. п.).

2. **Плагины.** Собрать jar-ы, `docker-compose.yml` подключает `plugin/build/libs` к серверу:

   ```sh
   cd plugin && ./gradlew build
   ```

3. **Запуск.** Сервер Minecraft, API, фронт, Redis и PostgreSQL; `api` сам применяет миграции:

   ```sh
   docker compose up -d
   ```

   Фронт (`web`) и бэкенд (`api`) — разные образы: `docker compose up -d --build web` пересобирает только
   фронт, `--build api` — только бэкенд.

4. **Пользователь.** Пароль команда спросит дважды:

   ```sh
   docker compose exec api python -m app.cli create-user --username maks --nick Steve
   docker compose exec api python -m app.cli set-password --username maks   # сменить пароль
   ```

   Ученик может и сам зарегистрироваться на `/login#register`.

5. Открыть <http://localhost:8080/> (сервис `web`: новый фронт по `/next/`, остальное — из `api`), войти и выбрать Python или блоки. В Minecraft зайти
   на `localhost:25565` под тем же ником.

Swagger — <http://localhost:8000/docs> (Authorize → логин и пароль); JSON-примеры всех команд —
в `app/modules/execution/schemas/command_examples.json`.

### API без Docker

Сервер Minecraft, Redis и БД остаются в Docker, API запускается локально с перезагрузкой.
В `.env` нужен `DATABASE_URL`, у него нет значения по умолчанию.

```sh
uv sync
uv run alembic upgrade head
uv run uvicorn main:app --reload
```

### Новый фронт

```sh
cd web && npm install
npm run dev        # http://localhost:5173/next/, API берётся с :8000
```

### На сервере

Нужен HTTPS: без него браузер не даёт `SharedArrayBuffer`, а на нём держатся «Стоп» и `wait()`.

```sh
docker compose --profile proxy up -d --build   # + caddy; DOMAIN и COOKIE_SECURE=true в .env
```

Всё по шагам: [docs/deploy.md](docs/deploy.md).

## Тесты

```sh
uv run pytest                       # API (SQLite в памяти и fakeredis вместо настоящих сервисов)
npm install && npm test             # блоки McConstructor; npm run test:update обновляет снапшоты
cd web && npm test                  # новый фронт; ещё npm run typecheck и npm run lint
cd plugin && ./gradlew test         # плагины (JUnit + MockBukkit)
```

## Структура

```
main.py          приложение FastAPI
app/             API: роутеры, схемы команд, сервисы, БД и репозитории, вход, клиент плагина
pylib/           пакет ученика atlantic_school и подсказки IDE (сервер сам собирает из него mc.zip)
static/          текущая IDE: Python-редактор, McConstructor, страницы входа и выбора режима
web/             новый фронт на React
plugin/          плагины Paper: api, core, mcide, classroom
migrations/      миграции Alembic
tests/           тесты API (pytest) и фронтенда (node --test)
docs/            планы, архитектура, развёртывание, аудиты
mc/              данные сервера Minecraft в Docker, не в git
```

## Документация

| Документ | О чём |
|---|---|
| [docs/PLAN.md](docs/PLAN.md) | план развития и статусы этапов |
| [docs/architecture.md](docs/architecture.md) | как устроена IDE: воркеры, протокол, «Стоп» |
| [plugin/README.md](plugin/README.md) | плагины: сборка, действия, аргументы, коды ошибок |
| [docs/deploy.md](docs/deploy.md) | развёртывание с HTTPS |
| [docs/adding-a-block.md](docs/adding-a-block.md) | как добавить блок в McConstructor |
| [docs/orchestration.md](docs/orchestration.md) | как идёт большая работа по планам с агентами |
| [CLAUDE.md](CLAUDE.md) | соглашения проекта: новая команда, ошибки, лимиты, проекты |
