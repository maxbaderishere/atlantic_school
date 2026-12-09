# Закрытое тестирование (closed beta) по заданиям

Отдельного плана темы нет: цель и решения — ниже. Одно задание = один коммит. Базовый коммит планирования — `b719b50`.

**Цель.** Пустить до 10 взрослых тестеров (друзей Максима) в школу через интернет: сайт — через ngrok, Minecraft — через playit.gg. Чужой человек не может ни зарегистрироваться без кода, ни зайти в Minecraft с ником, которого нет в БД.

**Решения Максима (2026-12-08), не пересматривать:**
- Хостинг: Minecraft — playit.gg (сервис `playit` в `docker-compose.yml`, профиль `tunnel`, уже есть), сайт — ngrok (HTTPS даёт ngrok, Caddy не нужен).
- Аккаунты: инвайт-коды. `/api/auth/register` только с одноразовым кодом.
- Ники в Minecraft: штатный whitelist Paper, который плагин заполняет из БД. Лимбо и коды привязки (Q1) — не в этой теме.
- Боевые адреса закрытого теста:
  - сайт (ngrok, статический домен): `https://sequel-coherent-celtic.ngrok-free.dev`, IDE — `https://sequel-coherent-celtic.ngrok-free.dev/ide`, `NGROK_DOMAIN=sequel-coherent-celtic.ngrok-free.dev`;
  - Minecraft (playit.gg): `lr-signal.tun.ply.gg`.

**Решения плана** (их можно поменять до старта группы, см. вопросы в конце):
- Код приглашения — 8 символов из алфавита `ABCDEFGHJKLMNPQRSTUVWXYZ23456789` (без `0 O 1 I`), печатается как `ABCD-EFGH`. Перед проверкой код нормализуется: убрать пробелы и `-`, перевести в верхний регистр. В БД — только SHA-256 нормализованного кода, как у refresh-токенов.
- Неверный, использованный или отсутствующий код при включённом флаге → **400** `data.code = "invalid_invite"`. При выключенном флаге (`REGISTRATION_INVITE_REQUIRED=false`) поле `invite_code` игнорируется.
- Сбой регистрации (логин или ник заняты, 409) код не тратит.
- Whitelist синхронизирует плагин действием API `server.whitelist_sync` с **полным** списком ников активных пользователей. Плагин добавляет недостающих (offline-UUID из ника) и удаляет лишних, **кроме операторов сервера**; удалённого игрока онлайн выгоняет.
- API шлёт список при каждом (пере)подключении к плагину и после каждой успешной регистрации. Пользователь из `create-user` (CLI) попадает в whitelist командой `python -m app.cli sync-whitelist` (задание C7) или при следующей синхронизации.
- Страница входа остаётся только на русском, как сейчас (`docs/PLAN.md`, фаза B: «Страница входа пока только на русском»).

**Ответы Максима на вопросы плана (2026-12-08):**
1. Исключений из whitelist не нужно: синхронизация не удаляет только операторов.
2. Плохой инвайт → **400** `invalid_invite`.
3. Нужна команда `python -m app.cli sync-whitelist` → задание C7.
4. Регистр ника: хватит предупреждения в `docs/testers.md` и `docs/deploy.md`.
5. Порт 25565 публиковать только на `127.0.0.1` (playit ходит к `mc:25565` по сети compose) → D1, пункт 4.
6. Отзывы тестеры пишут **Максиму лично в Telegram**. Позже Максим сам сделает Google-форму и добавит ссылку в `docs/testers.md`; в E1 оставить для неё место без ссылки.
7. Команда `disable-user` пока не нужна.

## Правила (читать перед каждым заданием)

1. Трогать только файлы из поля «Файлы» задания. Нашёл баг вне задания — не чинить, допиши строку в отчёт.
2. Соглашения `CLAUDE.md` обязательны: код, комментарии, docstring-и (Google style) и коммиты — на английском; `docs/` и `plugin/README.md` — на русском. Секреты (`NGROK_AUTHTOKEN`) только из `.env`, без значений по умолчанию.
3. Новый код ошибки — только `invalid_invite` (задание A2). Других кодов не добавлять: плагин отвечает уже существующим `bad_request`.
4. Схемы и ручки API поменялись → `cd web && npm run gen` и закоммитить `web/src/api/openapi.json` и `web/src/api/schema.ts` в том же коммите (тест `tests/test_openapi_spec.py` проверяет, что они свежие).
5. Задания, помеченные **⚠ контракт**, меняют API или протокол плагина: имена полей, коды и форма сообщений — ровно как написано. Не совпадает с кодом — остановись и опиши в отчёте.
6. Проверка перед коммитом — команды из поля «Проверка» (таблица в `docs/orchestration.md`); `uv run pytest` — всегда, если задание трогает `app/`, `src/`, `migrations/`, `tests/`. Всё зелёное, иначе не коммитить.
7. Коммит — по `docs/orchestration.md`, «Коммиты»: `git add` и `git commit -m ... -- <пути>` только с путями задания; в конце сообщения пустая строка и `Co-Authored-By:` своей модели.
8. Файл заданий не трогать: статусы ставит оркестратор.
9. Отчёт: номер коммита, что сделано, отступления от задания, вопросы.

---

## Группа A. Инвайт-коды (API)

### ✅ A1. Таблица `invites`, миграция, выдача и погашение кода
- **Исполнитель:** sonnet
- **Зависит от:** —
- **Файлы:** `app/db/models.py`, `migrations/versions/2026_12_08_1200-<rev>_invites.py` (новый; `<rev>` — 12 hex-символов, придумать), `app/repositories/invites.py` (новый), `app/services/invites.py` (новый), `tests/test_invites.py` (новый), `tests/test_init_db.py`
- **Сделать:**
  1. `app/db/models.py`: класс `InviteModel`, `__tablename__ = "invites"`, docstring как у соседних моделей. Поля: `id` (PK), `code_hash: Mapped[str] = mapped_column(String(64), unique=True)`, `created_at` (`DateTime(timezone=True)`, `server_default=func.now()`), `used_at: Mapped[datetime | None]` (`DateTime(timezone=True)`, `default=None`), `used_by: Mapped[int | None]` (`ForeignKey("users.id", ondelete="SET NULL")`, `default=None`).
  2. Миграция руками по образцу `migrations/versions/2026_12_07_1200-4a0cfbe547ca_plots.py`: `down_revision = '4a0cfbe547ca'`, `op.create_table('invites', ...)` с именами ограничений через `op.f(...)` (`pk_invites`, `uq_invites_code_hash`, `fk_invites_used_by_users`), `downgrade` — `op.drop_table('invites')`. `tests/test_migrations.py::test_upgrade_matches_the_models` сверит её с моделью.
  3. `app/repositories/invites.py`, класс `InviteRepository(session)` по образцу `app/repositories/refresh_tokens.py`:
     - `add(code_hash: str) -> None` — добавить и `flush`;
     - `claim(code_hash: str, now: datetime) -> int | None` — одним запросом `update(InviteModel).where(InviteModel.code_hash == code_hash, InviteModel.used_at.is_(None)).values(used_at=now).returning(InviteModel.id)`; вернуть id или None. Один условный `UPDATE` и делает погашение атомарным: в Postgres второй такой же запрос ждёт блокировку строки и после коммита первого уже не находит `used_at IS NULL`. Docstring должен это объяснять;
     - `set_used_by(invite_id: int, user_id: int) -> None`.
  4. `app/services/invites.py`:
     - константы `INVITE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"`, `INVITE_LENGTH = 8`;
     - `normalize_invite(code: str) -> str` — убрать пробелы и `-`, `upper()`;
     - `hash_invite(code: str) -> str` — `hashlib.sha256(normalize_invite(code).encode()).hexdigest()`;
     - `new_invite_code() -> str` — `secrets.choice` из алфавита, вернуть в виде `XXXX-XXXX`;
     - класс `InviteService(session)`: `async create(count: int) -> list[str]` — создать `count` кодов (1 ≤ count ≤ 100, иначе `ValueError`), сохранить их хеши, `commit`, вернуть коды в печатном виде.
  5. `tests/test_invites.py` (фикстуры `session`, `sessions` — из `tests/conftest.py`): создание кода (в БД лежит хеш, не код; `hash_invite("abcd efgh") == hash_invite("ABCD-EFGH")`); формат `new_invite_code()` — `^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$`; `claim` погашает один раз (второй `claim` того же хеша → None, после `commit` первого); `claim` неизвестного хеша → None; `InviteService.create(0)` → `ValueError`.
  6. `tests/test_init_db.py`: в ожидаемое множество таблиц добавить `"invites"`.
