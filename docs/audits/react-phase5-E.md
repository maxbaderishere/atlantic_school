# Аудит: react-phase5, группа E (+ повтор DF1–DF2) (4adda8b..b234608)

Итог: ❌ есть important

В аудит вошли:
- E1 (23f644b), E2 (dc6678d), E3 (93bf58d), E4 (a1735c6), E5 (74e4a2a);
- E6 — только `web/src/features/python/*` и `web/tests/features/python/*` внутри 99a8492;
- повторная проверка DF1 (1ce1df7) и DF2 (8a02b97) по находкам 1–3 из `react-phase5-D.md`;
- коммиты статусов 1ec2dcb, f425543 и b234608 — только по статусам.

Остальные коммиты диапазона относятся к урокам и не аудировались, как и остальная часть 99a8492. Две вещи оттуда всё же ломают общую проверку, они вынесены отдельно в находке 4. Тесты запускались в рабочей копии на b234608. Она чистая, кроме неотслеживаемой `.vscode/`. Временный тест из находки 1 удалён сразу после прогона.

## Механика
- Каждое задание E1–E5, DF1 и DF2 — отдельный коммит. В каждом только файлы из «Файлов» своего задания. Сообщения совпадают с заданиями, написаны на английском, есть `Co-Authored-By` (Haiku у E2–E4 и DF1, Sonnet у E1, E5 и DF2).
- E6 (часть 99a8492) затронул `python-editor.ts`, `python-editor.test.ts` и `PythonPage.test.tsx`. Это ровно «Файлы» задания, `PythonPage.tsx` не менялся. Смешанный коммит — известное отступление, записано в плане.
- Сначала тесты, потом логика. E2–E4 закоммичены как `it.fails` раньше E6, а в E6 у этих трёх снято только `.fails`, ожидания те же. До E6 у `PythonEditor` не было `explainError`, поэтому `run-session` писал в консоль голый трейсбек (`run-session.ts:135–138`). E2 и E3 падали на тексте объяснения, E4 — на `openTab()`: каждый тест падал по своей заявленной причине. DF1 закоммичен как `it.fails` раньше DF2.
- Статусы ✅ у DF1–DF2 и E1–E6 совпадают с коммитами. У E6 стоит «Сделано в: `99a8492`».
- API, протокол воркера, `ui-text.ts`, `core/**` и `features/ide/*` не менялись, `npm run gen` не нужен.
- В `web/src/features/python` и `web/tests/features/python` нет `any`, `@ts-ignore`, `.only`, `.skip` и `.fails`. Все 4 оставшихся `.fails` — в чужом `web/tests/core/constructor/run-functions.test.ts` (уроки).

## Прогон
Все команды запускались на b234608.
- `cd web && npm run typecheck` — прошло
- `cd web && npm run lint` — прошло
- `cd web && npm run format:check` — **упало** на одном файле, `tests/core/constructor/run-functions.test.ts`. Его изменили в 99a8492 в части про уроки, не в E (находка 4).
- `cd web && npm run build` — прошло; чанк `monaco` 4015.86 kB, как до группы
- `cd web && npm test` — 65 файлов: 1254 прошло, 4 ожидаемо падают (все в `run-functions.test.ts`), 0 упало, 0 пропущено
- `cd web && npm test -- tests/features/python --reporter=verbose` — 54 прошло. Среди них DF1, три теста E2–E4, тест E1, 6 тестов E5 и 3 новых теста E6.
- `uv run pytest` — 454 прошло, 0 упало, 0 пропущено
- `npm test` (корень, `node --test`) — 838 прошло, 0 упало, 0 пропущено
- Временный тест (удалён): классы `LayoutContent` вокруг вкладок и редактора на `/ide` (находка 1)
- `_last_line_in` из `pylib/atlantic_school/_report.py` на `SyntaxError` после `compile(..., "main.py")` — `None`

