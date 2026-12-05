# Desktop-клиент `atlantic-school` по заданиям

Общий план — фаза D в `docs/PLAN.md` (раздел 2.16 и вопросы Q13–Q18). Одно задание = один коммит. Базовый коммит планирования — `aa76e4a`.

**Цель.** Модуль ученика ставится с PyPI как дистрибутив `atlantic-school` (`pip install atlantic-school` / `uv add atlantic-school`), пакет импорта — `atlantic_school`, ученик пишет `import atlantic_school as mc` (решение Максима, 2026-12-05: модуля `mc` верхнего уровня на PyPI нет). Ученик входит командой `atlantic login`, пишет код в своей IDE (VS Code, PyCharm), и `mc.place(...)` управляет миром так же, как в браузерной IDE. Меняется только транспорт: в браузере — синхронный XHR из Pyodide, на компьютере — `urllib` из stdlib. Сервер по-прежнему собирает архив для браузера и манифест подсказок из того же `pylib/atlantic_school` (`app/assets/bundle.py`): один источник для браузера и PyPI.

**Предусловие: тема «сущности и SDK»** (фаза S, `docs/PLAN_entities_sdk_tasks.md`). Переименование `pylib/mc` → `pylib/atlantic_school`, разбиение на подпакеты (`world/{blocks,entities,effects}.py`, `game/`), чтение подпакетов манифестом, команды и события сущностей — там; здесь не расписывается. По её плану служебные модули остаются в корне пакета, а псевдоним `import mc` для старых проектов ставит только воркер браузера (`atlantic_school/_legacy.py`, его не трогать). Эта тема начинается **после** неё. Пути в заданиях написаны в предположении, что после переименования служебные модули остались в корне пакета: `pylib/atlantic_school/_client.py`, `_errors.py`, `_checks.py`, `errors.py`, `utils.py` (с `wait`), а тесты `tests/test_pylib_client.py`, `tests/test_pylib_scripts.py`, `tests/test_error_codes.py`, оба `run_program.py` импортируют `atlantic_school`. **Перед стартом каждой группы оркестратор сверяет пути с кодом**; если тема «сущности и SDK» положила их иначе (например, `wait` в подпакете), — planner в режиме «Группа» поправляет пути этой группы, исполнитель по старым путям не работает. Имена `mc` в тестах (`desktop_mc`, фикстура `mc`, `mc.place`) — это переменная `atlantic_school as mc`, а не модуль.

**До старта группы B Максим утверждает раздел «Контракт»** (вход device flow, коды ошибок, заголовок версии). Это правка API: без «ок» группу B не начинать. Сам подход — device flow — Максим подтвердил 2026-12-05 (Q13).

**Ответы Максима 2026-12-05:** Q13 — device flow; Q14 — страница `/device` только в React (`/next/device`); Q15 — боевой адрес пока неизвестен; Q16 — имя `atlantic-school` свободно (`pypi.org/pypi/atlantic-school`, `atlantic_school`, `atlanticschool` — 404), remote и CI пока нет, аккаунт PyPI заведут; Q17 — файловой блокировки в клиенте достаточно, отдельной политики сессий на сервере нет; Q18 — переводов нет: ошибки, CLI и docstring-и на компьютере по-английски, группа G отменена.

## Правила (читать перед каждым заданием)

1. **Браузер не меняется.** Поведение пакета в Pyodide то же, что после темы «сущности и SDK». Проверки в `tests/test_pylib_client.py`, `tests/test_pylib_scripts.py`, `run.test.js` (`npm test`) и `run.test.ts` (`web/`) не удалять и не ослаблять. Можно менять только их фикстуры, и только там, где это сказано в задании (A1).
2. **`pylib/atlantic_school` — только stdlib и Python ≥ 3.11.** Нельзя использовать зависимости, синтаксис 3.12+ (`type X = ...`, `def f[T]()`, f-строки с теми же кавычками внутри) и API 3.12+. Модули `js`, `pyodide`, `pyodide_js` импортируются **только** в `atlantic_school/_pyodide.py` и внутри функции `_browser_wait` в `atlantic_school/utils.py`. Проверяет E2.
3. **Контракт — как в разделе «Контракт» ниже**: пути, поля, коды, статусы, заголовки, ключи Redis, формат файла. Если задание без отступления от контракта не сделать, остановиться, ничего не коммитить и описать причину в отчёте.
4. **Новый код ошибки** добавляется по «Соглашениям» `CLAUDE.md`: сначала `ErrorCode` (`app/schemas/errors.py`), затем то, что требуют тесты `tests/test_error_codes.py`.
5. **Тесты.**
   - API: `tests/`, фикстуры из `tests/conftest.py` (`client`, `redis` на fakeredis, `session`, `auth`, `user`, `FakePlugin`), подмена через `app.dependency_overrides`.
   - Desktop-часть пакета: `pylib/tests/`, без импорта `app`, `fakeredis`, `httpx` (эти тесты прогоняются на Python 3.11–3.14 без зависимостей сервера, E2). Общие фейки и фикстуры — в `pylib/tests/client_fakes.py`; тест импортирует нужные фикстуры по имени: `from client_fakes import desktop_mc, ok  # noqa: F401`. **`conftest.py` в `pylib/tests/` не создавать**: без `__init__.py` он столкнётся с `tests/conftest.py` по имени модуля.
   - Имена тестов в `pylib/tests/` начинаются с `test_client_` (файлы), чтобы не совпасть с файлами `tests/`.
6. **Секреты.** Токены не печатать, не писать в лог, не класть в текст исключений. Файл учётных данных на POSIX получает права `0600`. Никаких секретов и адресов боевого сервера в коде.
7. **Тексты для ученика** в пакете и CLI — по-английски, как сейчас в модуле ученика. Переводов на компьютере не будет (Q18).
8. **Проверки перед коммитом** (все зелёные, иначе не коммитить), по тому, что задание меняет:
   | Что меняется | Команды |
   |---|---|
   | `app/`, `src/`, `main.py`, `pylib/`, `tests/`, `pyproject.toml` | `uv run pytest` |
   | `static/js/`, `tests/js/` | `npm test` |
   | `web/` | `cd web && npm run typecheck && npm run lint && npm run format:check && npm test && npm run build` |
   | схемы или ручки API | ещё `cd web && npm run gen`, закоммитить `web/src/api/openapi.json` и `web/src/api/schema.ts`, затем проверка `web/` |
9. **Коммит.** `git add` только путей из «Файлов» задания, никогда `git add -A` / `git add .`. Сообщение на английском, в конце пустая строка и `Co-Authored-By:` модели исполнителя (`docs/orchestration.md`, «Коммиты»).

## Контракт

### Транспорт `mc` (группа A, C)

`pylib/atlantic_school/_transport.py`, `__all__: list[str] = []`:

```python
@dataclass(frozen=True)
class Response:
    status: int                    # HTTP status
    text: str                      # body as text
    retry_after: str | None = None # raw Retry-After header

class Transport(Protocol):
    signed_out_message: str        # message of SignedOutError when the token cannot be renewed
    def send(self, body: str) -> Response: ...   # POST /api/execute; network failure -> MCError(code="unavailable")
    def renew_token(self) -> bool: ...           # True when a new access token is ready for the next send

def current() -> Transport: ...    # the transport of this Python, created on first use and kept
def use(transport: Transport | None) -> None: ...  # tests: replace it (None: choose again on next current())
```

Выбор в `current()`: `sys.platform == "emscripten"` → `atlantic_school._pyodide.PyodideTransport`, иначе `atlantic_school._http.HttpTransport` (с C2). Логика повторов (429, один refresh на вызов при 401, разбор `CommandResult` → `MCError`) остаётся в `atlantic_school/_client.py` и общая для обоих.

### Вход: device flow (группа B)

Все ручки — `app/routers/client_auth_router.py`, `APIRouter(prefix="/api/auth", tags=["auth"])`. Ответы с токенами — с заголовком `Cache-Control: no-store`, как `_token_response` в `auth_router.py`. Ошибки — тело `CommandResult` с `data.code`, как везде.

| Ручка | Вход | Ответ |
|---|---|---|
| `POST /api/auth/device/start` | — | 200 `DeviceStartResponse` |
| `POST /api/auth/device/approve` | Bearer access JWT (страница, где ученик вошёл паролем), JSON `DeviceApproveRequest` | 204; 404 `device_code_not_found`; 429 `too_many_attempts` (+ `Retry-After`); 401 без токена |
| `POST /api/auth/device/token` | JSON `DeviceTokenRequest` | 200 `ClientTokenResponse`; 400 `device_pending`; 429 `device_slow_down` (+ `Retry-After` = интервал); 400 `device_expired` (неизвестный, истёкший или уже обменянный код); 401, если пользователь удалён или отключён |
| `POST /api/auth/client/refresh` | JSON `ClientRefreshRequest` | 200 `ClientTokenResponse` (ротация как у куки: `AuthService.refresh`); 401 |
| `POST /api/auth/client/logout` | JSON `ClientRefreshRequest` | 204 (неизвестный токен — тоже 204) |

Отказ Redis в ручках device flow → 503 `device_unavailable`.

Схемы (`app/schemas/auth.py`; у запросов `model_config = ConfigDict(extra="forbid")`):

