# Аудит: react-phase5, группа B (56047bb..c00b41e)

Итог: ✅ можно закрывать

Проверены коммиты f945ee0 (B1), 51d4429 (B2), f3dcc51 (AF1, повторная проверка находки 1 отчёта `react-phase5-A.md`) и статусы 9b54888, 8bd277d, c97ccb0. Как просил оркестратор, не проверялись коммиты работы над уроками (DF*, E*). Незакоммиченные правки в рабочей копии тоже не проверялись: `features/ide/Ide.tsx`, `features/lessons/LessonPanel.tsx`, `lesson-progress.test.tsx`, `run-functions.test.ts`. Это чужая работа, но прогон шёл с ними.

## Механика
- Каждое задание сделано отдельным коммитом. В коммитах только файлы из «Файлы» задания: B1 — `python-editor.ts` и его тест; B2 — `FileTabs.tsx`, `PythonPage.tsx`, `routes.tsx`, `vite.config.ts` (только лимит и комментарий) и тест страницы; AF1 — `fake-monaco.ts` и `fake-monaco.test.ts`. Сообщения совпадают с планом, в каждом есть `Co-Authored-By`.
- API не менялся, `npm run gen` не нужен. Чек-листы команд, `ErrorCode`, `mc` и блоков к группе не относятся.
- В diff группы нет `any`, `@ts-ignore`, `.only`, `.skip` и `eslint-disable`. `as unknown as Monaco` встречается только в тестах, у подделки: так требует задание.
- Статусы ✅ у B1, B2 и AF1 совпадают с коммитами. В 8bd277d к C12 добавлен пункт 0: вернуть помощник `switchToPortuguese()`. B2 его не оставил, потому что ESLint не пропускает неиспользуемую функцию. Это учтено в плане, поэтому не находка.

## Прогон
- `uv run pytest` — 454 прошло, 0 упало, 0 пропущено
- `npm test` (корень) — 838 прошло, 0 упало, 0 пропущено
- `cd web && npm run typecheck` — без ошибок
- `cd web && npm run lint` — без ошибок
- `cd web && npm run format:check` — одно предупреждение, на чужой незакоммиченный `tests/core/constructor/run-functions.test.ts`. Файлы группы отформатированы.
- `cd web && npm test`, три прогона:
  - первый шёл одновременно с `pytest`: 1200 прошло, **1 упал**, 4 ожидаемо падают. Какой тест упал, вывод не сохранил: я обрезал его через `tail`;
  - второй и третий: 1201 прошло, 0 упало, 4 ожидаемо падают.
  Похоже на таймаут под нагрузкой; не подтверждено, что виноват тест группы. Подробнее — находка 4.
- `cd web && npm test -- tests/features/python --reporter=verbose` — 20 из 20: 10 тестов B1, 4 теста B2 и 6 тестов подделки, из них 2 новых от AF1.
- `cd web && npm run build` — прошла, предупреждения «Some chunks are larger» нет.
  - `monaco-*.js` — 4 015.87 kB (gzip 1 026.85 kB). `chunkSizeWarningLimit` = 4100: это размер чанка, округлённый вверх до 100 kB, как в «Решениях».
  - Воркер редактора — `editor.worker-*.js` (341.43 kB).
  - `index-*.js` — 43.62 kB, меньше 100 kB.
  - `PythonPage-*.js` — 36.14 kB.
- `grep -c monaco web/dist/index.html` — 0

