# Аудит: react-phase4, группа E (E1–E13) + CDF5 (59f152f..eb2d305)

Итог: ❌ есть important

Коммиты группы: E1 `8343aa2`, E2 `4500689`, E3 `adecd93`, E4 `f8c4580`, E5 `e847f84`, E6 `9852089`, E7 `22aff53`, E8 `1a51412`, E9 `e865c94`, E10 `0d4ec5c`, E11 `76fbac7`, E12 `4dccbef`, E13 `99cb0c6`, CDF5 `ac9c2ac`, статусы `eb2d305`. Коммиты исправлений C/D в диапазоне (`e5e261b`…`fc74bb7`, `a4c1347`) не проверялись, как и просили.

## Прогон
- `cd web && npm run typecheck` — ок
- `cd web && npm run lint` — ок
- `cd web && npm run format:check` — ок
- `cd web && npm test` — 962 прошло / 0 упало / 0 пропущено (37 файлов)
- `cd web && npm run build` — ок
- То же самое повторено в чистом worktree на `eb2d305`: во время аудита в рабочей копии появились чужие незакоммиченные `web/src/routes.tsx` и `web/src/features/f1probe/` (похоже на временный маршрут F1). Итог тот же: 962/962, typecheck/lint/format/build зелёные.
- `cd web && npm test -- tests/features/shell/EditorShell.test.tsx tests/components/ProjectPanel.test.tsx tests/components/ProjectsDialog.test.tsx --reporter=verbose` — 32 прошло / 0 / 0; предупреждений `act(...)` нет. Одна строка в stderr: `focus return: no element could take focus…` в старом тесте D5, см. находку 3
- `uv run pytest` — 444 прошло / 0 / 0
- `npm test` (корень) — 838 прошло / 0 / 0 / 0 todo

## Механика
- Каждое задание — отдельный коммит, в каждом только файл из «Файлы»; `web/src/`, `fake-runner.ts` и `fake-projects.ts` не менялись. Сообщения совпадают с «Коммит», у всех есть `Co-Authored-By:`.
- Старые тесты не тронуты, новые `it(...)` дописаны в конец `describe`. Импорты дописаны в существующие строки, как сказано в заданиях; помощников не добавляли. E1 меняет только `setup`, как разрешено.
- Мелкое отличие E8: вместо строки `"mcide:project:python:user-1"` использована константа `REMEMBERED_KEY` из E1 с тем же значением. Это допустимо.
- API не менялся, `npm run gen` не нужен. `any`, `@ts-ignore`, `skip`, `.only` нет.
- В `eb2d305` у E1–E13 и CDF5 стоит ✅, других изменений в коммите нет.

## Проверка подменой (временный worktree, каждая подмена откатывалась)
| Тест | Подмена в коде | Итог |
|---|---|---|
| E1 | `project-session.ts`: не читать запомненный id (`id = null`) | упал ✔ |
| E2 | `run-session.ts`: выводить ещё и traceback; не выводить `technical` | упал в обоих случаях ✔ |
| E3 | `run-session.ts`: убрать `log.error(editorFailed)` | упал ✔ |
| E3 | `PythonStatus.tsx`: `error: "success"` (точка зелёная) | **прошёл**, весь набор 962/962 — находка 2 |
| E4 | `EditorShell.tsx`: `onRun: () => {}` | упал ✔ |
| E5 | `EditorShell.tsx`: `onSignOut={() => {}}` | упал ✔ |
| E6 | `project-errors.ts`: убрать ветку `project_changed` | упал ✔ |
| E7 | `AUTOSAVE_DELAY_MS` = 1000 и = 3000 | упал в обоих случаях ✔ |
| E9 | `ProjectPanel.tsx`: Ctrl+S ничего не делает; Ctrl+S ещё и спрашивает имя | упал в обоих случаях ✔ |
| E10 | `ProjectsDialog.tsx`: убрать `confirm` (`\|\| true`) | упал ✔ |
| E10 | `ProjectsDialog.tsx`: `confirm` спрашивается, но ответ не учитывается | **прошёл** — находка 1 |
| E11 | `hasUnsavedWork()` → `true` и → `false` | упал в обоих случаях ✔ |
| E12 | после переименования закрыть диалог; не обновить список; не прятать форму | упал во всех трёх случаях ✔ |
| E13 | не звать `session.remove`; не обновить список | упал в обоих случаях ✔ |
| CDF5 | убрать `nameInput.current?.select()` | упал ✔ |
| CDF5 | `ProjectsDialog.tsx` из `b9e7e8a` целиком (`hasAutoFocus` без `select()`) | упал тест фокуса (и оба теста ошибки загрузки) ✔ |
| CDF5 | текст ошибки `network` в `ui-text.ts` другой | упал ✔ |

Подсказки оркестратора:
- **E7:** ненастоящие только `setTimeout`/`clearTimeout`. `vi.useFakeTimers` включается после `await screen.findByText("Сохранено")`, `vi.useRealTimers()` стоит в `finally`, `findBy…` после него идёт на настоящих таймерах. Весь файл проходит, утечки нет. Граница 1999/1 мс проверяется на деле: подмены 1000 и 3000 обе ловятся.
- **E1:** `localStorage.setItem` вызывается после `renderRoutes` (`render.tsx:40` очищает хранилище в начале). Сейчас это работает, потому что `RequireSession` ждёт асинхронный `refresh`, и в тесте есть комментарий об этом. Если проверка сессии станет синхронной, тесты E1/E6/E7/E8 упадут, а не пройдут впустую: проект просто не откроется. Ложного прохождения нет, поэтому это не находка.

