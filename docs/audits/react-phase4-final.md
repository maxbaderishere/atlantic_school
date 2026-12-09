# Аудит: react-phase4, группа final (e9a100a..1b3ab53)

Итог: ✅ можно закрывать

Весь план `docs/PLAN_react_phase4_tasks.md`: группы A–E, исправления AF, BF, CDF, EF и F1. F2 (документы) по договорённости ещё не сделан, его отсутствие находкой не считается. Группы проверены своими аудитами (`react-phase4-A.md`, `-B.md`, `-CD.md`, `-E.md`). Повторная проверка EF1/EF2 записана в `react-phase4-E.md`, раздел «Повторный аудит EF».

## Прогон
На `1b3ab53`, рабочая копия чистая:
- `uv run pytest`: 444 прошло, 0 упало, 0 пропущено
- `npm test` (корень): 838 прошло, 0 упало, 0 пропущено, 0 todo
- `cd web && npm run typecheck`: ок
- `cd web && npm run lint`: ок
- `cd web && npm run format:check`: ок
- `cd web && npm test`: 963 прошло, 0 упало, 0 пропущено, 37 файлов. Это 962 после группы E и 1 новый тест EF2. Таймаутов в этом прогоне не было.
- `cd web && npm run build`: ок. Предупреждение о чанке > 500 kB (1064 kB) известно и уходит в фазу 5.
- Подмены для EF1/EF2 делались во временном worktree (удалён): итоги в `react-phase4-E.md`.

## Механика
- **Статусы.** У всех заданий A1–A7, AF1–AF3, B1–B6, BF1, C1–C2, D1–D7, CDF1–CDF5, E1–E13, EF1–EF2 и F1 стоит ✅. Без ✅ только F2, как и договорено. Знаков ⛔ и 📝 в файле нет.
- **Коммиты.** Сообщение из поля «Коммит» каждого задания есть в `git log e9a100a..HEAD`. Единственное отличие — у A7, см. nit 1. У всех 66 коммитов диапазона есть `Co-Authored-By:`.
- **Объём.** Вне `web/` менялись только `docs/` (файл заданий, аудиты, `bugs-found.md`) и коммит `479910a` про Jedi: `pylib/mcide_hints.py`, `tests/test_mcide_hints.py` (вне плана, отмечен в аудите A, nit 3). Ещё `tests/conftest.py` (AF2). `static/`, `app/`, `tests/js/`, корневой `package.json` и `web/src/api/*` не менялись, поэтому `npm run gen` не нужен. В `web/src/core/**` правились только `auth.ts` (A7), `runner.ts` (A2, AF1), `shared/project-session.ts` (A5, A6) и `shared/ui-text.ts` (A1, A7, далее тексты B–D): это разрешено правилом 3. Воркер (`core/worker`) не менялся.
- **Зависимости.** Добавлены только `@fontsource-variable/inter` и `@heroicons/react` (A3).
- **Находки групповых аудитов.** Все important закрыты исправлениями, и это подтверждено повторными аудитами: B — 3 шт. (BF1), C/D — 3 шт. (CDF1–CDF3), E — 1 шт. (EF1). Находку 3 аудита E оркестратор разобрал (`focus return` только в тесте, F1) и записал решение в файл заданий.

## Смысл и инварианты (по итоговому коду `web/src`)
- Вывод ученика и имена проектов выводятся только текстом. `innerHTML` и `dangerouslySetInnerHTML` в `web/src` и `web/tests` нет. `Console.tsx` отдаёт записи детьми `Text`. Поведение `console-log.ts` повторяет `static/js/console.js` 1-в-1: очередь, сброс раз в кадр, лимит 2000, «у низа» = 30 px.
- Токены не хранятся. `localStorage` в новом коде трогают только `core/shared/locale.ts` (язык) и `project-session.ts` (id проекта). Сессия берётся через `refreshSession`.
- Главный поток не блокируется: вне `core/worker` нет `XMLHttpRequest` и `Atomics.wait`.
- COEP: Inter берётся из npm (`main.tsx:2`), в компонентах ссылок на CDN нет. F1 подтвердил `crossOriginIsolated`.
- Astryx: в `components`, `features` и `shared` нет `<div>`/`<span>`, hex и px. Литералы текста в компонентах остались только разрешённые: «Atlantic School», «McConstructor», «Python IDE». Старый `StatusPage.tsx` в фазе 4 не менялся.
- В новом коде и тестах (вне `core`) нет `any`, `@ts-ignore`, `@ts-expect-error`, `eslint-disable`. В тестах нет `.skip`/`.only`/`.todo`.
- Редирект без входа `?next=${location.pathname}` (`session.tsx:101`) совпадает со старым `static/js/auth.js:50`.
- `EditorShell`: запуск идёт один раз на монтирование (`useEffectEvent`). При размонтировании вызываются `dispose` сессии проекта и сессии запуска, флаг `active` гасит поздние ответы. Это сходится с D7 и CDF1.
- Записи F1 в `docs/bugs-found.md` (`KeyboardInterrupt` после «Стоп»; английский `Sign-in check failed: HTTP 502` в строке ошибки сессии) проверены. Первая — pre_existing: `core/worker` в диапазоне не менялся, в `static/js/worker/py-worker.js` та же схема. Вторая — по тексту B3 (`description` = `error.message`). Обе уже записаны, отдельными находками их не дублирую.

## Находки
| # | Уровень | Задание | Где | Что не так | Как проверить | Предлагаемое задание для исправления |
|---|---|---|---|---|---|---|
| 1 | nit | A7 | коммит `c399fac` | Сообщение коммита `Say sign-in messages in the student's language`, а в задании — `Give the sign-in texts both languages and let auth take the page's texts` (`docs/PLAN_react_phase4_tasks.md:252`). Содержание совпадает с заданием (аудит A). | `git log --format=%s e9a100a..HEAD \| grep -c "Give the sign-in texts"` даёт 0 | — (историю не переписывать) |
| 2 | nit | EF2 | коммит `fd20b8d` | Коммит EF2 не прошёл бы `npm run format:check`: строки длиннее лимита Prettier. Правило 10 требует общей проверки перед коммитом. Оркестратор исправил это отдельным коммитом `b158955`, на `HEAD` формат зелёный. | `git show b158955` — изменено только форматирование того же теста | — |

Других находок нет. Фазу 4 можно закрывать документами F2.
