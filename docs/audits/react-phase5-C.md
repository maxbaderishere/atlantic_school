# Аудит: react-phase5, группа C (+ BF1, D4) (9fb018b..50bf829)

Итог: ✅ можно закрывать

В аудит вошли C1–C15, BF1 (4bae87d) и D4 (e57d0bb). Чужие коммиты по урокам (`docs/PLAN_lessons_tasks.md`, `web/src/features/lessons/*`, `web/src/features/ide/Ide.tsx`, `docs/audits/lessons-*`) и незакоммиченные правки не аудировались. Тесты запускались в отдельном worktree на 50bf829 (`git worktree add --detach`, `node_modules` — junction), чтобы не мешать D1.

## Механика
- Каждое задание — отдельный коммит, и в нём только файлы из «Файлов»: C1–C14 — один `PythonPage.test.tsx` в каждом коммите (3fa9fab, e20f5c9, 47b0e9e, e7e1221, 261573d, 3bcc272, 6f95cf7, 9e07c1f, fd0b3d5, e0ead69, f61789b, 4911d0a, 8c0df8f, 7cd3e4f); C15 — 632ab70 (`HomePage.test.tsx`); BF1 — 4bae87d (6 файлов задания); D4 — e57d0bb (`HomePage.tsx`, `HomePage.test.tsx`). Сообщения коммитов совпадают с заданиями, написаны на английском, в конце `Co-Authored-By:` (Haiku — у C, Sonnet — у BF1 и D4, Opus — у статусов).
- Сначала тест, потом логика: C15 (632ab70) идёт раньше D4 (e57d0bb).
- Статусы: в a9864f4 ✅ получили BF1, C15 и D4, в 50bf829 — C1–C14. D1–D3 без ✅, как и должно быть.
- API не менялся, `npm run gen` не нужен. `static/`, `app/`, `pylib/`, `web/src/core/**` и `ui-text.ts` не тронуты.
- В диффе нет `any`, `@ts-ignore`, `eslint-disable`, `.only` и `.skip`.

## Прогон
- `cd web && npm run typecheck` — прошло
- `cd web && npm run lint` — прошло
- `cd web && npm run format:check` — прошло
- `cd web && npm test` — 63 файла; 1210 прошло, 20 ожидаемо падающих (`it.fails`: 14 из C1–C14, остальные из уроков), 0 упало, 0 пропущено
- `cd web && npm run build` — прошло
- `uv run pytest` — 454 прошло, 0 упало, 0 пропущено
- `npm test` (корень, `node --test`) — 838 прошло, 0 упало, 0 пропущено
- Причины падений: в копии на 50bf829 `it.fails` заменён на `it` во всех C1–C14, запущено `npm test -- tests/features/python/PythonPage.test.tsx --reporter=verbose`. Каждый тест падает на ожидании из своего задания, а не на обвязке:
  - C1–C6 — `Unable to find … role "button" and name "Новый файл"` (строки 162, 179, 195, 214, 226, 238);
  - C7 — нет кнопки «Переименовать файл» (255); C8 — нет кнопки «Удалить файл» (277);
  - C9 — первая половина проходит, тест падает после клика по `house.py`: нет кнопки «Переименовать файл» (297). Так и сказано в задании;
  - C10 — нет кнопки «Документация» (304); C11 — нет заголовка «Что умеет mc» (319); C12 — нет `mc.utils`, панели нет (325);
  - C13 — `place` не найден: `toContain` получает `undefined` (341);
  - C14 — `expected [] to deeply equal [...]`, подчёркиваний нет (372).
- C15 проверен на 632ab70 (`it` вместо `it.fails`): `Unable to find an element with the text: python`, то есть ссылка уходила на полный URL сервера. На 50bf829 тест проходит как обычный `it`, после D4.

