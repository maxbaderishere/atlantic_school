# Аудит: react_phase3, группа G (9a8c1ad..49c37b1)

Проверены только коммиты группы G: a5e658c (G3+G4), aa34af4 (`shadowEntity` в `shadows.test.ts`), a3e7746 (G8), b562067 (G5), 4e98026 (G6). G1, G2, G7 закрыты раньше. Остальные коммиты диапазона (закрытая бета, плоты и т. д.) к группе не относятся.

Итог: ✅ можно закрывать

## Прогон
- `cd web && npm run typecheck` — прошло
- `cd web && npm run lint` — прошло
- `cd web && npm run format:check` — прошло
- `cd web && npm test` — 20 файлов, 870 прошло / 0 упало / 0 пропущено
- `cd web && npm run build` — прошло
- `cd web && npm test -- tests/core/constructor --reporter=verbose` — 11 файлов, 813 прошло / 0 упало / 0 пропущено. По файлам: shadows 22 (7 хелперов × 3 + 1), harness 3, define 8, run 43, contract 610, examples 100, programs 6
- `cd web && npm test -- tests/core/constructor --silent=false | grep -iE "unavailable option|Ignoring|warn"` — пусто
- `npm test` (корень) — 838 прошло / 0 упало / 0 пропущено
- `uv run pytest` — 443 прошло / 0 упало / 0 пропущено

## Проверено
- **Объём.** В коммитах группы только файлы из полей «Файлы» G3–G6 и G8. `static/` и `tests/js/` не менялись. Python блоков не изменился: `examples.test.ts` и `programs.test.ts` зелёные без правок ожиданий. Отклонения в коммите a5e658c (G3 и G4 в одном коммите, другое сообщение) уже записаны в файле заданий (см. nit 1).
- **Все shadow-хелперы выпадающих списков идут через `shadowOption`.** `grep -rn "export function shadow" web/src/core/constructor` находит 7 хелперов: `shadowMaterial` (в `define.ts`), `shadowItem`, `shadowEffect`, `shadowParticle`, `shadowSound`, `shadowEntity`, `shadowTimeOfDay`. Тело каждого — вызов `shadowOption`. Списки опций те же, что у `field_dropdown` в `definition` блока (`MATERIALS`/`ITEMS`/`EFFECTS`/`PARTICLES`/`SOUNDS`/`ENTITIES`.map(id), `Object.keys(TIMES)`). `shadowEntity` с самого начала (fcad7bb, после a5e658c) сделан на `shadowOption`, а aa34af4 добавил его строку в `shadows.test.ts`. Ещё 4 `field_dropdown` (`player/set-weather.ts` WEATHER, `entities/entity-glow.ts` и `entity-freeze.ts` ON, `lists/remove.ts` BY) — поля самого блока без shadow-хелпера. По п. 3 G3 их не трогают.
- **Литералы shadow.** `grep -rn "shadow: {" web/src/core/constructor web/tests/core/constructor` находит только `define.ts` (`shadowNumber`, `shadowText`, `shadowOption`), литерал `harness.test.ts:14`, который там нужен специально, и ожидание в `shadows.test.ts:93`. `grep 'type: "mc_(material|item|effect|particle|sound|time_of_day|entity)"'` вне хелперов ничего не находит.
- **G3.** Текст ошибки `shadowOption` совпадает с заданием посимвольно, значение подставляется через `JSON.stringify`. `wait-until.ts`, `loops/builtins.ts` и два теста `run.test.ts` берут хелперы. Строка в `docs/bugs-found.md` дописана.
- **G4.** `failOnBlocklyWarnings` перехватывает `console.warn` через `vi.spyOn` и в `finally` вызывает `mockRestore`. Если `action` бросил сам, его исключение уходит дальше. Обёрнут только `serialization.workspaces.load` в `toPython` и `openWorkspace`. Тест тулбокса в `contract.test.ts` стоит после «the toolbox only lists defined blocks…». В `harness.test.ts` 3 теста по заданию.
- **G5.** Проверки идут в порядке из таблицы, тексты совпадают. Проверки «builtin + messages» нет — так и решено. Цикла импортов нет: `categories.ts` импортирует из `locale.ts` только тип. Все блоки проходят проверку при импорте. Тесты `contract.test.ts` не удалены.
- **G6.** Правило в пункте McConstructor `CLAUDE.md` охватывает все три вещи. Имена и пути (`define.ts`, `shadowOption`, `failOnBlocklyWarnings` в `web/tests/core/constructor/harness.ts`) совпадают с кодом. Оговорка про старый `static/js` есть.
- **G8.** У трёх `describe.skipIf(SKIP)` опции `{ timeout: 30_000 }` стоят вторым аргументом, больше ничего не менялось. Тестов в файле 43, пропущенных нет.
- **Тесты.** В тестах нет `skip`, `.only`, `any`, `@ts-ignore`, ослабленных `assert`. Снапшоты не обновлялись. Тесты `shadows.test.ts` берут списки из тех же `shared/*`, что и код (так задано). То, что каждое значение и правда грузится в Blockly без предупреждения, независимо проверяет тест тулбокса и обёрнутые загрузки в `toPython`/`openWorkspace`.