- `DeviceStartResponse`: `device_code: str`, `user_code: str` (вид `BCDF-GHJK`), `verification_uri: str` (`<base>/device`), `verification_uri_complete: str` (`<base>/device?code=<user_code>`), `expires_in: int` (секунды), `interval: int` (секунды между опросами). `<base>` — `str(request.base_url).rstrip("/")`.
- `DeviceApproveRequest`: `user_code: str` (`max_length=16`).
- `DeviceTokenRequest`: `device_code: str` (`max_length=128`).
- `ClientRefreshRequest`: `refresh_token: str` (`max_length=128`).
- `ClientTokenResponse`: `access_token: str`, `token_type: Literal["bearer"] = "bearer"`, `expires_in: int`, `refresh_token: str`, `refresh_expires_in: int`, `user: UserInfo`.

Хранилище — `app/infrastructure/device_codes.py`, класс `DeviceCodeStore` (Redis, TTL):

- `device_code = secrets.token_urlsafe(32)`; в Redis лежит только его SHA-256 (`hashlib.sha256(code.encode()).hexdigest()`).
- `user_code`: 8 букв из `BCDFGHJKLMNPQRSTVWXZ` (без гласных — не сложится слово), формат `XXXX-XXXX`. Ввод нормализуется `normalize_user_code`: верхний регистр, оставить только буквы; ровно 8 букв → `XXXX-XXXX`, иначе — строка в верхнем регистре как есть (она просто не найдётся).
- Ключи: `mcide:device:<sha256>` — hash с полями `user_code`, `status` (`pending` | `approved`), `user_id` (после подтверждения), `last_poll` (время последнего опроса, `float`); `mcide:device-user-code:<user_code>` — строка `<sha256>`. Оба с TTL `device_code_seconds`.
- Подтверждение и обмен — один раз: после выдачи токенов оба ключа удаляются.
- Подтверждения с неверным кодом считает `LoginGuard` с префиксом `mcide:device-approve-failures:` по id пользователя (те же `login_max_failures` / `login_lock_seconds`).

Настройки в `AuthSettings` (`app/config.py`): `device_code_seconds: PositiveInt = 600`, `device_poll_seconds: PositiveInt = 5`.

### Коды ошибок (группа B)

В `ApiErrorCode` (`app/schemas/errors.py`), классы — в `src/exceptions.py`, статусы — в `app/exception_handlers.py`:

| Код | Класс | Статус |
|---|---|---|
| `device_pending` | `DevicePendingError(DeviceFlowError)` | 400 |
| `device_expired` | `DeviceExpiredError(DeviceFlowError)` | 400 |
| `device_code_not_found` | `DeviceCodeNotFoundError(DeviceFlowError)` | 404 |
| `device_unavailable` | `DeviceUnavailableError(DeviceFlowError)` | 503 |
| `device_slow_down` | `DeviceSlowDownError(TooManyRequestsError)` | 429 + `Retry-After` (уже делает `_too_many_requests`) |
| `client_outdated` | `ClientOutdatedError(AppError)` | 426 |

`DeviceFlowError(AppError)` — база без значения `code` (только аннотация `code: str`), сама не выбрасывается. В `mc`: `client_outdated` → новая ошибка ученика `atlantic_school.errors.ClientOutdatedError(MinecraftError)` в `STUDENT_ERRORS`. Коды `device_*` до `mc` не доходят: их видит только CLI.

### Версия клиента (группа B, C)

- Desktop-клиент шлёт в каждом запросе заголовок `X-Atlantic-Client: <версия пакета>` (например, `0.1.0`) и `User-Agent: atlantic-school/<версия> Python/<major>.<minor>`. Браузерный `mc` заголовок не шлёт.
- Сервер: `ClientSettings.min_client_version: str | None = None` (переменная `MIN_CLIENT_VERSION`, формат `^\d+(\.\d+){0,2}$`). Зависимость `check_client_version` на `/api/execute` и на всём `client_auth_router`: заголовка нет или настройка пустая → пропустить; версия не разбирается или меньше минимальной → `ClientOutdatedError` (426, `client_outdated`) с текстом `atlantic-school <версия> is too old for this server: update it with pip install -U atlantic-school (need <min> or newer)`.
- Протокол `/api/execute` меняется только совместимо: новые поля — необязательные, старые не убираются.

### Файл учётных данных и CLI (группа C, D)

- Папка: `ATLANTIC_CONFIG_DIR`, если задана; иначе Windows — `%APPDATA%\atlantic`, macOS — `~/Library/Application Support/atlantic`, остальные — `$XDG_CONFIG_HOME/atlantic` или `~/.config/atlantic`.
- `credentials.json`: `{"version": 1, "server", "access_token", "refresh_token", "username", "mc_nick"}`. Запись атомарная (временный файл в той же папке + `os.replace`), на POSIX права `0600`. Блокировка — файл `credentials.lock` рядом: `fcntl.flock` (POSIX) / `msvcrt.locking` (Windows).
- **Гонка refresh.** Ротация на сервере отзывает всю цепочку, если старый refresh пришёл позже 30 с после замены. Два скрипта ученика не должны обновлять токен одновременно, поэтому `HttpTransport.renew_token` работает под блокировкой: перечитать файл; если там другой access-токен, чем у этого процесса (его обновил другой процесс), взять его без запроса; иначе обновить через `/api/auth/client/refresh` и записать файл.
- CLI `atlantic` (`atlantic_school._cli:main`): `atlantic login [--server URL] [--no-browser]`, `atlantic logout`, `atlantic whoami`, `atlantic --version`. Коды выхода: 0 — успех, 1 — ошибка, 2 — неверный адрес сервера (и ошибки `argparse`), 130 — Ctrl+C. Сообщения об ошибках — в stderr, остальное — в stdout.
- Адрес сервера: `--server`, иначе `ATLANTIC_SERVER`, иначе адрес из файла учётных данных, иначе `DEFAULT_SERVER` в `atlantic_school/_cli.py` (пока `http://localhost:8000`, боевой — группа H, Q15). Разрешены `https://…` и `http://` только для `localhost`, `127.0.0.1`, `::1`: токены не ходят по сети открытым текстом.

---

## Группа A. Транспорт `mc` за интерфейсом

### A1. `Transport`, `PyodideTransport` и `wait` по платформе
- **Исполнитель:** sonnet
- **Зависит от:** тема «сущности и SDK» (переименование в `atlantic_school`) закрыта
- **Файлы:** `pylib/atlantic_school/_transport.py` (новый), `pylib/atlantic_school/_pyodide.py` (новый), `pylib/atlantic_school/_client.py`, `pylib/atlantic_school/utils.py`, `tests/test_pylib_client.py` (только фикстура `mc`), `tests/test_pylib_scripts.py` (только фикстура `scripts`), `tests/js/constructor/run_program.py`, `web/tests/core/constructor/run_program.py`, `static/js/worker/py-worker.js` (только комментарий), `web/src/core/worker/py-worker.ts` (только комментарии)
- **Сделать:**
  1. `atlantic_school/_transport.py` — как в «Контракте». Модульный docstring: зачем интерфейс (один `mc` для браузера и компьютера). Пока `atlantic_school/_http.py` нет (C2), ветка «не emscripten» в `current()` бросает `MCError("This Python cannot reach the server yet", code="unavailable")` с комментарием `# HttpTransport comes with the desktop client`. `current()` вызывается при каждой команде, а не при импорте: фикстуры тестов подменяют модули до первого вызова.
  2. `atlantic_school/_pyodide.py` (`__all__: list[str] = []`): класс `PyodideTransport`. Сюда **переезжают** из `_client.py` без изменения логики `_URL`, `_REFRESH_URL`, `_TIMEOUT_MS`, `_TOKEN_GLOBAL`, `_send` → метод `send`, `_renew_token` → метод `renew_token`, `_token` → `_token`. Импорты `js`, `XMLHttpRequest`, `JsException` — в начале этого модуля. `send` возвращает `Response(xhr.status, xhr.responseText, xhr.getResponseHeader("Retry-After"))`. `signed_out_message = "Signed out: sign in again and run the program once more"` (текст, который сейчас стоит в `_execute`).
  3. `atlantic_school/_client.py`: остаются `execute`, `_execute`, `_result`, `_error`, `_field`, `_retry_after` и константы `_MAX_ATTEMPTS`, `_DEFAULT_RETRY_AFTER`, `_TOO_MANY_REQUESTS`, `_UNAUTHORIZED`, `_UNPROCESSABLE`, `_SERVICE_UNAVAILABLE`, `_STATUS_CODES` (**`_STATUS_CODES` остаётся в этом файле**: его читает `tests/test_error_codes.py`). Ни одного импорта `js`/`pyodide`. `_execute` берёт `transport = current()` и зовёт `transport.send(body)` / `transport.renew_token()`; при неудачном обновлении — `MCError(transport.signed_out_message, code="signed_out")`. `_result(response: Response)` читает `response.status` / `response.text`, `_retry_after(response: Response)` — `response.retry_after`. Обновить модульный docstring: команды уходят через транспорт `atlantic_school._transport`.
  4. `atlantic_school/utils.py`: убрать импорты `js` и `pyodide_js` из начала модуля, добавить `import sys`, `import time`. `wait`: после `number(seconds, "seconds")` — `if sys.platform == "emscripten": _browser_wait(seconds)`, иначе `if seconds > 0: time.sleep(seconds)`. `time.sleep` вызывать именно так (через модуль): тесты подменяют `time.sleep`. `_browser_wait(seconds: float) -> None` импортирует `pyodide_js` и `from js import Atomics, interruptState` внутри себя, тело — текущие две строки (`Atomics.wait(...)` при `seconds > 0` и `pyodide_js.checkInterrupt()`). Первая строка docstring-а `wait` и раздел `Args:` не меняются (их видит ученик); абзац про реализацию — «в браузере … Atomics, на компьютере — `time.sleep`, Ctrl+C прерывает паузу (`KeyboardInterrupt`)». `Raises:` — как было.
  5. Фикстуры: в `mc` (`tests/test_pylib_client.py`) и `scripts` (`tests/test_pylib_scripts.py`) перед импортом пакета добавить `monkeypatch.setattr(sys, "platform", "emscripten")`. В обоих `run_program.py` в `fake_browser()` первой строкой тела — `sys.platform = "emscripten"  # the package picks its browser transport and wait by the platform`. Оба `run_program.py` остаются одинаковыми байт в байт.
  6. Комментарии: в `static/js/worker/py-worker.js` (строка 8) и `web/src/core/worker/py-worker.ts` (строки 8 и 34) `atlantic_school._client` → `atlantic_school._pyodide`.