- **Готово, когда:** модель, миграция, репозиторий и сервис есть; тесты выше зелёные; `test_migrations.py` зелёный.
- **Проверка:** `uv run pytest`
- **Коммит:** `Add single-use invite codes: table, migration and service`

### ✅ A2. ⚠ контракт: регистрация только по коду, `invalid_invite`, флаг `REGISTRATION_INVITE_REQUIRED`
- **Исполнитель:** sonnet
- **Зависит от:** A1
- **Файлы:** `app/config.py`, `app/schemas/auth.py`, `app/schemas/errors.py`, `src/exceptions.py`, `app/exception_handlers.py`, `app/services/auth.py`, `app/routers/auth_router.py`, `tests/conftest.py`, `tests/test_invites.py`, `tests/test_config.py`, `.env.example`, `web/src/api/openapi.json`, `web/src/api/schema.ts`
- **Сделать:**
  1. `AuthSettings` (`app/config.py`): поле `registration_invite_required: bool = True` с описанием в `Attributes:` («`/api/auth/register` needs a single-use invite code; false for local work»). Переменная окружения — `REGISTRATION_INVITE_REQUIRED`.
  2. `.env.example`: после блока `COOKIE_SECURE` — комментарий и `#REGISTRATION_INVITE_REQUIRED=true` («Registration needs an invite code from `python -m app.cli create-invite`; false lets anyone register, for local work»).
  3. `RegisterRequest` (`app/schemas/auth.py`): `invite_code: Annotated[str | None, Field(max_length=32)] = None`, в `Attributes:` — «Single-use invite code; required unless REGISTRATION_INVITE_REQUIRED is false». В `examples` добавить `"invite_code": "ABCD-EFGH"`.
  4. Код ошибки: `"invalid_invite"` в `ApiErrorCode` (`app/schemas/errors.py`); в `src/exceptions.py` — `class InvalidInviteError(AppError)` с `code = "invalid_invite"` и docstring «The invite code is missing, unknown or already used; answered with 400». В `app/exception_handlers.py` — обработчик `_invalid_invite` → 400 с `{"code": exc.code}` по образцу `_no_plot`, зарегистрировать до `AppError`. В `_CLIENT_ERROR_STATUS` и `pylib` **не** добавлять: это ошибка API, не плагина и не ученика. `ErrorCode.java` не трогать.
  5. `AuthService.register(username, password, mc_nick, invite_code: str | None)` (`app/services/auth.py`):
     - флаг выключен → как сейчас;
     - флаг включён: пустой/None код → `InvalidInviteError("Registration needs an invite code")`; иначе `invite_id = await InviteRepository(session).claim(hash_invite(code), now)`; None → `InvalidInviteError("This invite code is not valid or already used")`;
     - затем `UserService.create_user(...)` (он сам коммитит — вместе с погашением кода); затем `set_used_by(invite_id, user.id)`, `_issue(...)` и `commit`, как сейчас.
     - Если `create_user` бросил (409 или `ValueError`), коммита не было, и сессия запроса откатит погашение при закрытии — код остаётся свободным. Написать это в docstring.
  6. Ручка `register` (`app/routers/auth_router.py`): передать `body.invite_code`; в `responses` добавить `status.HTTP_400_BAD_REQUEST: {"description": "The invite code is missing, unknown or already used"}`; в docstring — строка про 400 `invalid_invite`.
  7. `tests/conftest.py`, фикстура `auth_settings`: добавить `registration_invite_required=False` (старые тесты регистрации в `tests/test_auth.py` идут без кода).
  8. `tests/test_invites.py` — API-часть, обвязка для следующих заданий (имена — ровно такие):
     - фикстура `auth_settings` в этом файле перекрывает общую: та же, что в conftest, но `registration_invite_required=True` (импортировать `SECRET`, `LOGIN_MAX_FAILURES` из `tests.conftest`);
     - `async def new_invite(session: AsyncSession) -> str` — `(await InviteService(session).create(1))[0]`;
     - `NEW_USER = {"username": "alex", "password": "correct-horse", "mc_nick": "Alex_2"}`;
     - `async def register(client, **changes) -> Response` — `client.post("/api/auth/register", json=NEW_USER | changes)`;
     - тесты: с верным кодом → 201, в БД у инвайта `used_by` = id нового пользователя и `used_at` не None; без кода → 400, `data == {"code": "invalid_invite"}`, пользователей нет; с неизвестным кодом `"ZZZZ-ZZZZ"` → 400 `invalid_invite`.
  9. `tests/test_config.py`: тест `test_registration_needs_an_invite_by_default` — `monkeypatch.delenv("REGISTRATION_INVITE_REQUIRED", raising=False)`, `AuthSettings(jwt_secret="x" * 32, _env_file=None).registration_invite_required is True`.
  10. `cd web && npm run gen`.
- **Готово, когда:** `test_error_codes.py`, `test_openapi_spec.py`, `test_auth.py`, `test_invites.py` зелёные; `invalid_invite` есть в `web/src/api/schema.ts`.
- **Проверка:** `uv run pytest`; `cd web && npm run gen` (без изменений после коммита); `cd web && npm run typecheck`
- **Коммит:** `Require a single-use invite code to register`