## Находки
| # | Уровень | Задание | Где | Что не так | Как проверить | Предлагаемое задание для исправления |
|---|---|---|---|---|---|---|
| 1 | nit | G3, G4 | коммит a5e658c | G3 и G4 вошли в один коммит. Сообщение «Throw on shadow dropdown values the dropdown does not have» не совпадает ни с одним из заданных, в теле написано «Saved from the local working copy before switching branches», а `Co-Authored-By: Claude Opus 5.5`, хотя исполнитель обоих заданий — sonnet. В файле заданий («Сделано» у G3) это уже отмечено. | `git show --stat a5e658c` | Не исправлять: история уже опубликована. Достаточно отметки в файле заданий. |
| 2 | nit | G5 | `web/src/core/constructor/define.ts:91-122` (`checkDescriptor`) | Комментарий обещает смотреть на дескриптор «as unknown», но `docs` и `examples` приводятся к типам. Поэтому не строка в `description` (`description: 5`) или `null` в `examples` дают `TypeError` (`trim is not a function` / `Cannot read properties of null`), а не ошибку с именем блока. Задание таких случаев не требует. tsc их не пропустит, так что это возможно только при обходе типов. | В `define.test.ts`: `defineBlock({ ...valid(), docs: { ru: { description: 5 as unknown as string }, "pt-br": { description: "x" } } })` бросает `TypeError`, а не `defineBlock("mc_test"): …` (не запускалось, вывод по коду) | sonnet, `web/src/core/constructor/define.ts`, `web/tests/core/constructor/define.test.ts`: проверять `typeof description === "string"` и что пример — объект. Делать по желанию. |
| 3 | nit | G3, G4, G5 | `web/src/core/constructor/define.ts:169-170`, `web/tests/core/constructor/harness.ts` (JSDoc `failOnBlocklyWarnings`), `web/tests/core/constructor/define.test.ts:1-3` | Мелочи оформления. JSDoc `shadowMaterial` ссылается на `.js` («`id` is not in shared/materials.js», «blocks/world/material.js»), у остальных хелперов — `.ts` и единая формулировка «is not one of the dropdown's options». У `failOnBlocklyWarnings` пустой `@param action`. У `define.test.ts` нет строки-заголовка, а у остальных тестов конструктора она есть. В `define.ts`/`define.test.ts` смешанный импорт `{ X, type Y }`, хотя по правилу 5 «Только типы — `import type`» (lint не возражает). | Прочитать указанные строки | haiku, те же три файла: поправить JSDoc и заголовок. Python и тесты не меняются. Можно не делать. |

Находок `important` и `pre_existing` нет.