- **Готово, когда:** все старые тесты зелёные без правок проверок; `uv run python -c "import sys; sys.path.insert(0, 'pylib'); import atlantic_school as mc; print(len(mc.__all__))"` (из корня, на Windows) печатает число без ошибки импорта; `git grep -nE "^\s*(import|from) (js|pyodide)" -- pylib/atlantic_school` показывает только `_pyodide.py` и `_browser_wait` в `utils.py`; `git diff --no-index tests/js/constructor/run_program.py web/tests/core/constructor/run_program.py` пустой.
- **Проверка:** `uv run pytest`; `npm test`; проверка `web/` (правило 8).
- **Коммит:** `Split the mc transport from the command logic behind a Transport interface`

### A2. Обвязка desktop-тестов `mc` с подменённым транспортом
- **Исполнитель:** sonnet
- **Зависит от:** A1
- **Файлы:** `pylib/tests/client_fakes.py` (новый), `pylib/tests/test_client_logic.py` (новый), `pyproject.toml` (корень)
- **Сделать:**
  1. `client_fakes.py` (модульный docstring: зачем, почему нет `conftest.py` — правило 5):
     - `class FakeTransport`: `signed_out_message = "Signed out: run atlantic login"`; поля `responses: list[Response]`, `renewals: list[bool]`, `sent: list[dict[str, Any]]`, `renew_calls: int = 0`. `send(body)` дописывает `json.loads(body)` в `sent` и возвращает `responses.pop(0)`; `renew_token()` увеличивает `renew_calls` и возвращает `renewals.pop(0)`.
     - `def reply(status: int, body: dict[str, Any], retry_after: str | None = None) -> Response` — `Response(status, json.dumps(body), retry_after)`; `def ok(data: dict[str, Any] | None) -> Response` — `reply(200, {"ok": True, "data": data, "error": None})`.
     - Фикстура `desktop_mc(monkeypatch) -> Iterator[types.ModuleType]`: убрать `atlantic_school` и `atlantic_school.*` из `sys.modules` (`monkeypatch.delitem`, как фикстура `mc` в `tests/test_pylib_client.py`), `sleeps: list[float] = []`, `monkeypatch.setattr(time, "sleep", sleeps.append)`, `import atlantic_school as package`, `transport = FakeTransport()`, `package._transport.use(transport)` (через `from atlantic_school import _transport`), записать `package.transport = transport`, `package.sleeps = sleeps`, `yield`, затем удалить `atlantic_school` и `atlantic_school.*` из `sys.modules`.
  2. `test_client_logic.py` — три теста:
     - `test_a_command_goes_through_the_transport`: `responses = [ok({"x": 1.5, "y": 64.0, "z": -2.0, "yaw": 90.0, "pitch": 0.0})]`; `mc.get_player_pos() == (1.5, 64.0, -2.0, 90.0, 0.0)`; `sent == [{"type": "player", "name": "position", "args": {}}]`.
     - `test_an_expired_token_is_renewed_once_and_the_command_repeated`: `responses = [reply(401, {"ok": False, "data": None, "error": "Access token has expired"}), ok({"changed": True})]`, `renewals = [True]`; `mc.place(0, 64, 0, "stone")` без ошибки; `renew_calls == 1`, `len(sent) == 2`.
     - `test_a_refused_command_raises_the_students_error`: `responses = [reply(400, {"ok": False, "error": "Unknown block 'dirtt'", "data": {"code": "unknown_block"}})]`; `mc.place(0, 64, 0, "dirtt")` бросает `mc.errors.UnknownBlockError` с `code == "unknown_block"`.
  3. Корневой `pyproject.toml`: `testpaths = ["tests", "pylib/tests"]`.
- **Готово, когда:** `uv run pytest pylib/tests -v` — 3 прошли; весь `uv run pytest` зелёный.
- **Проверка:** `uv run pytest`
- **Коммит:** `Test the mc command logic on the desktop with a fake transport`

### A3. Сценарий: очередь полна — ждать по `Retry-After`, затем по умолчанию
- **Исполнитель:** haiku
- **Зависит от:** A2
- **Файлы:** `pylib/tests/test_client_logic.py`
- **Сделать:** один тест в конец файла.
  - **Имя:** `test_a_full_queue_waits_as_told_then_by_default`
  - **Подготовка:** фикстура `desktop_mc` (уже импортирована в файле из `client_fakes`; если `reply` не импортирован, добавить его в тот же импорт). `desktop_mc.transport.responses = [reply(429, {"ok": False, "data": {"code": "queue_full"}, "error": "Too many"}, retry_after="2"), reply(429, {"ok": False, "data": {"code": "queue_full"}, "error": "Too many"}), ok({"changed": True})]`.
  - **Действие:** `desktop_mc.place(0, 64, 0, "stone")`.
  - **Ожидание:** `desktop_mc.sleeps == [2.0, 1.0]`; `len(desktop_mc.transport.sent) == 3`.
- **Готово, когда:** тест проходит.
- **Проверка:** `uv run pytest pylib/tests/test_client_logic.py::test_a_full_queue_waits_as_told_then_by_default -v`
- **Коммит:** `Test that mc on the desktop waits for a full queue`

### A4. Сценарий: текст «вышел из системы» берётся у транспорта
- **Исполнитель:** haiku
- **Зависит от:** A3
- **Файлы:** `pylib/tests/test_client_logic.py`
- **Сделать:** один тест в конец файла.
  - **Имя:** `test_the_signed_out_message_comes_from_the_transport`
  - **Подготовка:** `desktop_mc`; `desktop_mc.transport.responses = [reply(401, {"ok": False, "data": None, "error": "Access token has expired"})]`; `desktop_mc.transport.renewals = [False]`.
  - **Действие:** `desktop_mc.place(0, 64, 0, "stone")` внутри `with pytest.raises(desktop_mc.errors.SignedOutError) as caught:` (добавить `import pytest`, если его нет).
  - **Ожидание:** `str(caught.value) == "Signed out: run atlantic login"`; `caught.value.code == "signed_out"`; `desktop_mc.transport.renew_calls == 1`.
- **Готово, когда:** тест проходит.
- **Проверка:** `uv run pytest pylib/tests/test_client_logic.py::test_the_signed_out_message_comes_from_the_transport -v`
- **Коммит:** `Test that the signed-out message comes from the transport`

### A5. Сценарий: `wait` на компьютере — `time.sleep`
- **Исполнитель:** haiku
- **Зависит от:** A4
- **Файлы:** `pylib/tests/test_client_logic.py`
- **Сделать:** один тест в конец файла.
  - **Имя:** `test_wait_sleeps_on_the_desktop`
  - **Подготовка:** `desktop_mc` (в нём `time.sleep` уже подменён и пишет в `desktop_mc.sleeps`).
  - **Действие:** `desktop_mc.wait(0.5)`, затем `desktop_mc.wait(0)`, затем `desktop_mc.wait(-1)`.
  - **Ожидание:** `desktop_mc.sleeps == [0.5]`; `desktop_mc.transport.sent == []`.
- **Готово, когда:** тест проходит.
- **Проверка:** `uv run pytest pylib/tests/test_client_logic.py::test_wait_sleeps_on_the_desktop -v`
- **Коммит:** `Test that mc.wait sleeps on the desktop`

---

## Группа B. API: device flow, refresh в теле, версия клиента

Начинать только после «ок» Максима на «Контракт». B1–B7 по порядку; B8–B11 — по одному, после B7.

### B1. Коды ошибок, исключения и статусы
- **Исполнитель:** sonnet
- **Зависит от:** —
- **Файлы:** `app/schemas/errors.py`, `src/exceptions.py`, `app/exception_handlers.py`, `web/src/api/openapi.json`, `web/src/api/schema.ts`
- **Сделать:**
  1. `ApiErrorCode`: добавить шесть кодов из таблицы «Коды ошибок».
  2. `src/exceptions.py`: классы из той же таблицы с docstring-ами в стиле файла (Google style, `Attributes: code`). `DeviceFlowError` — `code: str` только аннотацией, без значения (иначе `test_api_error_codes_are_listed` потребует его код). `DeviceSlowDownError(TooManyRequestsError)` берёт `retry_after` в конструкторе, как родитель.
  3. `app/exception_handlers.py`: `_DEVICE_ERROR_STATUS: dict[type[DeviceFlowError], int]` и обработчик `_device_flow` по образцу `_PROJECT_ERROR_STATUS` / `_project` (тело `{"code": exc.code}`); `_client_outdated` → 426 (`status.HTTP_426_UPGRADE_REQUIRED`) с `{"code": "client_outdated"}`. Зарегистрировать оба в `register_exception_handlers` до `AppError`.
  4. `cd web && npm run gen`.
- **Готово, когда:** `tests/test_error_codes.py` зелёный; в `web/src/api/schema.ts` в перечне `ErrorData.code` есть новые коды.
- **Проверка:** `uv run pytest`; проверка `web/`.
- **Коммит:** `Add error codes of the device sign-in and the outdated client`