## Находки
| # | Уровень | Задание | Где | Что не так | Как проверить | Предлагаемое задание для исправления |
|---|---|---|---|---|---|---|
| 1 | important | E10 | `web/tests/components/ProjectPanel.test.tsx:84-86` | Проверка `expect(editor.text).toBe("mine")` ничего не проверяет. `session.newProject()` сначала делает `await flush()` и только потом `adapter.reset()` (`web/src/core/shared/project-session.ts:285-288`). Клик по «Новый проект» не ждут, поэтому текст сверяется до того, как сброс мог бы случиться. Тест ловит только то, что `confirm` вызван, а «работа на месте при отказе» не ловит. Ошибка пришла из текста задания: исполнитель сделал всё по нему. | В `ProjectsDialog.tsx:79` заменить `\|\| window.confirm(text.confirmDiscard)` на `\|\| (window.confirm(text.confirmDiscard), true)` и запустить `npm test -- tests/components/ProjectPanel.test.tsx -t "New project asks"`: тест проходит. Если в тесте сделать `await act(async () => fireEvent.click(await screen.findByRole("menuitem", { name: "Новый проект" })))` (и дописать `act` в импорт), то на текущем коде тест проходит, а на этой подмене падает с `expected 'start' to be 'mine'` (проверено). | sonnet, `web/tests/components/ProjectPanel.test.tsx`. Обернуть клик по `menuitem` «Новый проект» в `await act(async () => …)` и дописать `act` в импорт `@testing-library/react`. Проверить подменой из «Как проверить» (тест должен упасть) и вернуть код. Коммит: `Wait for New project before checking the work stays`. |
| 2 | nit | E3 | `web/tests/features/shell/EditorShell.test.tsx` (тест `"an editor that fails to load turns the dot red and says why"`) | По имени тест проверяет, что точка красная, а на деле проверяет только `aria-label` точки и строку в консоли. Цвет (`VARIANTS.error` в `web/src/components/PythonStatus.tsx:7`) не проверяет ни один тест набора. Сценарий тоже задан текстом задания. | В `PythonStatus.tsx` заменить `error: "error"` на `error: "success"` и запустить `cd web && npm test`: 962/962 проходят. | haiku, `web/tests/components/RunButton.test.tsx` (там уже тесты `PythonStatus`) или новый `web/tests/components/PythonStatus.test.tsx`. Тест: `className` точки у `<PythonStatus state="error">` совпадает с `<StatusDot variant="error">` и отличается от `state="ready"`. Или переименовать тест E3 без слова «red». Решает оркестратор. |
| 3 | pre_existing | — (D5) | `web/tests/components/ProjectsDialog.test.tsx`, тест `"saving new work asks for a name, then closes"` | При `--reporter=verbose` в stderr пишется предупреждение Astryx `focus return: no element could take focus when a layer closed; focus is left where it is.` Оно есть уже на базе `59f152f`, группа E его не вносила. Обычный репортер его не показывает. | `cd web && node scripts/vitest.mjs run tests/components/ProjectsDialog.test.tsx --reporter=verbose 2>&1 \| grep "focus return"`: одна строка на `59f152f`, `fc74bb7` и `HEAD`. | Перенести в `docs/bugs-found.md`. Вероятно, у диалога в тесте нет элемента, на который можно вернуть фокус (диалог открыт через `ref`, без кнопки-триггера). Проверить, бывает ли так в живой странице (F1). Если только в тесте — haiku, `ProjectsDialog.test.tsx`: отрендерить кнопку-триггер. |

Других расхождений с заданиями нет. Остальные тесты E и CDF5 соответствуют «Сделать» и «Готово, когда» и падают на подменах того, что заявляют.

## Повторный аудит EF (eb2d305..ee73b61)

Итог: ✅ находки 1 и 2 закрыты, новых important нет.

Коммиты: EF1 `96312f6`, EF2 `29266ab` и `eae30ad` (формат), статусы `ee73b61`. Каждый меняет только файл своего задания. Сообщения совпадают с «Коммит», у всех есть `Co-Authored-By:`.

Прогон на `ee73b61`: `cd web && npm test` дал 963 прошло, 0 упало, 0 пропущено. typecheck, lint, format:check и build зелёные. Подмены делались во временном worktree, после каждой код возвращался:

| Находка | Подмена | Итог |
|---|---|---|
| 1 (EF1) | `ProjectsDialog.tsx:79`: `\|\| (window.confirm(text.confirmDiscard), true)` | `New project asks before losing unsaved work` упал: `expected 'start' to be 'mine'` ✔ |
| 2 (EF2) | `PythonStatus.tsx:7`: `error: "success"` | `the Python dot is red on error and green when ready` упал ✔ |
| 2 (EF2) | `PythonStatus.tsx:7`: `ready: "warning"` | тот же тест упал ✔ |

- EF1: клик по «Новому проекту» обёрнут в `await act(async () => …)`, `act` добавлен в импорт. Больше ничего в тесте не менялось.
- EF2: тест сравнивает `className` точки с `StatusDot` Astryx нужного варианта и проверяет, что у `error` и `ready` классы разные. Реализацию он не повторяет: классы даёт сам Astryx.
- nit: `29266ab` не проходил `format:check` (правило 10). Это исправил `eae30ad`, на `HEAD` всё зелёное.
- Находка 3: решение оркестратора («только в тесте, не исправляем») записано в файл заданий после EF2.
