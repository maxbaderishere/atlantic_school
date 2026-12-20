# Аудит: react-phase5, группа D (+ CF1) (50bf829..76fa90d)

Итог: ❌ есть important

В аудит вошли D1 (7d957a0), D2 (450d53f), D3 (9f08d94) и CF1 (76fa90d). D4 проверен в `react-phase5-C.md`. Чужие коммиты по урокам (6ea3dea, baeba49, babde1a) и незакоммиченные правки в рабочей копии не аудировались. Коммиты статусов оркестратора (7d397f0, cff8cd1) проверены только по статусам. Тесты запускались в отдельном worktree на 76fa90d (`git worktree add --detach`, `node_modules` подключены junction-ами), потом worktree удалён.

## Механика
- Каждое задание — отдельный коммит, и в нём только файлы из «Файлов»:
  - D1: `python-editor.ts`, `FileTabs.tsx`, `python-editor.test.ts`, `PythonPage.test.tsx`;
  - D2: `DocsPanel.tsx`, `FileTabs.tsx`, `PythonPage.tsx`, `PythonPage.test.tsx`;
  - D3: `python-editor.ts`, `python-editor.test.ts`, `PythonPage.test.tsx`;
  - CF1: `PythonPage.test.tsx`, `HomePage.tsx`.
- Сообщения коммитов совпадают с заданиями, написаны на английском, в конце `Co-Authored-By: Claude Sonnet 5.5`.
- Сначала тесты, потом логика: C1–C14 стоят раньше D1–D3. В D1–D3 снят `.fails` только с тестов из «Сделать» каждого задания: D1 — 9, D2 — 3, D3 — 2. Ожидания C-тестов не менялись. В `python-editor.test.ts` у двух тестов B1 `toEqual` снимка дополнен полем `maxFiles`: этого требует новое поле `FilesState` из D1.
- Статусы: ✅ у D1–D3 проставлены в cff8cd1. CF1 отмечен в 807034e, вне диапазона, — расхождения нет.
- API не менялся, `npm run gen` не нужен. `static/`, `app/`, `pylib/`, `web/src/core/**`, `web/src/features/ide/*` и `ui-text.ts` не тронуты.
- В `web/src` и `web/tests` диапазона нет `any`, `@ts-ignore`, `eslint-disable`, `.only` и `.skip`. Единственный оставшийся `.fails` — в чужом `web/tests/core/constructor/run-functions.test.ts`.

## Прогон
Все команды запускались на 76fa90d.
- `cd web && npm run typecheck` — прошло
- `cd web && npm run lint` — прошло
- `cd web && npm run format:check` — прошло
- `cd web && npm run build` — прошло (чанк `monaco` 4015 kB, как и до группы)
- `cd web && npm test` — 63 файла; 1233 прошло, 3 ожидаемо падающих (все в чужом `run-functions.test.ts`), 0 упало, 0 пропущено
- `cd web && npm test -- tests/features/python --reporter=verbose` — 40 прошло: все C1–C14, новые тесты D1 и D3
- `uv run pytest` — 454 прошло, 0 упало, 0 пропущено
- `npm test` (корень, `node --test`) — 838 прошло, 0 упало, 0 пропущено
- Проверка `onBlur` у `TextInput` (находка 1): временный тест в worktree, сразу удалён — 1 прошло

## Смысл
- **D1.** `addFile`, `renameFile` и `deleteFile` перенесены 1-в-1 из `commitName`, `renameFile` и `deleteFile` в `static/js/editor.js`:
  - переименованный файл остаётся на том же месте среди вкладок, старая модель закрывается после `setModel`;
  - после удаления открытого файла открывается `main.py`;
  - `describe` в `FileTabs.tsx` совпадает с `describeNameError`;
  - подтверждение удаления спрашивает интерфейс.

  Отличие от старого: не закрывается ввод при уходе фокуса (находка 1). Ещё нет `maxLength: 40`, но шаблон имени и так ограничивает длину 32 символами, ученик получит «плохое имя», поэтому в находки это не вынесено.
- **D2.** `DocsPanel` выводит всё текстом через `Text` и `Code`, без HTML, `<div>` и `<span>`.
  - Пересчёт идёт по `locale`.
  - Если панель закрыли во время загрузки, ответ отбрасывается (флаг `isCurrent`).
  - `mcide.docsOpen` читается и пишется в `try`.
  - Манифест загружается один раз, после ошибки ссылка сбрасывается, и следующее открытие загружает снова.

  Ширина панели — находка 2.
- **D3, пункт (3) из промпта: утечек нет.**
  - `setLocale` при том же языке ничего не делает. Это важно: эффект `PythonPage` вызывает его при монтировании с тем же языком.
  - До `load` язык только запоминается. После `load` сначала вызываются `hints.dispose()` и `mistakes.dispose()`, потом регистрация на новом языке (`python-editor.ts:403–407`).
  - `hints.dispose` снимает все три провайдера (`core/ide/hints.ts:197–200`). `watchMistakes.dispose` снимает таймер и обе подписки (`diagnostics.ts:259–262`).
  - `dispose()` снимает подсказки и наблюдателя раньше, чем закрывается редактор.
  - Двойную регистрацию поймал бы тест C13: подделка бросает ошибку, если провайдеров больше одного.
  - Если `setLocale` вызвать во время `await` в `load`, `monaco` ещё `null`: язык запоминается, и `load` регистрирует подсказки уже на нём.
- **CF1.** Обе находки аудита C закрыты. Таймаут добавлен ещё и в C1 (находка 4).
- **Контракты.** Протокол «страница ⇄ воркер» не менялся. Python и XHR остаются в воркерах. Токены не трогались. Вывод ученика по-прежнему идёт текстом.