### ✅ A3. CLI `create-invite`
- **Исполнитель:** sonnet
- **Зависит от:** A1
- **Файлы:** `app/cli.py`, `tests/test_users.py`
- **Сделать:**
  1. Команда `create-invite [--count N]` (по умолчанию 1, `type=int`): через сессию, как `_with_users`, вызвать `InviteService(session).create(count)` (можно обобщить помощник до `_with_session`). Печатать по коду на строку, в конце — строку в stderr: `Created N invite code(s); they are shown only now`. `ValueError` (count вне 1–100) → код выхода 2, как у остальных команд.
  2. Docstring модуля: пример `uv run python -m app.cli create-invite --count 5` и `docker compose exec api python -m app.cli create-invite --count 5`.
  3. `tests/test_users.py` (фикстура `database` уже есть): `test_cli_creates_invites` — `main(["create-invite", "--count", "3"]) == 0`, в stdout три строки по `^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$`, все разные; `test_cli_refuses_too_many_invites` — `--count 101` → 2.
- **Готово, когда:** команда работает, тесты зелёные.
- **Проверка:** `uv run pytest`
- **Коммит:** `Add the create-invite command to the CLI`

### ✅ A4. Тест: код одноразовый
- **Исполнитель:** haiku
- **Зависит от:** A2
- **Файлы:** `tests/test_invites.py`
- **Сделать:** один тест `test_an_invite_works_only_once`.
  - Подготовка: фикстуры `client`, `session` (conftest); `auth_settings` с `registration_invite_required=True`, помощники `new_invite`, `register`, `NEW_USER` — уже в `tests/test_invites.py` (A2). `code = await new_invite(session)`.
  - Действие: `first = await register(client, invite_code=code)`; `second = await register(client, invite_code=code, username="bob", mc_nick="Bob_1")`.
  - Импорты, если их ещё нет в файле: `from sqlalchemy import select`, `from app.db.models import UserModel`.
  - Ожидание: `first.status_code == 201`; `second.status_code == 400`; `second.json()["data"] == {"code": "invalid_invite"}`; пользователя `bob` нет: `(await session.execute(select(UserModel).where(UserModel.username == "bob"))).first() is None`.
  - Запуск: `uv run pytest tests/test_invites.py::test_an_invite_works_only_once`
- **Готово, когда:** тест зелёный, другие тесты не тронуты.
- **Проверка:** `uv run pytest tests/test_invites.py`
- **Коммит:** `Test that an invite code works only once`

### ✅ A5. Тест: занятый ник не тратит код
- **Исполнитель:** haiku
- **Зависит от:** A2
- **Файлы:** `tests/test_invites.py`
- **Сделать:** один тест `test_a_refused_registration_keeps_the_invite`.
  - Подготовка: как в A4; плюс существующий пользователь: `await UserService(session).create_user("maks", "correct-horse", "Steve")` (`from app.services.users import UserService`). `code = await new_invite(session)`.
  - Действие: `taken = await register(client, invite_code=code, mc_nick="steve")`; затем `ok = await register(client, invite_code=code)`.
  - Ожидание: `taken.status_code == 409`, `taken.json()["data"] == {"code": "nick_taken"}`; `ok.status_code == 201`.
  - Запуск: `uv run pytest tests/test_invites.py::test_a_refused_registration_keeps_the_invite`
- **Готово, когда:** тест зелёный. Если он красный — это баг A2: не чинить код, остановиться и описать в отчёте.
- **Проверка:** `uv run pytest tests/test_invites.py`
- **Коммит:** `Test that a refused registration keeps the invite code`

### ✅ A6. Тест: код вводят в любом регистре и с пробелами
- **Исполнитель:** haiku
- **Зависит от:** A2
- **Файлы:** `tests/test_invites.py`
- **Сделать:** один тест `test_the_invite_ignores_case_spaces_and_dashes`.
  - Подготовка: как в A4. `code = await new_invite(session)` (вида `ABCD-EFGH`); `typed = " " + code.replace("-", " ").lower() + " "`.
  - Действие: `response = await register(client, invite_code=typed)`.
  - Ожидание: `response.status_code == 201`.
  - Запуск: `uv run pytest tests/test_invites.py::test_the_invite_ignores_case_spaces_and_dashes`
- **Готово, когда:** тест зелёный.
- **Проверка:** `uv run pytest tests/test_invites.py`
- **Коммит:** `Test that invite codes ignore case and spaces`

---

## Группа B. Форма регистрации

### ✅ B1. Поле «Код приглашения» на `/login#register`
- **Исполнитель:** sonnet
- **Зависит от:** A2
- **Файлы:** `static/login.html`, `static/js/login.js`, `static/js/auth.js`, `web/src/core/auth.ts`
- **Сделать:**
  1. `static/login.html`, форма `#register`: первым полем (до «Логин») — `<label>Код приглашения <input name="invite_code" autocomplete="off" maxlength="32"><small>Его выдаёт Максим, один код — один аккаунт</small></label>`. Тексты только на русском, как вся страница.
  2. `static/js/login.js`: в `register({...})` передавать `invite_code: registerForm.elements.invite_code.value.trim()` и не передавать поле, если оно пустое (сервер с выключенным флагом его игнорирует, со включённым — ответит `invalid_invite`). Предпроверку `check()` не менять: проверяет сервер. `showForm()` фокусирует первое поле — теперь это код, так и надо.
  3. `static/js/auth.js` и `web/src/core/auth.ts` (пара, менять одинаково): в `register` до ветки 409 — ответ 400 с `data.code === "invalid_invite"` → `{ ok: false, field: "invite_code", error: "Код приглашения не подошёл или уже использован." }`. JSDoc-тип аргумента в `auth.js` — добавить `invite_code?: string`. В `auth.ts` тип уже даёт `Schemas["RegisterRequest"]` после A2.
- **Готово, когда:** проверки зелёные; на странице (ручная проверка — в F1) ошибка кода выделяет поле кода.
- **Проверка:** `npm test`; `cd web && npm run typecheck && npm run lint && npm run format:check && npm test && npm run build`
- **Коммит:** `Ask for the invite code on the registration form`

---

## Группа C. Whitelist из БД

### ✅ C1. Плагин: расчёт изменений whitelist (`WhitelistDiff`)
- **Исполнитель:** sonnet
- **Зависит от:** —
- **Файлы:** `plugin/mcide/src/main/java/dev/codingschool/mcide/actions/server/WhitelistDiff.java` (новый), `plugin/mcide/src/test/java/dev/codingschool/mcide/actions/server/WhitelistDiffTest.java` (новый)
- **Сделать:** чистый класс без Bukkit.
  ```java
  public record WhitelistDiff(List<String> add, List<UUID> remove) {
      public record Entry(UUID uuid, String name, boolean op) {}   // name may be null
      public static UUID offlineUuid(String nick)                  // UUID.nameUUIDFromBytes(("OfflinePlayer:" + nick).getBytes(UTF_8))
      public static WhitelistDiff of(Collection<String> nicks, Collection<Entry> current)
  }
  ```
  - `add` — ники из `nicks` в их порядке, чей `offlineUuid` нет среди `current`, без повторов по UUID;
  - `remove` — UUID записей `current` в их порядке, которых нет среди `offlineUuid` ников, **кроме** записей с `op == true`;
  - Javadoc: offline-mode сервер узнаёт игрока по UUID из точного ника, поэтому `Steve` и `steve` — разные игроки, и ник сравнивается с учётом регистра.
  - Тесты (`WhitelistDiffTest`, чистый JUnit 5): `offlineUuid("Steve")` = `UUID.fromString("5627dd98-e6be-3c21-b8a8-e92344183641")`, `offlineUuid("Alex")` = `36532b5e-c442-3dbb-a24c-c7e55d0f979a`; пустой whitelist + `["Steve", "Alex"]` → `add == ["Steve", "Alex"]`, `remove` пуст; запись Steve уже есть → `add == ["Alex"]`; лишняя запись не-оператора → в `remove`; повтор ника в списке добавляется один раз.
