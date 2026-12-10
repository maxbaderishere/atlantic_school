# Аудит: react-phase5, группа A (c3cb0c6..d9bc179)

Итог: ✅ можно закрывать

Проверены коммиты 3dcfae3 (A1), 8df22cf (A2), 2d6887b (A3) и d9bc179 (статусы). Не проверялись, как просил оркестратор: f41f0d7 (уроки) и 93415b8 (форматирование mc-docs). Незакоммиченный `web/tests/core/constructor/run-functions.test.ts` — чужая работа.

## Механика
- Каждое задание сделано отдельным коммитом, в нём только файлы из «Файлы» задания. Сообщения совпадают с планом, в каждом есть `Co-Authored-By: Claude Sonnet 5.5`.
- API не менялся, `npm run gen` не нужен. Чек-листы `CLAUDE.md` (команды, `ErrorCode`, `mc`, блоки) к группе не относятся.
- В diff `web/src` и `web/tests` нет `any`, `@ts-ignore`, `@ts-expect-error`, `eslint-disable`, `.only` и `.skip`.
- Статусы ✅ у A1–A3 в `docs/PLAN_react_phase5_tasks.md` совпадают с коммитами.

## Прогон
- `uv run pytest` — 454 прошло, 0 упало, 0 пропущено
- `npm test` (корень) — 838 прошло, 0 упало, 0 пропущено
- `cd web && npm run typecheck` — без ошибок
- `cd web && npm run lint` — без ошибок
- `cd web && npm run format:check` — одно предупреждение, `tests/core/constructor/run-functions.test.ts`: это чужой незакоммиченный файл, не находка. Файлы группы отформатированы.
- `cd web && npm test` — 60 файлов; 1182 прошло, 4 ожидаемо падают (`it.fails`), 0 упало
- `cd web && npm test -- tests/core/ide/reference.test.ts tests/features/python/fake-monaco.test.ts --reporter=verbose` — 9 из 9 прошли (5 тестов A1 и 4 теста A3)
- `cd web && npm run build` — прошла. Monaco и JetBrains Mono в `dist` нет: `monaco-kit.ts` пока никто не импортирует, его подключит B2.
- Пробная сборка для проверки A2 (файлы только в scratchpad, репозиторий не менялся). Конфиг — `mergeConfig` настоящего `web/vite.config.ts` со вторым входом `probe.ts`, а в нём только `import(".../features/python/monaco-kit.ts")`. Что получилось:
  - `index-*.js` и `index-*.css` не изменились (тот же хэш CSS `index-C-le8rU_.css`), в них 0 упоминаний `monaco` и `jetbrains`;
  - Monaco попал в свой чанк `monaco-*.js` (4 015.82 kB, gzip 1 026.82 kB) и `monaco-*.css`. Воркер вынесен отдельным файлом `editor.worker-*.js`, ссылка на него есть только в чанке `monaco`;
  - `@font-face` JetBrains Mono и файлы `jetbrains-mono-*.woff2` лежат только в `monaco-kit-*.css`, и эта CSS подгружается только вместе с ленивым `monaco-kit-*.js` (`__vite__mapDeps`);
  - все `url()` в CSS Monaco и шрифта — с нашего источника (`/next/assets/...`) или `data:`. Внешних адресов нет, поэтому COEP их не заблокирует.

## Смысл
- **A1.** `reference.ts` перенесён из `static/js/ide/reference.js` 1-в-1: тот же порядок модулей, те же откаты к docstring и тот же `callLabel`. Типы `RefMember`, `RefEntry`, `RefSection` и их комментарии взяты из `@typedef`, импорты — как в задании. В тестах 5 сценариев с теми же ожиданиями. Добавленные `assert.ok(...)` только сужают типы и тесты не ослабляют (см. nit 3).
- **A2.** Изменения совпадают с заданием: `monaco-editor` перенесён в `dependencies`, добавлен `@fontsource-variable/jetbrains-mono` (решение Максима из таблицы «Решения»). В `hints.ts` и `diagnostics.ts` поменялись только строки типов. В `vite.config.ts` добавлены группа `monaco` и строка комментария, лимит не тронут. В `web/src` Monaco по-настоящему импортирует только `monaco-kit.ts`, в `core/ide/*` остались только `import type` и `typeof import(...)`. В `package-lock.json` у `monaco-editor` и его зависимостей (`@vscode/diff`, `dompurify`, `marked`, `@types/trusted-types`) снят флаг `dev` — это ожидаемое следствие переноса.
- **A3.** Подделка сверена со своими пользователями: `registerHints` (`hints.ts`) и `watchMistakes` (`diagnostics.ts`), а также с `editor.api.d.ts` из `monaco-editor` 0.58.
  - Совпадает с настоящим Monaco: `KeyMod.CtrlCmd = 2048`, `KeyCode.Enter = 3`, `MarkerSeverity` (8 и 4), `CompletionItemInsertTextRule.InsertAsSnippet = 4`, `Uri.file(...)` с путём `/<name>`.
  - Методы модели, которыми пользуется ядро, есть все: `getWordUntilPosition`, `getWordAtPosition`, `getValueInRange`, `getValue`, `uri.path`.
  - Методы редактора, которыми пользуется ядро, есть все: `getModel`, `onDidChangeModelContent`, `onDidChangeModel`; у слушателей есть `dispose`.
  - Есть `languages.register*Provider` с `dispose` и `editor.setModelMarkers`.
  - Тесты подделки вызывают настоящие `registerHints` и `watchMistakes` и проверяют видимый результат: подсказку `place` и текст маркера.
  - Отличия от настоящего Monaco — находки 1 и 2.