## Смысл
- **DF1–DF2, находки 1–3 аудита D закрыты.**
  - Находка 1: в `FileTabs.tsx:118` есть `onBlur={stopNaming}`. Тест DF1 проходит. Blur после Enter ничего не ломает: `commit` уже применил имя.
  - Находка 2: панель «Документация» теперь `LayoutPanel width={360} label hasDivider`. `style=` в `PythonPage.tsx` остался только у контейнера Monaco (строка 84). Но `LayoutContent` получился без `padding={0}` — это находка 1 ниже.
  - Находка 3: перед `dispose()` теперь проверяется `toHaveLength(1)` у `signature` и `hover`.
- **E1.** Подделка Monaco ведёт себя по заданию: `getPosition` и `setPosition`, `setModel` сбрасывает курсор, `revealLineInCenter` и `lastCentered`, помощники `position()` и `centeredLine()`. Шапка файла дополнена. Тест повторяет сценарий из задания.
- **E5.** Все 22 текста (11 записей × ru/pt-br) сверены с таблицей задания скриптом: совпадают дословно. Текст `number_and_text` совпадает с `EXPLANATIONS` в ядре. Порядок поиска такой: `PYTHON_EXPLANATIONS`, потом `EXPLANATIONS` без замещённых id (`PYTHON_IDS`), потом `FALLBACK`. Комментарий над `number_and_text` на месте, `core/constructor/errors.ts` не менялся. Все 6 тестов — те, что в задании.
- **E6.**
  - `onRunStart` и `explainError` сделаны так, как написано в задании.
  - `showLine` сначала зовёт `openFile`, потом `setPosition` и `revealLineInCenter`.
  - `dispose` обнуляет `ranFile`.
  - Шапка и docstring-и совпадают с заданием.
- **Пункты из промпта:**
  - *Ученик переключил вкладку во время запуска.* Переход ведёт в файл, открытый при «Старте». Это покрывает тест E4 (`house.py` → `main.py`, строка 2).
  - *Файл удалили или переименовали.* `models.has` срабатывает, ничего не двигается (тест E6 «file gone since the run»).
  - *Строка больше длины файла* (ученик стёр строки во время запуска): работа не ломается. Настоящий Monaco сам проверяет позицию:
    - `setPosition` → `viewModel.setSelections` → `Cursor` → `model.validatePosition` (`monaco-editor/esm/vs/editor/common/cursor/oneCursor.js:86–93`);
    - `revealLineInCenter` → `_sendRevealRange` → `model.validateRange` (`.../codeEditorWidget.js:519`).

    Курсор встанет на последнюю строку, исключения не будет. Подделка такую позицию не ограничивает, поэтому теста на это нет. Отдельный тест с подделкой ничего бы не проверил.
  - *SyntaxError без line.* В воркере запущенный файл компилирует `runPythonAsync`, и в трейсбеке нет кадра с именем `main.py`, поэтому `line` = `None`. Проверено функцией `_last_line_in` на `compile('x = (\n', 'main.py', 'exec')`. Тогда `explainError` берёт `FALLBACK` («Программа остановилась с ошибкой (SyntaxError).»), ниже идёт трейсбек, `showLine` не вызывается. Если `SyntaxError` в импортированном файле, `line` — это строка `import` в `main.py`, и переход ведёт к ней. Так и задумано в «Как устроено».
  - *Тексты `python-errors.ts` совпадают с таблицей E5 дословно* — см. E5.
- **Контракты.**
  - Протокол «страница ⇄ воркер» не менялся.
  - Объяснение и трейсбек выводятся через `log.error` и `log.system` (текст), HTML не используется.
  - Python и XHR остаются в воркере.
  - Токены не трогались.