### B2. `atlantic_school.errors.ClientOutdatedError`
- **Исполнитель:** sonnet
- **Зависит от:** B1
- **Файлы:** `pylib/atlantic_school/errors.py`, `pylib/atlantic_school/_errors.py`, `tests/test_pylib_client.py`, `static/js/ide/mc-docs.js`, `web/src/core/ide/mc-docs.ts`
- **Сделать:**
  1. `errors.py`: `class ClientOutdatedError(MinecraftError)` с docstring `"""This atlantic-school is too old for the server: update it with ``pip install -U atlantic-school``. Code: ``"client_outdated"``."""` (в стиле `SignedOutError`), имя — в `__all__` по алфавиту (первым).
  2. `_errors.py`: импорт и `"client_outdated": ClientOutdatedError` в `STUDENT_ERRORS` (рядом с `"signed_out"`).
  3. `tests/test_pylib_client.py`: строка в параметры `test_a_refused_command_raises_the_students_error_with_its_code_and_field` перед строкой с `brand_new_code`: `(426, {"ok": False, "error": "Update atlantic-school", "data": {"code": "client_outdated"}}, "ClientOutdatedError", "client_outdated", None),`.
  4. Тексты подсказок — рядом с `ServerUnavailableError` в обоих языках в обоих файлах, в том же виде `{ summary: "..." }`:
     - ru: `Версия atlantic-school устарела: обнови её командой pip install -U atlantic-school.`
     - pt-br: `Esta versão do atlantic-school é antiga: atualize com pip install -U atlantic-school.`
- **Готово, когда:** тест «every mc name, argument and class member has a text in every language» зелёный в `npm test` и в `web/`; `uv run pytest` зелёный.
- **Проверка:** `uv run pytest`; `npm test`; проверка `web/`.
- **Коммит:** `Add ClientOutdatedError to mc for an outdated desktop client`

### B3. `DeviceCodeStore` в Redis
- **Исполнитель:** sonnet
- **Зависит от:** B1
- **Файлы:** `app/infrastructure/device_codes.py` (новый), `app/config.py`, `tests/test_device_codes.py` (новый)
- **Сделать:**
  1. `AuthSettings`: `device_code_seconds`, `device_poll_seconds` (контракт) с описанием в `Attributes:`.
  2. `device_codes.py` (образец стиля — `app/infrastructure/login_guard.py`):
     - `USER_CODE_ALPHABET = "BCDFGHJKLMNPQRSTVWXZ"`, `def normalize_user_code(text: str) -> str` (контракт).
     - `@dataclass(frozen=True, slots=True) class DeviceStart: device_code: str; user_code: str; expires_in: int; interval: int`.
     - `class DeviceCodeStore.__init__(self, redis: Redis, ttl_seconds: int, interval_seconds: int, clock: Callable[[], float] = time.time, key_prefix: str = "mcide:device:")`; ключи кода пользователя — `"mcide:device-user-code:"` (контракт).
     - `async def start(self) -> DeviceStart`: новый `user_code` кладётся `SET ... NX EX ttl`; если занят — новый код (до 5 попыток, потом `DeviceUnavailableError`). Затем hash `status=pending`, `user_code`, с тем же TTL.
     - `async def approve(self, user_code: str, user_id: int) -> bool`: `normalize_user_code`; нет ключа или `status != pending` → `False`; иначе `status=approved`, `user_id` → `True`.
     - `async def poll(self, device_code: str) -> int`: нет записи → `DeviceExpiredError("The sign-in code expired: start again")`; `last_poll` есть и `clock() - last_poll < interval` → записать `last_poll`, `DeviceSlowDownError("Polling too fast", retry_after=interval)`; записать `last_poll`; `pending` → `DevicePendingError("Waiting for the code to be confirmed")`; `approved` → удалить оба ключа, вернуть `user_id`.
     - Любой `RedisError` → `DeviceUnavailableError("Sign-in from the app is unavailable, try again later")` (`raise ... from err`).
  3. `tests/test_device_codes.py` (фикстура `redis` из `tests/conftest.py`; часы — маленький класс в тесте с полем `now` и `__call__`): код вида `^[BCDFGHJKLMNPQRSTVWXZ]{4}-[BCDFGHJKLMNPQRSTVWXZ]{4}$`; подтверждение с кодом в нижнем регистре и без дефиса проходит; `poll` неизвестного кода → `DeviceExpiredError`; `poll` до подтверждения → `DevicePendingError`; повторный `poll` сразу → `DeviceSlowDownError` с `retry_after == 5`; после подтверждения `poll` (часы +5) → id пользователя, следующий → `DeviceExpiredError`; неверный `user_code` → `False`; в ключах Redis нет `device_code` в открытом виде, у ключей TTL `0 < ttl <= 600`; Redis, который бросает `RedisConnectionError` (образец `BrokenRedisCalls` в `tests/test_login_guard.py`) → `DeviceUnavailableError`.
- **Готово, когда:** `uv run pytest tests/test_device_codes.py -v` — все прошли; весь `uv run pytest` зелёный.
- **Проверка:** `uv run pytest`
- **Коммит:** `Add the Redis store of device sign-in codes`

### B4. Ручки `device/start` и `device/approve`
- **Исполнитель:** sonnet
- **Зависит от:** B3
- **Файлы:** `app/schemas/auth.py`, `app/routers/client_auth_router.py` (новый), `app/dependencies.py`, `main.py`, `tests/conftest.py`, `tests/test_device_flow.py` (новый), `web/src/api/openapi.json`, `web/src/api/schema.ts`
- **Сделать:**
  1. Схемы `DeviceStartResponse`, `DeviceApproveRequest` (контракт), docstring-и в стиле файла.
  2. `dependencies.py`: `get_device_store(request) -> DeviceCodeStore` (`app.state.device_codes`), `get_device_guard(request) -> LoginGuard` (`app.state.device_guard`), `DeviceStoreDep`, `DeviceGuardDep`.
  3. `main.py` lifespan: `app.state.device_codes = DeviceCodeStore(redis, auth.device_code_seconds, auth.device_poll_seconds)`, `app.state.device_guard = LoginGuard(redis, auth.login_max_failures, auth.login_lock_seconds, key_prefix="mcide:device-approve-failures:")`; `app.include_router(router=client_auth_router)` после `auth_router`.
  4. `client_auth_router.py` (модульный docstring: вход приложения на компьютере по коду, как `gh auth login`):
     - `POST /device/start` → `DeviceStartResponse` (адреса из `request.base_url`, контракт).
     - `POST /device/approve` (`CurrentUserDep`) → `guard.check(user.id)`; `approve(...)` вернул `False` → `guard.failed(user.id)` и `DeviceCodeNotFoundError("No such sign-in code: check it and try again")`; иначе `guard.succeeded(user.id)` и 204.
  5. `tests/conftest.py`: класс `ManualClock` (поле `now: float = 1000.0`, `__call__` возвращает `now`), фикстуры `device_clock() -> ManualClock`, `device_store(redis, device_clock) -> DeviceCodeStore` (`ttl_seconds=600`, `interval_seconds=5`, `clock=device_clock`), `device_guard(redis) -> LoginGuard` (`LOGIN_MAX_FAILURES`, 60, `key_prefix="mcide:device-approve-failures:"`); в фикстуре `app` — подмена `get_device_store` и `get_device_guard`.
  6. `tests/test_device_flow.py`, помощники в начале файла (на них опираются задания B8–B10):
     - фикстура `maks(session) -> UserModel` — `UserService(session).create_user("Maks", PASSWORD, "Steve")`, `PASSWORD = "correct-horse"`;
     - `async def signed_in(client) -> dict[str, str]` — вход `POST /api/auth/login` с `maks` / `PASSWORD`, возвращает `{"Authorization": "Bearer <access_token>"}`;
     - `async def start(client) -> dict[str, Any]` — `POST /api/auth/device/start`, `assert` 200, тело;
     - `async def approve(client, user_code: str, headers: dict[str, str]) -> Response` — `POST /api/auth/device/approve` с `json={"user_code": user_code}`.
     Тесты: `start` отдаёт поля контракта, `verification_uri == "http://test/device"`, `verification_uri_complete == f"http://test/device?code={user_code}"`, `expires_in == 600`, `interval == 5`; подтверждение входа под `maks` → 204; без токена → 401; неизвестный код → 404 и `data.code == "device_code_not_found"`.
  7. `cd web && npm run gen`.
- **Готово, когда:** `uv run pytest tests/test_device_flow.py -v` — все прошли; весь `uv run pytest` зелёный.
- **Проверка:** `uv run pytest`; проверка `web/`.
- **Коммит:** `Add device sign-in start and approval endpoints`

### B5. Ручка `device/token` и вход по подтверждённому коду
- **Исполнитель:** sonnet
- **Зависит от:** B4
- **Файлы:** `app/schemas/auth.py`, `app/services/auth.py`, `app/routers/client_auth_router.py`, `tests/test_device_flow.py`, `web/src/api/openapi.json`, `web/src/api/schema.ts`
- **Сделать:**
  1. Схемы `DeviceTokenRequest`, `ClientTokenResponse` (контракт).
  2. `AuthService.sign_in(self, user_id: int) -> TokenPair`: пользователь есть и активен → `_issue(user, family=uuid.uuid4().hex)`, commit, лог `User %s signed in from the app`; иначе `AuthenticationError(_SIGNED_OUT)`.
  3. `POST /device/token`: `user_id = await store.poll(body.device_code)`, `pair = await auth.sign_in(user_id)`, ответ `ClientTokenResponse` с `Cache-Control: no-store`. Куку не ставить.
  4. Помощник в `tests/test_device_flow.py`: `async def token(client, device_code: str) -> Response` (`POST /api/auth/device/token`, `json={"device_code": device_code}`). Тесты: до подтверждения → 400 `device_pending`; полный путь start → approve → token (между опросами `device_clock.now += 5`) → 200, `user == {"id": str(maks.id), "username": "maks", "mc_nick": "Steve"}`, `Cache-Control: no-store`, в ответе нет `set-cookie`, а `access_token` запускает `POST /api/execute` (тело `{"type": "player", "name": "position", "args": {}}`) с 200; неизвестный `device_code` → 400 `device_expired`.
  5. `cd web && npm run gen`.
