# Уроки в IDE по заданиям

Общий план — `docs/PLAN_lessons.md` (решения Максима 2026-12-09, «Проект урока» — коммит `674a8cb`). Одно задание = один коммит. Файл составлен на коммите `674a8cb`. Задания одной группы идут по порядку номеров, если в «Зависит от» не сказано иначе.

**Что получится.** На `/next/blocks` в шапке IDE есть кнопка «Урок». Она открывает диалог: «Свободный режим» и уроки блоков, у каждого шкала прогресса и отметка «Пройден». Открытый урок записан в адресе (`?lesson=<id>`), справа стоит его панель: название, шкала, список шагов (теория и задания). Шаг открывается, из него можно вернуться «← Назад». У задания есть текст в Markdown с картинками, подсказки по одной и статус. Задание `run-ok` становится сделанным после «Старт», если программа закончилась без ошибки. Панель сворачивается в полосу. У каждого урока свой проект, при выходе в свободный режим возвращается прежний. Прогресс хранится в `localStorage` у каждого пользователя свой. Тексты урока — ru и pt-br, язык меняется без перезагрузки. Уроки лежат файлами в `web/src/lessons/<id>/`, есть шаблон `_template/`, инструкция `docs/writing-lessons.md` и один настоящий урок `first-blocks`.

**Не делаем:** Python IDE на React (фаза 5; `Ide` общий, панель появится там сама), блоки и код в заданиях (L2), API, таблицы, проверку в плагине, главную как выбор курса.

## Что уже есть (проверено на `674a8cb`)

- `web/src/features/ide/Ide.tsx` — общий IDE: шапка `IdeHeader`, холст `children`, справа слот `aside` (`LayoutPanel`, `role="complementary"`, имя `text.taskPanel` = «Задание», ручка ширины `useResizable` 360 px, 260–640). Состояние — `use-ide-session.ts` (`useIdeSession`): сессия запуска, сессия проекта (`ide.projects`, `ide.projectState`), `useSignedIn()` даёт `session.user.id`.
- `web/src/features/ide/run-session.ts` — запуск без React: `RunSnapshot` (`python`, `editorReady`, `canRun`, `running`, `stopDisabled`), колбэки раннера `onError`, `onStopped`, `onDone`. **Итога запуска (без ошибки / с ошибкой / остановлен) сейчас нет** — его добавляет B1.
- `web/src/core/shared/project-session.ts` — проект страницы: `open(id)`, `newProject()`, `saveAs(name)`, `hasUnsavedWork()`, `state()`, `list()`. **Создать проект из готовых данных и открыть его нельзя** — это добавляет B2. Открытый проект запоминается под `mcide:project:<language>:<user id>`.
- `web/src/components/ProjectsDialog.tsx` — защита несохранённой работы: `session.state().project !== null || !session.hasUnsavedWork() || window.confirm(text.confirmDiscard)`.
- `web/src/features/auth/session.tsx` — `RequireSession` уводит на вход с `next` = только `location.pathname`: `?lesson=` теряется (чинит B3).
- `web/src/shared/i18n.tsx` — `useLocale()`, `useText()`; тексты — `web/src/core/shared/ui-text.ts` (`RU` задаёт ключи, у pt-br те же, тест `tests/core/shared/ui-text.test.ts`).
- Тесты: `web/tests/render.tsx` (`renderRoutes`, `testSession()` — пользователь `user-1`, ник `Steve`; `renderRoutes` чистит `localStorage` перед рендером), `web/tests/features/ide/fake-runner.ts` (`fakeRunner`: `ready()`, `done()`, `handlers`, `runs`), `web/tests/components/fake-projects.ts` (`fakeEditor` — редактор с одним текстом, язык `python`, `reset()` ставит `"start"`; `fakeApi` — проекты в памяти, `calls`, `create` выдаёт id с 1). Образец страничного теста — `web/tests/features/ide/Ide.test.tsx`.
- **Astryx 0.7.21 уже умеет Markdown:** `@astryxdesign/core/Markdown` (`<Markdown>{text}</Markdown>`). Парсер не исполняет сырой HTML и не пропускает небезопасные ссылки и картинки (`javascript:`, `data:`). Поэтому **новая зависимость (react-markdown) не нужна**: берём компонент Astryx (CLAUDE.md: интерфейс — Astryx). Это отступление от слов плана «нужна новая зависимость» — см. вопрос 1 в конце.
- Сборка сейчас: `astryx-*.js` ≈ 1119 kB при пороге предупреждения 1200 kB (`web/vite.config.ts`). Markdown добавит к нему код: это проверяет C9.
- `ProgressBar` Astryx рисует `role="progressbar"` с `aria-valuenow`/`aria-valuemax`; `Icon` с `label` — `role="img"` с именем; `ListItem` с `onClick` нажимается кликом по тексту (как в `ProjectsDialog`).

## Решения (planner предложил, Максим подтвердил 2026-12-09)

| Вопрос | Решение в заданиях |
|---|---|
| Markdown | `Markdown` из `@astryxdesign/core`, без новой зависимости. Пути картинок `images/<файл>` ядро заменяет на URL сборки до отрисовки |
| `starter.json` | Это `data` проекта целиком: конверт `{format, version, ...}`, как его отдаёт `GET /api/projects/{id}` (для блоков `{"format": "mcconstructor", "version": 1, "workspace": {...}}`). Так его проще всего получить (собрать в IDE, сохранить, скопировать `data` в Swagger), и версия формата идёт с ним. В плане сказано «сохранение `workspaces.save()`» — оно лежит внутри, в `workspace` |
| Порядок уроков в списке | Поле `order` в `lesson.json` (целое ≥ 1), по возрастанию; при равном `order` — по `id` (решение Максима 2026-12-09) |
| Запуск остановлен «Стопом» | Это не «завершилась без ошибки»: задание `run-ok` не засчитывается, статус «Пока не получилось» |
| Сделанное задание | Остаётся сделанным, следующие запуски его не снимают |
| Какое задание проверяется | Только задание с `check.type = "run-ok"`, ещё не сделанное, которое было открыто в панели **в момент нажатия «Старт»** (оркестратор, 2026-12-10, находка 2 `docs/audits/lessons-D.md`: ученик запускал код для шага, который видел). Открыта теория или список — проверки нет |
| Имя панели для экранного диктора | `taskPanel` меняется с «Задание» на «Урок» (`pt-br`: «Lição») |
| Свёрнутая панель | Полоса 56 px: кнопка «Развернуть урок» (подсказка — название урока) и шкала. Название целиком в 56 px не помещается; посмотреть в Z2 |
| Проект урока и «Мои проекты» | Проект урока открывается, только когда урок входит (новый `?lesson` или первая загрузка). Если ученик в уроке сам открыл другой проект, панель ему не мешает |
| Ключ хранилища | `mcide:lessons:<session.user.id>` — тот же id, под которым `project-session` помнит открытый проект |

## Правила (читать перед каждым заданием)

1. **Где что лежит.**
   - `web/src/core/lessons/` — ядро без React и без Vite (`import.meta.glob` здесь нельзя): формат урока, разбор Markdown, каталог, прогресс, проверки. Тесты — `web/tests/core/lessons/`.
   - `web/src/features/lessons/` — React и Vite: каталог через `import.meta.glob` (`catalog.ts`), хук `use-lesson-mode.ts`, `LessonPanel.tsx`, `LessonStep.tsx`, `LessonPicker.tsx`. Тесты — `web/tests/features/lessons/`.
   - `web/src/lessons/<id>/` — уроки (данные, не код). `_template/` в список уроков не попадает.
   - IDE (`web/src/features/ide/*`) меняется только там, где сказано в задании.
2. **Что не трогать:** `static/`, `tests/js/`, `app/`, `pylib/`, `plugin/`, корневой `package.json`, `web/src/api/*` (API не меняется, `npm run gen` не нужен), `web/src/core/constructor/**`, `web/src/core/runner.ts`. Новых npm-пакетов нет.
3. **Astryx** (блок Astryx в `CLAUDE.md`; CLI — `cd web && npx @astryxdesign/cli@0.7.21 <команда>`):
   - перед первым использованием компонента — `component <Name>` (нужные здесь: `Markdown`, `ProgressBar`, `List`, `ListItem`, `Dialog`, `DialogHeader`, `Button`, `IconButton`, `Icon`, `Heading`, `Text`, `VStack`, `HStack`, `Banner`, `Tooltip`);
   - никаких `<div>`/`<span>`, своих `.css`, hex и px в компонентах. Иконки — `@heroicons/react/24/outline` через `Icon`, как в `ProjectsDialog.tsx`;
   - `dangerouslySetInnerHTML` запрещён линтером; текст урока идёт только через `<Markdown>`.
4. **Тексты интерфейса** — ключи `ui-text.ts`, ru и pt-br. Все новые ключи добавляет C9 (таблица ниже), остальные задания берут их оттуда. Тесты ищут элементы по **этим точным строкам**.
5. **Ошибки в уроке** (`LessonError` из `core/lessons/format.ts`) — на английском и называют урок и файл: `Lesson "first-blocks": intro.pt-br.md is missing`. Молча не пропускать и не подставлять запасное.
6. **Типы:** без `any` и `@ts-ignore`; JSON урока — `unknown` и проверки; `noUncheckedIndexedAccess` — `!` только там, где значение заведомо есть.
7. **Сначала тесты** (`docs/orchestration.md`): в группах C–F сначала задания `haiku` со сценариями `it.fails(...)`, потом задание `sonnet` с логикой. Логика снимает `.fails` **только** с тестов, перечисленных в её «Сделать», ожидания не меняет. Тест кажется неверным — блокер, а не правка теста.
8. **Задания `haiku` (сценарии).**
   - Файл теста создаёт первое задание этого файла: шапка
     ```ts
     // Scenarios of the lesson mode: <одна строка, о чём файл — дана в задании>.
     import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
     import { describe, expect, it, onTestFinished, vi } from "vitest";

     import { lessonPanel, openPicker, readyToRun, runProgram, savedStorage, setupLessons, toolbar } from "./lesson-setup.tsx";

     describe("<имя describe из задания>", () => {
       // сценарии
     });
     ```
     Импортировать **только то, что используется** (иначе упадёт `npm run lint`): лишние имена из шапки убрать. Следующие задания добавляют `it.fails` в конец того же `describe` и дописывают недостающие имена в импорты.
   - Сценарий — `it.fails("<имя>", async () => { ... })`. Обвязка — `web/tests/features/lessons/lesson-setup.tsx` и `lesson-fixtures.ts` (B4), их не менять.
   - **Проверка причины падения:** временно поставить `it` вместо `it.fails`, запустить один тест, убедиться, что он падает на **ожидании из задания** (не найден элемент, неверное значение), а не на опечатке, импорте или типе. Вернуть `it.fails`, запустить снова — тест зелёный. Причину падения (одна строка из вывода) — в отчёт.
   - Запуск одного теста: `cd web && npm test -- tests/features/lessons/<файл> -t "<имя теста>"`.
9. **Проверка перед коммитом** (всё зелёное, иначе не коммитить) — дальше «общая проверка»:
   ```sh
   cd web && npm run typecheck && npm run lint && npm run format:check && npm test && npm run build
   ```
   Упал `format:check` — `npm run format` и проверить снова. Тест упал по таймауту — перезапустить один раз только этот файл; снова — блокер.
10. **Коммит.** `git add` только путей задания, затем `git commit -m "..." -- <пути>`. Сообщение на английском, в конце пустая строка и `Co-Authored-By:` модели исполнителя (`docs/orchestration.md`).
11. **Отчёт:** что сделано, sha, причины падения тестов (для `haiku`), вопросы. Нашёл баг в старом коде — строка в `docs/bugs-found.md` (тогда файл входит в коммит).

### Новые тексты интерфейса (добавляет C9, ключ → ru / pt-br)

| Ключ | ru | pt-br | Где |
|---|---|---|---|
| `taskPanel` (было «Задание» / «Tarefa») | Урок | Lição | имя панели справа (`complementary`) |
| `resizeTaskPanel` (было «Изменить ширину задания») | Изменить ширину урока | Ajustar a largura da lição | ручка ширины панели |
| `lessonButton` | Урок | Lição | кнопка в `IdeHeader` |
| `lessonsTitle` | Уроки | Lições | заголовок диалога выбора |
| `freeMode` | Свободный режим | Modo livre | первый пункт диалога |
| `noLessons` | Уроков пока нет. | Ainda não há lições. | диалог без уроков |
| `lessonProgress` | Прогресс урока «{title}» | Progresso da lição «{title}» | имя шкалы (`ProgressBar label`) |
| `lessonComplete` | Урок пройден! | Lição concluída! | панель пройденного урока |
| `lessonDone` | Пройден | Concluída | отметка урока в диалоге |
| `stepTheory` | Теория | Teoria | вид шага в списке |
| `stepTask` | Задание | Tarefa | вид шага в списке |
| `stepDone` | Пройдено | Concluído | `Icon label` галочки у шага |
| `back` | ← Назад | ← Voltar | кнопка из шага к списку |
| `hint` | Подсказка | Dica | кнопка следующей подсказки |
| `hintNumber` | Подсказка {n} | Dica {n} | подпись открытой подсказки |
| `taskTodo` | Ещё не сделано | Ainda não feito | статус задания |
| `taskChecking` | Проверяется… | Verificando… | статус задания |
| `taskDone` | Сделано | Feito | статус задания |
| `taskFailed` | Пока не получилось: попробуй ещё раз | Ainda não deu certo: tente de novo | статус задания |
| `taskRunToCheck` | Нажми «Старт» — задание проверится само. | Aperte «Executar» — a tarefa será verificada sozinha. | под статусом задания `run-ok` |
| `markDone` | Отметить как сделанное | Marcar como feito | кнопка задания `none` |
| `collapseLesson` | Свернуть урок | Recolher a lição | кнопка в панели |
| `expandLesson` | Развернуть урок | Expandir a lição | кнопка в свёрнутой полосе |
| `lessonProjectFailed` | Проект урока не открылся: {error} | O projeto da lição não abriu: {error} | `Banner` в панели (F8) |

---

## Группа A. Ядро уроков (`web/src/core/lessons/`)

Код ядра и его модульные тесты идут одним заданием: это не сценарии ученика, а разбор файлов. Модули без React и без Vite.