- **Готово, когда:** тесты зелёные.
- **Проверка:** `cd plugin && ./gradlew build`
- **Коммит:** `Compute whitelist changes from the list of school nicks`

### ✅ C2. Тест: оператор остаётся в whitelist
- **Исполнитель:** haiku
- **Зависит от:** C1
- **Файлы:** `plugin/mcide/src/test/java/dev/codingschool/mcide/actions/server/WhitelistDiffTest.java`
- **Сделать:** один тест `anOperatorStaysOnTheWhitelist`.
  - Подготовка: обвязки не нужно (класс чистый). `UUID op = new UUID(0, 42); List<WhitelistDiff.Entry> current = List.of(new WhitelistDiff.Entry(op, "Admin", true));`
  - Действие: `WhitelistDiff diff = WhitelistDiff.of(List.of("Steve"), current);`
  - Ожидание: `assertEquals(List.of("Steve"), diff.add()); assertEquals(List.of(), diff.remove());`
  - Запуск: `cd plugin && ./gradlew :mcide:test --tests "dev.codingschool.mcide.actions.server.WhitelistDiffTest"`
- **Готово, когда:** тест зелёный.
- **Проверка:** `cd plugin && ./gradlew :mcide:test --tests "dev.codingschool.mcide.actions.server.WhitelistDiffTest"`
- **Коммит:** `Test that operators stay on the whitelist`

### ✅ C3. ⚠ контракт: плагин, действие `server.whitelist_sync`
- **Исполнитель:** sonnet
- **Зависит от:** C1
- **Файлы:** `plugin/mcide/src/main/java/dev/codingschool/mcide/actions/server/ServerActions.java` (новый), `.../actions/server/WhitelistSyncAction.java` (новый), `.../actions/server/Whitelist.java` (новый), `.../actions/server/BukkitWhitelist.java` (новый), `plugin/mcide/src/main/java/dev/codingschool/mcide/actions/ActionRegistry.java`, `plugin/mcide/src/main/java/dev/codingschool/mcide/McIdePlugin.java`, `plugin/mcide/src/test/java/dev/codingschool/mcide/actions/server/WhitelistSyncActionTest.java` (новый), `tests/test_plugin_actions.py`, `plugin/README.md`
  (`...` = `plugin/mcide/src/main/java/dev/codingschool/mcide`)
- **Сделать:**
  1. Контракт (запрос без `owner`, очередь `api`):
     ```json
     {"id": 9, "action": "server.whitelist_sync", "args": {"nicks": ["Steve", "Alex_2"]}}
     → {"id": 9, "ok": true, "data": {"added": 1, "removed": 0}}
     ```
     `nicks` — полный список, массив строк `[A-Za-z0-9_]{3,16}`, не больше 10000. Не массив, не строка, плохой ник, запрос с `owner` → `bad_request`.
  2. `Whitelist` — интерфейс-шов: `List<WhitelistDiff.Entry> entries()`, `void add(String nick)`, `void remove(UUID uuid)`. `BukkitWhitelist(Server server)`: `entries()` — из `server.getWhitelistedPlayers()` (`op` — `OfflinePlayer.isOp()`); `add` — `server.getOfflinePlayer(nick).setWhitelisted(true)` (в offline-mode Paper не ходит в сеть и даёт offline-UUID; если UUID не равен `WhitelistDiff.offlineUuid(nick)` — `warning` в лог); `remove` — `server.getOfflinePlayer(uuid).setWhitelisted(false)`, а если игрок онлайн — `kick(Component.text("You are not on the school's whitelist any more"))`.
  3. `WhitelistSyncAction(Whitelist whitelist, AuditLog audit, Clock clock)` по образцу `actions/plot/PlotAssignAction.java`: проверка `Request.API_OWNER`, разбор `nicks` через `call.args().raw("nicks")` (в `Args` нет списков), `Task.instant(...)`: `WhitelistDiff.of(...)`, применить, на каждое изменение — запись аудита (`McIdeAudit.SOURCE`, `AuditEntry.Party.API`, действие `whitelist.add` / `whitelist.remove`, цель — `Party(uuid, ник или uuid)`), результат `{"added", "removed"}`.
  4. `ServerActions.register(builder, whitelist, audit, clock)` → `actions.add("server.whitelist_sync", new WhitelistSyncAction(...))` (именно так: строку регистрации ищет `tests/test_plugin_actions.py`). В `ActionRegistry.defaults` — новый параметр `Whitelist whitelist` (null → без действия, как `plots`); обновить вызов в `McIdePlugin` (`new BukkitWhitelist(getServer())`) и все вызовы `defaults(...)` в тестах, если есть (`grep -rn "ActionRegistry.defaults" plugin`).
  5. `WhitelistSyncActionTest` (MockBukkit + фейковый `Whitelist` в самом тесте, как `FakePlots`): синхронизация добавляет и удаляет по `WhitelistDiff` и пишет аудит; повтор того же списка ничего не меняет и не пишет; запрос с `owner = "u1"` → `BAD_REQUEST`; `nicks` = `"Steve"` (не массив) и `["bad nick"]` → `BAD_REQUEST`. Если MockBukkit поддерживает whitelist (`getWhitelistedPlayers`, `setWhitelisted`), добавить тест `BukkitWhitelist`; если нет — не писать и сказать об этом в отчёте.
  6. `tests/test_plugin_actions.py`: `API_OWN_ACTIONS = {"plot.assign", "server.whitelist_sync"}`, комментарий поправить.
  7. `plugin/README.md`: в таблице модулей не трогать; после раздела «Плоты в протоколе» — раздел «### Whitelist в протоколе»: формат выше, кто шлёт и когда (при подключении API и после регистрации), правило «операторов не удаляет», регистр ника, ссылка на `ENABLE_WHITELIST`/`ENFORCE_WHITELIST` в `docker-compose.yml` (задание D1). В «Журнал аудита» — действия `whitelist.add`, `whitelist.remove`.
- **Готово, когда:** плагин собирается, все тесты плагина и `uv run pytest` зелёные.
- **Проверка:** `cd plugin && ./gradlew build`; `uv run pytest tests/test_plugin_actions.py`
- **Коммит:** `Add server.whitelist_sync: the plugin keeps Paper's whitelist to the school's nicks`