- **Готово, когда:** новые тесты прошли; весь `uv run pytest` зелёный.
- **Проверка:** `uv run pytest`; проверка `web/`.
- **Коммит:** `Exchange a confirmed device code for app tokens`

### B6. `client/refresh` и `client/logout`: refresh-токен в теле
- **Исполнитель:** sonnet
- **Зависит от:** B5
- **Файлы:** `app/schemas/auth.py`, `app/routers/client_auth_router.py`, `tests/test_client_auth.py` (новый), `web/src/api/openapi.json`, `web/src/api/schema.ts`
- **Сделать:**
  1. Схема `ClientRefreshRequest` (контракт).
  2. `POST /client/refresh` → `auth.refresh(body.refresh_token)` → `ClientTokenResponse` (`no-store`); `AuthenticationError` проходит в общий обработчик (401). `POST /client/logout` → `auth.logout(body.refresh_token)` → 204. Куки не трогать.
  3. `tests/test_client_auth.py`. Помощник `async def app_tokens(client, device_clock) -> dict[str, Any]`: вход через device flow (start → approve под `maks` → `device_clock.now += 5` → token), возвращает тело `ClientTokenResponse`; `maks`, `signed_in` и прочие помощники импортировать из `tests.test_device_flow`. Тесты: refresh отдаёт новую пару (refresh-токен другой), новый access-токен работает на `/api/auth/me`; старый refresh сразу после замены → 401, а новый после этого — 200 (как `test_a_replaced_token_reused_at_once_is_only_refused` в `tests/test_auth.py`); logout → старый refresh даёт 401; неизвестный токен в logout → 204; лишнее поле в теле → 422.
  4. `cd web && npm run gen`.
- **Готово, когда:** `uv run pytest tests/test_client_auth.py -v` — все прошли; весь `uv run pytest` зелёный.
- **Проверка:** `uv run pytest`; проверка `web/`.
- **Коммит:** `Refresh and sign out app tokens with the refresh token in the body`

### B7. Проверка версии клиента
- **Исполнитель:** sonnet
- **Зависит от:** B6
- **Файлы:** `app/config.py`, `app/dependencies.py`, `app/routers/commands_router.py`, `app/routers/client_auth_router.py`, `main.py`, `tests/conftest.py`, `tests/test_client_version.py` (новый), `.env.example`, `web/src/api/openapi.json`, `web/src/api/schema.ts`
- **Сделать:**
  1. `app/config.py`: `class ClientSettings(BaseSettings)` (`env_file=".env"`, `extra="ignore"`, `env_ignore_empty=True`): `min_client_version: str | None = Field(default=None, pattern=r"^\d+(\.\d+){0,2}$")`, docstring.
  2. `dependencies.py`: `CLIENT_HEADER = "X-Atlantic-Client"`, `get_client_settings(request)` (`app.state.client_settings`), `async def check_client_version(settings: ..., version: Annotated[str | None, Header(alias=CLIENT_HEADER)] = None) -> None` по контракту. Версии сравниваются кортежами `int`, недостающие части — нули (`0.2` = `0.2.0`).
  3. `dependencies=[Depends(check_client_version)]` на `POST /api/execute` и на `client_auth_router` (`APIRouter(..., dependencies=[...])`). `main.py`: `app.state.client_settings = ClientSettings()`.
  4. `tests/conftest.py`: фикстура `client_settings() -> ClientSettings` (`ClientSettings(min_client_version=None)`), подмена `get_client_settings` в `app`.
  5. `.env.example`: блок с комментарием (по-английски, как соседние): «Oldest atlantic-school (desktop mc) the API accepts; empty = any. Raise it when /api/execute changes in a way old clients cannot handle» и `#MIN_CLIENT_VERSION=`.
  6. `tests/test_client_version.py` (`auth` из `conftest.py`, команда `{"type": "player", "name": "position", "args": {}}`; минимальная версия — `app.dependency_overrides[get_client_settings] = lambda: ClientSettings(min_client_version="0.2.0")`): без заголовка → 200; `0.2.0` и `0.10` → 200; `0.1.9` → 426, `data.code == "client_outdated"`, в `error` есть `pip install -U atlantic-school`; `abc` → 426; без минимальной версии `0.0.1` → 200; `POST /api/auth/device/start` с `0.1.9` → 426.
  7. `cd web && npm run gen`.
- **Готово, когда:** новые тесты прошли; весь `uv run pytest` зелёный.
- **Проверка:** `uv run pytest`; проверка `web/`.
- **Коммит:** `Refuse desktop clients older than MIN_CLIENT_VERSION`

### B8. Сценарий: неверные коды блокируют подтверждение
- **Исполнитель:** haiku
- **Зависит от:** B7
- **Файлы:** `tests/test_device_flow.py`
- **Сделать:** один тест в конец файла.
  - **Имя:** `test_wrong_codes_lock_the_approval`
  - **Подготовка:** фикстуры `client`, `maks` (есть в файле); `headers = await signed_in(client)`; `code = (await start(client))["user_code"]`. Лимит в `tests/conftest.py`: `LOGIN_MAX_FAILURES = 3`.
  - **Действие:** три раза `await approve(client, "BBBB-BBBB", headers)`, затем `response = await approve(client, code, headers)`.
  - **Ожидание:** каждый из трёх ответов — 404 и `json()["data"]["code"] == "device_code_not_found"`; последний — `response.status_code == 429`, `response.json()["data"]["code"] == "too_many_attempts"`, `"Retry-After" in response.headers`.
- **Готово, когда:** тест проходит.
- **Проверка:** `uv run pytest tests/test_device_flow.py::test_wrong_codes_lock_the_approval -v`
- **Коммит:** `Test that wrong device codes lock the approval`

### B9. Сценарий: код обменивается на токены один раз
- **Исполнитель:** haiku
- **Зависит от:** B8
- **Файлы:** `tests/test_device_flow.py`
- **Сделать:** один тест в конец файла.
  - **Имя:** `test_a_device_code_gives_tokens_only_once`
  - **Подготовка:** `client`, `maks`, `device_clock` (фикстура из `tests/conftest.py`, у неё поле `now`); `headers = await signed_in(client)`; `started = await start(client)`; `await approve(client, started["user_code"], headers)`.
  - **Действие:** `first = await token(client, started["device_code"])`; `device_clock.now += 5`; `second = await token(client, started["device_code"])`.
  - **Ожидание:** `first.status_code == 200`; `second.status_code == 400`; `second.json()["data"]["code"] == "device_expired"`.
- **Готово, когда:** тест проходит.
- **Проверка:** `uv run pytest tests/test_device_flow.py::test_a_device_code_gives_tokens_only_once -v`
- **Коммит:** `Test that a device code gives tokens only once`

### B10. Сценарий: слишком частый опрос
- **Исполнитель:** haiku
- **Зависит от:** B9
- **Файлы:** `tests/test_device_flow.py`
- **Сделать:** один тест в конец файла.
  - **Имя:** `test_polling_too_fast_is_told_to_slow_down`
  - **Подготовка:** `client`, `device_clock`; `started = await start(client)` (код не подтверждён).
  - **Действие:** `first = await token(client, started["device_code"])`; сразу `second = await token(client, started["device_code"])`; `device_clock.now += 5`; `third = await token(client, started["device_code"])`.
  - **Ожидание:** `first` — 400, `data.code == "device_pending"`; `second` — 429, `data.code == "device_slow_down"`, `second.headers["Retry-After"] == "5"`; `third` — 400, `data.code == "device_pending"`.
- **Готово, когда:** тест проходит.
- **Проверка:** `uv run pytest tests/test_device_flow.py::test_polling_too_fast_is_told_to_slow_down -v`
- **Коммит:** `Test that polling for a device code too fast is slowed down`

### B11. Сценарий: старый refresh приложения позже 30 с отзывает вход
- **Исполнитель:** haiku
- **Зависит от:** B10
- **Файлы:** `tests/test_client_auth.py`
- **Сделать:** один тест в конец файла, по образцу `test_a_replaced_token_reused_later_revokes_the_sign_in` из `tests/test_auth.py` (оттуда же импорты `update`, `RefreshTokenModel`, `hash_token`, `datetime`, `UTC`, `timedelta`; добавить, если их нет).
  - **Имя:** `test_an_old_app_refresh_token_reused_later_revokes_the_sign_in`
  - **Подготовка:** `client`, `maks`, `device_clock`, `session`; `old = (await app_tokens(client, device_clock))["refresh_token"]`; `current = (await client.post("/api/auth/client/refresh", json={"refresh_token": old})).json()["refresh_token"]`; затем, как в образце, сдвинуть `revoked_at` старого на час назад: `update(RefreshTokenModel).where(RefreshTokenModel.token_hash == hash_token(old)).values(revoked_at=datetime.now(UTC) - timedelta(hours=1))`, `await session.commit()`.
  - **Действие:** `reused = await client.post("/api/auth/client/refresh", json={"refresh_token": old})`; затем `after = await client.post("/api/auth/client/refresh", json={"refresh_token": current})`.
  - **Ожидание:** `reused.status_code == 401`; `after.status_code == 401`.