### A1. Формат урока: `readLesson` и разбор Markdown ✅
- **Исполнитель:** sonnet
- **Зависит от:** —
- **Файлы:** `web/src/core/lessons/markdown.ts`, `web/src/core/lessons/format.ts`, `web/tests/core/lessons/markdown.test.ts`, `web/tests/core/lessons/format.test.ts`
- **Сделать:**
  1. `markdown.ts`:
     - `splitHints(markdown: string): { body: string; hints: string[] }`. Строка, которая после `trim()` равна `:::hint`, открывает подсказку, строка `:::` закрывает. Текст подсказки и `body` (всё вне подсказок, склеенное через `\n`) — с `trim()`. Ошибки (`Error` с номером строки): `:::hint` внутри подсказки, `:::` без открытия, подсказка не закрыта до конца файла, пустая подсказка, другая строка, начинающаяся с `:::` (`unknown block ":::tip"`).
     - `imagePaths(markdown: string): string[]` — пути всех картинок `![alt](path)` и `![alt](path "title")` по порядку.
     - `resolveImages(markdown: string, urls: Readonly<Record<string, string>>): string` — заменяет путь каждой картинки на `urls[path]`; пути нет в `urls` — `Error`.
  2. `format.ts`:
     - Константы: `LESSON_FORMAT = "lesson"`, `LESSON_VERSION = 1`, `LESSON_LANGUAGES = ["blocks", "python"] as const`, `PROJECT_FORMAT_OF: Record<LessonLanguage, "mcconstructor" | "python">` (`blocks` → `mcconstructor`), `CHECK_TYPES = ["run-ok", "none"] as const`.
     - Типы (экспортировать): `LessonLanguage`, `CheckType`, `LocalizedText = Readonly<Record<Locale, string>>`, `TheoryStep { kind: "theory"; id; title; body: LocalizedText }`, `TaskStep { kind: "task"; id; title; body; hints: Readonly<Record<Locale, readonly string[]>>; check: { type: CheckType } }`, `LessonStep = TheoryStep | TaskStep`, `Lesson { id; order: number; language; title; summary; steps: readonly LessonStep[]; starter: object | null }`, `LessonFolder { folder: string; json: unknown; texts: Readonly<Record<string, string>>; images: Readonly<Record<string, string>>; starter?: unknown }` (`texts` — имя файла → текст, `"intro.ru.md"`; `images` — `"images/tower.png"` → URL).
     - `class LessonError extends Error`.
     - `readLesson(folder: LessonFolder): Lesson`. Проверки (каждая — `LessonError` с id урока и файлом):
       - `format === "lesson"`; `version` — целое; больше `LESSON_VERSION` — «newer than this app reads»; меньше 1 — ошибка. Читатель устроен так, чтобы потом добавить чтение старой версии (одна функция на версию, как `readProject`);
       - лишние поля в `lesson.json` и в шаге — ошибка (опечатка `"titel"` не должна пройти молча);
       - `id` — `^[a-z0-9]+(-[a-z0-9]+)*$` и равен `folder`; `order` — обязательное целое ≥ 1; `language` из `LESSON_LANGUAGES`;
       - `title`, `summary` и `title` шагов — объекты ровно с ключами `LOCALES` (`core/shared/locale.ts`), строки не пустые; `title` урока не длиннее 56 символов (имя проекта — до 64, остаётся место под « (2)»);
       - `steps` — непустой массив; `id` шага по тому же шаблону, без повторов; `kind` — `theory` или `task`; у задания `check: { type }` из `CHECK_TYPES`, у теории `check` нет;
       - для каждого шага и языка есть `<step>.<locale>.md`; лишний `.md` (нет такого шага или языка) — ошибка;
       - подсказки (`splitHints`) только у заданий; у теории `:::hint` — ошибка; число подсказок одинаково во всех языках;
       - каждая картинка (`imagePaths`) начинается с `images/` и есть в `images`; в `body` и подсказках пути заменены на URL (`resolveImages`);
       - `starter` есть — объект с `format === PROJECT_FORMAT_OF[language]`; нет — `starter: null`.
  3. Тесты (`describe` + `it`, обычные модульные): один правильный урок из двух шагов читается целиком (тексты, подсказки, URL картинок, `starter`); по тесту на каждую ошибку из списка выше (`expect(() => readLesson(...)).toThrow(/.../)` с частью сообщения); `splitHints` — две подсказки, текст без подсказок, каждая ошибка разбора.
- **Готово, когда:** общая проверка зелёная; `cd web && npm test -- tests/core/lessons --reporter=verbose` — все прошли.
- **Проверка:** общая + команда выше.
- **Коммит:** `Read lesson folders: format, hints and images in web/src/core/lessons`

### A2. Каталог, прогресс и имя проекта урока ✅
- **Исполнитель:** sonnet
- **Зависит от:** A1
- **Файлы:** `web/src/core/lessons/catalog.ts`, `web/src/core/lessons/progress.ts`, `web/tests/core/lessons/catalog.test.ts`, `web/tests/core/lessons/progress.test.ts`
- **Сделать:**
  1. `catalog.ts`: `LessonFiles { lessons: Record<string, unknown>; texts: Record<string, string>; images: Record<string, string>; starters: Record<string, unknown> }` — ключи как у `import.meta.glob` (`"../../lessons/first-blocks/lesson.json"`, `".../first-blocks/intro.ru.md"`, `".../first-blocks/images/tower.png"`, `".../first-blocks/starter.json"`). `buildCatalog(files: LessonFiles): Lesson[]`: папка — сегмент пути перед именем файла (у картинок — перед `images/`), собирает `LessonFolder` на папку и зовёт `readLesson`. Файлы в папке без `lesson.json` — `LessonError`. Результат отсортирован по `order`, при равном `order` — по `id`.
  2. `progress.ts`:
     - `LessonProgress { done: readonly string[]; hints: Readonly<Record<string, number>>; projectId: number | null }`, `EMPTY_PROGRESS`.
     - `FreeProject { projectId: number | null }` — проект, открытый до урока.
     - `interface LessonProgressStore { load(lessonId: string): LessonProgress; save(lessonId: string, progress: LessonProgress): void; loadFreeProject(language: LessonLanguage): FreeProject | null; saveFreeProject(language: LessonLanguage, value: FreeProject | null): void; projectIds(): number[] }` (`projectIds` — id проектов всех уроков пользователя).
     - `createLocalProgressStore(userId: string, storage: Pick<Storage, "getItem" | "setItem"> = globalThis.localStorage): LessonProgressStore` — один ключ `mcide:lessons:<userId>`, значение JSON `{ "version": 1, "lessons": { "<id>": LessonProgress }, "free": { "<language>": FreeProject } }`. Нечитаемое значение или чужая форма — пустой прогресс, не исключение; заблокированный `storage` (исключение в `getItem`/`setItem`) — тоже не исключение (как `remember` в `project-session.ts`).
     - `lessonProgress(lesson: Lesson, progress: LessonProgress): { done: number; total: number; isComplete: boolean }` — считает только шаги, которые есть в уроке (старые id из хранилища не в счёт).
     - `lessonProjectName(title: string, taken: readonly string[]): string` — `title`, если свободно, иначе `title (2)`, `title (3)`…
  3. Тесты: `buildCatalog` — два урока в разных папках, сортировка, файл без `lesson.json`; хранилище на `memoryStorage` из `web/tests/components/fake-projects.ts` — сохранить и прочитать, разные `userId` не видят друг друга, мусор в ключе → `EMPTY_PROGRESS`, `freeProject` по языкам, `projectIds`; `lessonProgress` с лишним id; `lessonProjectName` — свободно, занято, занято и «(2)».
- **Готово, когда:** общая проверка зелёная, тесты `tests/core/lessons` прошли.
- **Проверка:** общая.
- **Коммит:** `Add the lesson catalog, the local progress store and lesson project names`

### A3. Проверка задания `TaskCheck` ✅
- **Исполнитель:** sonnet
- **Зависит от:** A1
- **Файлы:** `web/src/core/lessons/check.ts`, `web/tests/core/lessons/check.test.ts`
- **Сделать:**
  - `export type RunOutcome = "ok" | "error" | "stopped"`; `RunResult { outcome: RunOutcome }`; `CheckResult = "passed" | "failed"`.
  - `interface TaskCheck { check(task: TaskStep, run: RunResult): Promise<CheckResult> }` — шов под будущую проверку мира (`world`): новая реализация, панель не меняется.
  - `type AutoCheckType = Exclude<CheckType, "none">`; `type TaskChecks = Readonly<Record<AutoCheckType, TaskCheck>>`.
  - `runOkCheck: TaskCheck` — `passed` только при `outcome === "ok"`. `DEFAULT_CHECKS: TaskChecks = { "run-ok": runOkCheck }`.
  - `RunOutcome` описан здесь и (тот же union) в `run-session.ts` (B1): ядро не импортирует `features/`.
  - Тест: три исхода → `passed`, `failed`, `failed`.
- **Готово, когда:** общая проверка зелёная.
- **Проверка:** общая.
- **Коммит:** `Add TaskCheck and the run-ok stand-in check`

---

## Группа B. Швы в IDE и тестовая обвязка

B1, B2, B3 не зависят друг от друга и от A, файлы не пересекаются: можно параллельно. B4 — после A.

### B1. Итог запуска и готовность проектов в сессии IDE ✅
- **Исполнитель:** sonnet
- **Зависит от:** —
- **Файлы:** `web/src/features/ide/run-session.ts`, `web/src/features/ide/use-ide-session.ts`, `web/tests/features/ide/run-session.test.ts`
- **Сделать:**
  1. `run-session.ts`: `export type RunOutcome = "ok" | "error" | "stopped"`; `export interface FinishedRun { count: number; outcome: RunOutcome }`; в `RunSnapshot` поле `lastRun: FinishedRun | null` (номер законченного запуска с 1 и его итог).
  2. Запуск начался, когда `runner.run(...)` вернул `true` в `run()`: итог — `"ok"`. `onError` во время запуска → `"error"`; `onStopped` → `"stopped"` (сильнее `"error"`). В `onDone`, если запуск был, — `lastRun = { count: count + 1, outcome }` до `notify()`. `onDone` без запуска `lastRun` не меняет. Остальное поведение то же.
  3. `use-ide-session.ts`: `NO_RUN.lastRun = null`. В `IdeSession` — `projectsReady: boolean`: `true` после того, как `await projectSession.start()` завершился (и сессия активна).
  4. Тесты в `run-session.test.ts` (по образцу соседних): без ошибки → `lastRun` `{1, "ok"}`; ошибка → `"error"`; «Стоп» + `onStopped` → `"stopped"`; второй запуск → `count` 2; до первого запуска `null`.
- **Готово, когда:** общая проверка зелёная, старые тесты `Ide.test.tsx` и `BlocksPage.test.tsx` не менялись и прошли.
- **Проверка:** общая.
- **Коммит:** `Report how each run ended and when the project session is ready`

### B2. `createFrom`: проект из готовых данных ✅
- **Исполнитель:** sonnet
- **Зависит от:** —
- **Файлы:** `web/src/core/shared/project-session.ts`, `web/tests/core/shared/project-session.test.ts`
- **Сделать:**
  - Метод `createFrom(name: string, data: object | null): Promise<void>`: `await idle()`, `await flush()` (сохранить открытый проект); `data` есть — `adapter.open(data)` (бросило — исключение наружу, проект и работа прежние), нет — `adapter.reset()`; затем `api.create(name, <данные из adapter.save()>)` и `settle(created)`: проект открыт и запомнен.
  - Если `api.create` упал — работа становится новой безымянной (как после `newProject()`: `settle(null)`), исключение наружу. Так автосохранение не запишет стартовую программу урока в прежний проект.
  - Комментарий над методом: зачем он (проект урока, `docs/PLAN_lessons.md`).
  - Тесты в `project-session.test.ts` (его же `fakeEditor`/фейковый API): с данными — редактор показывает их, создан проект с этим именем, он запомнен; `null` — редактор после `reset`; прежний именованный проект с изменениями сохранён до создания; `create` упал — `state().project === null`, исключение проброшено; нечитаемые данные — исключение, проект прежний.
- **Готово, когда:** общая проверка зелёная.
- **Проверка:** общая.
- **Коммит:** `Let a project session create and open a project from given data`

### B3. Вход сохраняет параметры адреса (`?lesson=`) ✅
- **Исполнитель:** sonnet
- **Зависит от:** —
- **Файлы:** `web/src/features/auth/session.tsx`, `web/tests/features/auth/session.test.tsx`
- **Сделать:** в `RequireSession` `next` = `location.pathname + location.search`. Тест: без сессии `/ide?lesson=loops` → `router.state.location.search === "?next=%2Fide%3Flesson%3Dloops"`. Старые тесты (`?next=%2Fide`, `?next=%2Fblocks`) не меняются. `nextPage` в `core/auth.ts` такой путь уже пропускает (начинается с одного `/`) — убедиться и не менять.
- **Готово, когда:** общая проверка зелёная.
- **Проверка:** общая.
- **Коммит:** `Keep the query of a page in the next of the login`