### ✅ C4. API: синхронизация при подключении к плагину
- **Исполнитель:** sonnet
- **Зависит от:** C3
- **Файлы:** `app/repositories/users.py`, `app/services/whitelist.py` (новый), `app/infrastructure/mc_client.py`, `main.py`, `tests/test_whitelist.py` (новый), `tests/test_mc_client.py`
- **Сделать:**
  1. `UserRepository.active_nicks() -> list[str]` — `mc_nick` всех `is_active`, отсортировано в Python `sorted(..., key=str.lower)` (порядок не должен зависеть от БД).
  2. `app/services/whitelist.py`: `class WhitelistSync(sessions: async_sessionmaker[AsyncSession], plugin: Mc)` (`Mc` — `app/services/protocols.py`), метод `async sync() -> None`: под `asyncio.Lock` прочитать `active_nicks()` в своей сессии, после сессии — `await plugin.request("server.whitelist_sync", {"nicks": nicks})`; `PluginError` → `logger.warning(...)` без исключения наружу (следующее подключение повторит). Docstring: когда вызывается и почему полный список.
  3. `McClient.set_connect_handler(handler: Callable[[], Awaitable[None]])`: после успешного `auth` в `_ensure_connected` (когда `self._ws` уже присвоен) запустить обработчик **отдельной задачей** (`asyncio.create_task`, учёт в `self._event_tasks`, ошибки — в лог, как `_run_handler`). Вызывать прямо под `_connect_lock` нельзя: обработчик сам шлёт запрос и ждал бы этот замок. Docstring об этом.
  4. `main.py`: `whitelist = WhitelistSync(app.state.sessionmaker, plugin)`, `app.state.whitelist = whitelist`, `plugin.set_connect_handler(whitelist.sync)` — рядом с `set_event_handler`.
  5. Тесты: `tests/test_mc_client.py` — `test_runs_the_connect_handler_after_auth` (по образцу `test_hands_events_to_the_handler`: обработчик ставит `asyncio.Event`, `client.request("world.place", {})`, ждать событие до 2 с; обработчик позвали один раз); `tests/test_whitelist.py` (фикстуры `sessions`, `session`, `plugin` — conftest): два пользователя → `plugin.calls == [("server.whitelist_sync", {"nicks": ["Alex_2", "Steve"]}, None)]`; `plugin.error = PluginConnectionError("down")` → `sync()` не бросает.
- **Готово, когда:** тесты зелёные.
- **Проверка:** `uv run pytest`
- **Коммит:** `Send the school's nicks to the plugin whenever the API connects`

### ✅ C5. Тест: отключённый пользователь не в whitelist
- **Исполнитель:** haiku
- **Зависит от:** C4
- **Файлы:** `tests/test_whitelist.py`
- **Сделать:** один тест `test_a_disabled_user_is_left_out`.
  - Подготовка: фикстуры `sessions`, `session`, `plugin` (`FakePlugin` из `tests/conftest.py`). `await UserService(session).create_user("maks", "secret1", "Steve")`; `alex = await UserService(session).create_user("alex", "secret1", "Alex_2")`; `alex.is_active = False`; `await session.commit()`.
  - Действие: `await WhitelistSync(sessions, plugin).sync()`.
  - Ожидание: `plugin.calls == [("server.whitelist_sync", {"nicks": ["Steve"]}, None)]`.
  - Запуск: `uv run pytest tests/test_whitelist.py::test_a_disabled_user_is_left_out`
- **Готово, когда:** тест зелёный.
- **Проверка:** `uv run pytest tests/test_whitelist.py`
- **Коммит:** `Test that disabled users are left off the whitelist`

### ✅ C6. API: синхронизация после регистрации
- **Исполнитель:** sonnet
- **Зависит от:** A2, C4
- **Файлы:** `app/dependencies.py`, `app/routers/auth_router.py`, `tests/conftest.py`, `tests/test_whitelist.py`
- **Сделать:**
  1. `app/dependencies.py`: `get_whitelist_sync(request) -> WhitelistSync` (из `app.state.whitelist`) и `WhitelistSyncDep`.
  2. Ручка `register`: параметры `background: BackgroundTasks`, `whitelist: WhitelistSyncDep`; после успешной регистрации `background.add_task(whitelist.sync)` — ответ не ждёт плагин.
  3. `tests/conftest.py`: класс `FakeWhitelist` (атрибут `synced: int = 0`, `async sync()` увеличивает его), фикстура `whitelist() -> FakeWhitelist`, в фикстуре `app` — `application.dependency_overrides[get_whitelist_sync] = lambda: whitelist`.
  4. `tests/test_whitelist.py`: `test_registration_syncs_the_whitelist` (фикстуры `client`, `whitelist`; `POST /api/auth/register` с `{"username": "alex", "password": "correct-horse", "mc_nick": "Alex_2"}` — в общем conftest код не нужен → 201, `whitelist.synced == 1`); `test_a_refused_registration_does_not_sync` (`mc_nick` = `"bad nick"` → 422, `whitelist.synced == 0`).
- **Готово, когда:** тесты зелёные, `web/src/api/*` не меняются (`npm run gen` без diff).
- **Проверка:** `uv run pytest`; `cd web && npm run gen` (без изменений)
- **Коммит:** `Sync the whitelist after each registration`

### ✅ C7. CLI `sync-whitelist`
- **Исполнитель:** sonnet
- **Зависит от:** A3, C4
- **Файлы:** `app/cli.py`, `app/services/whitelist.py`, `tests/test_users.py`, `tests/test_whitelist.py`
- **Сделать:**
  1. Команда `sync-whitelist` (без аргументов): своё подключение к плагину — `McClient(settings.plugin_url, settings.plugin_token...)` из `Settings` (точные имена полей и способ закрыть соединение — по `app/config.py` и `app/infrastructure/mc_client.py`; плагин держит несколько сессий одновременно, `server.authenticatedSessions()`), затем та же синхронизация, что у `WhitelistSync`, и закрыть клиент.
  2. В отличие от `WhitelistSync.sync()` (ошибку только пишет в лог), CLI должен **сообщить о сбое**: плагин недоступен или ответил ошибкой → сообщение в stderr и код выхода 1. Сделать без копирования логики: например, `WhitelistSync.push() -> dict` бросает `PluginError` и возвращает ответ плагина, а `sync()` вызывает `push()` и ловит ошибку. Успех → в stdout `Whitelist synced: N nick(s), added A, removed R` (из ответа `{"added", "removed"}` действия `server.whitelist_sync`, C3), код 0.
  3. `create-user` после создания печатает в stderr подсказку: `Run sync-whitelist to let the new user into Minecraft`.
  4. Docstring модуля: примеры `uv run python -m app.cli sync-whitelist` и `docker compose exec api python -m app.cli sync-whitelist`.
  5. Тесты: `tests/test_whitelist.py` — `push()` с `FakePlugin` возвращает ответ плагина и шлёт полный список; при `plugin.error` `push()` бросает, а `sync()` нет. `tests/test_users.py` — `sync-whitelist` с подменённым клиентом (monkeypatch фабрики клиента в `app.cli`) → 0 и строка `Whitelist synced: ...`; клиент бросает `PluginConnectionError` → 1.
- **Готово, когда:** тесты зелёные.
- **Проверка:** `uv run pytest`
- **Коммит:** `Add the sync-whitelist command to the CLI`

---

## Группа D. Инфраструктура: ngrok, whitelist сервера, бэкапы