- **Готово, когда:** тест проходит.
- **Проверка:** `uv run pytest tests/test_client_auth.py::test_an_old_app_refresh_token_reused_later_revokes_the_sign_in -v`
- **Коммит:** `Test that reusing an old app refresh token revokes the sign-in`

---

## Группа C. Desktop-транспорт

Не зависит от группы B: сервер в тестах — фейк из `client_fakes.py`, ручки — по «Контракту».

### C1. Версия пакета и файл учётных данных
- **Исполнитель:** sonnet
- **Зависит от:** A2
- **Файлы:** `pylib/atlantic_school/_version.py` (новый), `pylib/atlantic_school/_credentials.py` (новый), `pylib/tests/client_fakes.py`, `pylib/tests/test_client_credentials.py` (новый)
- **Сделать:**
  1. `_version.py`: docstring (одна версия для `pyproject.toml` пакета и заголовка `X-Atlantic-Client`), `__all__: list[str] = []`, `__version__ = "0.1.0"`.
  2. `_credentials.py` (`__all__: list[str] = []`), всё по «Контракту»:
     - `CONFIG_ENV = "ATLANTIC_CONFIG_DIR"`, `FILE_NAME = "credentials.json"`, `LOCK_NAME = "credentials.lock"`, `FORMAT_VERSION = 1`;
     - `@dataclass(frozen=True) class Credentials: server: str; access_token: str; refresh_token: str; username: str; mc_nick: str` (`__repr__` без токенов: `field(repr=False)` у двух токенов);
     - `config_dir() -> Path`; `load(directory: Path | None = None) -> Credentials | None` (нет файла, не JSON, другая `version`, нет поля или поле не строка → `None`); `save(credentials, directory=None) -> None`; `delete(directory=None) -> None` (нет файла — не ошибка); `@contextmanager locked(directory=None) -> Iterator[None]` (создаёт папку; Windows — `msvcrt.locking(fd, msvcrt.LK_LOCK, 1)` на позиции 0 и `LK_UNLCK` в `finally`; POSIX — `fcntl.flock(LOCK_EX)` / `LOCK_UN`; импорт `msvcrt`/`fcntl` — внутри веток `if sys.platform == "win32"`). `directory=None` → `config_dir()`.
  3. `client_fakes.py`: фикстура `config_dir(tmp_path, monkeypatch) -> Path` — `tmp_path / "atlantic"`, `monkeypatch.setenv("ATLANTIC_CONFIG_DIR", str(...))`.
  4. `test_client_credentials.py`: сохранить → прочитать то же; нет файла → `None`; битый JSON → `None`; `version: 2` → `None`; `repr` не содержит токенов; права `0o600` (`pytest.mark.skipif(os.name == "nt", ...)`); `delete` без файла не падает; `with locked(): ...` дважды подряд и файл `credentials.lock` появился; `config_dir()` по `ATLANTIC_CONFIG_DIR`; без неё — `monkeypatch.setattr(sys, "platform", ...)` и переменные: `win32` + `APPDATA` → `<APPDATA>/atlantic`; `linux` + `XDG_CONFIG_HOME` → `<XDG>/atlantic`; `linux` без `XDG_CONFIG_HOME` → `Path.home() / ".config/atlantic"`; `darwin` → `Path.home() / "Library/Application Support/atlantic"`.
- **Готово, когда:** `uv run pytest pylib/tests -v` — все прошли; `uv run pytest` зелёный.
- **Проверка:** `uv run pytest`
- **Коммит:** `Add the package version and the credentials file of the desktop client`

### C2. `HttpTransport` на `urllib`
- **Исполнитель:** sonnet
- **Зависит от:** C1
- **Файлы:** `pylib/atlantic_school/_http.py` (новый), `pylib/atlantic_school/_transport.py`, `pylib/tests/client_fakes.py`, `pylib/tests/test_client_http.py` (новый)
- **Сделать:**
  1. `_http.py` (`__all__: list[str] = []`):
     - `CLIENT_HEADER = "X-Atlantic-Client"`, `_TIMEOUT_SECONDS = 15`, `SIGNED_OUT = "Signed out: run atlantic login and start the program again"`.
     - `def request(server: str, method: str, path: str, data: str | None = None, token: str | None = None) -> Response`: `urllib.request.Request(server.rstrip("/") + path, ...)`, заголовки `Accept: application/json`, `Content-Type: application/json` (если есть `data`), `User-Agent` и `X-Atlantic-Client` (контракт; версия из `atlantic_school._version`), `Authorization: Bearer <token>` (если есть). `urlopen(..., timeout=_TIMEOUT_SECONDS)` → `Response(status, тело utf-8, заголовок Retry-After)`; `HTTPError` → такой же `Response` из ошибки (тело читать `error.read()`); `URLError`, `TimeoutError`, `OSError` → `MCError("Server is unavailable", code="unavailable")` (`from None`).
     - `class HttpTransport`: `signed_out_message = SIGNED_OUT`; `__init__(self, directory: Path | None = None)`; учётные данные читаются один раз, при первом `send` или `access_token()`. `def access_token(self) -> str | None` — токен, с которым этот транспорт сейчас ходит (`None` — входа нет); нужен CLI (D1), чтобы `renew_token` сравнивал файл именно с ним. `send`: данных нет → `Response(401, json.dumps({"ok": False, "data": {"code": "signed_out"}, "error": SIGNED_OUT}))` **без запроса**; иначе `request(server, "POST", "/api/execute", body, access_token)`. `renew_token` — алгоритм «Гонка refresh» из «Контракта» под `locked(directory)`; ответ refresh не 200 или без нужных полей → `False`; успех → `save(...)` и новый токен в памяти.
  2. `_transport.current()`: ветка «не emscripten» → `HttpTransport()` (убрать временную ошибку A1 и её комментарий).
  3. `client_fakes.py`:
     - `@dataclass class Recorded: method: str; path: str; headers: dict[str, str]; body: Any` (ключи заголовков — в нижнем регистре: `urllib` меняет регистр имён);
     - `class FakeServer`: `http.server.ThreadingHTTPServer(("127.0.0.1", 0), ...)` в потоке-демоне; `url` (`http://127.0.0.1:<port>`); `script: list[tuple[str, str, int, Any, dict[str, str]]]` — `(method, path, status, json_body, headers)`; `requests: list[Recorded]`; `close()`. Обработчик `do_GET`/`do_POST`: прочитать тело по `Content-Length` (JSON или `None`), записать `Recorded`, взять `script.pop(0)`; если скрипт пуст или метод/путь не совпали — ответ 500 `{"ok": False, "data": None, "error": "unexpected <method> <path>"}`; `log_message` — без вывода;
     - фикстуры `server() -> Iterator[FakeServer]`, `signed_in(config_dir, server) -> Credentials` — `save(Credentials(server=server.url, access_token="old-access", refresh_token="old-refresh", username="maks", mc_nick="Steve"))`, `http_mc(monkeypatch, config_dir) -> Iterator[types.ModuleType]` — как `desktop_mc`, но без `FakeTransport` (настоящий `HttpTransport`), с `package.sleeps`;
     - помощники `def result(data: Any) -> dict[str, Any]` (`{"ok": True, "data": data, "error": None}`) и `def token_body(access: str, refresh: str) -> dict[str, Any]` (`ClientTokenResponse`: `expires_in=900`, `refresh_expires_in=2592000`, `user={"id": "7", "username": "maks", "mc_nick": "Steve"}`).
  4. `test_client_http.py`: команда уходит на `/api/execute` с `authorization: Bearer old-access`, `x-atlantic-client` = `atlantic_school._version.__version__`, `user-agent` начинается с `atlantic-school/`, телом команды; 401 → refresh с телом `{"refresh_token": "old-refresh"}` → повтор с `Bearer new-access`, а в файле (`load(config_dir)`) `refresh_token == "new-refresh"`; refresh отвечает 401 → `SignedOutError`, в тексте есть `atlantic login`; 429 с `Retry-After: 2`, затем 200 → `http_mc.sleeps == [2.0]`; сервер недоступен (адрес — порт, который тест занял и освободил через `socket`) → `ServerUnavailableError`.
- **Готово, когда:** все тесты `pylib/tests` прошли; `uv run pytest` зелёный.
- **Проверка:** `uv run pytest`
- **Коммит:** `Add HttpTransport: the mc module talks to the API from a desktop Python`

### C3. Сценарий: второй процесс берёт токен, обновлённый первым
- **Исполнитель:** haiku
- **Зависит от:** C2
- **Файлы:** `pylib/tests/test_client_http.py`
- **Сделать:** один тест в конец файла.
  - **Имя:** `test_a_second_process_takes_the_token_the_first_one_renewed`
  - **Подготовка:** фикстуры `server`, `signed_in`, `config_dir` из `client_fakes` (импортировать, если их нет в файле, вместе с `result`, `token_body`); `from atlantic_school._http import HttpTransport`. Два транспорта на одну папку, оба созданы до обновления: `first = HttpTransport(config_dir)`, `second = HttpTransport(config_dir)`. `body = json.dumps({"type": "player", "name": "position", "args": {}})`. `expired = {"ok": False, "data": None, "error": "Access token has expired"}`. `server.script = [("POST", "/api/execute", 401, expired, {}), ("POST", "/api/execute", 401, expired, {}), ("POST", "/api/auth/client/refresh", 200, token_body("new-access", "new-refresh"), {}), ("POST", "/api/execute", 200, result({}), {})]`.
  - **Действие:** `first.send(body)`; `second.send(body)`; `assert first.renew_token()`; `assert second.renew_token()`; `response = second.send(body)`.
  - **Ожидание:** `response.status == 200`; `[r.path for r in server.requests] == ["/api/execute", "/api/execute", "/api/auth/client/refresh", "/api/execute"]` (refresh ровно один); `server.requests[-1].headers["authorization"] == "Bearer new-access"`.