### B4. Пропсы уроков у `Ide`, учебные уроки и обвязка тестов ✅
- **Исполнитель:** sonnet
- **Зависит от:** A1, A2, A3
- **Файлы:** `web/src/features/ide/Ide.tsx`, `web/tests/features/lessons/lesson-fixtures.ts`, `web/tests/features/lessons/lesson-setup.tsx`, `web/tests/features/lessons/lesson-fixtures.test.ts`
- **Сделать:**
  1. `IdeProps`: `lessons?: readonly Lesson[]` («уроки языка этой страницы; без них нет режима урока») и `taskChecks?: TaskChecks` («`DEFAULT_CHECKS` по умолчанию; тесты дают свои»). Пока не используются (не деструктурировать), в комментарии — «режим урока: docs/PLAN_lessons_tasks.md, C9».
  2. `lesson-fixtures.ts`: `FIXTURE_FILES: LessonFiles` и `fixtureLessons(): Lesson[]` (`buildCatalog(FIXTURE_FILES)`). Ключи — `"../../lessons/<папка>/<файл>"`. **Тексты дословно** (сценарии C–F на них опираются):
     - `first-steps/lesson.json`: `order: 1`, `language: "python"`, `title` ru «Первые шаги» / pt-br «Primeiros passos», `summary` «Пишем первую программу» / «Escrevemos o primeiro programa», шаги:
       `intro` (theory) «Что такое программа» / «O que é um programa»;
       `hello` (task, `run-ok`) «Скажи привет» / «Diga olá»;
       `own` (task, `none`) «Своя программа» / «Seu programa».
     - `intro.ru.md`: `"Программа — это **команды** по порядку.\n\n![Башня](images/tower.png)\n\n<b>жирный</b>\n"`; `intro.pt-br.md`: `"Um programa são **comandos** em ordem.\n\n![Torre](images/tower.png)\n\n<b>negrito</b>\n"`.
     - `hello.ru.md`: `"Напиши программу, которая пишет «Привет».\n\n:::hint\nИспользуй команду print.\n:::\n\n:::hint\nНапиши print(\"Привет\").\n:::\n"`; `hello.pt-br.md`: то же с «Escreva um programa que escreve «Olá».», «Use o comando print.», `Escreva print("Olá").`.
     - `own.ru.md`: `"Напиши любую программу и отметь задание сам.\n"`; `own.pt-br.md`: `"Escreva qualquer programa e marque a tarefa você mesmo.\n"`.
     - картинка `"../../lessons/first-steps/images/tower.png"` → `"/assets/tower.png"`; `starter.json` нет.
     - `loops/lesson.json`: `order: 2`, `language: "python"`, «Циклы» / «Laços», `summary` «Повторяем команды» / «Repetimos comandos», один шаг `about` (theory) «Что такое цикл» / «O que é um laço»; `about.ru.md` `"Цикл повторяет команды.\n"`, `about.pt-br.md` `"Um laço repete comandos.\n"`; `starter.json` = `{ format: "python", version: 1, files: { "main.py": "# loops" } }`.
  3. `lesson-setup.tsx` (по образцу `setup` в `web/tests/features/ide/Ide.test.tsx`):
     - `setupLessons(options?: { path?: string; locale?: Locale; session?: Session; projects?: { id: number; name: string; text: string }[]; remembered?: number; storage?: Record<string, string>; taskChecks?: TaskChecks })` → `{ runner, api, editor, router, unmount }`. Маршрут `/ide` под `RequireSession`, элемент — `<Ide page={…} titleKey="titleIde" hasConsole runner={runner} createApi={() => api.api} lessons={fixtureLessons()} taskChecks={options.taskChecks}><main>editor</main></Ide>`; `page` — `load`, `getFiles`, `project: editor.adapter`, как в `Ide.test.tsx`. `path` по умолчанию `"/ide"`, сессия — `testSession()`. Проекты кладутся в `api.projects` как в `Ide.test.tsx`; `remembered` — `localStorage.setItem("mcide:project:python:<user id>", …)` после `renderRoutes`; `storage` — все пары в `localStorage` после `renderRoutes` (это «перезагрузка»: `renderRoutes` чистит `localStorage`).
     - `toolbar(): Promise<HTMLElement>` — `screen.findByRole("toolbar", { name: "Программа и проект" })`.
     - `lessonPanel(name = "Урок"): Promise<HTMLElement>` — `screen.findByRole("complementary", { name })`.
     - `openPicker(button = "Урок", title = "Уроки"): Promise<HTMLElement>` — клик по кнопке `button` в `toolbar()`, возвращает `screen.findByRole("dialog", { name: title })`.
     - `readyToRun(runner)` — `act(() => runner.ready())` и ждёт, пока у «Старт» нет `aria-disabled`.
     - `runProgram(runner, outcome: "ok" | "error" | "stopped")` — клик «Старт»; `"error"` — `act(() => runner.handlers.onError!("Traceback…", { type: "NameError", message: "x", code: null, field: null, name: "x", line: 1 }))`; `"stopped"` — клик «Стоп», `act(() => runner.handlers.onStopped!())`; затем `act(() => runner.done())`.
     - `savedStorage(): Record<string, string>` — копия всего `localStorage`.
     - У каждой функции — однострочный комментарий (его прочтут `haiku`).
  4. `lesson-fixtures.test.ts`: «the fixture lessons are read» — `fixtureLessons().map((l) => l.id)` равно `["first-steps", "loops"]`, у `hello` две подсказки на ru. Так у файла обвязки есть проверка, а в `tests/features/lessons/` есть хотя бы один тест.
- **Готово, когда:** общая проверка зелёная; `cd web && npm test -- tests/features/lessons --reporter=verbose` — 1 тест прошёл.
- **Проверка:** общая + команда выше.
- **Коммит:** `Add lesson props to Ide, fixture lessons and the lesson test harness`

---

## Исправления после аудита AB

Отчёт — `docs/audits/lessons-AB.md`. Задания идут по порядку, раньше группы C. После них — повторный аудит только исправлений.

### ABF1. Тест: `createFrom` не сохраняет стартовую программу в прежний проект ✅
- **Исполнитель:** sonnet
- **Зависит от:** —
- **Файлы:** `web/tests/core/shared/project-session.test.ts`
- **Сделать:** находка 1 аудита. Два теста `it.fails(...)` на фейках этого файла: ручной таймер автосохранения (как в соседних тестах), `api.create`, который ждёт, пока тест его не отпустит; редактор после `adapter.open`/`reset` зовёт слушателей `onChange` (как настоящий Blockly, асинхронно). Пока `create` ждёт, таймер прокручивается дальше задержки автосохранения. (1) `create` успешен — прежний проект **не** получил `update` со стартовой программой, новый проект открыт; (2) `create` упал — прежний проект тоже не получил `update`. Проверь, что без `.fails` оба теста сейчас падают именно на лишнем `update`.
- **Готово, когда:** общая проверка зелёная (оба — «expected fail»).
- **Проверка:** общая.
- **Коммит:** `Test: createFrom does not save the lesson starter into the previous project`

### ABF2. `createFrom` не ставит автосохранение, пока создаётся проект ✅
- **Исполнитель:** sonnet
- **Зависит от:** ABF1
- **Файлы:** `web/src/core/shared/project-session.ts`, `web/tests/core/shared/project-session.test.ts`
- **Сделать:** пока идёт `createFrom` (от `adapter.open`/`reset` до `settle`), изменения редактора не ставят автосохранение в прежний проект; после `settle` всё работает как обычно (изменение после создания сохраняется в новый проект). Снять `.fails` с двух тестов ABF1, ожидания не менять; добавить тест «изменение после createFrom сохраняется в новый проект».
- **Готово, когда:** общая проверка зелёная.
- **Проверка:** общая.
- **Коммит:** `Keep createFrom from autosaving into the previous project`

### ABF3. Заблокированный `localStorage` не роняет страницу ✅
- **Исполнитель:** sonnet
- **Зависит от:** —
- **Файлы:** `web/src/core/shared/locale.ts`, `web/src/core/shared/project-session.ts`, `web/src/core/lessons/progress.ts`, их тесты в `web/tests/core/shared/` и `web/tests/core/lessons/`
- **Сделать:** находки 2, 3 и 6. Хранилище по умолчанию (`globalThis.localStorage`) берётся лениво внутри `try`, а не в значении параметра: геттер, бросающий `SecurityError`, не роняет `readLocale`/сохранение языка, создание сессии проектов и `createLocalProgressStore` — они ведут себя как с пустым хранилищем. Тест на каждое место (подмена геттера `globalThis.localStorage` через `vi.spyOn(..., "get")` или `Object.defineProperty`, вернуть в `onTestFinished`). В `progress.ts` поправить комментарий «stays in memory of the page» на правду: при недоступном хранилище прогресс не сохраняется между загрузками, в памяти его держит хук режима урока (C9/D9). `static/js` не трогать.
- **Готово, когда:** общая проверка зелёная.
- **Проверка:** общая.
- **Коммит:** `Read localStorage lazily so a blocked one does not break the page`

### ABF4. Прогресс: ключи из хранилища без прототипа ✅
- **Исполнитель:** sonnet
- **Зависит от:** ABF3
- **Файлы:** `web/src/core/lessons/progress.ts`, `web/tests/core/lessons/progress.test.ts`
- **Сделать:** находка 7. Ключи уроков и языков из JSON читаются через `Object.hasOwn` в объекты без прототипа (или `Map`): `{"lessons":{"__proto__":{...}}}` не меняет прототип, `load("done")` даёт пустой прогресс. Тест на это значение.
- **Готово, когда:** общая проверка зелёная.
- **Проверка:** общая.
- **Коммит:** `Read lesson progress keys without touching the prototype`

### ABF5. Картинки урока только в виде `![alt](images/…)` ✅
- **Исполнитель:** sonnet
- **Зависит от:** —
- **Файлы:** `web/src/core/lessons/markdown.ts`, `web/src/core/lessons/format.ts`, `web/tests/core/lessons/markdown.test.ts`, `web/tests/core/lessons/format.test.ts`
- **Сделать:** находка 4. Картинка-ссылка `![a][t]` (и `![a][]`, `![a]`) с определением `[t]: …` и путь в угловых скобках `![a](<…>)` — `LessonError` с понятным текстом на английском: «write images as ![alt](images/<file>)». Тесты на каждый вид. Обычные ссылки `[текст](https://…)` не трогать.
- **Готово, когда:** общая проверка зелёная.
- **Проверка:** общая.
- **Коммит:** `Reject lesson images that are not written as ![alt](images/file)`

### ABF6. Тест кнопки «Очистить плот» ✅
- **Исполнитель:** haiku
- **Зависит от:** —
- **Файлы:** `web/tests/components/ResetPlotButton.test.tsx` (новый)
- **Сделать:** находка 5 аудита. Поведение задумано (Максим, 2026-12-10): плот очищается с первого клика, без подтверждения, на кнопке только иконка-ластик. Обычные тесты (не `.fails` — поведение уже есть), обёртка `Theme` + `LocaleProvider initial="ru"` как в `web/tests/components/AccountMenu.test.tsx`, плюс провайдер тостов Astryx, если `useToast` без него не работает (посмотри, как `Ide.test.tsx` рендерит шапку с этой кнопкой). Сценарии: (1) у кнопки имя «Очистить плот» (`getByRole("button", { name: "Очистить плот" })`); (2) один клик вызывает `onReset` один раз, без диалога, и появляется текст `plotCleared` из `web/src/core/shared/ui-text.ts` (ru); (3) `onReset` отклонён `new PlotApiError(...)` с кодом `too_many_requests` и `retryAfter: 12` — тост с текстом `plotClearWait`, где `{seconds}` = 12 (конструктор `PlotApiError` — в `web/src/core/shared/plot-api.ts`). Код приложения не трогать.
- **Готово, когда:** общая проверка зелёная.
- **Проверка:** общая.
- **Коммит:** `Test the clear-plot button: one click, no confirmation`

### ABF7. Тесты: сохранение и правки ученика во время `createFrom` ✅
- **Исполнитель:** sonnet
- **Зависит от:** —
- **Файлы:** `web/tests/core/shared/project-session.test.ts`
- **Сделать:** находки 1–3 повторного аудита (`docs/audits/lessons-AB-fix.md`). Тесты `test.fails(...)` на фейках ABF1 (`lateEditor`, ждущий `create`, ручной таймер); у прежнего проекта «Home» есть работа ученика, сохранённая через `saveAs`:
  1. во время ожидания `create` вызвать `await session.save()` — прежний проект не получил `update` со стартовой программой; отдельно для успешного и для упавшего `create`;
  2. то же для того, что зовёт `flush()`: `open(<другой проект>)` во время ожидания не пишет стартовую программу в прежний проект (достаточно одного из `open`/`newProject`);
  3. правка в редакторе во время ожидания `create` (успешного): после ответа статус `changed`, `hasUnsavedWork()` = true, после таймера уходит `update` с этой правкой в **новый** проект;
  4. `create` упал, а ученик успел поправить: `hasUnsavedWork()` = true;
  5. во время ожидания `create` без правок `hasUnsavedWork()` = false (прежний проект уже сохранён `flush()`).
  Без `.fails` каждый из них сейчас падает именно на описанном — проверь.
- **Готово, когда:** общая проверка зелёная (новые — «expected fail»).
- **Проверка:** общая.
- **Коммит:** `Test: saves and edits during createFrom`

### ABF8. `createFrom`: ни ручное сохранение, ни правки ученика не теряются ✅
- **Исполнитель:** sonnet
- **Зависит от:** ABF7
- **Файлы:** `web/src/core/shared/project-session.ts`, `web/tests/core/shared/project-session.test.ts`
- **Сделать:** пока идёт `createFrom`, `save()`/`flush()` не пишут в прежний проект (например, ждут промис `createFrom`, как `idle()`); после ответа `create` сохранённым считается отправленный JSON (по образцу `saveAs`), а если работа уже другая — статус `changed` и автосохранение в новый проект; при упавшем `create` изменённая работа остаётся несохранённой; во время ожидания без правок `hasUnsavedWork()` = false. Снять `.fails` с тестов ABF7, ожидания не менять. Тесты ABF1/ABF2 должны остаться зелёными.
- **Готово, когда:** общая проверка зелёная.
- **Проверка:** общая.
- **Коммит:** `Keep saves and edits during createFrom where they belong`

