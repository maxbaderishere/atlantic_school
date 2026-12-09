# Аудит: react-phase6, группа C (59fa654..245cdcc)

Итог: ✅ можно закрывать

Полные проверки шли в рабочей копии на `d8354a5` (после группы C и исправлений аудита B). Пока они шли, оркестратор параллельно коммитил правки проверки в браузере (`51d82ac`, `97d25bb`, `f195aec`). До конца прогонов `npm test` из них в рабочей копии был только `web/index.html` (стиль высоты), остальные файлы изменились позже (по времени изменения файлов). Мутационные проверки шли в снимке `d8354a5` (`git archive` во временную папку, `node_modules` — junction на `web/node_modules`). Рабочую копию я не менял.

## Прогон
- `uv run pytest` — 446 прошло, 0 упало, 0 пропущено.
- `npm test` (корень) — 838 прошло, 0 упало, 0 пропущено.
- `cd web && npm run typecheck` — без ошибок.
- `cd web && npm run lint` — без ошибок.
- `cd web && npm run format:check` — «All matched files use Prettier code style!».
- `cd web && npm test`, три полных прогона подряд:
  - 1: 1020 прошло, 0 упало (109,5 с);
  - 2: 1020 прошло, 0 упало (102,9 с);
  - 3: 1020 прошло, 0 упало (93,9 с).
- `cd web && npm run build` — собралось, предупреждения о размере чанков нет:
  - `index` 39,26 kB, `BlocksPage` 144,34 kB, `react` 314,58 kB, `blockly` 956,31 kB, `astryx` 1064,68 kB.
- `npm run gen` не нужен: API не менялся.

## Механика
- Коммиты группы:
  - C1 `a7be680`, C2 `7eeb25a`, C3 `fb46d74`, C4 `bf184a1`, C5 `cde5ee0`, C6 `3ee6f8b`, C7 `55bbf10`;
  - оркестратор: `35ca213` (формат, убран временный `export` помощников, `configure`), `245cdcc` (статусы).

  В промпте C4 (`bf184a1`) не был назван, но он в диапазоне и соответствует заданию.
- В каждом коммите C1–C7 меняется только `web/tests/features/blocks/BlocksPage.test.tsx`, и только добавлением строк (`git show <sha> | grep '^-'` пусто). Сообщения совпадают с «Коммит:» заданий, у всех есть `Co-Authored-By: Claude Haiku 5.5`.
- В файле 9 тестов `it(…)`: 2 от B3 и C1–C7, каждый ровно один раз, в порядке заданий. C5 («leaving the page removes the workspace and ends the runner», строка 179 на `245cdcc`) на месте. Замечание исполнителя C6 о том, что C5 нет, ошибочное.
- Статусы ✅ у C1–C7 в `docs/PLAN_react_phase6_tasks.md` совпадают с коммитами.
- Чек-листы «Соглашений» (команды, коды ошибок, `mc`, блоки, снапшоты) к группе не относятся.
- Нет `.only`, `.skip`, `any`, `@ts-ignore`, `eslint-disable`, `vi.mock`.

## Соответствие заданиям
Все тесты повторяют «Подготовку», «Действие» и «Ожидание» своих заданий строка в строку. После BF1 первое ожидание каждого теста идёт через `pageLoaded(…)`. Других отличий нет.

## Мутационная проверка
Мутации делал в снимке, по одной, и сразу возвращал точной обратной правкой (скрипт проверял, что файл совпал с исходным). Потом `git diff --no-index` снимка и рабочей копии: отличаются только файлы параллельных коммитов оркестратора. Запуск — `npm test -- tests/features/blocks/BlocksPage.test.tsx -t "<тест>"`.