- **Готово, когда:** тест проходит.
- **Проверка:** `uv run pytest pylib/tests/test_client_http.py::test_a_second_process_takes_the_token_the_first_one_renewed -v`
- **Коммит:** `Test that a second process reuses the token another one renewed`

### C4. Сценарий: без входа — понятная ошибка и ни одного запроса
- **Исполнитель:** haiku
- **Зависит от:** C3
- **Файлы:** `pylib/tests/test_client_http.py`
- **Сделать:** один тест в конец файла.
  - **Имя:** `test_without_a_sign_in_the_student_is_told_to_log_in`
  - **Подготовка:** фикстуры `http_mc` и `server` (без `signed_in`: файла учётных данных нет).
  - **Действие:** `http_mc.place(0, 64, 0, "stone")` внутри `with pytest.raises(http_mc.errors.SignedOutError) as caught:`.
  - **Ожидание:** `"atlantic login" in str(caught.value)`; `caught.value.code == "signed_out"`; `server.requests == []`.
- **Готово, когда:** тест проходит.
- **Проверка:** `uv run pytest pylib/tests/test_client_http.py::test_without_a_sign_in_the_student_is_told_to_log_in -v`
- **Коммит:** `Test that mc without a sign-in asks to run atlantic login`

---

## Группа D. Команда `atlantic`

### D1. `atlantic login | logout | whoami | --version`
- **Исполнитель:** sonnet
- **Зависит от:** C2
- **Файлы:** `pylib/atlantic_school/_cli.py` (новый), `pylib/atlantic_school/__main__.py` (новый), `pylib/tests/test_client_cli.py` (новый)
- **Сделать:**
  1. CLI живёт внутри пакета ученика, в **служебном** модуле `_cli.py` (`__all__: list[str] = []`): имя с `_`, чтобы манифест подсказок IDE и `from atlantic_school import *` его не видели, а в браузере он просто не импортируется. `__all__` и `__init__.py` пакета не трогать. `__main__.py` — docstring и `from atlantic_school._cli import main` + `raise SystemExit(main())` (`python -m atlantic_school`).
  2. `_cli.py`: `def main(argv: list[str] | None = None) -> int` на `argparse` (`prog="atlantic"`), подкоманды и коды выхода — по «Контракту». HTTP — только через `atlantic_school._http.request`, файл — через `atlantic_school._credentials`. `DEFAULT_SERVER = "http://localhost:8000"` с комментарием `# The school's server goes here before publishing (docs/PLAN_desktop_client_tasks.md, group H)`.
     - `login`: адрес (контракт) → проверка схемы (иначе stderr `Use an https:// address of the school server` и 2) → `POST /api/auth/device/start` → в stdout: `To sign in, open {verification_uri_complete}` и `and confirm the code {user_code}`, затем `Waiting for the confirmation... (Ctrl+C to cancel)`; без `--no-browser` — `webbrowser.open(verification_uri_complete)` (исключения глотать). Цикл: `time.sleep(interval)` (через модуль `time`) → `POST /api/auth/device/token`; 200 → `save(Credentials(...))`, stdout `Signed in as {username} (Minecraft: {mc_nick}) on {server}`, 0; 400 `device_pending` → дальше; 429 `device_slow_down` → `interval += 5`; 400 `device_expired` → stderr `The code expired: run atlantic login again`, 1; другой ответ → stderr `error` из тела (или `HTTP <status>`), 1. `MCError` с `unavailable` → stderr `The server {server} is unavailable`, 1. `KeyboardInterrupt` → stderr `Cancelled`, 130.
     - `logout`: нет файла → stdout `Not signed in`, 0; иначе `POST /api/auth/client/logout` (ошибки сети и ответа не мешают), `delete()`, stdout `Signed out of {server}`, 0.
     - `whoami`: нет файла → stderr `Not signed in: run atlantic login`, 1; `transport = HttpTransport()`, `GET /api/auth/me` с `transport.access_token()`; 401 → `transport.renew_token()` и, если `True`, один повтор с новым `transport.access_token()` (не создавать второй `HttpTransport` и не читать токен из `load()` в обход транспорта: тогда `renew_token` решит, что токен уже обновил другой процесс, и не обновит его); 200 → stdout `{username} (Minecraft: {mc_nick}) on {server}`, 0; иначе stderr `Signed out: run atlantic login`, 1.
     - `--version` → `atlantic-school <__version__>`.
  3. `test_client_cli.py` (фикстуры `server`, `config_dir`, `signed_in`, помощник `token_body` из `client_fakes`; `capsys`; `monkeypatch.setattr(time, "sleep", ...)`, `monkeypatch.setattr(webbrowser, "open", ...)`): вход — скрипт `device/start` (200, `{"device_code": "dev-code", "user_code": "BCDF-GHJK", "verification_uri": f"{server.url}/device", "verification_uri_complete": f"{server.url}/device?code=BCDF-GHJK", "expires_in": 600, "interval": 5}`), `device/token` 400 `{"ok": False, "data": {"code": "device_pending"}, "error": "Waiting"}`, `device/token` 200 `token_body("a1", "r1")` → код 0, в stdout `BCDF-GHJK` и `Signed in as maks`, `load(config_dir)` с `server == server.url`, `refresh_token == "r1"`, `webbrowser.open` вызван с `verification_uri_complete`, оба опроса с телом `{"device_code": "dev-code"}`; `whoami` при `signed_in` → 0 и `maks (Minecraft: Steve)`; `logout` → 0, запрос с `{"refresh_token": "old-refresh"}`, файла нет; `--version` → `SystemExit` с кодом 0 и версией в stdout.
- **Готово, когда:** тесты прошли; `uv run python -m atlantic_school --version` из папки `pylib` печатает `atlantic-school 0.1.0`; `uv run pytest` зелёный.
- **Проверка:** `uv run pytest`
- **Коммит:** `Add the atlantic command: device sign-in, sign-out and whoami`

### D2. Сценарий: код истёк
- **Исполнитель:** haiku
- **Зависит от:** D1
- **Файлы:** `pylib/tests/test_client_cli.py`
- **Сделать:** один тест в конец файла.
  - **Имя:** `test_login_with_an_expired_code_fails_and_saves_nothing`
  - **Подготовка:** фикстуры `server`, `config_dir`, `capsys`, `monkeypatch`; `monkeypatch.setattr(time, "sleep", lambda seconds: None)`; `monkeypatch.setattr(webbrowser, "open", lambda url: True)`. `server.script = [("POST", "/api/auth/device/start", 200, {"device_code": "dev-code", "user_code": "BCDF-GHJK", "verification_uri": f"{server.url}/device", "verification_uri_complete": f"{server.url}/device?code=BCDF-GHJK", "expires_in": 600, "interval": 5}, {}), ("POST", "/api/auth/device/token", 400, {"ok": False, "data": {"code": "device_expired"}, "error": "The sign-in code expired: start again"}, {})]`.
  - **Действие:** `code = main(["login", "--server", server.url])` (`from atlantic_school._cli import main`).
  - **Ожидание:** `code == 1`; `"run atlantic login again" in capsys.readouterr().err`; `not (config_dir / "credentials.json").exists()`.
- **Готово, когда:** тест проходит.
- **Проверка:** `uv run pytest pylib/tests/test_client_cli.py::test_login_with_an_expired_code_fails_and_saves_nothing -v`
- **Коммит:** `Test that atlantic login fails cleanly on an expired code`

### D3. Сценарий: `http://` к чужому хосту запрещён
- **Исполнитель:** haiku
- **Зависит от:** D2
- **Файлы:** `pylib/tests/test_client_cli.py`
- **Сделать:** один тест в конец файла.
  - **Имя:** `test_login_refuses_plain_http_to_a_remote_server`
  - **Подготовка:** фикстуры `server`, `config_dir`, `capsys`.
  - **Действие:** `code = main(["login", "--server", "http://school.example"])`.
  - **Ожидание:** `code == 2`; `"https://" in capsys.readouterr().err`; `server.requests == []`; `not (config_dir / "credentials.json").exists()`.
- **Готово, когда:** тест проходит.
- **Проверка:** `uv run pytest pylib/tests/test_client_cli.py::test_login_refuses_plain_http_to_a_remote_server -v`
- **Коммит:** `Test that atlantic login refuses plain http to a remote server`

### D4. Сценарий: `whoami` без входа
- **Исполнитель:** haiku
- **Зависит от:** D3
- **Файлы:** `pylib/tests/test_client_cli.py`
- **Сделать:** один тест в конец файла.
  - **Имя:** `test_whoami_without_a_sign_in_asks_to_log_in`
  - **Подготовка:** фикстуры `config_dir`, `capsys` (файла учётных данных нет).
  - **Действие:** `code = main(["whoami"])`.
  - **Ожидание:** `code == 1`; `"atlantic login" in capsys.readouterr().err`.
- **Готово, когда:** тест проходит.
- **Проверка:** `uv run pytest pylib/tests/test_client_cli.py::test_whoami_without_a_sign_in_asks_to_log_in -v`
- **Коммит:** `Test that atlantic whoami without a sign-in asks to log in`