### ✅ D1. `docker-compose.yml`: ngrok и whitelist сервера
- **Исполнитель:** sonnet
- **Зависит от:** C3
- **Файлы:** `docker-compose.yml`, `.env.example`
- **Сделать:**
  1. Сервис `ngrok` по образцу `playit`: `image: ngrok/ngrok:3` (если такого тега нет — `docker pull ngrok/ngrok:3` падает — взять `ngrok/ngrok:latest` и сказать в отчёте), `container_name: ngrok`, `profiles: ["ngrok"]`, `command: ["http", "api:8000", "--url=${NGROK_DOMAIN:?set NGROK_DOMAIN in .env}"]`, `environment: NGROK_AUTHTOKEN: ${NGROK_AUTHTOKEN:?set NGROK_AUTHTOKEN in .env}`, `depends_on: [api]`, `restart: unless-stopped`. Комментарий над сервисом (английский): HTTPS для сайта без белого IP, ngrok сам терминирует TLS, Caddy не нужен; `docker compose --profile ngrok up -d`; `docs/deploy.md`.
  2. `mc.environment`: `ENABLE_WHITELIST: "TRUE"` и `ENFORCE_WHITELIST: "TRUE"` с комментарием: список ведёт плагин McIde из БД школы (`server.whitelist_sync`), образ сам ник не добавляет (`WHITELIST` не задаём). Сверить имена с документацией `itzg/minecraft-server` (раздел whitelist) и написать в отчёте, что сверено; если без `WHITELIST` образ перезаписывает `whitelist.json` — остановиться и описать.
  3. `.env.example`, после блока playit: комментарий и
     ```
     #NGROK_AUTHTOKEN=
     #NGROK_DOMAIN=sequel-coherent-celtic.ngrok-free.dev
     ```
     (токен — dashboard.ngrok.com → Your Authtoken; домен — Domains, бесплатный статический), а пример `COMPOSE_PROFILES` поменять на `#COMPOSE_PROFILES=tunnel,ngrok`. В комментарии к `COOKIE_SECURE` дописать: true и за ngrok.
  4. `mc.ports`: `"25565:25565"` → `"127.0.0.1:25565:25565"` с комментарием (английский): снаружи игроки заходят через playit (`mc:25565` по сети compose), на хосте — `localhost:25565`; так никто не обходит туннель.
- **Готово, когда:** `docker compose config --quiet` проходит без переменных ngrok в `.env`; `NGROK_AUTHTOKEN=x NGROK_DOMAIN=example.ngrok-free.dev docker compose --profile ngrok config --quiet` проходит. Если первая команда падает из-за `:?` в неактивном профиле — заменить на `${...:-}` у ngrok и написать в отчёте.
- **Проверка:** две команды выше
- **Коммит:** `Add an ngrok tunnel for the site, turn on the server whitelist and keep the game port local`

### ✅ D2. `docs/deploy.md`: закрытый тест через ngrok и playit
- **Исполнитель:** sonnet
- **Зависит от:** A3, C6, C7, D1
- **Файлы:** `docs/deploy.md`
- **Сделать:** по-русски, в стиле файла.
  1. Вступление: два способа — свой домен с Caddy (как сейчас) и туннели без белого IP (ngrok + playit) для закрытого теста. Схема туннелей:
     ```
     браузер ──https──▶ ngrok (sequel-coherent-celtic.ngrok-free.dev) ──http──▶ api:8000
     Minecraft-клиент ──▶ playit.gg (lr-signal.tun.ply.gg) ──▶ mc:25565
     ```
  2. Раздел «Закрытый тест: ngrok и playit»: `.env` (`NGROK_AUTHTOKEN`, `NGROK_DOMAIN=sequel-coherent-celtic.ngrok-free.dev`, `PLAYIT_SECRET_KEY`, `COOKIE_SECURE=true`, `REGISTRATION_INVITE_REQUIRED` не трогать — по умолчанию `true`, `COMPOSE_PROFILES=tunnel,ngrok`); запуск `docker compose up -d --build`; туннель playit настроить на `mc:25565` (как в комментарии сервиса); адреса для тестеров: сайт `https://sequel-coherent-celtic.ngrok-free.dev`, IDE `.../ide`, Minecraft `lr-signal.tun.ply.gg`.
  3. Проверка после запуска: открыть сайт, пройти страницу-предупреждение бесплатного ngrok («Visit Site»), на `/ide` в консоли DevTools `crossOriginIsolated === true`; если `false` — записать, это блокер (заголовки COOP/COEP ставит API, `app/middleware/isolation.py`).
  4. Инвайты: `docker compose exec api python -m app.cli create-invite --count 10`, коды показываются один раз, в БД только хеш.
  5. Whitelist: что делает `ENABLE_WHITELIST`/`ENFORCE_WHITELIST`, что список ведёт плагин (`plugin/README.md`, «Whitelist в протоколе»), что ник в игре — **с тем же регистром букв**, что при регистрации, что после `create-user` нужен `docker compose exec api python -m app.cli sync-whitelist`, что операторов синхронизация не удаляет.
  6. «Что ещё не закрыто»: пункты про whitelist и открытую регистрацию переписать как закрытые для закрытого теста (whitelist из БД, регистрация по коду), оставить: ник в игре не подтверждён паролем (offline-mode: зная ник тестера, можно зайти под ним) — привязка Q1, лимбо. Порт 25565 теперь только на `127.0.0.1` (D1) — отметить как закрытое. Пункт про бэкапы оставить — его закроет D3.
- **Готово, когда:** разделы есть, адреса совпадают с «Решениями Максима» в этом файле.
- **Проверка:** перечитать; ссылки на файлы существуют (`ls` упомянутых путей)
- **Коммит:** `Document the closed beta setup with ngrok and playit`

### ✅ D3. Скрипты бэкапа
- **Исполнитель:** sonnet
- **Зависит от:** D2
- **Файлы:** `scripts/backup.ps1` (новый), `scripts/backup.sh` (новый), `.gitignore`, `docs/deploy.md`
- **Сделать:**
  1. `scripts/backup.ps1` (Windows PowerShell 5.1, хост Максима; запуск из корня репозитория): папка `backups/<yyyy-MM-dd_HHmm>/`;
     - БД: `docker compose exec -T db pg_dump -U mcide -d mcide -Fc -f /tmp/mcide.dump`, затем `docker compose cp db:/tmp/mcide.dump <папка>/mcide.dump` и удалить `/tmp/mcide.dump` в контейнере. **Не** перенаправлять двоичный вывод через `>`: PowerShell 5.1 перекодирует его и портит дамп;
     - мир: `docker compose exec -T mc rcon-cli save-off`, `rcon-cli save-all flush`, затем `Compress-Archive -Path mc\* -DestinationPath <папка>\mc.zip`, и в `finally` — `rcon-cli save-on`;
     - любая команда docker с ненулевым кодом → сообщение и выход с кодом 1 (`$LASTEXITCODE`), `save-on` всё равно выполняется;
     - в конце — путь к папке и размеры файлов.
  2. `scripts/backup.sh` — то же для Linux (`set -euo pipefail`, `trap` для `save-on`, `tar czf mc.tar.gz mc`).
  3. `.gitignore`: `/backups/`.
  4. `docs/deploy.md`: раздел «Бэкапы» (как запустить, что внутри, как восстановить: `docker compose cp` дампа в `db` и `pg_restore --clean --if-exists -U mcide -d mcide`; мир — при остановленном `mc` распаковать в `./mc`); пункт про бэкапы в «Что ещё не закрыто» убрать.
