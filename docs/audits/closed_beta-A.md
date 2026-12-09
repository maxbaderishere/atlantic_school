# Аудит: closed_beta, группа A (aeec0ac..8356f42)

Итог: ✅ можно закрывать

## Прогон
- `uv run pytest`: 433 прошло, 0 упало, 0 пропущено
- `npm test`: 838 прошло, 0 упало, 0 пропущено
- `cd web && npm run gen`: дерево после него чистое (`git status --porcelain` пуст), `invalid_invite` есть в `web/src/api/schema.ts:758`
- `cd web && npm run typecheck && npm run lint && npm run format:check && npm test && npm run build`: всё зелёное, vitest 19 файлов / 859 тестов прошли
- `uv run alembic heads`: одна голова `7c1e5b9a3d20`
- Мутация, только во временном плагине pytest, код в репозитории не менялся: `claim` сразу делает `commit`. После этого `test_a_refused_registration_keeps_the_invite` падает (400 вместо 201), остальные 12 тестов зелёные. Значит, тест A5 действительно ловит погашение, которое закоммитилось до `create_user`.
- Пробы вне репозитория (временный файл тестов на фикстурах `tests/conftest.py`):
  - гонка: проверка ника проходит, а вставка упирается в уникальный индекс (`nick_taken` подменён на False). Ответ 409, у инвайта `used_at IS NULL`: `create_user` делает `session.rollback()` и этим откатывает и погашение;
  - `ValueError` из `create_user`: исключение уходит из запроса, у инвайта `used_at IS NULL`, потому что сессию закрывает `get_db`. Через API сюда не попасть: `RegisterRequest` проверяет те же правила;
  - код из одних пробелов: 400, `invalid_invite`, `error = "Registration needs an invite code"`;
  - верный код с `"\n"` в конце: 400 (см. nit 1).

## Механика
- 6 коммитов заданий (A1 `00a321c`, A3 `10c5f44`, A2 `89df12f`, A4 `dc4a02c`, A5 `d28e43c`, A6 `c5ebf24`), у каждого сообщение ровно из задания и `Co-Authored-By:` своей модели. Коммиты оркестратора (`d76c0ff`, `0dffa23`, `8356f42`) трогают только файл заданий.
- В каждом коммите только файлы из поля «Файлы» задания. `tests/test_init_db.py` в A1 разрешён уточнением `d76c0ff`.
- Сгенерированное: `openapi.json` и `schema.ts` закоммичены в A2 и совпадают с бэкендом.
- Соглашения: `invalid_invite` есть в `ApiErrorCode` и `src/exceptions.py`. В `_CLIENT_ERROR_STATUS`, `STUDENT_ERRORS` и `ErrorCode.java` его не добавляли, как и требует задание; `test_error_codes.py` зелёный. Секретов нет. Флаг `REGISTRATION_INVITE_REQUIRED` и `.env.example` сделаны по заданию.

## Смысл: на что просили обратить внимание
1. **Атомарность и откат при 409.** Проверено, всё верно.
   - `AuthService.register` (`app/services/auth.py`) сначала гасит код одним условным `UPDATE ... WHERE used_at IS NULL RETURNING id`, потом вызывает `create_user`. Тот коммитит пользователя вместе с погашением, дальше идут `set_used_by`, `_issue` и `commit`.
   - Если `create_user` бросает на предпроверке (`username_taken` / `nick_taken`) или с `ValueError`, коммита не было. Сессию запроса закрывает `get_db` (`async with sessionmaker()`), и close её откатывает.
   - Если бросает на `IntegrityError`, откатывает сам `create_user`.
   - В тестах у каждого запроса своя сессия (`session_override`) на общем соединении `StaticPool`. Откат там настоящий, мутация это подтвердила.
   - Postgres: под READ COMMITTED второй такой же `UPDATE` ждёт блокировку строки. После коммита первого он перепроверяет условие и получает 0 строк, после отката первого гасит код сам. Это описано в docstring `claim`. Живую гонку на Postgres я не запускал: контейнер `db` — рабочая БД Максима. Это пункт 3 задания F1.
2. **Отступления исполнителей.** Оба приемлемы, находками не считаю.
   - `MAX_INVITES_PER_CALL = 100` в `app/services/invites.py` — просто имя для границы из задания.
   - Код из одних пробелов даёт «Registration needs an invite code». Это сходится с нормализацией: после неё код пустой. Статус и `data.code` по контракту те же (400 `invalid_invite`).

## Смысл: остальное
- A1–A6 сделаны по «Сделать» и «Готово, когда», лишнего нет. Миграция повторяет образец `plots`, включая `server_default`. `test_migrations.py` зелёный.
- Тесты проверяют поведение. A4 проверяет, что `bob` не создан. A5 подтверждён мутацией. A6 вводит код в нижнем регистре и с пробелами. `skip`, `.only` и ослабленных `assert` нет.
- `# type: ignore[call-arg]` в `tests/test_config.py:30` повторяет уже принятый в этом файле приём для `_env_file` у pydantic-settings (строки 15 и 21). Находкой не считаю.
- Контракты фронта и воркера не затронуты.

## Находки
| # | Уровень | Задание | Где | Что не так | Как проверить | Предлагаемое задание для исправления |
|---|---|---|---|---|---|---|
| 1 | nit | A1 | `app/services/invites.py:17` (`normalize_invite`) | Убирается только символ U+0020. Табуляция и перевод строки (например, при вставке кода из мессенджера через API) остаются, и верный код получает 400 `invalid_invite`. Форма B1 делает `trim()`, поэтому в браузере это почти не встретится. | `POST /api/auth/register` с `invite_code = <верный код> + "\n"` даёт 400; проба аудита это показала. | sonnet: `app/services/invites.py` — `"".join(code.split()).replace("-", "").upper()`; `tests/test_invites.py` — `hash_invite("\tabcd-efgh\n") == hash_invite("ABCD-EFGH")`. По желанию, на закрытие не влияет. |