### ABF9. Проверка картинок не ловит код и экранирование ✅
- **Исполнитель:** sonnet
- **Зависит от:** —
- **Файлы:** `web/src/core/lessons/markdown.ts`, `web/tests/core/lessons/markdown.test.ts`
- **Сделать:** находка 4 повторного аудита. `assertPlainImages` (и `imagePaths`, если у неё та же беда) пропускает код — строчный `` `…` `` и блоки ```` ``` ```` — и экранированное `\![a]`; alt с `]` внутри скобок (`![a [b]](images/x.png)`) — обычная картинка. Тест на каждый из случаев; прежние тесты ABF5 зелёные.
- **Готово, когда:** общая проверка зелёная.
- **Проверка:** общая.
- **Коммит:** `Let lesson image checks skip code and escapes`

### ABF10. `createFrom` не подвешивает вкладку на нечитаемых данных ✅
- **Исполнитель:** opus (эскалация: третий заход по `createFrom`)
- **Зависит от:** ABF8
- **Файлы:** `web/src/core/shared/project-session.ts`, `web/tests/core/shared/project-session.test.ts`
- **Сделано:** находка 1 `docs/audits/lessons-AB-fix2.md`. Замок `creation` ставится до первого `await` и снимается промисом этого же вызова; внутри `createFrom` старый проект сохраняется через `saveOpen` (без ожидания самого `createFrom`). Тест «after createFrom with unreadable data, saves still go into the open project» идёт вместе с исправлением: до него он не падал, а подвешивал весь прогон. Находка 2 (два `createFrom` подряд) закрыта тем же замком: тест проверяет, что до ответа сервера уходит один `create` (на старом коде — два, `docs/audits/lessons-AB-fix3.md`). Находка 3 (нет таймаута у `fetch`) — не в этой теме.
- **Коммит:** `b7d229a`

### ABF11. Markdown: строчный код не переходит через абзац, путь картинки не маскируется ✅
- **Исполнитель:** sonnet
- **Зависит от:** —
- **Файлы:** `web/src/core/lessons/markdown.ts`, `web/tests/core/lessons/markdown.test.ts`
- **Сделать:** находки 4 и 5 `docs/audits/lessons-AB-fix2.md`. (1) Строчный код `` `…` `` не продолжается через пустую строку: одиночная обратная кавычка в тексте не прячет картинки следующих абзацев. Пример (пробы аудитора, `md.ts`): три абзаца — «Press the ` key.», «![pic](images/a.png)», «Then run `x`.» — `imagePaths` даёт `["images/a.png"]`, а `![x][ref]` в таком промежутке — ошибка, как обычно. (2) Экранирование `\` не маскируется внутри `(…)` картинки: `![a](images/x\_y.png)` — картинка (проверка `images/` и подстановка URL работают). Тесты на оба случая сначала с `it.fails` не нужны — это правка уже проверенного поведения: тесты и код одним коммитом, но убедись, что новые тесты падают без правки. Прежние тесты зелёные.
- **Готово, когда:** общая проверка зелёная.
- **Проверка:** общая.
- **Коммит:** `Keep inline code within a paragraph and image paths unmasked in lessons`

## Группа C. Панель урока и выбор урока

Сценарии — в `web/tests/features/lessons/lesson-panel.test.tsx`, `describe("lesson panel", …)`, строка шапки: `the lesson panel, its steps and choosing a lesson`. C1 создаёт файл (правило 8), C2–C8 дописывают. Все сценарии — `haiku`, по очереди (один файл).

### C1. Урок из адреса открывает панель со списком шагов ✅
- **Исполнитель:** haiku
- **Зависит от:** B4
- **Файлы:** `web/tests/features/lessons/lesson-panel.test.tsx`
- **Сделать:** создать файл по правилу 8. Тест **`"a lesson in the address opens its panel with the list of steps"`**.
  - Подготовка: `setupLessons({ path: "/ide?lesson=first-steps" })`.
  - Действие: `const panel = await lessonPanel();`
  - Ожидание: `within(panel).getByRole("heading", { name: "Первые шаги" })` есть; `within(panel).getByText("Что такое программа")`, `getByText("Скажи привет")`, `getByText("Своя программа")` есть.
  - Запуск: `cd web && npm test -- tests/features/lessons/lesson-panel.test.tsx -t "a lesson in the address opens its panel"`
- **Готово, когда:** тест `it.fails` зелёный, без `.fails` падает на `lessonPanel()` (нет панели «Урок»). Общая проверка зелёная.
- **Проверка:** общая.
- **Коммит:** `Test that a lesson in the address opens its panel`

### C2. Без урока — свободный режим и кнопка «Урок» ✅
- **Исполнитель:** haiku
- **Зависит от:** C1
- **Файлы:** `web/tests/features/lessons/lesson-panel.test.tsx`
- **Сделать:** тест **`"without a lesson the IDE is in free mode with a Lesson button"`**.
  - Подготовка: `setupLessons()` (адрес `/ide`).
  - Действие: `const bar = await toolbar();`
  - Ожидание: `within(bar).getByRole("button", { name: "Урок" })` есть; `screen.queryByRole("complementary", { name: "Урок" })` — `null`; `screen.queryByRole("complementary", { name: "Задание" })` — `null`.
  - Запуск: `… -t "without a lesson the IDE is in free mode"`
- **Готово, когда:** падает без `.fails` на кнопке «Урок». Общая проверка зелёная.
- **Проверка:** общая.
- **Коммит:** `Test free mode without a lesson`

### C3. Неизвестный урок в адресе — свободный режим ✅
- **Исполнитель:** haiku
- **Зависит от:** C2
- **Файлы:** `web/tests/features/lessons/lesson-panel.test.tsx`
- **Сделать:** тест **`"an unknown lesson in the address leaves free mode and drops the parameter"`**.
  - Подготовка: `const { router } = setupLessons({ path: "/ide?lesson=nope" });`
  - Действие: `await screen.findByRole("button", { name: "Старт" });`
  - Ожидание: `await waitFor(() => expect(router.state.location.search).toBe(""));` и `screen.queryByRole("complementary", { name: "Урок" })` — `null`.
  - Запуск: `… -t "an unknown lesson in the address"`
- **Готово, когда:** падает без `.fails` на `search` (`"?lesson=nope"`). Общая проверка зелёная.
- **Проверка:** общая.
- **Коммит:** `Test an unknown lesson in the address`

### C4. Шаг открывается из списка, «← Назад» возвращает ✅
- **Исполнитель:** haiku
- **Зависит от:** C3
- **Файлы:** `web/tests/features/lessons/lesson-panel.test.tsx`
- **Сделать:** тест **`"a step opens from the list and Back returns to the list"`**.
  - Подготовка: `setupLessons({ path: "/ide?lesson=first-steps" })`; `const panel = await lessonPanel();`
  - Действие 1: `fireEvent.click(within(panel).getByText("Что такое программа"));`
  - Ожидание 1: `await within(panel).findByRole("heading", { name: "Что такое программа" })`; `within(panel).getByText(/по порядку/)` есть; `within(panel).queryByText("Скажи привет")` — `null`.
  - Действие 2: `fireEvent.click(within(panel).getByRole("button", { name: "← Назад" }));`
  - Ожидание 2: `await within(panel).findByText("Скажи привет")`; `within(panel).queryByText(/по порядку/)` — `null`.
  - Запуск: `… -t "a step opens from the list"`
- **Готово, когда:** падает без `.fails` (нет панели). Общая проверка зелёная.
- **Проверка:** общая.
- **Коммит:** `Test opening a step and going back`

### C5. Картинка шага и сырой HTML как текст ✅
- **Исполнитель:** haiku
- **Зависит от:** C4
- **Файлы:** `web/tests/features/lessons/lesson-panel.test.tsx`
- **Сделать:** тест **`"the text of a step shows its picture and shows raw HTML as text"`**.
  - Подготовка: `setupLessons({ path: "/ide?lesson=first-steps" })`; `const panel = await lessonPanel();`
  - Действие: `fireEvent.click(within(panel).getByText("Что такое программа"));`
  - Ожидание: `expect(await within(panel).findByRole("img", { name: "Башня" })).toHaveAttribute("src", "/assets/tower.png")`; `within(panel).getByText(/<b>жирный<\/b>/)` есть; `expect(panel.querySelector("b")).toBeNull()`.
  - Запуск: `… -t "the text of a step shows its picture"`
- **Готово, когда:** падает без `.fails`. Общая проверка зелёная.
- **Проверка:** общая.
- **Коммит:** `Test pictures and raw HTML in the text of a step`

### C6. Смена языка меняет текст урока ✅
- **Исполнитель:** haiku
- **Зависит от:** C5
- **Файлы:** `web/tests/features/lessons/lesson-panel.test.tsx`
- **Сделать:** тест **`"switching the language switches the lesson"`**.
  - Подготовка: `setupLessons({ path: "/ide?lesson=first-steps" })`; `const panel = await lessonPanel();`; `fireEvent.click(within(panel).getByText("Что такое программа"));`; `await within(panel).findByText(/по порядку/);`
  - Действие: `fireEvent.click(await screen.findByRole("button", { name: /Steve/ }));` затем `fireEvent.click(await screen.findByRole("menuitemradio", { name: /Português/ }));`
  - Ожидание: `const panelPt = await lessonPanel("Lição");` в ней `await within(panelPt).findByRole("heading", { name: "O que é um programa" })` и `within(panelPt).getByText(/em ordem/)`; клик `within(panelPt).getByRole("button", { name: "← Voltar" })` → `await within(panelPt).findByText("Diga olá")` и `within(panelPt).getByRole("heading", { name: "Primeiros passos" })`.
  - Запуск: `… -t "switching the language switches the lesson"`
- **Готово, когда:** падает без `.fails`. Общая проверка зелёная.
- **Проверка:** общая.
- **Коммит:** `Test that the lesson follows the language`

### C7. Выбор урока в диалоге открывает его и пишет в адрес ✅
- **Исполнитель:** haiku
- **Зависит от:** C6
- **Файлы:** `web/tests/features/lessons/lesson-panel.test.tsx`
- **Сделать:** тест **`"choosing a lesson in the dialog opens it and writes it in the address"`**.
  - Подготовка: `const { router } = setupLessons();`
  - Действие: `const dialog = await openPicker();` проверить, что в нём есть `getByText("Свободный режим")`, `getByText("Первые шаги")`, `getByText("Пишем первую программу")`, `getByText("Циклы")`; затем `fireEvent.click(within(dialog).getByText("Циклы"));`
  - Ожидание: `const panel = await lessonPanel();` в ней `findByRole("heading", { name: "Циклы" })`; `expect(router.state.location.search).toBe("?lesson=loops")`; `await waitFor(() => expect(screen.queryByRole("dialog", { name: "Уроки" })).toBeNull())`.
  - Запуск: `… -t "choosing a lesson in the dialog"`
- **Готово, когда:** падает без `.fails` на `openPicker` (нет кнопки). Общая проверка зелёная.
- **Проверка:** общая.
- **Коммит:** `Test choosing a lesson in the dialog`

### C8. «Свободный режим» закрывает урок ✅
- **Исполнитель:** haiku
- **Зависит от:** C7
- **Файлы:** `web/tests/features/lessons/lesson-panel.test.tsx`
- **Сделать:** тест **`"Free mode in the dialog closes the lesson"`**.
  - Подготовка: `const { router } = setupLessons({ path: "/ide?lesson=loops" });` `await lessonPanel();`
  - Действие: `const dialog = await openPicker();` `fireEvent.click(within(dialog).getByText("Свободный режим"));`
  - Ожидание: `await waitFor(() => expect(screen.queryByRole("complementary", { name: "Урок" })).toBeNull())`; `expect(router.state.location.search).toBe("")`.
  - Запуск: `… -t "Free mode in the dialog closes the lesson"`
- **Готово, когда:** падает без `.fails`. Общая проверка зелёная.
- **Проверка:** общая.
- **Коммит:** `Test leaving a lesson for free mode`

### C9. Режим урока: адрес, панель, шаги, Markdown, язык ✅
- **Исполнитель:** sonnet
- **Зависит от:** C1–C8
- **Файлы:** `web/src/core/shared/ui-text.ts`, `web/src/features/ide/Ide.tsx`, `web/src/features/lessons/use-lesson-mode.ts`, `web/src/features/lessons/LessonPanel.tsx`, `web/src/features/lessons/LessonStep.tsx`, `web/tests/features/ide/Ide.test.tsx`, `web/tests/features/lessons/lesson-panel.test.tsx`; если понадобится отдельный чанк (п. 6) — `web/vite.config.ts`
- **Сделать:**
  1. `ui-text.ts`: все ключи из таблицы «Новые тексты интерфейса» (ru и pt-br, `taskPanel` и `resizeTaskPanel` — новые значения). В `Ide.test.tsx` тест `"a lesson's task card stands on the right of the canvas"` ищет панель и ручку по этим двум текстам: заменить в нём «Задание» → «Урок», «Изменить ширину задания» → «Изменить ширину урока» (только эти строки), и в `"without a lesson there is no task panel"` — «Задание» → «Урок».
  2. `use-lesson-mode.ts` — хук `useLessonMode({ lessons })`: урок из `useSearchParams()` (`lesson`); id нет среди `lessons` → параметр удаляется (`replace`), урока нет. Отдаёт `{ lesson: Lesson | null; openStepId: string | null; openStep(id); closeStep() }` — открытый шаг живёт в состоянии хука и сбрасывается при смене урока. `lessons` не передан — урока нет никогда.
  3. `LessonPanel.tsx` — содержимое `aside` при открытом уроке: `Heading` с названием урока на языке `useLocale()`; без открытого шага — `List` шагов: `ListItem label={title} description={text.stepTheory | text.stepTask} onClick={() => openStep(id)}`; с открытым шагом — `LessonStep`.
  4. `LessonStep.tsx`: `Button variant="ghost" label={text.back}`, `Heading` с названием шага, `<Markdown headingLevelStart={3} density="compact">{step.body[locale]}</Markdown>` (URL картинок уже подставлены ядром). Подсказки и статус — C10 и дальше, сейчас не рисовать.
  5. `Ide.tsx`: `useLessonMode({ lessons })`; `aside` из пропсов, иначе при открытом уроке — `<LessonPanel …/>`. Остальное не меняется.
  6. **Сборка:** `npm run build` не должен писать предупреждение о чанке больше 1200 kB. Если `astryx-*.js` его превысил из-за Markdown, в `vite.config.ts` в `codeSplitting.groups` **перед** группой `astryx` добавить `{ name: "astryx-markdown", test: /node_modules[\\/]@astryxdesign[\\/]core[\\/]dist[\\/]Markdown[\\/]/ }` (комментарий: Markdown нужен только странице редактора). Размеры `astryx-*.js` до и после (и нового чанка) — в отчёт. Не помогло — блокер.
  7. Снять `.fails` с C1, C3, C4, C5, C6 в `lesson-panel.test.tsx`. C2, C7, C8 остаются `it.fails` (C10).
  8. Если в jsdom `Markdown` Astryx не рисует картинку или показывает сырой HTML не как текст (C5) — блокер, не подгонять тест.
- **Готово, когда:** общая проверка зелёная; `npm test -- tests/features/lessons/lesson-panel.test.tsx --reporter=verbose` — 5 прошли, 3 `fails`; в выводе сборки нет предупреждения о размере чанка.
- **Проверка:** общая + команда выше.
- **Коммит:** `Open a lesson from the address in a panel next to the editor`

### C10. Кнопка «Урок» и диалог выбора ✅
- **Исполнитель:** sonnet
- **Зависит от:** C9
- **Файлы:** `web/src/features/ide/IdeHeader.tsx`, `web/src/features/ide/Ide.tsx`, `web/src/features/lessons/LessonPicker.tsx`, `web/src/features/lessons/use-lesson-mode.ts`, `web/tests/features/lessons/lesson-panel.test.tsx`
- **Сделать:**
  1. `IdeHeader`: проп `lessonControl?: ReactNode` — в `endContent` перед `ProjectPanel` (`HStack gap={2}`).
  2. `LessonPicker.tsx`: `Button label={text.lessonButton}` открывает `Dialog` (`DialogHeader title={text.lessonsTitle}`, закрытие — `onOpenChange`). Внутри `List`: первый пункт `ListItem label={text.freeMode}` (`isSelected` без урока), затем уроки: `label` — название, `description` — `summary` на языке интерфейса, `isSelected` у открытого. Уроков нет — `Text` `noLessons`. Выбор: урок → `?lesson=<id>` (новая запись истории), «Свободный режим» → параметр удаляется; диалог закрывается.
  3. Хук `useLessonMode` отдаёт `chooseLesson(id | null)`; `Ide` передаёт `<LessonPicker …/>` в `lessonControl`, только если передан `lessons`.
  4. Шкалы и отметки в диалоге — E6, сейчас не рисовать.
  5. Снять `.fails` с C2, C7, C8.
- **Готово, когда:** общая проверка зелёная; `lesson-panel.test.tsx` — 8 прошли.
- **Проверка:** общая + `cd web && npm test -- tests/features/lessons/lesson-panel.test.tsx --reporter=verbose`
- **Коммит:** `Choose a lesson or free mode from the IDE header`

---

## Исправления после аудита C

Отчёт — `docs/audits/lessons-C.md`. Находка 1 (чанк `astryx-markdown` грузится на каждой странице) — в Z3 (оркестратор); находка 4 — чужая тема.

### CF1. Сценарий: возврат в урок открывает список шагов ✅
- **Исполнитель:** haiku
- **Зависит от:** —
- **Файлы:** `web/tests/features/lessons/lesson-panel.test.tsx`
- **Сделать:** находка 2. Тест `it.fails` **`"coming back to a lesson shows its list of steps"`** в конец `describe`. Подготовка: `setupLessons({ path: "/ide?lesson=first-steps" })`, `const panel = await lessonPanel();`, открыть шаг «Что такое программа» (как в C4). Действие: `openPicker()` → «Свободный режим» (как в C8), затем снова `openPicker()` → урок «Первые шаги» (как в C7). Ожидание: в панели виден список — `getByText("Скажи привет")` и `getByText("Своя программа")`; кнопки «← Назад» нет (`queryByRole("button", { name: "← Назад" })` = null). Без `.fails` должен падать на «← Назад» (шаг остался открытым).
- **Готово, когда:** тест `it.fails` зелёный; общая проверка зелёная (кроме чужих `mc-docs.ts`/`run-functions.test.ts` в `format:check`).
- **Проверка:** общая.
- **Коммит:** `Test that coming back to a lesson shows its list of steps`

### CF2. Сценарий: «Назад» браузера возвращает прежний урок ✅
- **Исполнитель:** haiku
- **Зависит от:** CF1
- **Файлы:** `web/tests/features/lessons/lesson-panel.test.tsx`
- **Сделать:** находка 3. Обычный тест (поведение уже есть) **`"Back of the browser returns to the previous lesson"`** в конец `describe`. Подготовка: `const { router } = setupLessons({ path: "/ide?lesson=first-steps" }); await lessonPanel();`. Действие: `openPicker()` → урок «Циклы»; `await act(() => router.navigate(-1))`. Ожидание: `router.state.location.search` = `"?lesson=first-steps"`, в панели заголовок «Первые шаги». Проверь, что тест падает, если в `use-lesson-mode.ts` временно заменить переход на `replace: true` (правку откатить, не коммитить).
- **Готово, когда:** тест зелёный; общая проверка зелёная (кроме чужих файлов).
- **Проверка:** общая.
- **Коммит:** `Test that Back of the browser returns to the previous lesson`

### CF3. Возврат в урок сбрасывает открытый шаг ✅
- **Исполнитель:** sonnet
- **Зависит от:** CF1
- **Файлы:** `web/src/features/lessons/use-lesson-mode.ts`, `web/tests/features/lessons/lesson-panel.test.tsx`
- **Сделать:** при смене урока (в том числе уход в свободный режим и возврат в тот же урок) открытый шаг сбрасывается — виден список. Снять `.fails` с CF1, ожидания не менять. Повторный выбор того же урока, что уже открыт, не добавляет запись в историю (не навигировать, если `lesson` не меняется).
- **Готово, когда:** общая проверка зелёная (кроме чужих файлов).
- **Проверка:** общая.
- **Коммит:** `Show the list of steps when a lesson is opened again`

## Группа D. Подсказки и автопроверка заданий

Сценарии — `web/tests/features/lessons/lesson-tasks.test.tsx`, `describe("lesson tasks", …)`, строка шапки: `hints and checks of the tasks of a lesson`. D1 создаёт файл.

### D1. Подсказки по одной ✅
- **Исполнитель:** haiku
- **Зависит от:** C10
- **Файлы:** `web/tests/features/lessons/lesson-tasks.test.tsx`
- **Сделать:** тест **`"hints open one by one"`**.
  - Подготовка: `setupLessons({ path: "/ide?lesson=first-steps" })`; `const panel = await lessonPanel();`; `fireEvent.click(within(panel).getByText("Скажи привет"));`; `await within(panel).findByRole("heading", { name: "Скажи привет" });`
  - Ожидание 0: `within(panel).queryByText(/Используй команду print/)` — `null`.
  - Действие 1: `fireEvent.click(within(panel).getByRole("button", { name: "Подсказка" }));`
  - Ожидание 1: `await within(panel).findByText(/Используй команду print/)`; `getByText("Подсказка 1")` есть; `queryByText(/Напиши print/)` — `null`.
  - Действие 2: ещё раз клик «Подсказка».
  - Ожидание 2: `await within(panel).findByText(/Напиши print/)`; `getByText("Подсказка 2")`; `within(panel).queryByRole("button", { name: "Подсказка" })` — `null`.
  - Запуск: `cd web && npm test -- tests/features/lessons/lesson-tasks.test.tsx -t "hints open one by one"`
- **Готово, когда:** падает без `.fails` на кнопке «Подсказка». Общая проверка зелёная.
- **Проверка:** общая.
- **Коммит:** `Test hints opening one by one`

### D2. Открытые подсказки переживают перезагрузку ✅
- **Исполнитель:** haiku
- **Зависит от:** D1
- **Файлы:** `web/tests/features/lessons/lesson-tasks.test.tsx`
- **Сделать:** тест **`"opened hints stay open after a reload"`**.
  - Подготовка: `const first = setupLessons({ path: "/ide?lesson=first-steps" });` открыть «Скажи привет» (как в D1), один клик «Подсказка», `await within(panel).findByText(/Используй команду print/)`.
  - Действие: `const saved = savedStorage(); first.unmount(); setupLessons({ path: "/ide?lesson=first-steps", storage: saved });` новая панель `await lessonPanel()`, клик «Скажи привет».
  - Ожидание: `await within(panel2).findByText(/Используй команду print/)`; `within(panel2).queryByText(/Напиши print/)` — `null`.
  - Запуск: `… -t "opened hints stay open after a reload"`
- **Готово, когда:** падает без `.fails`. Общая проверка зелёная.
- **Проверка:** общая.
- **Коммит:** `Test that opened hints survive a reload`

### D3. Запуск без ошибки делает задание `run-ok` ✅
- **Исполнитель:** haiku
- **Зависит от:** D2
- **Файлы:** `web/tests/features/lessons/lesson-tasks.test.tsx`
- **Сделать:** тест **`"a run without errors does a run-ok task"`**.
  - Подготовка: `const { runner } = setupLessons({ path: "/ide?lesson=first-steps" });` `const panel = await lessonPanel();` `await readyToRun(runner);` клик «Скажи привет»; `await within(panel).findByText("Ещё не сделано")`; `within(panel).getByText("Нажми «Старт» — задание проверится само.")` есть.
  - Действие: `await runProgram(runner, "ok");`
  - Ожидание: `await within(panel).findByText("Сделано")`; `within(panel).queryByText("Ещё не сделано")` — `null`.
  - Запуск: `… -t "a run without errors does a run-ok task"`
- **Готово, когда:** падает без `.fails`. Общая проверка зелёная.
- **Проверка:** общая.
- **Коммит:** `Test that a clean run does a run-ok task`

### D4. Запуск с ошибкой — задание не сделано ✅
- **Исполнитель:** haiku
- **Зависит от:** D3
- **Файлы:** `web/tests/features/lessons/lesson-tasks.test.tsx`
- **Сделать:** тест **`"a run with an error does not do the task"`** — как D3, но `runProgram(runner, "error")`. Ожидание: `await within(panel).findByText("Пока не получилось: попробуй ещё раз")`; `within(panel).queryByText("Сделано")` — `null`.
  - Запуск: `… -t "a run with an error does not do the task"`
- **Готово, когда:** падает без `.fails`. Общая проверка зелёная.
- **Проверка:** общая.
- **Коммит:** `Test that a failed run leaves the task undone`

### D5. Остановленный запуск — задание не сделано ✅
- **Исполнитель:** haiku
- **Зависит от:** D4
- **Файлы:** `web/tests/features/lessons/lesson-tasks.test.tsx`
- **Сделать:** тест **`"a stopped run does not do the task"`** — как D4, но `runProgram(runner, "stopped")`; те же ожидания.
  - Запуск: `… -t "a stopped run does not do the task"`
- **Готово, когда:** падает без `.fails`. Общая проверка зелёная.
- **Проверка:** общая.
- **Коммит:** `Test that a stopped run leaves the task undone`

### D6. Пока идёт проверка — «Проверяется…» ✅
- **Исполнитель:** haiku
- **Зависит от:** D5
- **Файлы:** `web/tests/features/lessons/lesson-tasks.test.tsx`
- **Сделать:** тест **`"while the check runs the task says so"`**.
  - Подготовка: `const { runner } = setupLessons({ path: "/ide?lesson=first-steps", taskChecks: { "run-ok": { check: () => new Promise(() => {}) } } });` дальше как D3 до запуска.
  - Действие: `await runProgram(runner, "ok");`
  - Ожидание: `await within(panel).findByText("Проверяется…")`; `within(panel).queryByText("Сделано")` — `null`.
  - Запуск: `… -t "while the check runs"`
- **Готово, когда:** падает без `.fails`. Общая проверка зелёная.
- **Проверка:** общая.
- **Коммит:** `Test the checking status of a task`

### D7. Задание без проверки отмечает ученик ✅
- **Исполнитель:** haiku
- **Зависит от:** D6
- **Файлы:** `web/tests/features/lessons/lesson-tasks.test.tsx`
- **Сделать:** тест **`"a task without a check is marked done by the student"`**.
  - Подготовка: `setupLessons({ path: "/ide?lesson=first-steps" })`; панель; клик «Своя программа»; `await within(panel).findByRole("heading", { name: "Своя программа" })`; `within(panel).queryByText("Сделано")` — `null`.
  - Действие: `fireEvent.click(within(panel).getByRole("button", { name: "Отметить как сделанное" }));`
  - Ожидание: `await within(panel).findByText("Сделано")`; `within(panel).queryByRole("button", { name: "Отметить как сделанное" })` — `null`.
  - Запуск: `… -t "a task without a check is marked done"`
- **Готово, когда:** падает без `.fails`. Общая проверка зелёная.
- **Проверка:** общая.
- **Коммит:** `Test marking a task without a check as done`

### D8. Проверяется только открытое задание ✅
- **Исполнитель:** haiku
- **Зависит от:** D7
- **Файлы:** `web/tests/features/lessons/lesson-tasks.test.tsx`
- **Сделать:** тест **`"a run checks only the task that is open"`**.
  - Подготовка: `const { runner } = setupLessons({ path: "/ide?lesson=first-steps" });` панель; `await readyToRun(runner);` клик «Что такое программа».
  - Действие: `await runProgram(runner, "ok");` клик «← Назад», клик «Скажи привет».
  - Ожидание: `await within(panel).findByText("Ещё не сделано")`; `within(panel).queryByText("Сделано")` — `null`.
  - Запуск: `… -t "a run checks only the task that is open"`
- **Готово, когда:** падает без `.fails` (нет текста статуса). Общая проверка зелёная.
- **Проверка:** общая.
- **Коммит:** `Test that a run checks only the open task`

### D9. Подсказки по одной и хранилище прогресса в режиме урока ✅
- **Исполнитель:** sonnet
- **Зависит от:** D1, D2
- **Файлы:** `web/src/features/lessons/use-lesson-mode.ts`, `web/src/features/lessons/LessonStep.tsx`, `web/src/features/lessons/LessonPanel.tsx`, `web/src/features/ide/Ide.tsx`, `web/tests/features/lessons/lesson-tasks.test.tsx`
- **Сделать:**
  1. `useLessonMode` получает `userId` (`useSignedIn().user.id` в `Ide`) и создаёт `createLocalProgressStore(userId)` один раз на пользователя; отдаёт `progress: LessonProgress` открытого урока и `showHint(stepId)` (+1 к `hints[stepId]`, не больше числа подсказок; сразу `store.save`).
  2. `LessonStep` у задания: открытые подсказки по порядку — подпись `fillIn(text.hintNumber, { n })` (`Text type="supporting"`) и `<Markdown>` текста подсказки на языке интерфейса; `Button label={text.hint}` — пока есть закрытые подсказки.
  3. Снять `.fails` с D1, D2.
- **Готово, когда:** общая проверка зелёная; в `lesson-tasks.test.tsx` D1, D2 прошли, остальные — `fails`.
- **Проверка:** общая.
- **Коммит:** `Open the hints of a task one by one and remember them`

### D10. Автопроверка после «Старт» и статус задания ✅
- **Исполнитель:** sonnet
- **Зависит от:** D9, D3–D8, B1, A3
- **Файлы:** `web/src/features/lessons/use-lesson-mode.ts`, `web/src/features/lessons/LessonStep.tsx`, `web/src/features/ide/Ide.tsx`, `web/tests/features/lessons/lesson-tasks.test.tsx`
- **Сделать:**
  1. `Ide` передаёт в хук `ide.run.lastRun` и `taskChecks ?? DEFAULT_CHECKS`. Хук следит за `lastRun.count`: новый законченный запуск, открыт шаг-задание с `check.type !== "none"`, оно не в `progress.done` → статус «проверяется», `await checks[type].check(step, { outcome })`; `passed` → id в `done`, `store.save`, статус «сделано»; `failed` → статус «не получилось» (не сохраняется). Ответ пришёл, когда открыт уже другой урок или шаг, — только сохранить `passed`, статус не трогать. Исключение из проверки — как `failed`.
  2. Статус задания в `LessonStep` (`Text`): сделано — `taskDone`; идёт проверка — `taskChecking`; последний итог `failed` — `taskFailed`; иначе — `taskTodo`. У `run-ok` и не сделано — ещё строка `taskRunToCheck`. У `none` и не сделано — `Button label={text.markDone}` (id в `done`, `store.save`). Сделанное задание не снимается.
  3. Снять `.fails` с D3–D8.
- **Готово, когда:** общая проверка зелёная; `lesson-tasks.test.tsx` — 8 прошли.
- **Проверка:** общая + `cd web && npm test -- tests/features/lessons/lesson-tasks.test.tsx --reporter=verbose`
- **Коммит:** `Check the open task after each run`

---

## Исправления после аудита D

Отчёт — `docs/audits/lessons-D.md`. Находка 1 — пробел плана (у E6/E7 `LessonPanel.tsx` уже есть); находка 3 — когда появится асинхронная проверка мира; находка 7 — чужая тема.

### DF1. Сценарий: проверяется задание, открытое при «Старт» ✅
- **Исполнитель:** haiku
- **Зависит от:** —
- **Файлы:** `web/tests/features/lessons/lesson-tasks.test.tsx`
- **Сделать:** находка 2. Тест `it.fails` **`"a run started on a theory step does not check a task opened later"`** в конец `describe`. Подготовка как в D3 до открытого урока «Первые шаги» (`setupLessons`, `lessonPanel`, `readyToRun`), но открыть теорию «Что такое программа». Действие: нажать «Старт» **без** завершения (как внутри `runProgram`, но без `runner.done()` — посмотри `lesson-setup.tsx`; если там нет отдельного хелпера — `fireEvent.click(within(toolbar()).getByRole("button", { name: "Старт" }))`), затем «← Назад», открыть «Скажи привет», затем `act(() => runner.done())`. Ожидание: виден «Ещё не сделано», текста «Сделано» нет (`queryByText("Сделано")` = null). Без `.fails` должен падать на «Сделано» (сейчас засчитывается).
- **Готово, когда:** тест `it.fails` зелёный; общая проверка зелёная (кроме чужих файлов в `format:check`).
- **Проверка:** общая.
- **Коммит:** `Test that a run started on theory does not check a task opened later`

### DF2. Сценарий: повторный выбор открытого урока не пишет в историю ✅
- **Исполнитель:** haiku
- **Зависит от:** DF1
- **Файлы:** `web/tests/features/lessons/lesson-panel.test.tsx`
- **Сделать:** находка 6. Обычный тест (поведение есть) **`"choosing the open lesson again does not add a history entry"`** в конец `describe`. Подготовка: `const { router } = setupLessons({ path: "/ide" });` → `openPicker()` → «Первые шаги» → `lessonPanel()`. Действие: снова `openPicker()` → «Первые шаги»; `await act(() => router.navigate(-1))`. Ожидание: панели «Урок» нет (`waitFor` + `queryByRole("complementary", { name: "Урок" })` = null), `router.state.location.search` = `""`. Убедись, что тест падает, если временно убрать в `use-lesson-mode.ts` строку `if (next === lessonId) return;` (откатить, не коммитить).
- **Готово, когда:** тест зелёный; общая проверка зелёная (кроме чужих файлов).
- **Проверка:** общая.
- **Коммит:** `Test that choosing the open lesson again adds no history entry`

### DF3. Проверка по шагу при «Старт»; один путь записи прогресса ✅
- **Исполнитель:** sonnet
- **Зависит от:** DF1
- **Файлы:** `web/src/features/lessons/use-lesson-mode.ts`, `web/src/features/ide/run-session.ts` (если нужно знать начало запуска), `web/src/features/ide/use-ide-session.ts` (если нужно), `web/tests/features/ide/run-session.test.ts` (если меняется `run-session.ts`), `web/tests/features/lessons/lesson-tasks.test.tsx`
- **Сделать:** (1) находка 2: проверяется шаг, открытый в момент начала запуска (решение в «Решениях»); снять `.fails` с DF1, ожидания не менять; D3–D8 остаются зелёными. (2) находка 4: `showHint` пишет прогресс тем же путём, что и остальное (`saveProgress`). (3) находка 5: прогресс урока читается из хранилища один раз на урок и пользователя, а не на каждом рендере. Тесты `tests/features/lessons` и `tests/features/ide` зелёные.
- **Готово, когда:** общая проверка зелёная (кроме чужих файлов).
- **Проверка:** общая.
- **Коммит:** `Check the task that was open when the run started`

## Группа E. Прогресс и сворачивание панели

Сценарии — `web/tests/features/lessons/lesson-progress.test.tsx`, `describe("lesson progress", …)`, строка шапки: `progress of the lessons and the collapsed panel`. E1 создаёт файл.

### E1. Шкала в панели и галочки пройденных шагов ✅
- **Исполнитель:** haiku
- **Зависит от:** D10
- **Файлы:** `web/tests/features/lessons/lesson-progress.test.tsx`
- **Сделать:** тест **`"the panel shows the progress of the lesson and marks passed steps"`**.
  - Подготовка: `setupLessons({ path: "/ide?lesson=first-steps" })`; `const panel = await lessonPanel();`
  - Ожидание 1: `const bar = within(panel).getByRole("progressbar", { name: "Прогресс урока «Первые шаги»" });` `aria-valuenow` = `"0"`, `aria-valuemax` = `"3"`; `within(panel).queryAllByRole("img", { name: "Пройдено" })` — длина 0.
  - Действие: клик «Что такое программа», затем `await within(panel).findByRole("button", { name: "← Назад" })` и клик по ней.
  - Ожидание 2: `await waitFor(() => expect(within(panel).getByRole("progressbar", { name: "Прогресс урока «Первые шаги»" })).toHaveAttribute("aria-valuenow", "1"))`; `within(panel).getAllByRole("img", { name: "Пройдено" })` — длина 1.
  - Запуск: `cd web && npm test -- tests/features/lessons/lesson-progress.test.tsx -t "the panel shows the progress"`
- **Готово, когда:** падает без `.fails` на шкале. Общая проверка зелёная.
- **Проверка:** общая.
- **Коммит:** `Test the progress bar of the lesson panel`

### E2. Пройденный урок отмечен в списке уроков ✅
- **Исполнитель:** haiku
- **Зависит от:** E1
- **Файлы:** `web/tests/features/lessons/lesson-progress.test.tsx`
- **Сделать:** тест **`"a passed lesson is marked in the list of lessons"`**.
  - Подготовка: `setupLessons({ path: "/ide?lesson=loops" })`; панель; клик «Что такое цикл»; клик «← Назад» (дождаться через `findByRole`).
  - Ожидание 1: `await within(panel).findByText("Урок пройден!")`.
  - Действие: `const dialog = await openPicker();`
  - Ожидание 2: `within(dialog).getByRole("progressbar", { name: "Прогресс урока «Циклы»" })` с `aria-valuenow` `"1"`; `within(dialog).getByRole("progressbar", { name: "Прогресс урока «Первые шаги»" })` с `aria-valuenow` `"0"`; `within(dialog).getAllByText("Пройден")` — длина 1.
  - Запуск: `… -t "a passed lesson is marked"`
- **Готово, когда:** падает без `.fails`. Общая проверка зелёная.
- **Проверка:** общая.
- **Коммит:** `Test the mark of a passed lesson in the list`

### E3. Прогресс переживает перезагрузку ✅
- **Исполнитель:** haiku
- **Зависит от:** E2
- **Файлы:** `web/tests/features/lessons/lesson-progress.test.tsx`
- **Сделать:** тест **`"progress survives a reload"`**.
  - Подготовка: `const first = setupLessons({ path: "/ide?lesson=loops" });` панель; клик «Что такое цикл»; `await within(panel).findByRole("button", { name: "← Назад" })`.
  - Действие: `const saved = savedStorage(); first.unmount(); setupLessons({ path: "/ide?lesson=loops", storage: saved });`
  - Ожидание: `const panel2 = await lessonPanel();` `await within(panel2).findByText("Урок пройден!")`.
  - Запуск: `… -t "progress survives a reload"`
- **Готово, когда:** падает без `.fails`. Общая проверка зелёная.
- **Проверка:** общая.
- **Коммит:** `Test that lesson progress survives a reload`

### E4. У каждого ученика свой прогресс ✅
- **Исполнитель:** haiku
- **Зависит от:** E3
- **Файлы:** `web/tests/features/lessons/lesson-progress.test.tsx`
- **Сделать:** тест **`"each student has a progress of his own"`** — как E3, но второй `setupLessons` с `session: { accessToken: "token-2", user: { id: "user-2", username: "lena", mc_nick: "Alex" } }`. Ожидание: `await within(panel2).findByRole("progressbar", { name: "Прогресс урока «Циклы»" })` с `aria-valuenow` `"0"`; `within(panel2).queryByText("Урок пройден!")` — `null`.
  - Запуск: `… -t "each student has a progress of his own"`
- **Готово, когда:** падает без `.fails` (нет шкалы). Общая проверка зелёная.
- **Проверка:** общая.
- **Коммит:** `Test that progress is kept per student`

### E5. Панель сворачивается в полосу и разворачивается ✅
- **Исполнитель:** haiku
- **Зависит от:** E4
- **Файлы:** `web/tests/features/lessons/lesson-progress.test.tsx`
- **Сделать:** тест **`"the panel collapses to a strip and opens again"`**.
  - Подготовка: `setupLessons({ path: "/ide?lesson=first-steps" })`; `const panel = await lessonPanel();`
  - Действие 1: `fireEvent.click(within(panel).getByRole("button", { name: "Свернуть урок" }));`
  - Ожидание 1: `await waitFor(() => expect(screen.queryByText("Скажи привет")).toBeNull())`; `screen.getByRole("button", { name: "Развернуть урок" })` есть; `screen.getByRole("progressbar", { name: "Прогресс урока «Первые шаги»" })` есть.
  - Действие 2: клик «Развернуть урок».
  - Ожидание 2: `await screen.findByText("Скажи привет")`; `screen.queryByRole("button", { name: "Развернуть урок" })` — `null`.
  - Запуск: `… -t "the panel collapses to a strip"`
- **Готово, когда:** падает без `.fails`. Общая проверка зелёная.
- **Проверка:** общая.
- **Коммит:** `Test collapsing the lesson panel`

### E6. Прогресс: теория, шкалы, отметки ✅
- **Исполнитель:** sonnet
- **Зависит от:** E1–E4
- **Файлы:** `web/src/features/lessons/use-lesson-mode.ts`, `web/src/features/lessons/LessonPanel.tsx`, `web/src/features/lessons/LessonPicker.tsx`, `web/src/features/ide/Ide.tsx`, `web/tests/features/lessons/lesson-progress.test.tsx`
- **Сделать:**
  1. Открытие шага-теории добавляет его id в `done` (`store.save`).
  2. `LessonPanel`: над списком — `ProgressBar label={fillIn(text.lessonProgress, { title })} isLabelHidden value={done} max={total}` (`lessonProgress` из `core/lessons/progress.ts`); урок пройден — `Text` `lessonComplete`; у пройденного шага в `endContent` — `<Icon icon={CheckCircleIcon} color="success" label={text.stepDone} />`.
  3. `LessonPicker`: у каждого урока `endContent` — `HStack`: `ProgressBar` (тот же `label`, `isLabelHidden`), у пройденного — `Text type="supporting"` `lessonDone`. Прогресс уроков в диалоге читается из того же хранилища при открытии диалога.
  4. Снять `.fails` с E1–E4 (E5 — в E7).
- **Готово, когда:** общая проверка зелёная; в `lesson-progress.test.tsx` E1–E4 прошли.
- **Проверка:** общая.
- **Коммит:** `Show lesson progress in the panel and in the list of lessons`

### E7. Сворачивание панели ✅
- **Исполнитель:** sonnet
- **Зависит от:** E6, E5
- **Файлы:** `web/src/features/ide/Ide.tsx`, `web/src/features/lessons/LessonPanel.tsx`, `web/tests/features/lessons/lesson-progress.test.tsx`
- **Сделать:**
  1. `Ide`: панель справа — `useResizable({ …как сейчас, collapsible: true, collapsedSize: 56, isCollapsed, onCollapseChange })` (параметры — `npx @astryxdesign/cli@0.7.21 hook useResizable`), состояние `isCollapsed` — в `Ide` (не в адресе и не в хранилище). Свёрнутая — без `ResizeHandle`.
  2. `LessonPanel` получает `isCollapsed` и `onCollapsedChange`. Развёрнута — `IconButton label={text.collapseLesson}` рядом с названием. Свёрнута — `VStack` из `IconButton label={text.expandLesson} tooltip={<название урока>}` и той же `ProgressBar`, больше ничего.
  3. Снять `.fails` с E5.
- **Готово, когда:** общая проверка зелёная; `lesson-progress.test.tsx` — 5 прошли; старые тесты `Ide.test.tsx` прошли.
- **Проверка:** общая + `cd web && npm test -- tests/features/lessons/lesson-progress.test.tsx --reporter=verbose`
- **Коммит:** `Collapse the lesson panel to a strip`
- **Отступление:** `collapsedSize` в `useResizable` — порог сворачивания при перетаскивании, а не ширина: свёрнутая область Astryx получает размер 0. Свёрнутую панель `Ide` рисует как `LayoutPanel width={56}` без `resizable` (`COLLAPSED_PANEL_SIZE`). Сворачивается только `LessonPanel`: у `aside` нет кнопки «Развернуть» (аудит E, находка 1, `137e4ff`).

---

## Группа F. Проект урока

Сценарии — `web/tests/features/lessons/lesson-project.test.tsx`, `describe("lesson project", …)`, строка шапки: `the project of a lesson`. F1 создаёт файл. Кнопка проекта — в `toolbar()`, её имя содержит название проекта (`ProjectPanel`). Созданные `fakeApi` проекты получают id с 1, поэтому заранее заведённые проекты — с id 101.

### F1. Первый вход в урок создаёт проект со стартовой программой ✅
- **Исполнитель:** haiku
- **Зависит от:** E7
- **Файлы:** `web/tests/features/lessons/lesson-project.test.tsx`
- **Сделать:** тест **`"the first visit of a lesson makes its project with the starter program"`**.
  - Подготовка: `const { api, editor } = setupLessons({ path: "/ide?lesson=loops" });`
  - Действие: `const bar = await toolbar(); await within(bar).findByRole("button", { name: /Циклы/ });`
  - Ожидание: `expect(editor.text).toBe("# loops")`; `expect(api.calls.filter(([kind]) => kind === "create")).toEqual([["create", "Циклы"]])`.
  - Запуск: `cd web && npm test -- tests/features/lessons/lesson-project.test.tsx -t "the first visit of a lesson"`
- **Готово, когда:** падает без `.fails` (кнопки «Циклы» нет). Общая проверка зелёная.
- **Проверка:** общая.
- **Коммит:** `Test the project made on the first visit of a lesson`

### F2. Урок без стартовой программы начинает проект как новый ✅
- **Исполнитель:** haiku
- **Зависит от:** F1
- **Файлы:** `web/tests/features/lessons/lesson-project.test.tsx`
- **Сделать:** тест **`"a lesson without a starter program starts its project like a new one"`** — `path: "/ide?lesson=first-steps"`; ждать в `toolbar()` кнопку `/Первые шаги/`; `editor.text` = `"start"`; `create`-вызовы = `[["create", "Первые шаги"]]`.
  - Запуск: `… -t "a lesson without a starter program"`
- **Готово, когда:** падает без `.fails`. Общая проверка зелёная.
- **Проверка:** общая.
- **Коммит:** `Test the project of a lesson without a starter program`

### F3. Повторный вход открывает тот же проект ✅
- **Исполнитель:** haiku
- **Зависит от:** F2
- **Файлы:** `web/tests/features/lessons/lesson-project.test.tsx`
- **Сделать:** тест **`"the next visit of a lesson opens the same project"`**.
  - Подготовка: `const { api, editor } = setupLessons({ path: "/ide?lesson=loops" });` ждать `/Циклы/` в `toolbar()`.
  - Действие: `openPicker()` → клик «Свободный режим»; ждать в `toolbar()` кнопку `/Без названия/`; `openPicker()` → клик «Циклы»; ждать `/Циклы/`.
  - Ожидание: `create`-вызовов ровно 1; `expect(editor.text).toBe("# loops")`.
  - Запуск: `… -t "the next visit of a lesson"`
- **Готово, когда:** падает без `.fails`. Общая проверка зелёная.
- **Проверка:** общая.
- **Коммит:** `Test reopening the project of a lesson`

### F4. Выход из урока возвращает прежний проект ✅
- **Исполнитель:** haiku
- **Зависит от:** F3
- **Файлы:** `web/tests/features/lessons/lesson-project.test.tsx`
- **Сделать:** тест **`"leaving the lesson brings back the project open before it"`**.
  - Подготовка: `const { editor, router } = setupLessons({ projects: [{ id: 101, name: "Дом", text: "house" }], remembered: 101 });` ждать `/Дом/` в `toolbar()`.
  - Действие: `openPicker()` → «Циклы»; ждать `/Циклы/`, `expect(editor.text).toBe("# loops")`; `openPicker()` → «Свободный режим»; ждать `/Дом/`.
  - Ожидание: `expect(editor.text).toBe("house")`; `expect(router.state.location.search).toBe("")`.
  - Запуск: `… -t "leaving the lesson brings back"`
- **Готово, когда:** падает без `.fails`. Общая проверка зелёная.
- **Проверка:** общая.
- **Коммит:** `Test going back to the project open before a lesson`

### F5. Удалённый проект урока создаётся заново ✅
- **Исполнитель:** haiku
- **Зависит от:** F4
- **Файлы:** `web/tests/features/lessons/lesson-project.test.tsx`
- **Сделать:** тест **`"a deleted lesson project is made again"`**.
  - Подготовка: как F3 до кнопки `/Без названия/` после «Свободного режима».
  - Действие: `const id = [...api.projects.values()].find((p) => p.name === "Циклы")!.id; api.projects.delete(id);` `openPicker()` → «Циклы»; ждать `/Циклы/` в `toolbar()`.
  - Ожидание: `create`-вызовов 2; `expect(editor.text).toBe("# loops")`.
  - Запуск: `… -t "a deleted lesson project is made again"`
- **Готово, когда:** падает без `.fails`. Общая проверка зелёная.
- **Проверка:** общая.
- **Коммит:** `Test making a deleted lesson project again`

### F6. Несохранённая работа спрашивает перед уроком ✅
- **Исполнитель:** haiku
- **Зависит от:** F5
- **Файлы:** `web/tests/features/lessons/lesson-project.test.tsx`
- **Сделать:** тест **`"unsaved work asks before a lesson opens"`**.
  - Подготовка: `const { api, editor, router } = setupLessons();` ждать `/Без названия/` в `toolbar()`; `act(() => editor.type("my work"));` `const confirm = vi.spyOn(window, "confirm").mockReturnValue(false); onTestFinished(() => confirm.mockRestore());`
  - Действие: `const dialog = await openPicker(); fireEvent.click(within(dialog).getByText("Циклы"));`
  - Ожидание: `await waitFor(() => expect(confirm).toHaveBeenCalledWith("Эта программа не сохранена и пропадёт. Продолжить?"))`; `screen.queryByRole("complementary", { name: "Урок" })` — `null`; `editor.text` — `"my work"`; `create`-вызовов 0; `router.state.location.search` — `""`.
  - Запуск: `… -t "unsaved work asks before a lesson opens"`
- **Готово, когда:** падает без `.fails` (`confirm` не вызван). Общая проверка зелёная.
- **Проверка:** общая.
- **Коммит:** `Test that unsaved work is protected when a lesson opens`

### F7. Занятое имя получает номер ✅
- **Исполнитель:** haiku
- **Зависит от:** F6
- **Файлы:** `web/tests/features/lessons/lesson-project.test.tsx`
- **Сделать:** тест **`"a taken project name gets a number"`** — `setupLessons({ path: "/ide?lesson=loops", projects: [{ id: 101, name: "Циклы", text: "mine" }] })`; ждать в `toolbar()` кнопку `/Циклы \(2\)/`; `create`-вызовы = `[["create", "Циклы (2)"]]`.
  - Запуск: `… -t "a taken project name gets a number"`
- **Готово, когда:** падает без `.fails`. Общая проверка зелёная.
- **Проверка:** общая.
- **Коммит:** `Test the name of a lesson project when it is taken`

### F8. Проект урока: создать, открыть, вернуть прежний ✅
- **Исполнитель:** sonnet
- **Зависит от:** F1–F7, B1, B2
- **Файлы:** `web/src/features/lessons/use-lesson-mode.ts`, `web/src/features/lessons/LessonPicker.tsx`, `web/src/features/lessons/LessonPanel.tsx`, `web/src/features/ide/Ide.tsx`, `web/tests/features/lessons/lesson-project.test.tsx`
- **Сделать:** в хук — `ide.projects` и `ide.projectsReady`.
  1. **Вход в урок** — когда урок сменился (или при первой загрузке, после `projectsReady`); не при каждой смене проекта: открытый учеником через «Мои проекты» проект не трогать.
     - Нет записи `loadFreeProject(language)` → сохранить `{ projectId: <открытый проект> }`, но `null`, если открытый проект — проект какого-то урока (`store.projectIds()`).
     - Открытый проект уже `progress.projectId` → ничего (перезагрузка: `project-session` сам открыл запомненный).
     - Есть `projectId` → `projects.open(id)`; ошибка с `status === 404` → создать заново (ниже); другая ошибка → `Banner status="error"` в панели `fillIn(text.lessonProjectFailed, { error })` (текст ошибки — `describeProjectError` из `components/project-errors.ts`).
     - Создать: имя `lessonProjectName(title[locale], (await projects.list()).map((p) => p.name))`, `projects.createFrom(name, lesson.starter)`, `projectId` нового проекта (`projects.state().project.id`) — в прогресс, `store.save`.
  2. **Защита работы:** в `LessonPicker` выбор урока (не «Свободного режима») при `projects.state().project === null && projects.hasUnsavedWork()` сначала спрашивает `window.confirm(text.confirmDiscard)` (как `mayDiscard` в `ProjectsDialog.tsx`); «Отмена» — ничего не меняется, адрес тоже.
  3. **Выход в свободный режим:** запись `loadFreeProject(language)` есть и `projectId` не `null` → `projects.open(projectId)` (ошибка → `projects.newProject()`); иначе `projects.newProject()`; затем `saveFreeProject(language, null)`. Именованный проект урока сохраняется сам (`flush` внутри `open`/`newProject`).
  4. Язык хранилища — `lessons[0]?.language` (все уроки страницы одного языка); уроков нет — проекта урока тоже нет.
  5. Снять `.fails` с F1–F7.
- **Готово, когда:** общая проверка зелёная; `lesson-project.test.tsx` — 7 прошли; все остальные тесты `tests/features/lessons/` и `Ide.test.tsx` прошли.
- **Проверка:** общая + `cd web && npm test -- tests/features/lessons --reporter=verbose`
- **Коммит:** `Give each lesson a project of its own`

---

## Исправления после аудита F

Отчёт — `docs/audits/lessons-F.md`. Решение оркестратора по находкам 1 и 2 (в F8 п. 2 их не было): **ученика спрашивают при любой смене урока, которая заменит программу без имени с несохранёнными правками**. Это выбор в диалоге, Back/Forward браузера, адрес с `?lesson=` и выход в «Свободный режим». Вопрос задаётся **один раз**, текст — `text.confirmDiscard`. Проверять одним `useBlocker`, как в `ProjectPanel.tsx`, а не отдельным `confirm` в `LessonPicker`. Находка 5 (гонка `open` против `createFrom`) не подтверждена: её разбирает Z1, здесь заданий нет.

Сценарии — в `describe("lesson project", …)` файла `web/tests/features/lessons/lesson-project.test.tsx`. Подготовка и хелперы — как у F1–F7.

### FF1. Сценарий: Back/Forward в урок спрашивают перед потерей работы ✅
- **Исполнитель:** haiku
- **Зависит от:** —
- **Файлы:** `web/tests/features/lessons/lesson-project.test.tsx`
- **Сделать:** находка 1. Тест `it.fails` **`"going to a lesson by the address asks before unsaved work is lost"`**.
  - Подготовка как в F6: `setupLessons()`, дождаться `/Без названия/` в `toolbar()`, `act(() => editor.type("my work"))`, `vi.spyOn(window, "confirm").mockReturnValue(false)` с `onTestFinished(() => confirm.mockRestore())`.
  - Действие: `await act(() => router.navigate("/ide?lesson=loops"))`.
  - Ожидания:
    - `confirm` вызван ровно один раз с «Эта программа не сохранена и пропадёт. Продолжить?»;
    - `editor.text` = `"my work"`;
    - вызовов `create` у `api.calls` нет;
    - `router.state.location.search` = `""`;
    - панели «Урок» (`complementary`) нет.
  - Без `.fails` тест должен падать на `confirm` (сейчас его не зовут).
- **Готово, когда:** тест `it.fails` зелёный; общая проверка зелёная (кроме чужих файлов в `format:check`).
- **Проверка:** общая.
- **Коммит:** `Test that going to a lesson by the address asks before work is lost`

### FF2. Сценарий: выход в свободный режим спрашивает перед потерей работы ✅
- **Исполнитель:** haiku
- **Зависит от:** FF1
- **Файлы:** `web/tests/features/lessons/lesson-project.test.tsx`
- **Сделать:** находка 2. Тест `it.fails` **`"leaving a lesson asks before an unsaved new project is lost"`**.
  - Подготовка: `setupLessons({ path: "/ide?lesson=loops" })`, дождаться `/Циклы/` в `toolbar()`. Затем меню проекта → «Новый проект» (посмотри, как это делают тесты `ProjectPanel` в `web/tests/components/`) и дождаться `/Без названия/`. Затем `act(() => editor.type("my new idea"))`. После этого `confirm` возвращает `false` (spy, как в FF1).
  - Действие: `openPicker()` → клик «Свободный режим».
  - Ожидания:
    - `confirm` вызван ровно один раз с тем же текстом;
    - `editor.text` = `"my new idea"`;
    - `router.state.location.search` = `"?lesson=loops"`.
  - Без `.fails` тест должен падать на `confirm`.
- **Готово, когда:** тест `it.fails` зелёный; общая проверка зелёная.
- **Проверка:** общая.
- **Коммит:** `Test that leaving a lesson asks before a new project is lost`

### FF3. Сценарий: выход из урока возвращает проект, открытый при входе ✅
- **Исполнитель:** haiku
- **Зависит от:** FF2
- **Файлы:** `web/tests/features/lessons/lesson-project.test.tsx`
- **Сделать:** находка 3. Тест `it.fails` **`"leaving a lesson brings back the project open when it was entered"`**.
  - Подготовка: проекты 101 «Дом» (текст `house`) и 102 «Замок» (текст `castle`). Открыт 102: через `remembered` в `setupLessons`, если он так умеет, иначе через «Мои проекты». В хранилище уроков уже лежит устаревшая запись о свободном проекте 101. Её ключ и форму посмотри в `web/src/core/lessons/progress.ts` (`saveFreeProject`) и положи через `savedStorage` / `localStorage` до `setupLessons`.
  - Действие:
    1. Дождаться `/Замок/` в `toolbar()`.
    2. Выбрать урок «Первые шаги» и дождаться его проекта.
    3. `openPicker()` → «Свободный режим».
  - Ожидания: в `toolbar()` кнопка `/Замок/`, `editor.text` = `"castle"`.
  - Без `.fails` тест падает на `/Замок/`: сейчас откроется «Дом».
- **Готово, когда:** тест `it.fails` зелёный; общая проверка зелёная.
- **Проверка:** общая.
- **Коммит:** `Test that leaving a lesson brings back the project open on entry`

### FF4. Сценарий: проект урока не открылся ✅
- **Исполнитель:** haiku
- **Зависит от:** FF3
- **Файлы:** `web/tests/features/lessons/lesson-project.test.tsx`
- **Сделать:** находка 4, покрытие. Тест **`"a lesson project that does not open shows why"`**, без `.fails`: логика уже есть, тест должен сразу проходить.
  - Подготовка: проект урока «Циклы» записан в прогрессе с id 101, проект 101 есть. `fakeApi.get` для 101 бросает ошибку со `status: 0`: посмотри, как фейк задаёт ошибки.
  - Действие: открыть `/ide?lesson=loops`.
  - Ожидание: в панели «Урок» виден баннер с текстом, начинающимся на «Проект урока не открылся». Точную строку `lessonProjectFailed` возьми из `ui-text`.
  - Если тест не проходит на текущем коде, остановись и сообщи.
- **Готово, когда:** тест зелёный; общая проверка зелёная.
- **Проверка:** общая.
- **Коммит:** `Test the message when a lesson project does not open`

### FF5. Один вопрос на любую смену урока; запись проекта при входе ✅
- **Исполнитель:** sonnet
- **Зависит от:** FF1–FF4
- **Файлы:** `web/src/features/lessons/use-lesson-mode.ts`, `web/src/features/lessons/LessonPicker.tsx`, `web/src/components/ProjectPanel.tsx` (если защиту удобнее расширить там), `web/src/features/ide/Ide.tsx` (если нужно), `web/tests/features/lessons/lesson-project.test.tsx`
- **Сделать:**
  1. Находки 1 и 2. Одна защита `useBlocker` на навигацию, где меняется параметр `lesson` в `search` и открытая программа без имени (`state().project === null`) с `hasUnsavedWork()`. При блокировке: `confirm(text.confirmDiscard)` → `proceed()` или `reset()`. Защиту можно расширить в `ProjectPanel` или сделать отдельно, но двух `useBlocker` на одну навигацию быть не должно. Отдельный `confirm` в `LessonPicker.choose` убрать, иначе ученика спросят дважды. F6 должен остаться зелёным: вопрос ровно один, урок не открыт.
  2. Находка 3. При входе в урок из свободного режима (предыдущее значение `entered` = `null`) запись о свободном проекте перезаписывается всегда. При переходе урок → урок и при первой загрузке прямо в урок (`undefined`) запись не трогается.
  3. Снять `.fails` с FF1–FF3.
- **Готово, когда:** общая проверка зелёная; `lesson-project.test.tsx` полностью проходит; тесты `web/tests/components/ProjectPanel*` и `web/tests/features/lessons`, `web/tests/features/ide` зелёные.
- **Проверка:** общая.
- **Коммит:** `Ask once before any lesson change loses work; remember the project open on entry`

---

## Группа G. Уроки-файлы: шаблон, пример, инструкция

### G1. Каталог уроков приложения, шаблон и тест на все уроки ✅
- **Исполнитель:** sonnet
- **Зависит от:** F8
- **Файлы:** `web/src/features/lessons/catalog.ts`, `web/src/lessons/_template/lesson.json`, `web/src/lessons/_template/intro.ru.md`, `web/src/lessons/_template/intro.pt-br.md`, `web/src/lessons/_template/tower.ru.md`, `web/src/lessons/_template/tower.pt-br.md`, `web/src/lessons/_template/starter.json`, `web/src/lessons/_template/images/tower.svg`, `web/tests/lessons/lessons.test.ts`, `web/vite.config.ts`, `web/.prettierignore`
- **Сделать:**
  1. `features/lessons/catalog.ts`: четыре `import.meta.glob` с `eager: true` (`lesson.json` и `starter.json` — `import: "default"`; `*.md` — `query: "?raw", import: "default"`; `images/*.{png,jpg,jpeg,gif,svg,webp}` — `query: "?url", import: "default"`), каждый — массивом шаблонов с `"!../../lessons/_template/**"`. `LESSONS = buildCatalog(...)`, `lessonsOf(language: LessonLanguage): readonly Lesson[]`. Ошибка формата бросается при загрузке модуля: страница редактора не откроется, тест G1 покажет причину.
  2. `vite.config.ts`: `build.assetsInlineLimit` — функция: файлы из `/src/lessons/` не встраиваются (`false`), остальное — как по умолчанию (`undefined`). Комментарий: картинка урока, встроенная как `data:` URL, — небезопасный адрес для `Markdown`, и он покажет текст вместо картинки.
  3. Шаблон `_template/` (язык `blocks`, `id` `"template"`, `order: 1`): шаг `intro` (theory) с картинкой `![Башня](images/tower.svg)` и примерами Markdown (заголовок `##`, список, **жирный**); шаг `tower` (task, `run-ok`) с текстом и двумя `:::hint`; `starter.json` — `{"format": "mcconstructor", "version": 1, "workspace": {"blocks": {"languageVersion": 0, "blocks": [{"type": "mc_when_run", "x": 40, "y": 40}]}}}`; `images/tower.svg` — простая башня из прямоугольников (свой SVG, без скриптов и внешних ссылок). Тексты на ru и pt-br — короткие, по-настоящему переведённые; в `.md` шаблона — подсказки автору прямо в тексте («замени этот текст…»).
  4. `.prettierignore`: строка `src/lessons/**/*.md` — Максим пишет тексты руками, prettier не должен их переписывать. JSON уроков prettier проверяет как обычно.
  5. `web/tests/lessons/lessons.test.ts` (`// @vitest-environment node`; свои `import.meta.glob` на `../../src/lessons/**`, **с** `_template`):
     - «every lesson folder reads without errors» — `buildCatalog` на всех папках; у файлов `_template` в ключах путь заменён на `template` (id шаблона), чтобы проверялся и он;
     - «the app lists every lesson but the template» — `LESSONS.map((l) => l.id)` равно отсортированному списку папок без `_template`;
     - «every blocks starter opens in McConstructor» — для каждого урока `blocks` со `starter`: `readProject(starter)` (`core/constructor/project.ts`) и `openWorkspace(project.workspace)` из `web/tests/core/constructor/harness.ts` (он сам падает на предупреждениях Blockly), затем `dispose()`.