---

## Группа E. Пакет `atlantic-school`

### E1. `pyproject.toml` пакета и сборка
- **Исполнитель:** sonnet
- **Зависит от:** D1
- **Файлы:** `pylib/pyproject.toml` (новый), `pylib/README.md` (новый), `pylib/atlantic_school/py.typed` (новый, пустой; если тема «сущности и SDK» его уже создала — не трогать и убрать из коммита), `.gitignore`
- **Сделать:**
  1. `pylib/pyproject.toml`:
     ```toml
     [project]
     name = "atlantic-school"
     dynamic = ["version"]
     description = "Control a Minecraft world of the Atlantic school from Python: import atlantic_school as mc"
     readme = "README.md"
     requires-python = ">=3.11"
     dependencies = []
     classifiers = ["Programming Language :: Python :: 3", "Typing :: Typed"]

     [project.scripts]
     atlantic = "atlantic_school._cli:main"

     [build-system]
     requires = ["hatchling>=1.27"]
     build-backend = "hatchling.build"

     [tool.hatch.version]
     path = "atlantic_school/_version.py"

     [tool.hatch.build.targets.wheel]
     packages = ["atlantic_school"]

     [tool.hatch.build.targets.sdist]
     only-include = ["atlantic_school", "README.md", "pyproject.toml"]

     [tool.pytest.ini_options]
     testpaths = ["tests"]
     ```
     `[tool.pytest.ini_options]` нужен E2: без него pytest из `pylib/` возьмёт корневой конфиг с `pythonpath = ["pylib", "."]` и проверит исходники, а не установленный пакет. Лицензию, авторов и URL не писать (Q16).
  2. `pylib/README.md` (страница на PyPI, по-русски): что это, `pip install atlantic-school` / `uv add atlantic-school`, `atlantic login` (код на сайте школы), пример `import atlantic_school as mc` + `mc.place(...)` и `x, y, z, yaw, pitch = mc.get_player_pos()`, Ctrl+C останавливает программу, `atlantic whoami`, `atlantic logout`, где лежит файл входа. Без адресов боевого сервера.
  3. `.gitignore`: `pylib/dist/` и `pylib/build/` с комментарием `# Builds of the atlantic-school package (cd pylib && uv build)`.
- **Готово, когда:** `cd pylib && uv build` создаёт `dist/atlantic_school-0.1.0-py3-none-any.whl` и `dist/atlantic_school-0.1.0.tar.gz`. В wheel (`python -m zipfile -l <whl>`) есть `atlantic_school/__init__.py`, `atlantic_school/py.typed`, `atlantic_school/__main__.py`, `atlantic_school/_http.py`, `atlantic_school/_cli.py`, в `entry_points.txt` — `atlantic = atlantic_school._cli:main`, `Requires-Python: >=3.11` в `METADATA`. Нет `tests/`, `scripts/`, `mcide_hints.py`, `mcide_check.py`, `typings/`, `__pycache__`. `git status` не показывает `pylib/dist`. `uv run pytest` зелёный (корневой запуск не изменился).
- **Проверка:** `cd pylib && uv build`; содержимое wheel и sdist; `uv run pytest`
- **Коммит:** `Package mc and the atlantic command as atlantic-school`

### E2. Проверка на Python 3.11–3.14 из собранного wheel
- **Исполнитель:** sonnet
- **Зависит от:** E1
- **Файлы:** `pylib/scripts/check_pythons.py` (новый)
- **Сделать:** скрипт на stdlib (docstring: зачем и как запускать), из корня: `uv run python pylib/scripts/check_pythons.py`.
  1. Собрать wheel во временную папку: `uv build --wheel --out-dir <tmp>` с `cwd=pylib`.
  2. Разобрать каждый `.py` в `pylib/atlantic_school` (рекурсивно, с подпакетами) через `ast.parse(..., feature_version=(3, 11))`.
  3. Для каждой версии `3.11`, `3.12`, `3.13`, `3.14`:
     - с `cwd=pylib`: `uv run --isolated --no-project --python <v> --with pytest --with <wheel> pytest tests -q -p no:cacheprovider` (конфиг — `[tool.pytest.ini_options]` из `pylib/pyproject.toml`, `atlantic_school` берётся из wheel);
     - с `cwd` = временная папка (не `pylib`: иначе `python -c` найдёт исходники `pylib/atlantic_school` раньше wheel): `uv run --isolated --no-project --python <v> --with <wheel> atlantic --version` — вывод `atlantic-school 0.1.0`;
     - там же: `uv run --isolated --no-project --python <v> --with <wheel> python -c "import atlantic_school as mc, sys; assert 'js' not in sys.modules; print(mc.__file__)"` — путь внутри окружения uv, а не `pylib/atlantic_school` (скрипт это проверяет).
  4. Печатать по строке на версию (`3.11 ok` / `3.11 FAILED: <что>`), код выхода 1, если что-то упало.
  Если на какой-то версии код пакета не работает, **не править `pylib/atlantic_school` и не менять `requires-python`**: остановиться и описать в отчёте (решение — оркестратор и Максим).
- **Готово, когда:** скрипт печатает `ok` для всех четырёх версий и выходит с 0. В отчёте — вывод скрипта.
- **Проверка:** `uv run python pylib/scripts/check_pythons.py`; `uv run pytest`
- **Коммит:** `Check the atlantic-school wheel on Python 3.11 to 3.14`

---

## Группа F. Страница подтверждения входа 📝 детализировать
- **Цель:** ученик открывает `<сайт>/device?code=XXXX-XXXX` (или вводит код сам), видит «Разрешить вход приложению atlantic на компьютере? Аккаунт: <логин> (<ник>)» и подтверждает; страница зовёт `POST /api/auth/device/approve`. Без входа — на `/login?next=...` и обратно с сохранённым кодом. Тексты ru и pt-br. Тест страницы (`tests/test_pages.py` и тест фронта).
- **Решено (Q14, Максим 2026-12-05):** страница только в React-фронте — `/next/device` (`web/`), старый `static/` не трогаем.
- **Границы:** только страница в `web/` (маршрут react-router, тесты Vitest) и, если нужно, отдача `/next/device` в `app/routers/web_router.py` с тестом. API группы B не менять.
- **Зависит от:** B (B4)
- **Почему отложено:** страница стоит на ядре и интерфейсе React (`web/src/core/auth.ts`, страница входа `/next/login`), которые делает переезд (фазы 4–6 `PLAN_react_migration.md`). Расписать по коду после них.

## Группа G. Переводы пакета (ru, pt-br) — отменена
- **Цель:** ученик на компьютере видит сообщения ошибок пакета и вывод `atlantic` на своём языке (ru, pt-br), как в браузере (`static/js/ide/mc-docs.js`, `constructor/errors.js`); README на PyPI на двух языках.
- **Границы:** `pylib/atlantic_school` (тексты ошибок, CLI `_cli.py`, возможно `_report`-подобное объяснение для консоли), `pylib/README.md`, тесты в `pylib/tests`. Браузерный путь (`describe` → перевод на странице) не менять. Коды ошибок и протокол — без изменений.
- **Зависит от:** D, E
- **Отменена (Максим, 2026-12-05, Q18):** на компьютере ошибки, CLI и docstring-и остаются по-английски, переводов нет.

## Группа H. Публикация и CI 📝 детализировать
- **Цель:** пакет на TestPyPI, проверка установки с нуля, затем PyPI; CI с матрицей Python 3.11–3.14 (скрипт E2) и сборкой; адрес школьного сервера в `DEFAULT_SERVER`; поднятие `MIN_CLIENT_VERSION` описано в `docs/`.
- **Границы:** `pylib/pyproject.toml` (метаданные, лицензия), `pylib/atlantic_school/_cli.py` (`DEFAULT_SERVER`), файлы CI, `docs/`. Остальной код пакета не менять.
- **Зависит от:** E, F
- **Почему отложено:** у репозитория нет remote и CI (`.github/` нет), аккаунт PyPI ещё заводится. Имя `atlantic-school` свободно (проверено 2026-12-05, Q16). Открыто: боевой адрес сервера и HTTPS на нём (Q15), лицензия, где хостится репозиторий, trusted publishing или токен. Публикация — ручные шаги, исполнитель `opus`.

---

## Группа Z. Закрытие (оркестратор)
- Аудит каждой группы и итоговый (`docs/audits/desktop-client-<группа>.md`, `desktop-client-final.md`).
- Ручная проверка (`opus`, после F): `docker compose up -d`, `uv run uvicorn main:app`, в чистом окружении `uv run --isolated --no-project --with ./pylib atlantic login --server http://localhost:8000`, подтверждение на странице, скрипт `import atlantic_school as mc; mc.message("hi"); mc.wait(1)` из VS Code; Ctrl+C во время `mc.wait(10)`; два скрипта одновременно дольше 15 минут (истечение access-токена) — оба работают, вход не слетает; `MIN_CLIENT_VERSION=9.0` → понятная ошибка `ClientOutdatedError`.
- Документы: `docs/architecture.md` (транспорт пакета, `_pyodide.py` вместо `_client.py` в описании воркера, device flow), `CLAUDE.md` (структура: `pylib/atlantic_school/_cli.py`, `pylib/tests`, `pylib/pyproject.toml`; команды `cd pylib && uv build`, `uv run python pylib/scripts/check_pythons.py`; соглашение «в `pylib/atlantic_school` только stdlib и Python ≥ 3.11»), статусы фазы D в `docs/PLAN.md`.
- Готовый файл заданий → `docs/plans/done/`.