## Смысл
- **B1.** Перенос совпадает с `static/js/editor.js` 1-в-1:
  - стартовая программа, тема `school` и опции `editor.create` такие же; отличается только `fontFamily` — по «Решениям» добавлен `ui-monospace`;
  - порядок в `load`, `openFiles` (сначала `main.py`, потом остальные по алфавиту), `getEntry` и `ProjectAdapter` — как в задании;
  - `readPythonProject` проверяет данные до того, как файлы тронуты;
  - сверх задания есть одна строка: `editor.onDidChangeModel(refresh)`. Она нужна, потому что настоящий Monaco сам снимает закрытую модель (AF1), и вкладки не должны отставать. Это обосновано.
  - Счётчик `generation` проверяется раньше контейнера и раньше `startLangClient`. Поэтому `load`, который `dispose` опередил, не бросает ошибку, не запускает Jedi и не создаёт модели.
  - 10 тестов проверяют видимое поведение (модели, снимок вкладок, файлы у Jedi, `onRun`) и не повторяют реализацию.
- **B2.** Страница, вкладки и маршрут сделаны как в задании:
  - `/ide` — ленивый маршрут под `RequireSession` рядом с `/blocks`, с `Suspense fallback={null}`;
  - `<main ref>` — исключение из «Решений»;
  - Monaco попадает только в ленивый чанк.
  - `openTab()` читает `data-tab-value`, потому что Astryx рисует текст вкладки дважды. Задание это разрешает («находят вкладки так, как их рисует Astryx»).
  - `renderRoutes` оборачивает страницу в `StrictMode` (`web/tests/render.tsx:63`), поэтому тест «leaving the page…» проходит путь «смонтировать → dispose → смонтировать» по-настоящему.
- **AF1 (находка 1 аудита A) — исправлено.**
  - Подделка снимает закрытую модель с редакторов, которые её показывают, и шлёт `onDidChangeModel` с `{ oldModelUrl, newModelUrl: null }`, как в `editor.api.d.ts`.
  - `options.theme` из `editor.create` записывается в `themes.get("current")`.
  - У каждого поля, которое возвращает `fakeMonaco()`, есть JSDoc.
  - Два новых теста проверяют ровно это. Остальные тесты `features/python` не менялись.
  - Остался один остаток (nit), см. находку 3.

### Пункты оркестратора
1. **`EDITOR_FONT` продублирован литералом.** Причина верная. Значение, импортированное из `monaco-kit.ts`, статически подтянуло бы Monaco, его CSS и шрифт в чанк `PythonPage`, а тесты в jsdom грузили бы настоящий Monaco. Плохо другое: константа `EDITOR_FONT` в `monaco-kit.ts:20` теперь никем не используется (`grep -rn EDITOR_FONT web/src` находит только её и копию в `python-editor.ts:99`), и две копии могут разойтись. Ни один тест `fontFamily` не проверяет. См. находку 1.
2. **`FileTabs` передаёт новые стрелки в `useSyncExternalStore`.** Переподписка действительно бывает при каждом рендере `FileTabs`. В React 19 эффект подписки зависит от `[subscribe]`: `react-dom-client.development.js`, `updateSyncExternalStore`, `updateEffectImpl(..., [subscribe])`. Лишних рендеров нет, и обновления не теряются: `getSnapshot` возвращает тот же объект, пока вкладки не менялись, а после переподписки React сверяет снимок. `FileTabs` перерисовывается, только когда меняется снимок или перерисовывается `PythonPage` (смена языка). Состояние `Ide` элемент `children` не пересоздаёт. Влияние — `Set.delete`/`add` на рендер. Стрелки нужны, видимо, из-за правила `unbound-method` (методы объявлены как методы интерфейса). См. находку 2.
3. **`dispose` в `StrictMode` и при уходе со страницы, пока Monaco грузится.** Работает правильно:
   - `dispose` увеличивает `generation`;
   - старый `load` после `await` выходит до проверки контейнера, до `startLangClient` и до `createModel`;
   - в `use-ide-session.ts` `.then` старого `load` видит `active = false`;
   - тест B1 «a dispose while Monaco loads leaves one editor» проверяет, что остаётся один редактор и одна модель;
   - тест B2 «leaving the page…» идёт под `StrictMode`;
   - после ухода отложенный `load` ничего не создаёт.

   Побочные эффекты, которые остаются: глобальный `useMcApi(manifest)` (так было и в старом) и, в `StrictMode`, второй `createPythonEditor` из инициализатора `useState`, а с ним второй запрос `loadPythonRules()`. Этот запрос не отклоняется: `loadPythonRules` сам переходит на `FALLBACK_RULES`. Это только dev-режим, не находка.