- **Готово, когда:** общая проверка зелёная; `npm test -- tests/lessons --reporter=verbose` — 3 прошли; если временно испортить `_template/intro.pt-br.md` (удалить), первый тест падает с понятным сообщением (проверить и вернуть, в отчёт — текст ошибки).
- **Проверка:** общая + команда выше.
- **Коммит:** `Add the lesson template, the app's lesson catalog and a test of every lesson`

### G2. Сценарий: урок открывается рядом с блоками ✅
- **Исполнитель:** sonnet
- **Зависит от:** G1
- **Файлы:** `web/tests/features/blocks/BlocksPage.test.tsx`
- **Сделать:** в `SetupOptions` — `path?: string` (по умолчанию `"/blocks"`, передаётся в `renderRoutes`). Тест `it.fails("a lesson in the address opens next to the blocks", …)`: `setup({ path: "/blocks?lesson=first-blocks" })`, `await screen.findByRole("complementary", { name: "Урок" })` (с таймаутом файла), в ней заголовок `"Первые блоки"`; кнопка проекта в тулбаре — `/Первые блоки/`; в рабочей области есть блок `mc_when_run` (`Blockly.common.getMainWorkspace().getAllBlocks(false)`). Убедиться, что без `.fails` тест падает на панели.
- **Готово, когда:** общая проверка зелёная.
- **Проверка:** общая.
- **Коммит:** `Test that a lesson opens next to the blocks`