## Находки
| # | Уровень | Задание | Где | Что не так | Как проверить | Предлагаемое задание для исправления |
|---|---|---|---|---|---|---|
| 1 | important | D1 | `web/src/features/python/FileTabs.tsx`, `<TextInput …>` (без `onBlur`) | Пункт 2 D1 требует: «если `TextInput` пропускает `onBlur` — уход фокуса тоже закрывает ввод, как в старом». `TextInput` его пропускает. `TextInputProps` наследует `BaseProps` → `React.HTMLAttributes` (`@astryxdesign/core/dist/BaseProps.d.ts:19`, `onBlur` есть в типе), а `TextInput.js` раскладывает остаток пропсов прямо на `<input>` (`...fieldProps`, строки 138 и 266). `component TextInput --props` унаследованные HTML-атрибуты просто не перечисляет. Поэтому в новой IDE поле имени остаётся открытым после клика в редактор или по вкладке, а в старой (`static/js/editor.js:358–362`) закрывалось. Это расхождение с правилом 1-в-1 и прямым указанием задания. | Временный тест: `render(<TextInput label="name" value="" onChange={() => {}} onBlur={onBlur} />)`, `fireEvent.blur(textbox)` → `onBlur` вызван 1 раз (прошло на 76fa90d; typecheck с `tests/` в `include` тоже чистый). На странице: «Новый файл» → кликнуть в редактор → поле не закрылось. | Сначала haiku, `web/tests/features/python/PythonPage.test.tsx`: `it.fails("a name left by the focus closes and makes no file")`. Шаги: «Новый файл» → ввести `house` → `fireEvent.blur(field)` → поля `textbox` «Новый файл» нет, вкладки `house.py` нет, `monaco.liveModels()` = `["main.py"]`. Потом sonnet, `web/src/features/python/FileTabs.tsx` и тот же тест: `onBlur={stopNaming}` у `TextInput` с комментарием, что blur после Enter безвреден (ввод уже закрыт или закрывается); снять `.fails`. |
| 2 | nit | D2 | `web/src/features/python/PythonPage.tsx:30` (`DOCS_WIDTH = "22.5rem"`), `:72` (`<StackItem isScrollable style={{ width: DOCS_WIDTH }}>`) | Ширина задана сырым значением в `style`. Это обход правила «без сырых px, сначала пропсы компонента, потом токены» (правило 3 фазы и блок Astryx в `CLAUDE.md`), и в «Решениях» такого исключения нет. Задание само велело «`StackItem` шириной 360», а у `StackItem` нет пропа ширины (`component StackItem`), так что исполнитель нашёл обход, а не остановился по правилу 7. Токена ширины панели в Astryx нет. Ширина через проп есть у `LayoutPanel` (`width: number \| string`, `resizable`), так же сделана панель урока в `Ide.tsx` (`useResizable({ defaultSize: 360 })`). | `grep -n "DOCS_WIDTH" web/src/features/python/PythonPage.tsx`; `cd web && npx @astryxdesign/cli@0.7.21 component StackItem` (пропа ширины нет), `component LayoutPanel` (есть `width`) | sonnet, `web/src/features/python/PythonPage.tsx`: панель «Документация» — в `start` вложенного `Layout` как `LayoutPanel width={360}` (или `resizable` через `useResizable`, как в `Ide.tsx`) с `label={text.docsTitle}` и `hasDivider`, «вкладки + редактор» — в `content`. Убрать `DOCS_WIDTH` и `style`. Сначала прочитать `docs layout`. Тесты C10–C12 не меняются. Перед заданием planner решает, нужно ли это сейчас или вместе с F1 (вид проверяется вручную). |
| 3 | nit | D3 | `web/tests/features/python/python-editor.test.ts`, тест «dispose removes the hints» | До `dispose()` проверяется только `providers.completion` длиной 1. `signature` и `hover` проверяются только на пустоту после, поэтому эти два ожидания прошли бы, даже если бы `registerHints` их вообще не регистрировал. | Прочитать тест: перед `editor.dispose()` нет `expect(monaco.providers.signature).toHaveLength(1)` и `hover` | haiku, `web/tests/features/python/python-editor.test.ts`: перед `dispose()` добавить `toHaveLength(1)` для `signature` и `hover`. |
| 4 | nit | CF1 | `web/tests/features/python/PythonPage.test.tsx:166` (тест C1 «a new file opens empty and Start runs it») | CF1 велел добавить `{ timeout: 15_000 }` в C4, C7, C8, C9, а добавлено ещё и в C1. Сама правка безвредна и по смыслу та же (ожидание той же вкладки), но выходит за «Сделать». | `git show 76fa90d -- web/tests/features/python/PythonPage.test.tsx` — первый hunk, строка 166 | не нужно |
| 5 | nit (не подтверждено) | D3 | `web/src/core/ide/diagnostics.ts:258–262` (`watchMistakes.dispose`), его вызывает `python-editor.ts:405` | `dispose()` наблюдателя не отменяет уже начатую `checkNow`. Если ответ Jedi на проверку, начатую до смены языка, придёт позже ответа новому наблюдателю, подчёркивания останутся на старом языке. У настоящего `lang-client` ответы, скорее всего, идут по порядку (один воркер), и тогда новый ответ перезапишет старый. Не воспроизведено. Код ядра из фазы 3; новое здесь только то, что D3 пересоздаёт наблюдателя на месте. | Подделка Jedi, которая отвечает на первый `check` позже второго: `setLocale("pt-br")` между ними → проверить метки | Если оркестратор захочет закрыть: opus (`core/**` вне границ фазы), `web/src/core/ide/diagnostics.ts` — флаг `disposed` в замыкании, `checkNow` после `await` ничего не ставит, + тест в `web/tests/core/ide/diagnostics.test.ts`. |

Находок pre_existing нет.
