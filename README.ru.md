# Atlantic School

[English](README.md) · **Русский** · [Português](README.pt-br.md)

Школа программирования в Minecraft: сайт, API и плагины сервера. Ученик пишет код в браузере, на Python
или блоками, и этот код строит и меняет мир настоящего Paper-сервера, где ученик
в это время играет.

Сайт школы — <https://atlantic-school.com.br/>. Регистрация там по коду приглашения.

```python
x, y, z = mc.get_player_pos()
for i in range(10):
    mc.place(x + i, y, z, "gold_block")
mc.message("Готово!")
```

## Что внутри

**Для ученика**

- **McConstructor** (`/next/blocks`): блочный язык на Blockly для младших учеников. Блоки превращаются
  в тот же Python и идут тем же путём, ученик Python не видит.
- **Python IDE** (`/next/ide`): Monaco-редактор, Python работает прямо в браузере (Pyodide в воркере),
  подсказки и проверка ошибок до запуска (Jedi), кнопка «Стоп», проекты из нескольких файлов.
- **Уроки** в McConstructor: панель справа с теорией, заданиями, подсказками и прогрессом.
- **Галерея** (`/next/gallery`): ученик отправляет проект, админ проверяет, и его видят остальные.
- **Свой плот** в мире Minecraft: код и ручная стройка идут на нём, друзей можно позвать в союз (`/plot`).
- **Личный кабинет** (`/next/account`) с профилем и аватаром.

**Для школы**

- **Лендинг для родителей** (`/`): о курсе и запись на пробный урок через WhatsApp.
- **Панель учителя** (`/next/teacher`): расписание и группы, а для админа ещё люди и проверка галереи.
- **Команды учителя в игре**: `/lesson start` и `/lesson end` для урока из расписания, `/build` разрешает и
  запрещает ручную стройку.

Сайт на португальском (по умолчанию) и русском.

**Внутри**

- **Пакет `atlantic_school`** (в коде ученика — `mc`): блоки, существа, эффекты, игрок. Функции
  синхронные, ошибки понятные (`mc.errors`), тексты подсказок на русском и португальском.
- **API на FastAPI**: вход по логину и паролю (JWT + refresh-кука), роли, проекты, расписание, галерея, плоты
  и очередь команд каждого пользователя в Redis.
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
| Сайт и IDE | `web/`: Vite, React 19, TypeScript, Astryx, Pyodide, Monaco, Blockly 13, FullCalendar, Vitest |
| Сервер | Docker Compose: Paper (`itzg/minecraft-server`, LuckPerms, FastAsyncWorldEdit), api, web (фронт и вход сайта), redis, db, caddy (HTTPS); для теста без белого IP — playit и ngrok |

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
   docker compose exec api python -m app.cli set-role --username maks --role admin   # первый админ
   docker compose exec api python -m app.cli sync-whitelist   # пустить новый ник в Minecraft
   ```

   Ученик может и сам зарегистрироваться на `/next/login#register`. С `REGISTRATION_INVITE_REQUIRED=true`
   в `.env` для этого нужен одноразовый код: `docker compose exec api python -m app.cli create-invite --count 5`.
   Учителей назначает админ на сайте: «Панель учителя» → «Люди».

5. Открыть <http://localhost:8080/next/> (сервис `web`), войти и выбрать Python или блоки. В Minecraft
   Java Edition **1.21.4** зайти на `localhost:25565` под тем же ником:
   при первом входе ученик получает плот, без него код не запустится. Лендинг — <http://localhost:8080/>.

Swagger — <http://localhost:8000/docs> (Authorize → логин и пароль); JSON-примеры всех команд —
в `app/modules/execution/schemas/command_examples.json`.

### API без Docker

Сервер Minecraft, Redis и БД остаются в Docker, API запускается локально с перезагрузкой.
В `.env` нужен `DATABASE_URL`, у него нет значения по умолчанию.

```sh
uv sync
uv run alembic upgrade head
uv run atlantic-school dev
```

Команда `uv run atlantic-school doctor` проверяет подключение к БД, Redis и McIde. После установки зависимостей фронтенда запусти `uv run atlantic-school lessons validate` для проверки файлов уроков и решений. Команды управления аккаунтами перечислены в `uv run atlantic-school --help`.

### Фронтенд

```sh
cd web && npm install
npm run dev        # http://localhost:5173/next/, API берётся с :8000
```

### На сервере

Нужен HTTPS: без него браузер не даёт `SharedArrayBuffer`, а на нём держатся «Стоп» и `wait()`.

```sh
docker compose --profile proxy up -d --build   # + caddy; DOMAIN и COOKIE_SECURE=true в .env
```

Игроки заходят в Minecraft по адресу сервера: нужны запись DNS и открытый порт 25565. Вход — только для ников
из базы (whitelist). Всё по шагам: [docs/deploy.md](docs/deploy.md).

## Тесты и форматирование

```sh
uv run pytest                       # API (SQLite в памяти и fakeredis вместо настоящих сервисов)
npm --prefix web test               # React и блоки McConstructor; test:update в web/ обновляет снапшоты
cd plugin && ./gradlew test         # плагины (JUnit + MockBukkit)

uvx ruff format . && uvx ruff check --fix .   # Python: форматирование и линтер
cd web && npm run format && npm run lint      # фронт: Prettier и ESLint
```

## Структура

```
main.py          приложение FastAPI
app/             API: core (общее), infrastructure (клиент плагина), modules (по пакету на область)
pylib/           пакет ученика atlantic_school и подсказки IDE (сервер сам собирает из него mc.zip)
web/             лендинг, React-приложение, уроки (src/lessons) и тесты (Vitest)
plugin/          плагины Paper: api, core, mcide, classroom
migrations/      миграции Alembic
tests/           тесты API (pytest)
docs/            планы, архитектура, развёртывание, аудиты
scripts/         резервные копии базы и мира
assets/          иконка сервера Minecraft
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
| [docs/writing-lessons.md](docs/writing-lessons.md) | как написать урок |
| [docs/constructor-course.md](docs/constructor-course.md) | курс McConstructor: план встреч для преподавателя |
| [docs/testers.md](docs/testers.md) | закрытое тестирование: инструкция и чек-лист |
| [docs/orchestration.md](docs/orchestration.md) | как идёт большая работа по планам с агентами |
| [CLAUDE.md](CLAUDE.md) | соглашения проекта: новая команда, ошибки, лимиты, проекты |