### G3. Урок-пример `first-blocks` и уроки на `/blocks` ✅
- **Исполнитель:** sonnet
- **Зависит от:** G2
- **Файлы:** `web/src/features/blocks/BlocksPage.tsx`, `web/src/lessons/first-blocks/lesson.json`, `web/src/lessons/first-blocks/*.md` (по файлу на шаг и язык), `web/src/lessons/first-blocks/starter.json`, `web/src/lessons/first-blocks/images/*.svg`, `web/tests/features/blocks/BlocksPage.test.tsx`
- **Сделать:**
  1. `BlocksPage` передаёт в `Ide` `lessons={lessonsOf("blocks")}`.
  2. Урок `first-blocks` (`order: 1`, «Первые блоки» / «Primeiros blocos») для брата Максима, 3–4 шага: теория «что такое блок и «Старт»» с картинкой; задание `run-ok` «Напиши в чат «Привет!»» (блоки «когда нажали «Старт»» и «написать в чат» — названия блоков брать из `web/src/core/constructor/blocks/events/when-run.ts` и `other/message.ts`, на обоих языках); задание `run-ok` «Поставь блок» (блок «поставить» — `world/place.ts`); по 1–2 подсказки на задание. `starter.json` — только «когда нажали «Старт»» (как у шаблона). Картинки — свои SVG. Тексты коротко, на «ты», для ребёнка; pt-br — настоящий перевод.
  3. Снять `.fails` с теста G2.
