# Аудит: constructor_functions, группа A (66f49d9..c88d2da)

Итог: ✅ можно закрывать

Проверки web/ шли в чистом `git worktree` на c88d2da (node_modules подключены junction-ом). Так в прогон не попали чужие незакоммиченные правки из рабочего дерева: в нём во время аудита `npm run lint` один раз упал на `no-useless-escape` (чужой `markdown.ts`), а `format:check` — на чужом `src/core/ide/mc-docs.ts`. К группе A это не относится.

## Прогон
- `cd web && npm run typecheck` — прошло
- `cd web && npm run lint` — прошло (0 ошибок)
- `cd web && npm run format:check` — прошло
- `cd web && npm test` — 54 файла, 1148 тестов прошло, 0 упало, 0 пропущено (Python 3.14.7 на PATH, `SKIP` = false)
- `cd web && npm run build` — прошло
- `uv run pytest` — 454 прошло, 0 упало, 0 пропущено
- `npm test` (корень) — 838 прошло, 0 упало, 0 пропущено
- `npm test -- tests/core/constructor/run.test.ts --reporter=verbose` на базе (файл из 66f49d9) и на c88d2da: в обоих случаях 43 теста. Отсортированные списки имён совпадают, все тесты зелёные. `run-harness.test.ts` — 2 теста, зелёные.

## Проверено
- Объём: один коммит c88d2da, в нём три файла из «Файлов» A1. Сообщение совпадает с заданием, в конце `Co-Authored-By: Claude Sonnet 5.5`. API не менялся, `npm run gen` не нужен.
- Сохранилось ли то, что проверял `run.test.ts` (подсказка оркестратора). Diff `run.test.ts` только удаляет определения и добавляет импорт. Тела тестов не менялись, ни одна строка с `assert`/`test(`/`skip`/`only` не изменена. Единственная удалённая `assert` (`assert.equal(run.status, 0, run.stderr)`) перенесена в `runPython` в `run-harness.ts:47` без изменений. `PYLIB`, `RUNNER`, проба `SKIP`, `RunResult`, `runPython`, `variable`, `setVariable`, `filledList`, `add`, `placeAt`, `POSITION`, `repeat`, `said` перенесены побайтно. `runBlocks` теперь вызывает `runWorkspace(underWhenRun(blocks), responses)`, тело `runWorkspace` совпадает со старым `runBlocks`. `options` = undefined доходит до `runPython` как `{}` по умолчанию, поведение то же. Локальный `say` из describe про скрипты заменён на общий `say(text, id?)`. Разница только в ключе `id: undefined`, а при загрузке Blockly он равен отсутствию ключа (тесты зелёные, предупреждений нет).
- Новые помощники `runWorkspace`, `say`, `whenRun`, `workspaceOf`, `defineFunction`, `defineValueFunction`, `callFunction`, `callValue`, `chain`, `createTurtle`, `chooseTurtle`, `turtleDo` дают JSON той формы, что в п. 2. Свёртка `chain` совпадает с `underWhenRun`. При пустом `body` нет `STACK`/`DO`, при пустых `inputs` нет `inputs`. У всех есть JSDoc на английском.
- `run-harness.test.ts`: первый тест грузит рабочую область через `openWorkspace`, а там `failOnBlocklyWarnings`, поэтому предупреждение Blockly роняет тест. Проверено по одному блоку каждого из четырёх типов `procedures_*`, затем `dispose()`. Второй тест сравнивает JSON черепашки с ожиданием из задания буква в букву. `any`, `@ts-ignore`, `skip`, `.only` нет.

## Находки
| # | Уровень | Задание | Где | Что не так | Как проверить | Предлагаемое задание для исправления |
|---|---|---|---|---|---|---|
| 1 | nit | A1 | `web/tests/core/constructor/run-harness.ts:159` | `whenRun` достаёт хэт через приведение `as { blocks: BlocklyJson[] }` и `!`. Задание так и описывает (`underWhenRun(blocks).blocks.blocks[0]`), lint не жалуется, но достаточно было бы общей свёртки `chain` и собрать хэт напрямую. | Прочитать строку 159 | Не нужно |
| 2 | nit | A1 | `web/tests/core/constructor/run.test.ts:915` | Локальный `scripts(...)` в describe про несколько скриптов дублирует `workspaceOf(...stacks.map(whenRun))`. По заданию его не трогали («ни одна проверка не меняется»), поэтому это не ошибка. | Сравнить `scripts` и `workspaceOf`/`whenRun` | Не нужно, можно заменить попутно при следующей правке файла |