| Тест | Мутация | Итог |
|---|---|---|
| C1 | `blocks-editor.ts`, `setLocale`: убран `replaceWorkspace(...)` (блоки не пересоздаются) | ✗ `expected false to be true` (нет «escrever no chat») |
| C1 | `BlocksPage.tsx`: редактор через `useMemo(..., [locale])` (новый на каждый язык) | ✗ не найдено «Eventos» |
| C1 | `EditorShell.tsx`: `useEffect(() => startPage(), [text])` (оболочка перезапускается при смене языка) | ✗ ошибка «The blocks editor is not loaded» |
| C2 | `project.open`: убран `replaceWorkspace` | ✗ нет «написать в чат … привет» |
| C3 | обработчик Ctrl+Enter: убран `onRun()` | ✗ `expected +0 to be 1` |
| C4 | `session.tsx`: `<Navigate to="/login">` без `next` | ✗ `expected '' to be '?next=%2Fblocks'` |
| C5 | `EditorShell.tsx`: убран `runSession.dispose()` | ✗ `expected +0 to be 1` |
| C5 | `blocks-editor.ts`: убран `opened?.dispose()` | **✓ проходит** — находка 1 |
| C5 | `EditorShell.tsx`: убран `page.dispose?.()` | **✓ проходит** — находка 1 |
| C6 | ошибка всегда на первом «когда нажали» (`firstEntryBlock`) | ✗ `expected null not to be null` |
| C6 | `explainError(details, locale, {})` без названия входа | ✗ «Здесь (text)…» вместо «Здесь (текст или число)…» |
| C7 | `explainError(details, options.locale, …)` (язык первой загрузки) | ✗ «Erro Здесь…» |
| C7 | `setLocale`: маркер не пересоздаётся (старый заголовок) | ✗ «Ошибка Aqui…» |

## Находки
| # | Уровень | Задание | Где | Что не так | Как проверить | Предлагаемое задание для исправления |
|---|---|---|---|---|---|---|
| 1 | nit | C5 | `web/tests/features/blocks/BlocksPage.test.tsx:189` (`expect(document.querySelector(".injectionDiv")).toBeNull()`) | Проверка проходит при любой реализации: React при размонтировании убирает `<main>` вместе с `.injectionDiv`, даже если рабочую область Blockly не закрыли. Сам `dispose` покрыт отдельно: `tests/features/blocks/blocks-editor.test.ts` («dispose removes the workspace») и `tests/features/shell/EditorShell.test.tsx` («leaving the page ends the editor too») от этих мутаций краснеют. Пустое место — только связка на уровне страницы. Формулировка проверки пришла из задания, а не от исполнителя | В снимке убрать `opened?.dispose();` в `web/src/features/blocks/blocks-editor.ts` (или `page.dispose?.();` в `EditorShell.tsx`), затем `npm test -- tests/features/blocks/BlocksPage.test.tsx -t "leaving the page"`: зелёный. Пробный вариант: до `unmount` запомнить `const id = Blockly.common.getMainWorkspace().id`, после — `expect(Blockly.Workspace.getById(id)).toBeNull()`. На HEAD он зелёный, а с той же мутацией красный | haiku: `web/tests/features/blocks/BlocksPage.test.tsx`. В тесте C5 заменить проверку `.injectionDiv` (или добавить к ней): `id` главной рабочей области до `unmount`, после — `Blockly.Workspace.getById(id)` равно `null`. Проверить мутацией: без `opened?.dispose()` тест краснеет |
| 2 | nit | C2–C7 | коммиты `7eeb25a`…`55bbf10` | Правило 10 не выполнено: с `7eeb25a` файл не проходит `prettier --check`, и C3–C7 закоммичены поверх красного `format:check`. Исправлено в `35ca213`, на `245cdcc` и `d8354a5` формат чистый. Записываю для процесса: исполнители haiku не запускают общую проверку целиком или не читают её итог | `git show <sha>:web/tests/features/blocks/BlocksPage.test.tsx \| npx prettier --stdin-filepath tests/features/blocks/BlocksPage.test.tsx --check`: `a7be680` ok; `7eeb25a`, `fb46d74`, `bf184a1`, `cde5ee0`, `3ee6f8b`, `55bbf10` FAIL; `35ca213` ok | Действий в коде не нужно. Оркестратору: в промпте haiku требовать вывод `format:check` в отчёте |