- **Готово, когда:** общая проверка зелёная (тест на все уроки проверяет новый урок); `npm test -- tests/features/blocks/BlocksPage.test.tsx` — все прошли; после `npm run build` картинки урока лежат файлами в `dist/assets/` (не `data:`): `ls web/dist/assets/*.svg` их показывает.
- **Проверка:** общая + две команды выше.
- **Коммит:** `Add the first blocks lesson and open lessons on the blocks page`

### G4. Инструкция `docs/writing-lessons.md` ✅
- **Исполнитель:** sonnet
- **Зависит от:** G3
- **Файлы:** `docs/writing-lessons.md`
- **Сделать:** инструкция для Максима на русском, коротко и по шагам, на примерах из `_template/` и `first-blocks/` (не выдумывать того, чего нет в коде):
  1. Новый урок: скопировать `web/src/lessons/_template/` в `web/src/lessons/<id>/`, поменять `id` и `order` в `lesson.json` (правила id; порядок уроков в списке — по `order`).
  - Картинки — только `![alt](images/<файл>)`, без `\` в пути (путь ищется как написан; находка 1 `docs/audits/lessons-AB-fix3.md`).
  2. `lesson.json` по полям: `format`, `version`, `id`, `order`, `language`, `title`, `summary` (до 56 символов у `title`), `steps` (`id`, `kind`, `title`, `check`). Проверки: `run-ok`, `none`; что видит ученик.
  3. Тексты: `<step>.<язык>.md` на каждый шаг и язык; что умеет Markdown (заголовки, списки, жирный, ссылки); сырой HTML показывается как текст.
  4. Подсказки `:::hint … :::` — только в заданиях, одинаковое число в обоих языках.
  5. Картинки: `images/`, `![подпись](images/файл.svg)`, форматы.
  6. Стартовая программа `starter.json` (необязательна): собрать в `/next/blocks`, сохранить проект, в Swagger `GET /api/projects/{id}` скопировать поле `data` целиком.
  7. Проект урока, прогресс в браузере ученика (сбросить — очистить данные сайта), что будет потом (сервер, проверка в мире).
  8. Посмотреть локально: `cd web && npm run dev`, `http://localhost:5173/next/blocks?lesson=<id>`; проверить: `npm test -- tests/lessons` — и как читать ошибку теста.
  Ссылка на инструкцию — в начале `_template/intro.ru.md` не нужна; в `docs/PLAN_lessons.md` строку не менять (это сделает Z3).