## Смысл
- Ожидания C1–C15 побуквенно совпадают с «Ожиданием» в заданиях: тексты, роли, имена и порядок файлов. Ни одно ожидание не ослаблено. Все строки есть в источниках: `ui-text.ts`, строки 68–92 и 206–232; `mc-docs.ts:165,228,433,496`; `diagnostics.ts:142–151` (`unknownName` + `didYouMean`).
- В C10 `findByText("wait")` однозначен: в манифесте одна запись `wait` (`utils`), среди членов классов этого имени нет. Проверено через `python -I app/modules/execution/assets/mc_api.py pylib/atlantic_school`.
- C1: `runner.runs[0]` сразу после клика по «Старт» — путь синхронный. Его уже проверяет тест B2 «Start runs the open file…».
- C13/C14 и настоящий Monaco. Тесты не опираются на то, чего нет у настоящего Monaco:
  - C13: `fake.complete` передаёт провайдеру временную модель. Пока Jedi не готов, статические подсказки `registerHints` (`core/ide/hints.ts:89–103`) смотрят только на текст до курсора, поэтому от того, какая это модель, ничего не зависит.
  - C13: подделка бросает ошибку, если провайдеров больше одного. Настоящий Monaco в этом случае показал бы подсказки на обоих языках сразу, так что тест строже настоящего и требует снять старый провайдер. Для D3 это правильное требование.
  - C14: `setModelMarkers` с владельцем `mcide-check` заменяет метки так же, как в Monaco. После смены языка новый `watchMistakes` сразу проверяет файл, потому что `whenReady()` уже разрешён (`diagnostics.ts:252`). Это верно и для настоящего `lang-client`.
  - Смена языка уже доходит до `editor.setLocale` (`PythonPage.tsx`, `useEffect`). D3 нужно только наполнить этот метод.
- BF1:
  - `EDITOR_FONT` определён один раз (`python-editor.ts:99`, `git grep`), в `monaco-kit.ts` остался только импорт шрифта.
  - `subscribe` и `getSnapshot` в `FileTabs.tsx` обёрнуты в `useCallback([editor])`, без `eslint-disable`.
  - `dispose()` подделки молча обнуляет модель и снимает слушателей, обработчик закрытия модели пропускает закрытые редакторы. Новый тест в `fake-monaco.test.ts` проверяет ровно сценарий из задания.
- D4: `href="/ide"`, импорта `serverPage` нет (сама функция и её тест остались), комментарий над карточкой — из задания. Устаревший тест удалён, ожидание в «offers both modes» поправлено. Обе правки разрешены заданием.

## Находки
| # | Уровень | Задание | Где | Что не так | Как проверить | Предлагаемое задание для исправления |
|---|---|---|---|---|---|---|
| 1 | nit | C4, C7, C8, C9 | `web/tests/features/python/PythonPage.test.tsx`: `await screen.findByRole("tab", { name: "house.py" })` в C4/C7/C8/C9 | Вкладку `house.py` тесты ждут с таймаутом Testing Library по умолчанию, 1 с: `configure({ asyncUtilTimeout })` есть только в `tests/blockly-dom.ts`, который эта страница не подключает. Тест B2 с той же подготовкой ждёт `{ timeout: 15_000 }` и сам идёт 2,3 с. Пока стоит `it.fails`, таймаут незаметен: тест всё равно «падает». Когда D1 снимет метку, при полном параллельном прогоне эти тесты могут иногда падать. В текущих прогонах вкладка находилась меньше чем за 1 с, так что сбой не воспроизведён. | `npm test -- tests/features/python/PythonPage.test.tsx --reporter=verbose` под нагрузкой (вместе с полным `npm test`) после D1 | sonnet в рамках D1 (`web/tests/features/python/PythonPage.test.tsx`): в этих четырёх `findByRole("tab", { name: "house.py" })` добавить `{ timeout: 15_000 }`, как в тесте B2. Ожидания при этом не меняются. |
| 2 | nit | D4 | `web/src/features/home/HomePage.tsx:1` | В шапке файла после точки новое предложение начинается со строчной: «…under the main header. both cards lead…». | `head -1 web/src/features/home/HomePage.tsx` | haiku, `web/src/features/home/HomePage.tsx`: «Both cards lead to pages of this app.» |
| 3 | nit | D4 | `web/src/features/home/HomePage.tsx` (карточка Python IDE) | По плану D4 идёт раньше D1–D3. Поэтому с главной `/next/` ученик сейчас попадает в новую IDE, где нельзя добавить, переименовать или удалить файл, нет «Документации», подсказок и подчёркиваний. В старой `/ide` всё это есть. Окно закроется после D3; если в это время что-то выкатывается, это стоит учитывать. | открыть `/next/`, нажать «Python IDE» | не нужно, если D1–D3 выйдут одной выкладкой с D4; иначе это решение оркестратора. |

Важных находок (important) нет. Находок pre_existing нет.
