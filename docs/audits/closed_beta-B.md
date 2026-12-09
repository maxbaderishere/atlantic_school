# Аудит: closed_beta, группа B (df3ce2d..6bbcdf9)

Итог: ✅ можно закрывать

## Прогон
- `uv run pytest` — 433 прошло, 0 упало, 0 пропущено
- `npm test` — 838 прошло, 0 упало, 0 пропущено
- `cd web && npm run typecheck` — чисто
- `cd web && npm run lint` — чисто
- `cd web && npm run format:check` — все файлы по Prettier
- `cd web && npm test` — 859 прошло, 0 упало
- `cd web && npm run build` — собрано
- `cd web && npm run gen` — после запуска рабочее дерево чистое (`git status --short` пуст): API в группе не менялся, сгенерированные файлы свежие

## Механика
- Коммиты: `d6dddd5 Ask for the invite code on the registration form` (Sonnet) — ровно 4 файла из поля «Файлы» B1 (`static/login.html`, `static/js/login.js`, `static/js/auth.js`, `web/src/core/auth.ts`); `6bbcdf9 Record closed beta task B1 as done` (оркестратор) — только статус в `docs/PLAN_closed_beta_tasks.md`. Сообщения на английском, с `Co-Authored-By:`; текст коммита совпадает с заданием.
- Новых кодов ошибок, команд, функций `mc` и блоков нет; секретов нет.

## Смысл (B1)
1. `static/login.html:31-35`: поле `invite_code` первым в форме `#register`, `autocomplete="off"`, `maxlength="32"`, подпись `<small>` — точно по заданию, только русский.
2. `static/js/login.js:91-99`: `invite_code` берётся через `trim()` и не уходит, если пустое; `check()` не менялся; `showForm()` фокусирует `elements[0]` — теперь это поле кода.
3. Пара `static/js/auth.js:133-135` ↔ `web/src/core/auth.ts:142-144` — изменена одинаково: ветка `400` + `data.code === "invalid_invite"` стоит до ветки 409 и возвращает `{ ok: false, field: "invite_code", error: "Код приглашения не подошёл или уже использован." }`. JSDoc в `auth.js:119` дополнен `invite_code?: string`; в `auth.ts` тип идёт из `Schemas["RegisterRequest"]`, typecheck проходит (литерал `"invalid_invite"` входит в union кодов `schema.ts`).
4. Выделение поля: `handleSubmit` в `login.js:57` делает `form.elements[result.field ?? "password"]?.select()`; при `field: "invite_code"` это `registerForm.elements.invite_code` — такой input теперь есть, значит поле кода выделяется. Сервер действительно отвечает 400 с `data: {"code": "invalid_invite"}` (`app/exception_handlers.py:136-139`, тест `tests/test_invites.py`), так что условие ветки совпадает с ответом.
5. Инварианты: вывод ошибки — `errorLine.textContent`, без `innerHTML`; токены не хранятся; главный поток не блокируется (обычный `fetch`).

## Находки
| # | Уровень | Задание | Где | Что не так | Как проверить | Предлагаемое задание для исправления |
|---|---|---|---|---|---|---|
| 1 | nit | B1 | `static/js/auth.js:121`, `web/src/core/auth.ts:129` | У `register` нет юнит-теста ни в `tests/js`, ни в `web/tests/core` (было и до B1), поэтому новая ветка `invalid_invite → field: "invite_code"` проверяется только вручную в F1. Задание тестов не требовало. | `grep -rn "register" tests/js web/tests` — нет тестов auth | haiku: `web/tests/core/auth.test.ts` (новый) — подменить `fetch`, ответ 400 `{data:{code:"invalid_invite"}}` → `{ok:false, field:"invite_code"}`; 409 `nick_taken` → `field:"mc_nick"` |