- **Готово, когда:** файл есть, каждая команда и путь в нём существуют.
- **Проверка:** `cd web && npm test -- tests/lessons` (уроки не менялись); ссылки и пути сверены вручную.
- **Коммит:** `Write the guide to writing lessons`

---

## Исправления после итогового аудита

Отчёт — `docs/audits/lessons-final.md`.
- Чанк Markdown (находка 4) оркестратор поправил сам, коммит `14075d6`.
- Отложены:
  - находка 2 — двойной вопрос на неизвестном id урока; ждёт ссылок на уроки;
  - находка 6 — ошибка `TaskCheck.check` становится «Пока не получилось»; ждёт второй проверки;
  - находка 7 — панели урока нет на `/next/ide`; это фаза 5.

### ZF1. Сценарий: «Мои проекты» во время создания проекта урока ✅
- **Исполнитель:** haiku
- **Зависит от:** —
- **Файлы:** `web/tests/core/shared/project-session.test.ts`
- **Сделать:** находка 1. Тест `test.fails` **`"opening a project while a lesson project is being made keeps them apart"`**. Сценарий и порядок ответов фейка — из отчёта `docs/audits/lessons-final.md`, раздел «Решения по отложенным», п. 1.
  - Подготовка: `createFrom("Lesson", data)` ждёт `create`, держи его вручную: ворота, как в тесте «two createFrom calls in a row», и хелпер `pausedCreateFrom`. Пока он ждёт, вызвать `open(7)`, где проект 7 «Mine». `get` отвечает раньше, чем отпускают `create`.
  - Ожидание после обоих: открытый проект и текст редактора согласованы — либо проект 7 и «Mine», либо проект урока и его стартовая программа. После правки редактора автосохранение пишет в тот же проект, что открыт: `update` с id открытого проекта.
  - Без `.fails` тест должен падать на несогласованности.
- **Готово, когда:** `test.fails` зелёный; `tests/core/shared` зелёные.
- **Коммит:** `Test opening a project while a lesson project is being made`

### ZF2. Сценарий: ошибка проекта урока переводится и не повторяется ✅
- **Исполнитель:** haiku
- **Зависит от:** —
- **Файлы:** `web/tests/features/lessons/lesson-project.test.tsx`
- **Сделать:** находка 3. Тест `it.fails` **`"the lesson project error follows the language and says it once"`**.
  - Подготовка как у теста «a lesson project that does not open shows why»: ошибка `get` со `status: 0` и сообщением `offline`.
  - Ожидания:
    1. Текст баннера содержит «Проект урока не открылся» ровно один раз. Строки «Проект не открылся» в нём нет, если это другая фраза из `ui-text`; сверь тексты в `web/src/core/shared/ui-text.ts`.
    2. Переключи язык на pt-br, как это делают тесты `LocaleSwitcher`. Баннер — на pt-br: текст `lessonProjectFailed` pt-br.
  - Без `.fails` тест должен падать на одном из двух ожиданий.
- **Готово, когда:** `it.fails` зелёный.
- **Коммит:** `Test that the lesson project error follows the language`

### ZF3. Сценарий: сделанное задание не снимается ✅
- **Исполнитель:** haiku
- **Зависит от:** —
- **Файлы:** `web/tests/features/lessons/lesson-tasks.test.tsx`
- **Сделать:** находка 5, покрытие. Обычный `it` **`"a done task stays done after a failed run"`**.
  - Подготовка как в D-сценариях: задание засчитано («Сделано»).
  - Действие: программа с ошибкой (`runProgram` с ошибкой — как в сценарии «Пока не получилось»).
  - Ожидание: «Сделано» осталось.
  - Тест должен проходить сразу. Проверь, что он ловит: временно смени ожидание, потом верни.
- **Готово, когда:** тест зелёный.
- **Коммит:** `Test that a done task stays done`

### ZF4. Одна очередь в сессии проекта; ошибка проекта урока собирается при отрисовке ✅
- **Итог:** код попал в общий коммит пользователя `99a8492` (а не в свой); проверено на чистой копии `b234608`: typecheck, lint, 1254 теста, сборка — зелёные.
- **Исполнитель:** sonnet
- **Зависит от:** ZF1, ZF2
- **Файлы:** `web/src/core/shared/project-session.ts`, `web/src/features/lessons/use-lesson-mode.ts`, тесты ZF1/ZF2 (снять `.fails`)
- **Сделать:**
  1. `open`, `newProject`, `saveAs` и `createFrom` идут через одну очередь: следующий ждёт предыдущего. Сохраняется всё, что уже закреплено тестами `project-session.test.ts`: `idle`/`idleSaves`, `saveOpen`, `sentJson`, правки во время создания.
  2. `use-lesson-mode.ts` хранит в `projectError` саму ошибку, а не строку. Текст собирается при отрисовке через текущий `text`, причину дописывает один раз.
- **Готово, когда:** общая проверка зелёная; ZF1 и ZF2 проходят; `tests/core/shared`, `tests/features/lessons`, `tests/features/ide`, `tests/components` зелёные.
- **Коммит:** `Queue project session changes; build the lesson project error on render`

---

## Группа Z. Закрытие (оркестратор)

После каждой группы A–G — аудит группы (`auditor`), по `docs/orchestration.md`.

### Z1. Итоговый аудит
- **Исполнитель:** opus (`auditor`, `final`)
- Подсказка аудитору: сценарии проверяют то, что видит ученик (а не внутренности); ядро `core/lessons` без React и Vite; ошибки урока не глотаются.

### Z2. Ручная проверка в браузере
- **Исполнитель:** opus
- **Зависит от:** Z1
- На Docker-стеке беты с `mc` (как D1 фазы 6: отдельный тестовый пользователь, чужие данные не трогать), `/next/blocks`:
  1. «Урок» → диалог, «Первые блоки» → панель справа, адрес `?lesson=first-blocks`, создан проект «Первые блоки» со стартовой программой.
  2. Теория с картинкой; «← Назад»; подсказки по одной; язык pt-br без перезагрузки.
  3. Задание «Привет!»: программа с ошибкой → «Пока не получилось»; верная → «Сделано», шкала растёт; «Стоп» не засчитывает.
  4. Свернуть/развернуть: как выглядит полоса 56 px (решение по названию урока в полосе — Максиму).
  5. Перезагрузка с `?lesson` — тот же урок, проект и прогресс; выход в свободный режим возвращает прежний проект; другой пользователь видит свой прогресс.
  6. Сборка: размеры чанков, картинка урока — файл, не `data:`.
- Найденное — задания группы «Исправления» или строки в `docs/bugs-found.md`.

### Z3. Документы
- **Исполнитель:** opus
- `docs/PLAN_lessons.md` — статусы; `docs/PLAN.md` — строка 518 (`⬜ План — docs/PLAN_lessons.md …`) → итог; `CLAUDE.md` — структура `web/` (`src/core/lessons`, `src/features/lessons`, `src/lessons/` с `_template`), `docs/writing-lessons.md` в списке `docs/`; готовые файлы → `docs/plans/done/`.