- **Готово, когда:** скрипты разбираются без ошибок; документ обновлён. Настоящий прогон — в F1.
- **Проверка:** `powershell -NoProfile -Command "$e=$null; [void][System.Management.Automation.Language.Parser]::ParseFile('scripts/backup.ps1',[ref]$null,[ref]$e); if ($e) { $e; exit 1 }"`; `bash -n scripts/backup.sh`
- **Коммит:** `Add backup scripts for the database and the world`

---

## Группа D-fix. Исправления после аудита D

Отчёт — `docs/audits/closed_beta-D.md`.

### ✅ D4. Бэкап мира, пока `mc` работает
- **Исполнитель:** sonnet
- **Зависит от:** D3
- **Файлы:** `scripts/backup.ps1`, `scripts/backup.sh` (режим и строка `dir=`), `docs/deploy.md` (только раздел «Бэкапы»)
- **Сделать:** находки 1, 4, 5 аудита.
  1. `scripts/backup.ps1`: `Compress-Archive` в PowerShell 5.1 не читает файлы, которые `mc` держит открытыми на запись (`*.mca`, `session.lock`, `logs/latest.log`), и бэкап мира всегда падает. Заменить на tar из Windows, путь явно — `"$env:SystemRoot\System32\tar.exe"` (в `PATH` может стоять tar из Git Bash с другими флагами): `-czf <папка>\mc.tar.gz mc`; ненулевой `$LASTEXITCODE` → исключение, как у `Invoke-Docker` (можно обобщить помощник до любой команды); `save-on` остаётся в `finally`. Результат в комментарии вверху — `mc.tar.gz`.
  2. Имя папки с секундами, чтобы повторный запуск в ту же минуту не падал на существующем архиве: в `backup.ps1` — `yyyy-MM-dd_HHmmss`, в `backup.sh` (строка `dir=...`) — `+%Y-%m-%d_%H%M%S`. Больше в `backup.sh` ничего не менять.
  3. `scripts/backup.sh`: сделать исполняемым — `git update-index --chmod=+x scripts/backup.sh` (в коммите — режим 100644 → 100755).
  4. `docs/deploy.md`, раздел «Бэкапы»: `mc.zip`/`Compress-Archive`/`Expand-Archive` → `mc.tar.gz`; восстановление мира на Windows — `tar -xzf backups\<папка>\mc.tar.gz` из корня репозитория при остановленном `mc` (архив содержит папку `mc`), на Linux — `tar xzf`.
- **Готово, когда:** в `backup.ps1` нет `Compress-Archive`; скрипты разбираются; `git ls-files -s scripts/backup.sh` показывает `100755`. Запускать скрипт нельзя (рабочие контейнеры Максима) — прогон в F1. Можно проверить tar отдельно на копии: `& "$env:SystemRoot\System32\tar.exe" -czf <scratchpad>\t.tar.gz -C mc plots` → код 0.
- **Проверка:** как у D3; `git ls-files -s scripts/backup.sh`
- **Коммит:** `Archive the world with tar so the backup works while the server runs`

### ✅ D5. `docs/deploy.md`: порт 25565 и `sync-whitelist` в варианте с Caddy
- **Исполнитель:** sonnet
- **Зависит от:** D4
- **Файлы:** `docs/deploy.md`
- **Сделать:** находка 2 аудита. После D1 порт 25565 опубликован только на `127.0.0.1`, а whitelist включён во всех профилях. В варианте со своим доменом и Caddy (схема в начале и раздел про запуск) Minecraft-клиент больше не может зайти напрямую на `<домен>:25565`: поправить схему и текст — игроки снаружи заходят через туннель playit (сервис `playit`, профиль `tunnel`); прямой порт — только если сам поменять `ports` у `mc` в `docker-compose.yml` (тогда туннель можно обойти — сказать об этом). В разделе «После запуска» после `create-user` — строка про `docker compose exec api python -m app.cli sync-whitelist` (без неё новый пользователь не попадёт в whitelist до следующей синхронизации).
- **Готово, когда:** `grep -n 25565 docs/deploy.md` не обещает прямого доступа снаружи без правки compose; `sync-whitelist` после `create-user` есть.
- **Проверка:** перечитать; `grep -n "25565\|sync-whitelist" docs/deploy.md`
- **Коммит:** `Fix the deploy guide: the game port is local and new users need sync-whitelist`

### ✅ D6. `backup.ps1` падает на `-d` в аргументах docker
- **Исполнитель:** sonnet
- **Зависит от:** D4, D5
- **Файлы:** `scripts/backup.ps1`, `docs/deploy.md` (только список `.env` в «Перед первым запуском»)
- **Сделать:** находки 1–3 повторного аудита (`docs/audits/closed_beta-D-fix.md`).
  1. `Invoke-Native` и `Invoke-Docker` с `[Parameter(ValueFromRemainingArguments)]` — расширенные функции: PowerShell разбирает `-d`, `-e`… в их аргументах как префиксы имён параметров, и `pg_dump ... -d mcide` роняет скрипт до первого вызова docker. Переписать обе как простые функции **без `param` и атрибутов**, на `$args`: `function Invoke-Native { $exe, $rest = $args; & $exe @rest; if ($LASTEXITCODE -ne 0) { throw "..." } }`, `function Invoke-Docker { Invoke-Native docker @args }`. Флаги команд не менять.
  2. Если tar упал — удалить недописанный `mc.tar.gz` из папки бэкапа (в `catch`, `Remove-Item -ErrorAction SilentlyContinue`) и в сообщении об ошибке сказать, что папка неполная.
  3. `docs/deploy.md`, «Перед первым запуском» (вариант с Caddy, список `.env`): добавить `PLAYIT_SECRET_KEY` со ссылкой на раздел про playit — команда запуска теперь с профилем `tunnel`, а без ключа compose не стартует.