## Находки
| # | Уровень | Задание | Где | Что не так | Как проверить | Предлагаемое задание для исправления |
|---|---|---|---|---|---|---|
| 1 | nit | A3 | `web/tests/features/python/fake-monaco.ts:123-127` (`dispose` модели), `:181-204` (редактор) | Настоящий редактор отцепляет модель, когда её закрывают (`dispose`): `codeEditorWidget.js:1307` — `model.onWillDispose(() => this.setModel(null))`, после этого `getModel()` возвращает `null` и срабатывает `onDidChangeModel`. В подделке редактор продолжает показывать закрытую модель, и `onDidChangeModel` не срабатывает. Старый `openFiles` (`static/js/editor.js:122-128`) закрывает все модели, в том числе открытую, ещё до `setModel(main.py)`. Поэтому тесты B1 и D1 на открытие проекта и удаление файла с подделкой увидят на одно событие `onDidChangeModel` меньше, чем в браузере. Ожидания, подогнанные под подделку, разойдутся с настоящим поведением. | `grep -n "onWillDispose(() => this.setModel(null))" web/node_modules/monaco-editor/esm/vs/editor/browser/widget/codeEditor/codeEditorWidget.js`. Затем в тесте: `createModel` → `editor.create(el, { model })` → `model.dispose()` → `editor.getModel()`. В подделке получится модель, в Monaco — `null`. | sonnet, до B1: `web/tests/features/python/fake-monaco.ts` и `fake-monaco.test.ts` — при `dispose()` модели каждый редактор, который её показывает, делает `setModel(null)` (срабатывает `onDidChangeModel`). Добавить тест «a disposed model leaves the editor that shows it». |
| 2 | nit | A3 (план) | `web/tests/features/python/fake-monaco.ts:226-236` | Значения `CompletionItemKind` взяты из `completion.test.ts`, как требует план, но они не совпадают с Monaco. В `editor.api.d.ts:7340-7368`: `Method = 0`, `Class = 5`, `Variable = 4`, `Module = 8`, `EnumMember = 16`, `Keyword = 17`, `Snippet = 28`. Сейчас это ни на что не влияет: тесты сравнивают подписи подсказок, а не их вид. Но тест страницы, который проверит `kind`, проверит выдуманное число. | `grep -n "export enum CompletionItemKind" -A30 web/node_modules/monaco-editor/esm/vs/editor/editor.api.d.ts` | haiku: `web/tests/features/python/fake-monaco.ts` — значения `CompletionItemKind` как в Monaco 0.58 (необязательно). |
| 3 | nit | A1 | `web/tests/core/ide/reference.test.ts` | По «Готово, когда» число `assert` в каждом тесте должно совпадать со старым файлом, а оно другое: 2/2/8/10/3 против 2/2/5/5/2. Лишние — только `assert.ok(x)` для сужения типов в TS strict. Ожидания те же, тесты не ослаблены. | `awk '/^test\(/{if(n!="")print c; n=$0; c=0} /assert/{c++} END{print c}' web/tests/core/ide/reference.test.ts` | не нужно (поправить формулировку критерия в будущих планах) |
| 4 | nit | A3 | `web/tests/features/python/fake-monaco.ts:244-293` | У полей, которые возвращает `fakeMonaco()`, нет JSDoc из задания: `asMonaco`, `model`, `liveModels`, `type`, `themes`, `markers`, `complete`, `providers`. Особенно не хватает его у `themes`: `setTheme` пишет имя темы под ключом `"current"` той же карты (`:218`), а `options.theme` в `themes` не попадает вовсе — его видно только в `editors[i].options`. Исполнители группы C (haiku) читают этот файл как обвязку. | Прочитать `fake-monaco.ts:209-260` | haiku: `web/tests/features/python/fake-monaco.ts` — добавить JSDoc из задания A3 к полям, которые возвращает `fakeMonaco()`, и описать ключ `"current"` у `themes`. |
| 5 | nit (для B2) | A2 | пробная сборка, `monaco-*.js` | Чанк `monaco` с `register.all.js` весит 4 015.82 kB (gzip 1 026.82 kB). По правилу B2 `chunkSizeWarningLimit` нужно будет поднять до 4100. Это не ошибка A2, а размер, о котором полезно знать заранее. | Пробная сборка выше (`mergeConfig` с входом, где `import()` модуля `monaco-kit.ts`) | не нужно; учесть в B2 |