## Находки
| # | Уровень | Задание | Где | Что не так | Как проверить | Предлагаемое задание для исправления |
|---|---|---|---|---|---|---|
| 1 | nit | B1 | `web/src/features/python/monaco-kit.ts:20`, `web/src/features/python/python-editor.ts:98-99` | Шрифт редактора записан в двух местах. `EDITOR_FONT` в `monaco-kit.ts` никто не импортирует, работает копия в `python-editor.ts`. Если поправить одну копию, другая молча разойдётся, и тест этого не поймает. | `grep -rn EDITOR_FONT web/src` — импортов нет; `grep -rn fontFamily web/tests/features/python` — пусто | sonnet: оставить одну константу `EDITOR_FONT` в `python-editor.ts` (или в отдельном модуле без Monaco), удалить её из `monaco-kit.ts`, дописать в тест «load opens main.py…» `options.fontFamily` содержит `"JetBrains Mono Variable"`. Файлы: `monaco-kit.ts`, `python-editor.ts`, `python-editor.test.ts` |
| 2 | nit | B2 | `web/src/features/python/FileTabs.tsx:10-13` | `subscribe` и `getSnapshot` передаются в `useSyncExternalStore` новыми стрелками, поэтому React отписывается и подписывается заново при каждом рендере `FileTabs`. Поведение не ломается, но это отступ от задания (`useSyncExternalStore(editor.subscribe, editor.getSnapshot)`). | `react-dom-client.development.js`, `updateSyncExternalStore`: `updateEffectImpl(2048, Passive, create, [subscribe])` | sonnet: `useCallback`/`useMemo` по `editor` для обеих функций, или объявить `subscribe`/`getSnapshot` в `PythonEditor` свойствами-стрелками (`subscribe: (listener) => …`), чтобы `unbound-method` пропускал прямую передачу. Файлы: `FileTabs.tsx` (и, во втором варианте, `python-editor.ts`). Можно отложить до D1, когда `FileTabs` всё равно будет правиться |
| 3 | nit | AF1 | `web/tests/features/python/fake-monaco.ts` (`dispose` редактора; обработчик закрытия модели в `createModel`) | Закрытая модель снимается и с уже закрытого редактора: после `editor.dispose()` и потом `model.dispose()` подделка вызывает `onDidChangeModel`. Настоящий Monaco при `dispose()` редактора отсоединяет модель вместе с её слушателями (`codeEditorWidget.js:303`, `_detachModel`) и событий больше не шлёт. В `python-editor.dispose()` из-за этого лишний раз вызывается `refresh`. Сейчас это безвредно, но подделка ведёт себя не как настоящий редактор. | Скрипт `node --experimental-strip-types`: `createModel` → `create({model})` → `onDidChangeModel(cb)` → `shown.dispose()` → `model.dispose()` выводит `calls = 1` (у настоящего — 0) | sonnet: в `dispose()` подделки редактора обнулять `model` без события, в обработчике закрытия модели пропускать `isDisposed()` редакторы, плюс тест в `fake-monaco.test.ts`. Файлы: `fake-monaco.ts`, `fake-monaco.test.ts` |
| 4 | nit | — (не подтверждено) | `web` `npm test` | В первом полном прогоне, одновременно с `pytest`, упал 1 тест из 1205; какой — не сохранилось. Два повторных прогона и отдельный прогон `tests/features/python` прошли без падений. Похоже на таймаут под нагрузкой, связь с группой B не подтверждена. | `cd web && npm test` при параллельном `uv run pytest` | — (оркестратору: если повторится, сохранить полный вывод и завести задание на найденный тест) |