- **Готово, когда:** прогон копии скрипта с заглушкой docker проходит (ниже). Настоящий скрипт не запускать (рабочие контейнеры Максима).
- **Проверка:** ParseFile, как у D3; затем в scratchpad: папка с копией `scripts/backup.ps1`, маленькой папкой `mc` (пара файлов) и `docker.cmd` (`@echo docker %*` и `@exit /b 0`); там `$env:PATH = "<scratchpad>;$env:PATH"; powershell -NoProfile -File .\backup.ps1` → код 0, напечатаны 6 команд docker с точными аргументами (`compose exec -T db pg_dump -U mcide -d mcide -Fc -f /tmp/mcide.dump`, …, `save-on`), в `backups\<папка>\` есть `mc.tar.gz`. Второй прогон с `docker.cmd`, который на `save-all` отвечает `exit /b 1` → код 1, `save-on` всё равно напечатан.
- **Коммит:** `Fix backup.ps1: pass docker flags like -d through untouched`

---

## Группа E. Инструкция для тестеров

### ✅ E1. `docs/testers.md`
- **Исполнитель:** sonnet
- **Зависит от:** B1, D2, D3
- **Файлы:** `docs/testers.md` (новый), `docs/deploy.md` (только ссылка на `testers.md` в разделе «Закрытый тест»)
- **Сделать:** по-русски, для взрослого, который видит проект впервые. Канал отзывов (ответ Максима): **лично Максиму в Telegram**; Google-форму Максим сделает позже сам.
  1. «Для тестеров»:
     - что это (школа программирования в Minecraft: код в браузере управляет миром);
     - регистрация: `https://sequel-coherent-celtic.ngrok-free.dev/login#register`, страница-предупреждение ngrok — нажать «Visit Site», поле «Код приглашения» — код от Максима, один код — один аккаунт; ник Minecraft — **точно** тот, с которым будешь играть, с тем же регистром букв;
     - Minecraft: Java Edition **1.21.4**, «Сетевая игра» → «Добавить сервер», адрес `lr-signal.tun.ply.gg`; зайти с ником из регистрации; другой ник сервер не пустит (whitelist); пустит не сразу после регистрации — подождать минуту и попробовать снова (если нет — написать в отзывы);
     - что попробовать: `/blocks` (McConstructor: блоки «когда нажали», поставить блок, циклы) и `/ide` (Python: `mc.place(...)`, панель «Документация»), свой плот (`/plot`, `plugin/README.md` «Core: `/plot`» — пересказать коротко: дом, телепорт);
     - браузер: свежий Chrome/Edge/Firefox на компьютере; если «Стоп» или `wait()` не работают — написать;
     - куда писать отзывы: Максиму лично в Telegram (контакт тестеры знают; ник в файл не вписывать); строка «Google-форма: ссылка появится позже» — Максим заменит её сам; что писать (что делал, что ждал, что вышло, скриншот).
  2. «Чек-лист Максима перед сессией»: `git pull`, собрать плагин; `.env` по `docs/deploy.md`; бэкап `scripts/backup.ps1`; `docker compose up -d --build` (профили `tunnel,ngrok`); `docker compose ps` — всё `healthy`/`running`; выдать коды `create-invite`; открыть сайт, пройти предупреждение ngrok, проверить `crossOriginIsolated === true` на `/ide`; зайти в Minecraft через `lr-signal.tun.ply.gg` своим ником; после сессии — бэкап.
- **Готово, когда:** файл есть, адреса и команды совпадают с `docs/deploy.md`, канал отзывов (Telegram Максиму) вписан, место под Google-форму есть.
- **Проверка:** перечитать; все упомянутые пути существуют
- **Коммит:** `Write the closed beta guide for testers and the pre-session checklist`

### ✅ E2. Исправления после аудита E
- **Исполнитель:** sonnet
- **Зависит от:** E1
- **Файлы:** `docs/testers.md`
- **Сделать:** находки 1–4 `docs/audits/closed_beta-E.md`.
  1. Перед разделом о том, что попробовать: сначала зайти в Minecraft — плот выдаётся при первом входе, до этого код из `/ide` и `/blocks` получает ошибку «нет плота» (`no_plot`, 409).
  2. Пример `mc.place(0, 0, 0, "stone")`: координаты считаются от центра **своего плота** в мире плотов, а не от места, где стоит игрок; чтобы увидеть результат — `/plot home`. Сверить формулировку с `plugin/README.md` (разделы про плоты и `/plot`).
  3. Панель «Документация» в `/ide`: слева, по умолчанию скрыта, открывается кнопкой-значком (сверить с `static/ide.html`), а не «справа».
  4. Чек-лист Максима: бэкап работает только при запущенных `db` и `mc` — перенести шаг бэкапа после `docker compose up -d --build` (или «если стек остановлен — сначала `docker compose up -d db mc`»), как в `docs/deploy.md`; добавить разовый шаг «первый раз: туннель playit на `mc:25565`» со ссылкой на раздел `docs/deploy.md`.
- **Готово, когда:** все четыре пункта есть в тексте, утверждения сверены с кодом/README.
- **Проверка:** перечитать; упомянутые пути существуют
- **Коммит:** `Fix the testers guide: join Minecraft first, find blocks on your plot`

---

## Группа F. Ручная проверка (оркестратор)

### F1. Генеральная репетиция
- **Исполнитель:** opus
- **Зависит от:** A–E, D-fix
- **Файлы:** `docs/deploy.md` (только найденные неточности инструкции), `docs/bugs-found.md` (найденные баги)
- **Сделать:** с согласия Максима (перезапуск контейнеров) на его хосте:
  1. `.env` по `docs/deploy.md`, собрать плагин, `docker compose up -d --build` с профилями `tunnel,ngrok`; `docker compose logs ngrok` — туннель на `sequel-coherent-celtic.ngrok-free.dev`.
  2. Через ngrok: предупреждение ngrok → `/login#register`; без кода → «Код приглашения не подошёл…»; с кодом из `create-invite` → вход; обновление страницы не разлогинивает (`COOKIE_SECURE=true`); `crossOriginIsolated === true` на `/ide` и `/blocks`; Pyodide и Blockly грузятся (не мешает ли страница-предупреждение ngrok запросам воркера: `mc.zip`, `/api/execute`).
  3. Гонка кода на Postgres: два одновременных `curl` `register` с одним кодом → один 201, один 400.
  4. Minecraft через `lr-signal.tun.ply.gg`: зарегистрированный ник заходит (и получает плот), незарегистрированный — «not whitelisted»; ник в другом регистре — не пускает (так и задумано); `mc/whitelist.json` содержит ники БД. Пользователь из `create-user` после `sync-whitelist` заходит; с другого компьютера в сети `<ip хоста>:25565` не отвечает (порт только на `127.0.0.1`).
  5. Код из `/ide` и `/blocks` меняет мир.
  6. `scripts/backup.ps1` — дамп и архив появились; `pg_restore --list` читает дамп.
- **Готово, когда:** все пункты пройдены или найденное записано (`docs/bugs-found.md`, задания исправлений).
- **Проверка:** ручная
- **Коммит:** `Record the closed beta dress rehearsal` (если менялись документы)

---

## Группа Z. Закрытие (оркестратор)
- аудит групп и итоговый (`docs/audits/closed_beta-<группа>.md`, `closed_beta-final.md`);
- `docs/PLAN.md`: статусы 2.1 (whitelist из БД, доступ через туннели), фазы 2 (offline-mode и доступ), «Что ещё не закрыто» сверено с `docs/deploy.md`, устаревшие пункты про открытый порт 25565 (аудит D, находка 3); Q1 остаётся открытым;
- `CLAUDE.md`: `scripts/` (бэкапы), `docs/testers.md`, таблица `invites` в `app/db/`, `create-invite` в «Командах», `REGISTRATION_INVITE_REQUIRED` и `NGROK_*` в `.env`, сервис `ngrok` в «Инфраструктуре»;
- файл заданий → `docs/plans/done/`.

---

## Вопросы к Максиму

Отвечены 2026-12-08, ответы — в начале файла («Ответы Максима на вопросы плана»). Новые вопросы исполнителей — сюда.