## Находки
| # | Уровень | Задание | Где | Что не так | Как проверить | Предлагаемое задание для исправления |
|---|---|---|---|---|---|---|
| 1 | important | DF2 | `web/src/features/python/PythonPage.tsx:79` (`<LayoutContent>`) | `LayoutContent` стоит без `padding={0}`. Тогда Astryx добавляет внешние отступы `var(--spacing-4)`:<br>• когда «Документация» закрыта — со всех четырёх сторон вокруг вкладок и редактора;<br>• когда открыта — сверху, снизу и справа.<br>Внешняя переменная `--layout-padding-own-outer-x: 0` из `Layout padding={0}` в `Ide.tsx` не доходит: вложенный `Layout` сбрасывает её в `initial` (`Layout.js`, `layoutInner`). Плюс по умолчанию `isScrollable` (`overflow:auto`) у обёртки Monaco. До DF2 там был `Stack` без отступов. В образце, на который ссылается задание (`Ide.tsx:163`), стоит `LayoutContent padding={0}`. Получается, что редактор Python в рамке, а в старой `/ide` и на `/blocks` холст на всю ширину. | Временный тест на странице `/ide` (сделан и удалён). У `LayoutContent` вокруг `tablist` классы `xt2a87w xhq06x6 xuqi0w x186o6qk x1363qu6 xfsxxt8 xysyzu8 xhlv5e7 x1ahicqp`, класса `x1c1uobl` (`fullBleed`) нет. В `@astryxdesign/core/dist/astryx.css` у них `padding-*: var(--layout-padding-own-outer-*, var(--layout-padding-outer-*, var(--spacing-4)))` и `overflow:auto`. Комментарий в `LayoutContent.js:104–105`: «Use `padding={0}` if you need edge-to-edge content». В браузере не открывалось, проверить в F1. | sonnet, `web/src/features/python/PythonPage.tsx`: `<LayoutContent padding={0}>`, как в `Ide.tsx:163`. Решить, нужен ли `isScrollable={false}`: Monaco прокручивает себя сам. Тесты C10–C12 и E2–E4 не меняются. В F1 посмотреть, что редактор занимает всё место между вкладками и консолью, с панелью «Документация» и без неё. |
| 2 | nit | DF2 | `web/src/features/python/PythonPage.tsx:29–30` | В задании сказано «убрать `DOCS_WIDTH`», а константа осталась, теперь числом `360` для пропа `LayoutPanel width`. Сырого значения в `style` больше нет, так что цель находки 2 аудита D достигнута. | `grep -n DOCS_WIDTH web/src/features/python/PythonPage.tsx` | не нужно |
| 3 | nit (не подтверждено в браузере) | E6 | `web/src/features/python/python-editor.ts:241` (`showLine` → `openFile` → `shown.focus()`, строка 229) | Переход к строке при ошибке всегда переводит фокус в редактор. Если в этот момент ученик вводит имя нового файла, срабатывает `onBlur={stopNaming}` из DF2, поле закрывается и набранное имя пропадает. Так же курсор уходит из того места, где ученик печатает. Решение «переход сам, без клика» принято Максимом, а `focus` внутри `openFile` предусмотрен заданием, так что это не отступление от плана. Последствие для поля имени при планировании не обсуждалось. В тестах не воспроизводится: `focus()` у подделки не двигает фокус в jsdom. | В браузере (F1): запустить `while True: mc.wait(1)` с ошибкой через несколько секунд (например, `mc.wait(3); x = y`), за это время нажать «Новый файл» и начать вводить имя. Когда придёт ошибка, поле закроется. | Пункт в F1. Если мешает — opus решает с Максимом. Вариант: `showLine` не берёт фокус, если `document.activeElement` — поле ввода вне редактора (`python-editor.ts`, тест в `python-editor.test.ts`). |
| 4 | nit (вне E: уроки, 99a8492) | — | `web/tests/core/constructor/run-functions.test.ts`; `web/tsconfig.tsbuildinfo` | В смешанный коммит попали:<br>(а) `run-functions.test.ts` не по Prettier, поэтому `cd web && npm run format:check` на HEAD красный, и общая проверка для `web/` не проходит у всех следующих заданий;<br>(б) артефакт `web/tsconfig.tsbuildinfo` (его пишет `tsc -b`, в `package.json` так не запускают), в `web/.gitignore` его нет. | `cd web && npm run format:check` → warn на `tests/core/constructor/run-functions.test.ts`; `git log --oneline -- web/tsconfig.tsbuildinfo` → 99a8492; `git check-ignore web/tsconfig.tsbuildinfo` → пусто | haiku, `web/tests/core/constructor/run-functions.test.ts`, `web/.gitignore`: `npx prettier --write tests/core/constructor/run-functions.test.ts` (без других правок), `*.tsbuildinfo` в `web/.gitignore`, `git rm --cached web/tsconfig.tsbuildinfo`. Задание для файла заданий уроков, а не этой фазы. |

Находок pre_existing нет.
