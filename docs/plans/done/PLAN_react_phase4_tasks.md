# Фаза 4 по заданиям: каркас интерфейса

Общий план — `docs/PLAN_react_migration.md`, фаза 4. Одно задание = один коммит. Задания одной группы идут по порядку номеров, если в «Зависит от» не сказано иначе. План составлен на коммите `a11da3a`: в `web/` уже стоит Astryx 0.7.21 с темой `neutral`, а `main.tsx` оборачивает приложение в `<Theme>`.

**Что получится.** На `/next/` будут работать:
- главная (`/`);
- вход и регистрация с кодом приглашения (`/login`, `/login#register`), на русском и португальском;
- каркас редакторских страниц `EditorShell`: верхняя панель (Atlantic School, проект, «Старт»/«Стоп», точка Python, аккаунт с языком), консоль, проекты.

Язык меняется **без перезагрузки страницы**. Интерфейс собран на **Astryx** с темой школы на основе `neutral` и шрифтом Inter с кириллицей. Сами редакторы (Monaco, Blockly) придут в фазах 5–6, до тех пор в SPA нет маршрутов `/ide` и `/blocks`. `EditorShell` проверяют тесты RTL и временная страница при ручной проверке (F1).

## Решения Максима (2026-12-09)

| Вопрос | Решение |
|---|---|
| Вид | Astryx по правилам блока Astryx в `CLAUDE.md`. `school.css`, `ide.css` и прочие старые CSS **не переносятся**. `docs/design.md` обновляется в F2: React-фронт использует Astryx |
| Шрифт | Inter с кириллицей, из npm (`@fontsource-variable/inter`), отдаёт наша сборка, а не CDN (COEP). Тема `school` = `defineTheme({ extends: neutralTheme })` с Inter в `body` и `heading` |
| Смена языка | Без перезагрузки: тексты переключаются сразу, работа остаётся. Blockly берёт свои тексты один раз, поэтому конструктор в фазе 6 должен пересоздавать или перерисовывать рабочую область. Это требование записано в фазе 6 `PLAN_react_migration.md`, в фазе 4 его не решаем |
| Карточки главной | Ведут на старые `/blocks` и `/ide`, пока их не перенесут. Название школы в панели ведёт на `/next/` |
| Страница входа | Русский и португальский, с выбором языка, вид — Astryx |
| Язык в меню аккаунта | На всех редакторских страницах (и в Python IDE) |
| Неизвестный путь | `StatusPage`, как сейчас |
| TanStack Query | С фазы 5 |
| Найденные риски | Стали заданиями: автосохранение (A5), отписка `onChange` (A6), понятная ошибка вместо пустой страницы при сбое `/api/auth/refresh` (B3) |

## Правила (читать перед каждым заданием)

1. **Поведение — 1-в-1 со старыми страницами, вид — новый.** Образцы поведения:
   - страницы `static/home.html`, `static/login.html`, `static/ide.html`, `static/blocks.html`;
   - скрипты `static/js/app-shell.js`, `login.js`, `home.js`, `console.js`, `shared/locale-switcher.js`, `shared/menu.js`, `shared/project-panel.js`.

   Логика, порядок действий и тексты те же. Исключения — только из таблицы решений выше и из заданий. Разметка, `id`, классы и CSS старых страниц **не** переносятся.
2. **Astryx** (блок в `CLAUDE.md`; CLI — `cd web && npx astryx <команда>`, это версия проекта 0.7.21):
   - перед использованием компонента прочитать `npx astryx component <Name>`. Тексты кнопок, бейджей и вкладок — в `label`, булевы пропсы — `is…` и `has…`, поля ввода — `value` и `onChange`;
   - страницу начинать с шаблона, указанного в задании: `npx astryx template <имя>` печатает его, а `npx astryx template <имя> <путь> --type page` создаёт файл. Рамку, `gap` и `padding` шаблона сохранить, содержимое заменить;
   - никаких `<div>` и `<span>` (раскладка — `VStack`, `HStack`, `Layout`, `Center`, `Card`…); никаких своих `.css`, hex и px. В `style` — только токены (`var(--color-*)`, `var(--spacing-*)`) и размеры из шаблона. StyleX и Tailwind не использовать (компилятора нет);
   - шрифты, цвета и плотность меняются только в теме (`web/src/themes/school/`), не на странице;
   - `<form>`, `<main>`, `<p>` и прочая семантика без раскладки допустимы, если у Astryx нет компонента.
3. **Что можно трогать.** Только `web/` и файлы из поля «Файлы» задания. `static/`, `tests/js/`, `app/`, `pylib/` и корневой `package.json` не трогать. `web/src/core/**` меняется только в заданиях, где это сказано (A1, A2, A5, A6, A7).
4. **Нашёл другой баг** в старом поведении — перенеси как есть и допиши строку в `docs/bugs-found.md` (формат таблицы там). Этот файл тогда тоже входит в коммит.
5. **Не получается** (компонента Astryx нет, поведение не выражается без смены логики, код не похож на описание) — остановись, ничего не коммить, опиши в отчёте. Нужна новая возможность Astryx — можно `npx astryx gap-report`, но только с согласия оркестратора.
6. **Инварианты `CLAUDE.md`.**
   - Вывод ученика и имена проектов — только текстом, без `dangerouslySetInnerHTML`.
   - Токены не хранятся: сессия берётся через `/api/auth/refresh`.
   - Главный поток не блокируется.
   - Тексты интерфейса — в `web/src/core/shared/ui-text.ts` на обоих языках, в компонентах литералов нет. Исключения — «Atlantic School», «McConstructor», «Python IDE» и пример кода на главной.
7. **Зависимости** — только те, что ставят A3 (`@fontsource-variable/inter`, `@heroicons/react`). Иконки — из `@heroicons/react/24/outline` через `<Icon icon={…} />` Astryx или встроенные имена (`npx astryx docs icons`).
8. **Подмены для тестов** — через необязательные пропсы со значением по умолчанию из настоящего модуля, как `isolated` у `StatusPage`. `vi.mock` модулей ядра не использовать.
9. **Тесты** лежат в `web/tests/` по тому же пути, что код в `web/src/`. Инструменты: `render`, `screen`, `within`, `fireEvent`, `act`, `waitFor` из `@testing-library/react`, `vi` и `expect` из `vitest`. Как Astryx ведёт себя в jsdom (проверено пробным тестом на `a11da3a`):
   - `Button` и `IconButton` выключаются через `aria-disabled="true"`, а не атрибут `disabled`, поэтому в проверках — `toHaveAttribute("aria-disabled", "true")`;
   - `Selector` — кнопка с ролью `combobox`. Клик по ней, затем клик по `getByRole("option", { name })`. Имя искать регуляркой: `{ name: /Язык/ }`;
   - `DropdownMenu` — клик по кнопке, затем `getByRole("menuitem", { name })`;
   - `Dialog` вызывает `dialog.showModal()`, а его нет в jsdom: подмену добавляет A4.

   Тексты в проверках — точные строки из `ui-text.ts`.
10. **Проверка перед коммитом** (всё зелёное, иначе не коммитить):
    ```sh
    cd web && npm run typecheck && npm run lint && npm run format:check && npm test && npm run build
    ```
    Если упал `format:check`, запустить `npm run format` и проверить снова.
11. **Коммит.** `git add` только путей задания (никогда `-A` или `.`), затем `git commit -m "..." -- <пути>`. Сообщение на английском, в конце пустая строка и `Co-Authored-By:` модели исполнителя (`docs/orchestration.md`).
12. **Отчёт:** что сделано, sha, записи в `bugs-found.md`, вопросы.

## Что откуда

| Старое | Новое (`web/src/`) | Задание |
|---|---|---|
| шрифты и токены `school.css` | тема `themes/school/` (Inter) | A3 |
| `readLocale`, `applyPageTexts`, перезагрузка при смене языка | `shared/i18n.tsx`: `LocaleProvider` (живая смена), `useLocale`, `useText`, Astryx `InternationalizationProvider` | B1 |
| `shared/locale-switcher.js` | `components/LocaleSwitcher.tsx` (`Selector`) | B2 |
| `requireSession`, `signOut` | `features/auth/session.tsx` | B3 |
| `login.html`, `login.js` | `features/auth/LoginPage.tsx` (шаблон `login-card`) | B4 |
| `home.html`, `home.js` | `features/home/HomePage.tsx` (шаблон `centered-hero`, `ClickableCard`) | C1 |
| `console.js` | `components/console-log.ts`, `components/Console.tsx` | D1 |
| меню аккаунта (`ide.html`, `menu.js`) | `components/AccountMenu.tsx` (`DropdownMenu`) | D2 |
| `#run`/`#stop`, `#python-status` | `components/RunButton.tsx` (одна `Button`), `components/PythonStatus.tsx` (`StatusDot`) | D3 |
| логика `startPage` | `features/shell/run-session.ts` (без React) | D4 |
| `project-panel.js`: диалог | `components/ProjectsDialog.tsx` (`Dialog`, `List`) | D5 |
| `project-panel.js`: меню проекта, статус, Ctrl+S | `components/ProjectPanel.tsx` (`DropdownMenu`) | D6 |
| `app-shell.js`, разметка панели | `features/shell/EditorShell.tsx` (рамка из шаблона `ide`, `TopNav`) | D7 |

**Не в фазе 4:** вкладки файлов, `editor.js`, панель «Документация» — фаза 5; Blockly, маркер ошибок — фаза 6.

---

## Группа A. Основа

A1, A2, A3, A4 и A7 не зависят друг от друга, и их файлы не пересекаются. A5 и A6 меняют один файл, поэтому идут по очереди: A6 после A5.

### A1. Догнать `core/shared/ui-text` до `static/js/shared/ui-text.js` ✅
- **Исполнитель:** sonnet
- **Зависит от:** —
- **Файлы:** `web/src/core/shared/ui-text.ts`
- **Сделать:** в старом файле после переноса появились ключи `docs`, `untitled`, `changed`, `notSaved`, `account`, `docsTitle`, `docsLoading`, `docsFailed` (коммиты `6914b86`, `0e304a8`). Добавить их в `RU` и `"pt-br"`: тексты символ в символ, место то же (между `close` и `confirmDelete`). Остальное не трогать.
- **Готово, когда:** ключи и значения `UI_TEXT.ru` и `UI_TEXT["pt-br"]` совпадают с объектами в `static/js/shared/ui-text.js`. Сверить скриптом в `node`: импортировать оба файла и сравнить `JSON.stringify` с отсортированными ключами. `tests/core/shared/ui-text.test.ts` и общая проверка зелёные.
- **Проверка:** общая (правило 10).
- **Коммит:** `Sync web/src/core/shared/ui-text with the toolbar and documentation texts`

### A2. `runner.dispose()` ✅
- **Исполнитель:** sonnet
- **Зависит от:** —
- **Файлы:** `web/src/core/runner.ts`, `web/tests/core/runner.test.ts` (новый)
- **Сделать:** в SPA страница редактора размонтируется без перезагрузки, а `StrictMode` запускает эффект дважды. Без `dispose` остаются лишние воркеры Pyodide.
  1. После `isRunning` добавить `/** Ends the worker and forgets the page's callbacks; start() may be called again after it. */ export function dispose(): void`. Тело: `worker?.terminate()`, затем `worker = null`, `callbacks = {}`, `interruptBytes = null`, `interruptWord = null`, `ready = false`, `running = false`. В шапку файла дописать строку `//   dispose()   -> worker.terminate(); ...`. Остальное не менять.
  2. `runner.test.ts` (jsdom).
     - Подмены: `vi.stubGlobal("crossOriginIsolated", true)` и `vi.stubGlobal("Worker", FakeWorker)`. `FakeWorker` — класс в тесте: конструктор кладёт экземпляр в массив `workers`; есть `posted: unknown[]`, `postMessage(m)`, `terminate = vi.fn()`, `onmessage: ((event: { data: unknown }) => void) | null`, `onerror`. В `afterEach` — `vi.unstubAllGlobals()` и `dispose()`.
     - `"dispose ends the worker and a new start makes a new one"`: `start({})` → в `workers` 1 экземпляр. `dispose()` → `workers[0].terminate` вызван 1 раз, `isRunning() === false`. Снова `start({})` → 2 экземпляра.
     - `"after dispose run is refused until the new worker is ready"`: `start({})`, `workers[0].onmessage!({ data: { type: FromWorker.READY } })`, `dispose()`, `start({})` → `run({ "main.py": "" }) === false`.
     - `"callbacks of the old page are not called after dispose"`: `start({ onReady })`, запомнить `old = workers[0]`, `dispose()`, `start({})`, `old.onmessage!({ data: { type: FromWorker.READY } })` → `onReady` не вызван.
- **Готово, когда:** 3 теста прошли, общая проверка зелёная.
- **Проверка:** общая + `cd web && npm test -- tests/core/runner.test.ts --reporter=verbose`
- **Коммит:** `Let the runner end its worker so a page can start it again`

### A3. Тема `school`: Inter с кириллицей; иконки ✅
- **Исполнитель:** sonnet
- **Зависит от:** —
- **Файлы:** `web/package.json`, `web/package-lock.json`, `web/src/themes/school/schoolTheme.ts` и `schoolTheme.doc.mjs` (новые: так CLI 0.7.21 находит локальную тему, `astryx docs author-a-theme creating-a-custom-theme`) и файлы, которые рядом пишет `npx astryx theme build` (`school.css`, `school.js`, `school.d.ts` и т. п.; список — в отчёт), `web/src/astryx-themes.ts` (пишет `npx astryx theme add`), `web/src/main.tsx`, `web/.prettierignore` (если сборка темы не проходит Prettier), `web/eslint.config.js` (сгенерированные файлы темы — в `ignores`; уточнено после блокера A3), `web/tests/themes/school.test.ts` (новый)
- **Сделать:** в теме `neutral` шрифт Figtree, а в его сборке есть только `latin` и `latin-ext`: русский текст рисуется системным шрифтом.
  1. `cd web && npm install @fontsource-variable/inter@^5 @heroicons/react@^2.2.0`. Heroicons нужны шаблонам Astryx и кнопкам с иконками.
  2. Прочитать `npx astryx docs author-a-theme` (раздел «Extending a Theme») и `npx astryx docs typography/font-setup`.
  3. `src/themes/school/schoolTheme.ts` (экспорт `schoolTheme`):
     ```ts
     // The school's theme: neutral with Inter, which has Cyrillic for the Russian interface
     // (Figtree of the neutral theme has Latin only). The font files come from
     // @fontsource-variable/inter, imported in main.tsx and served by our build (COEP: no CDN).
     import { defineTheme } from "@astryxdesign/core/theme";
     import { neutralTheme } from "@astryxdesign/theme-neutral";

     export const schoolTheme = defineTheme({
       name: "school",
       extends: neutralTheme,
       typography: {
         body: { family: "Inter Variable", fallbacks: "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Roboto, Helvetica, Arial, sans-serif" },
         heading: { family: "Inter Variable", fallbacks: "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Roboto, Helvetica, Arial, sans-serif" },
       },
     });
     ```
     Если `defineTheme` требует экспорт по умолчанию или другое имя, сделать как велит `docs author-a-theme`. Остальное (палитра, отступы, `weights` заголовков) наследуется.
  4. `npx astryx theme build src/themes/school/schoolTheme.ts`, затем `npx astryx theme add school` и `npx astryx theme use school`, если `add` не сделал тему темой по умолчанию. `src/astryx-themes.ts` генерируется, руками его не править. Если CLI не находит локальную тему или пишет не туда, остановиться и показать вывод (правило 5). `npx astryx doctor` — без ошибок по теме.
  5. `main.tsx`: `import "@fontsource-variable/inter";` перед CSS Astryx. Обёртку `<Theme theme={themes[defaultThemeSlug]}>` не трогать.
  6. `tests/themes/school.test.ts`:
     - `"the app's default theme is the school's"`: `defaultThemeSlug === "school"`, `"neutral"` больше не по умолчанию;
     - `"the school's theme sets Inter for body and heading"`: прочитать собранный CSS темы (путь из шага 4) через `node:fs` (`// @vitest-environment node`), в нём есть `Inter Variable` в `--font-family-body` и `--font-family-heading`.
- **Готово, когда:**
  - тесты прошли, общая проверка зелёная;
  - в `web/dist/assets/` есть файл шрифта `inter-cyrillic-*.woff2` (подмножество кириллицы попало в сборку);
  - `npx astryx theme build src/themes/school/schoolTheme.ts --check` отвечает, что всё актуально.
- **Проверка:** общая + `cd web && npm test -- tests/themes/school.test.ts --reporter=verbose` + `ls web/dist/assets | grep -i "inter-cyrillic"` + команда `--check` выше.
- **Коммит:** `Add the school theme: neutral with Inter for Cyrillic, and heroicons`

### A4. Тестовая обвязка: `dialog` в jsdom, ESLint для `.tsx` ✅
- **Исполнитель:** sonnet
- **Зависит от:** —
- **Файлы:** `web/tests/setup.ts`, `web/eslint.config.js`, `web/tests/setup.test.ts` (новый)
- **Сделать:**
  1. В jsdom 30 нет `HTMLDialogElement.prototype.showModal`, `show` и `close`, а Astryx `Dialog` их вызывает: пробный тест на `a11da3a` упал с `dialog.showModal is not a function`. В `tests/setup.ts` после jest-dom добавить подмены, только если методов нет. `showModal()` и `show()` ставят атрибут `open`. `close(returnValue?)` снимает его и шлёт `close` (`this.dispatchEvent(new Event("close"))`). Комментарий: зачем это, а в браузере работает настоящий API.
  2. `eslint.config.js`: блок тестов `files: ["tests/**/*.ts"]` → `["tests/**/*.{ts,tsx}"]`.
  3. `setup.test.ts`, `"a dialog opens modal and closes with a close event"`:
     - создать `dialog` и добавить его в `body`;
     - `showModal()` → `open === true`;
     - `onclose = vi.fn()`, `close()` → `open === false`, `onclose` вызван 1 раз.
- **Готово, когда:** тест прошёл, общая проверка зелёная.
- **Проверка:** общая + `cd web && npm test -- tests/setup.test.ts --reporter=verbose`
- **Коммит:** `Stand in for dialog in jsdom and lint .tsx tests like .ts`

### A5. Починить автосохранение: `Illegal invocation` в таймере `project-session` ✅
- **Исполнитель:** sonnet
- **Зависит от:** —
- **Файлы:** `web/src/core/shared/project-session.ts`, `web/tests/core/shared/project-session.test.ts`, `docs/bugs-found.md`
- **Сделать:** таймер по умолчанию `{ set: setTimeout, clear: clearTimeout }` вызывается как `timer.set(...)` с `this = timer`, и браузер бросает `TypeError: Illegal invocation`. Строка об этом уже есть в `bugs-found.md`.
  1. Значение по умолчанию заменить на `{ set: (listener, delay) => setTimeout(listener, delay), clear: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>) }`. Над ним — комментарий: браузерный `setTimeout` нельзя вызывать как метод чужого объекта.
  2. Тест в конец `project-session.test.ts`: `"the default timer saves by itself, called the way a browser allows"`.
     - Подготовка: `const real = setTimeout;` и `vi.stubGlobal("setTimeout", function (this: unknown, fn: () => void, ms?: number) { if (this !== undefined && this !== globalThis) throw new TypeError("Illegal invocation"); return real(fn, ms); })`. В `onTestFinished` — `vi.unstubAllGlobals()`.
     - Сессия через `createProjectSession` **без** `timer`, с `autosaveDelay: 10`, `fakeApi()`, `fakeEditor()`, `memoryStorage()` из этого же файла.
     - Действие: `await session.saveAs("Дом")`, `editor.type("new")`, ждать `await new Promise((r) => real(r, 50))`.
     - Ожидание: в `api.calls` есть `["update", 1, …]`, а `session.state().status === "saved"`.
     - Проверить, что на старом коде тест падает.
  3. `docs/bugs-found.md`: в строке про `project-session` в конец колонки «Что не так» дописать: `**В web/ исправлено (A5 в docs/PLAN_react_phase4_tasks.md). Старый static/js — до фазы 7.**`
- **Готово, когда:** новый тест прошёл (а на старом коде падал), число тестов файла +1, общая проверка зелёная. `static/js/shared/project-session.js` не тронут.
- **Проверка:** общая + `cd web && npm test -- tests/core/shared/project-session.test.ts --reporter=verbose`
- **Коммит:** `Call setTimeout as a function in the project session's default timer`

### A6. `ProjectAdapter.onChange` возвращает отписку, у сессии есть `dispose()` ✅
- **Исполнитель:** sonnet
- **Зависит от:** A5 (тот же файл)
- **Файлы:** `web/src/core/shared/project-session.ts`, `web/tests/core/shared/project-session.test.ts`
- **Сделать:** в `StrictMode` эффект страницы запускается дважды, и слушатель `onChange` первой сессии остаётся: он продолжает звать `report` и автосохранение.
  1. `ProjectAdapter.onChange: (listener: () => void) => () => void`. JSDoc: `Calls the listener when the student changes the work; returns what stops it.`
  2. В `start()` запомнить отписку. Новый метод сессии `dispose()`: отписаться, `cancelAutosave()`, больше не звать `onState`. JSDoc: `The page is gone: stop listening to the editor and saving by itself.`
  3. В тесте `fakeEditor().adapter.onChange` возвращает функцию, которая убирает слушателя из массива.
  4. Тест `"after dispose the editor's changes are not heard"`: `setup()` (с `timer`, `states`), `await session.start()`, `await session.saveAs("Дом")`, запомнить `states.length`, `session.dispose()`, `editor.type("x")` → `states.length` тот же, `timer.pending.size === 0`.
- **Готово, когда:** тест прошёл, остальные тесты файла без изменений проверок, общая проверка зелёная.
- **Проверка:** общая + `cd web && npm test -- tests/core/shared/project-session.test.ts --reporter=verbose`
- **Коммит:** `Let a project session stop listening to its editor`

### A7. Вход на двух языках: тексты и `core/auth.ts` ✅
- **Исполнитель:** sonnet
- **Зависит от:** A1 (тот же `ui-text.ts`)
- **Файлы:** `web/src/core/shared/ui-text.ts`, `web/src/core/auth.ts`, `web/tests/core/auth.test.ts` (новый)
- **Сделать:**
  1. **Ключи в `ui-text.ts`** — в конец `RU` и `"pt-br"` в этом порядке. Русские тексты — из `static/login.html`, `static/js/login.js`, `web/src/core/auth.ts`, символ в символ. Португальские — ниже, их вычитает Максим (F2).

     | Ключ | ru | pt-br |
     |---|---|---|
     | `loginTitle` | Вход | Entrar |
     | `registerTitle` | Регистрация | Cadastro |
     | `loginPageTitle` | Вход — Atlantic School | Entrar — Atlantic School |
     | `registerPageTitle` | Регистрация — Atlantic School | Cadastro — Atlantic School |
     | `username` | Логин | Usuário |
     | `usernameHint` | 3–32 символа: латинские буквы, цифры, _ . - | 3–32 caracteres: letras latinas, números, _ . - |
     | `password` | Пароль | Senha |
     | `passwordHint` | Не меньше 6 символов | Pelo menos 6 caracteres |
     | `password2` | Пароль ещё раз | Repita a senha |
     | `inviteCode` | Код приглашения | Código de convite |
     | `inviteCodeHint` | Его выдаёт Максим, один код — один аккаунт | Quem dá é o Maksim; um código, uma conta |
     | `mcNick` | Ник в Minecraft | Nick no Minecraft |
     | `mcNickHint` | Точно как в игре: 3–16 букв, цифр или _ | Exatamente como no jogo: 3–16 letras, números ou _ |
     | `signIn` | Войти | Entrar |
     | `signUp` | Зарегистрироваться | Cadastrar |
     | `noAccount` | Нет аккаунта? | Não tem conta? |
     | `toRegister` | Регистрация | Cadastre-se |
     | `haveAccount` | Уже есть аккаунт? | Já tem conta? |
     | `toLogin` | Войти | Entrar |
     | `loginEmpty` | Введи логин и пароль. | Digite o usuário e a senha. |
     | `badUsername` | Логин: 3–32 символа из латинских букв, цифр, _ . - | Usuário: 3–32 caracteres entre letras latinas, números, _ . - |
     | `badNick` | Ник: 3–16 латинских букв, цифр или _, как в Minecraft. | Nick: 3–16 letras latinas, números ou _, como no Minecraft. |
     | `badPassword` | Пароль: от 6 до 128 символов. | Senha: de 6 a 128 caracteres. |
     | `passwordsDiffer` | Пароли не совпадают. | As senhas não coincidem. |
     | `serverDown` | Сервер недоступен. Попробуй ещё раз. | O servidor não está disponível. Tente de novo. |
     | `wrongPassword` | Неверный логин или пароль. | Usuário ou senha incorretos. |
     | `tooManyAttempts` | Слишком много попыток. Попробуй через {minutes} мин. | Tentativas demais. Tente de novo em {minutes} min. |
     | `signInFailed` | Не получилось войти (HTTP {status}). | Não foi possível entrar (HTTP {status}). |
     | `inviteInvalid` | Код приглашения не подошёл или уже использован. | O código de convite não serve ou já foi usado. |
     | `usernameTaken` | Такой логин уже занят. | Esse usuário já existe. |
     | `nickTaken` | Этот ник уже привязан к другому аккаунту. | Esse nick já está ligado a outra conta. |
     | `nameOrNickTaken` | Логин или ник уже заняты. | Usuário ou nick já em uso. |
     | `checkFields` | Проверь поля формы. | Confira os campos do formulário. |
     | `signUpFailed` | Не получилось зарегистрироваться (HTTP {status}). | Não foi possível cadastrar (HTTP {status}). |
  2. **`core/auth.ts`.** Логика и порядок веток не меняются, меняется только источник текстов.
     - `signIn(username, password, text: UiText = uiText("ru"))` и `register(account, text: UiText = uiText("ru"))` берут тексты из `text` и `fillIn` вместо литералов. Таблицы `REGISTER_FIELD_ERRORS` и `REGISTER_CONFLICTS` хранят ключи (`username: "badUsername"`, `password: "badPassword"`, `mc_nick: "badNick"`; `username_taken: "usernameTaken"`, `nick_taken: "nickTaken"`). По умолчанию тексты те же, что сейчас.
     - `signOut(loginPage: string = LOGIN_PAGE)` → `location.replace(loginPage)`.
     - `nextPage(search: string = location.search)` читает `new URLSearchParams(search)`.

     JSDoc новых параметров — по одной строке.
  3. **`tests/core/auth.test.ts`** (`vi.stubGlobal("fetch", vi.fn(async () => new Response(...)))`, в `afterEach` — `vi.unstubAllGlobals()`):
     - `"a wrong password is told in the student's language"`: ответ 401 → с `uiText("pt-br")` ошибка `"Usuário ou senha incorretos."`, без третьего аргумента — `"Неверный логин или пароль."`;
     - `"too many attempts says in how many minutes"`: 429 с `Retry-After: 120` → `"Слишком много попыток. Попробуй через 2 мин."`;
     - `"a used invite code points at its field"`: 400 с телом `{"data":{"code":"invalid_invite"}}` и `uiText("pt-br")` → `{ ok: false, field: "invite_code", error: "O código de convite não serve ou já foi usado." }`;
     - `"nextPage keeps only paths of this site"`: `nextPage("?next=%2Fide") === "/ide"`, `nextPage("?next=%2F%2Fevil.example") === "/"`, `nextPage("") === "/"`.
- **Готово, когда:** 4 теста прошли. `ui-text.test.ts` зелёный (оба языка, тексты не пустые). Общая проверка зелёная.
- **Проверка:** общая + `cd web && npm test -- tests/core/auth.test.ts tests/core/shared/ui-text.test.ts --reporter=verbose`
- **Коммит:** `Give the sign-in texts both languages and let auth take the page's texts`

---

## Исправления после аудита A

Находки 1, 2, 5 из `docs/audits/react-phase4-A.md`. Задания независимы, файлы не пересекаются.

### AF1. `runner.dispose()` отвязывает старый воркер ✅
- **Исполнитель:** sonnet
- **Зависит от:** —
- **Файлы:** `web/src/core/runner.ts`, `web/tests/core/runner.test.ts`
- **Сделать:** сообщение старого воркера после `dispose()` и нового `start()` сейчас попадает в общий `route()`: зовёт `onReady` новой страницы и ставит `ready = true` до готовности нового воркера.
  1. В `dispose()` до `terminate()` обнулить `worker.onmessage` и `worker.onerror` старого воркера. Остальное не менять.
  2. В `runner.test.ts` переделать тест `"callbacks of the old page are not called after dispose"`: у новой страницы тоже есть `onReady` (`vi.fn()`). После `old.onmessage?.(...)` (обработчик теперь `null`, поэтому звать через сохранённую до `dispose()` ссылку: `const oldHandler = old.onmessage`) проверить, что ни старый, ни новый `onReady` не вызван и `run({ "main.py": "" }) === false`.
- **Готово, когда:** на старом `runner.ts` новый тест падает, на новом проходит; общая проверка зелёная.
- **Проверка:** общая + `cd web && npm test -- tests/core/runner.test.ts --reporter=verbose`
- **Коммит:** `Unhook the old worker when the runner is disposed`

### AF2. Тесты входа не зависят от `COOKIE_SECURE` в `.env` ✅
- **Исполнитель:** haiku
- **Зависит от:** —
- **Файлы:** `tests/conftest.py`
- **Сделать:** фикстура `auth_settings` (около стр. 136–142) не задаёт `cookie_secure`, и `AuthSettings` берёт его из `.env`. При `COOKIE_SECURE=true` 4 теста `tests/test_auth.py` падают: кука `Secure` не уходит на `http://test`. Передать в `AuthSettings(...)` этой фикстуры `cookie_secure=False`. Больше ничего не менять.
- **Готово, когда:** `uv run pytest` зелёный при `COOKIE_SECURE=true` в `.env` (у Максима он так и стоит) и без него: `COOKIE_SECURE=false uv run pytest tests/test_auth.py`.
- **Проверка:** `uv run pytest`
- **Коммит:** `Pin cookie_secure in the test auth settings so .env cannot break them`

### AF3. Тест: сохранение, закончившееся после `dispose()`, ничего не сообщает ✅
- **Исполнитель:** haiku
- **Зависит от:** —
- **Файлы:** `web/tests/core/shared/project-session.test.ts`
- **Сделать:** один тест `"a save that ends after dispose reports nothing"` рядом с `"after dispose the editor's changes are not heard"`. Подготовка — та же обвязка файла (подделки API и адаптера, которые уже используют соседние тесты): сохранение, чей промис держится незавершённым (свой `resolve`). Действие: начать сохранение, вызвать `session.dispose()`, затем завершить промис и дождаться микрозадач. Ожидание: `onState` после `dispose()` не вызывался ни разу (запомнить число вызовов до `dispose()` и сравнить).
- **Готово, когда:** тест проходит; если в `project-session.ts` убрать `if (!disposed)` в `report()`, он падает (проверить и вернуть).
- **Проверка:** общая + `cd web && npm test -- tests/core/shared/project-session.test.ts --reporter=verbose`
- **Коммит:** `Test that a save ending after dispose reports nothing`

## Группа B. Язык и вход

### B1. `LocaleProvider`: язык меняется без перезагрузки ✅
- **Исполнитель:** sonnet
- **Зависит от:** A4
- **Файлы:** `web/src/shared/i18n.tsx` (новый), `web/src/App.tsx`, `web/tests/shared/i18n.test.tsx` (новый)
- **Сделать:**
  1. Прочитать `npx astryx docs internationalization/i18n-quick-start`.
  2. `shared/i18n.tsx`:
     ```ts
     export interface LocaleContextValue {
       locale: Locale;
       /** uiText(locale). */
       text: UiText;
       /** Saves the language and switches every text at once; the page keeps its work. */
       changeLocale(next: Locale): void;
     }
     export function LocaleProvider({ children, initial }: { children: ReactNode; /** readLocale() by default. */ initial?: Locale }): JSX.Element
     export function useLocale(): LocaleContextValue   // вне провайдера — throw new Error("useLocale outside LocaleProvider")
     export function useText(): UiText
     ```
     - Состояние — `useState(() => initial ?? readLocale())`. `changeLocale`: `saveLocale(next)`, затем `setLocale(next)`. Перезагрузки и хуков «перед сменой» нет: это решение Максима.
     - `useEffect`: `document.documentElement.lang = locale`.
     - Внутри — `<InternationalizationProvider locale={ASTRYX_LOCALE[locale]} messages={…}>` из `@astryxdesign/core/i18n`, где `ASTRYX_LOCALE: Record<Locale, string> = { ru: "ru-RU", "pt-br": "pt-BR" }`. Каталоги — из `@astryxdesign/core/locales/ru-RU.generated.js` и `pt-BR.generated.js`; путь сверить с `ls web/node_modules/@astryxdesign/core/dist/i18n/generated-locales` и `exports` пакета. Тогда собственные тексты Astryx («Optional», «Select…») тоже на языке ученика.
  3. `App.tsx`: `<LocaleProvider><RouterProvider router={router} /></LocaleProvider>`.
  4. Тесты (`beforeEach`: `localStorage.clear()`). Зонд показывает `useText().run` и кнопку, которая вызывает `changeLocale("pt-br")`.
     - `"gives the texts of the initial language and sets the page's lang"`: `initial="pt-br"` → `Executar`, `document.documentElement.lang === "pt-br"`.
     - `"reads the saved language when none is given"`: `localStorage.setItem("mcide:locale", "pt-br")` → `Executar`.
     - `"a change switches the texts at once and keeps the state of the page"`: в зонде ещё `useState` со счётчиком и кнопка «+1». Нажать «+1», затем сменить язык → видно `Executar` и счётчик `1` (компонент не перемонтирован), `localStorage.getItem("mcide:locale") === "pt-br"`.
- **Готово, когда:** 3 теста прошли, `StatusPage.test.tsx` зелёный, общая проверка зелёная.
- **Проверка:** общая + `cd web && npm test -- tests/shared/i18n.test.tsx --reporter=verbose`
- **Коммит:** `Add the locale provider: texts switch at once, without a reload`

### B2. `LocaleSwitcher` ✅
- **Исполнитель:** sonnet
- **Зависит от:** B1
- **Файлы:** `web/src/components/LocaleSwitcher.tsx` (новый), `web/tests/components/LocaleSwitcher.test.tsx` (новый)
- **Сделать:** прочитать `npx astryx component Selector`. `LocaleSwitcher({ isLabelHidden = true }: { isLabelHidden?: boolean })` отдаёт `<Selector label={text.language} isLabelHidden={isLabelHidden} value={locale} options={LOCALES.map((l) => ({ value: l, label: LOCALE_NAMES[l] }))} onChange={(v) => v && changeLocale(v as Locale)} size="sm" />`. Тесты (`<LocaleProvider initial="ru">`):
  - `"lists every language by its own name"`: клик по `getByRole("combobox", { name: /Язык/ })` → опции `["Русский", "Português"]`;
  - `"picking a language switches the texts and saves it"`: рядом зонд с `useText().language`. Выбрать «Português» → видно `Idioma`, `localStorage.getItem("mcide:locale") === "pt-br"`.
- **Готово, когда:** 2 теста прошли, общая проверка зелёная.
- **Проверка:** общая + `cd web && npm test -- tests/components/LocaleSwitcher.test.tsx --reporter=verbose`
- **Коммит:** `Add the language switcher`

### B3. Сессия: `SessionProvider`, `RequireSession`, понятная ошибка; обвязка тестов маршрутов ✅
- **Исполнитель:** sonnet
- **Зависит от:** B1, A7
- **Файлы:** `web/src/core/shared/ui-text.ts`, `web/src/features/auth/session.tsx` (новый), `web/tests/render.tsx` (новый), `web/tests/features/auth/session.test.tsx` (новый), `docs/bugs-found.md`
- **Сделать:**
  1. **`ui-text.ts`**, ключи в конец обоих языков:
     - `sessionFailed`: «Не получилось проверить вход: сервер не отвечает.» / «Não foi possível verificar o login: o servidor não responde.»;
     - `sessionFailedDetails`: «Ошибка: {error}» / «Erro: {error}»;
     - `tryAgain`: «Попробовать ещё раз» / «Tentar de novo».
  2. **`features/auth/session.tsx`:**
     ```ts
     export type SessionState =
       | { status: "loading" }
       | { status: "signedOut" }
       | { status: "signedIn"; session: Session }
       | { status: "failed"; error: unknown };
     export interface SessionContextValue {
       state: SessionState;
       /** Asks the server again (after signing in, or "try again"). */
       reload(): Promise<void>;
       /** Ends the session and opens the login page of this app, reloading the document. */
       signOut(): Promise<void>;
     }
     export interface SessionProviderProps {
       children: ReactNode;
       refresh?: () => Promise<Session | null>;          // refreshSession by default
       signOut?: (loginPage: string) => Promise<void>;   // signOut from core/auth.ts by default
     }
     export function SessionProvider(props: SessionProviderProps): JSX.Element
     export function useSession(): SessionContextValue   // вне провайдера — throw
     export function useSignedIn(): Session              // state не signedIn — throw
     export function RequireSession(): JSX.Element | null
     ```
     - **Первый запрос — один на провайдер, даже в `StrictMode`.** Промис хранится в `useRef` (`ref.current ??= refresh()`), эффект подписывается на него с флагом `active`, cleanup снимает флаг. `null` → `signedOut`, сессия → `signedIn`, исключение → `failed`. Так refresh-токен не вращается лишний раз. `reload()`: состояние `loading`, новый `refresh()`, тот же разбор.
     - `signOut()`: `await signOutProp(\`${import.meta.env.BASE_URL}login\`)`. Документ перезагружается, поэтому завершаются воркер и всё состояние.
     - **`RequireSession`:**
       - `loading` → `null`;
       - `signedOut` → `<Navigate to={\`/login?next=${encodeURIComponent(location.pathname)}\`} replace />` (`useLocation()`, путь без `/next`);
       - `signedIn` → `<Outlet />`;
       - `failed` → по центру (`Center`) `Banner` с `status="error"`, `title={text.sessionFailed}`, `description={fillIn(text.sessionFailedDetails, { error: message })}` (`message` — `error.message` или `String(error)`) и `endContent={<Button label={text.tryAgain} onClick={() => void reload()} />}`. Перед этим прочитать `npx astryx component Banner Center`.
     - **`docs/bugs-found.md`**, новая строка:
       - файл: `static/js/app-shell.js`;
       - что не так: если `/api/auth/refresh` ответил не 200 и не 401 или сеть упала, `requireSession` отклоняется без обработки, и редактор висит на «Загрузка Python…» без объяснения. **В web/ исправлено (B3 в docs/PLAN_react_phase4_tasks.md): RequireSession показывает ошибку и «Попробовать ещё раз».**;
       - как проверить: остановить API и открыть `/ide`.
  3. **`tests/render.tsx`** — обвязка для тестов страниц:
     ```ts
     export function testSession(): Session
     // { accessToken: "token-1", user: { id: "user-1", username: "maks", mc_nick: "Steve" } }
     export interface RenderRoutesOptions {
       path?: string;              // начальный адрес, "/" по умолчанию
       locale?: Locale;            // "ru" по умолчанию
       session?: Session | null;   // что вернёт refresh, null по умолчанию
     }
     export function renderRoutes(routes: RouteObject[], options?: RenderRoutesOptions): {
       router: ReturnType<typeof createMemoryRouter>;
       refresh: Mock<() => Promise<Session | null>>;
       signOut: Mock<(loginPage: string) => Promise<void>>;
       unmount: () => void;
     }
     ```
     Обёртка как в настоящем приложении: `<StrictMode>` → `<Theme theme={themes[defaultThemeSlug]}>` (из `../src/astryx-themes.ts`) → `<LocaleProvider initial={locale}>` → `<RouterProvider router={createMemoryRouter([{ element: <SessionProvider refresh={refresh} signOut={signOut}><Outlet /></SessionProvider>, children: routes }], { initialEntries: [path] })} />`. `refresh` по умолчанию — `vi.fn(async () => session)`, `signOut` — `vi.fn(async () => {})`. Перед каждым рендером — `localStorage.clear()`.
  4. **Тесты `session.test.tsx`.** Маршруты: `{ element: <RequireSession />, children: [{ path: "/ide", element: <p>editor</p> }] }` и `{ path: "/login", element: <p>login</p> }`.
     - `"a page under RequireSession is shown with a session"`: `path: "/ide"`, `session: testSession()` → `findByText("editor")`.
     - `"the server is asked once, even in StrictMode"`: то же, затем `expect(refresh).toHaveBeenCalledTimes(1)`.
     - `"without a session it goes to the login page with next"`: без сессии → `findByText("login")`, `router.state.location.search === "?next=%2Fide"`.
     - `"signOut goes to the login page of this app"`: зонд под `RequireSession` вызывает `useSession().signOut()` → `signOut` вызван с `` `${import.meta.env.BASE_URL}login` ``.
     - `"a failed check says so and can try again"`: `refresh` сначала отклоняется с `new Error("down")`, потом возвращает `testSession()` (`mockRejectedValueOnce`, затем `mockResolvedValue`). Ожидать текст «Не получилось проверить вход: сервер не отвечает.» и «Ошибка: down», клик «Попробовать ещё раз» → `findByText("editor")`.
- **Готово, когда:** 5 тестов прошли, общая проверка зелёная.
- **Проверка:** общая + `cd web && npm test -- tests/features/auth/session.test.tsx --reporter=verbose`
- **Коммит:** `Add the session provider and RequireSession, with a clear error when the check fails`

### B4. `LoginPage` на Astryx: вход и регистрация, два языка ✅
- **Исполнитель:** sonnet
- **Зависит от:** B2, B3, A3
- **Файлы:** `web/src/features/auth/LoginPage.tsx` (новый), `web/src/shared/app-link.tsx` (новый), `web/src/routes.tsx`, `web/tests/features/auth/LoginPage.test.tsx` (новый)
- **Сделать:** поведение — `static/js/login.js` (версия с кодом приглашения, `ca79607`), вид — шаблон `login-card`.
  1. Прочитать `npx astryx template login-card --type page` и `npx astryx component Card Center TextInput Button Link Heading Text Banner`. Создать файл: `npx astryx template login-card src/features/auth/LoginPage.tsx --type page`. Затем заменить содержимое по этому пункту, сохранив рамку (`Center` → `VStack` → `Card` → `VStack`), `gap` и `padding` шаблона. Кнопки сторонних провайдеров, `Divider` «or», ссылки «Forgot password» и юридические ссылки шаблона, его иконки-бренды и `useToast` убрать: у школы их нет.
  2. **`shared/app-link.tsx`.** Ссылка Astryx на маршрут роутера:
     ```ts
     /** A link of this app for Astryx's `as`: href is a path of the router (below /next/). */
     export function AppLink({ href, ...props }: …): JSX.Element   // <RouterLink to={href} {...props} />
     ```
     Тип пропсов подобрать под `LinkComponentType` (`npx astryx component LinkProvider --props`). `LinkProvider` на всё приложение **не** ставить: карточки главной ведут на старые страницы обычными ссылками.
  3. **`LoginPage({ signIn = coreSignIn, register = coreRegister }: LoginPageProps)`.** Тексты — `useText()`, их передают и в `signIn(…, text)` / `register(…, text)` (A7).
     - Над карточкой — название «Atlantic School» (`Text` из шаблона на месте «Product Inc.») и `LocaleSwitcher` (`isLabelHidden={false}` не нужен).
     - В карточке — одна из двух форм. `<form aria-label={text.loginTitle} noValidate>` и `<form aria-label={text.registerTitle} noValidate>`, видима та, что совпадает с `useLocation().hash === "#register"`. Заголовок — `Heading` с `text.loginTitle` или `text.registerTitle`.
     - Поля — `TextInput` с `htmlName`, `autoComplete`, `label` и `description` (подсказки `…Hint`), в том же порядке, что в `login.html`:
       - вход: `username` (`autoComplete="username"`, `hasAutoFocus`), `password` (`type="password"`, `"current-password"`);
       - регистрация: `invite_code` (`"off"`), `username`, `mc_nick` (`"nickname"`), `password` и `password2` (`"new-password"`).

       Значения — в состоянии формы.
     - Кнопка — `<Button type="submit" variant="primary" label={text.signIn | text.signUp} width="100%" isLoading={sending} />`.
     - Строка переключения: `Text` (`text.noAccount` / `text.haveAccount`) и `<Link as={AppLink} href="#register">{text.toRegister}</Link>` / `href="#login"` с `text.toLogin`.
     - **Ошибка формы** — `Banner status="error" title={error}` над кнопкой, когда текст не пуст. Поле из `result.field ?? "password"` получает `status={{ type: "error" }}` до следующего ввода и выделяется: `(form.elements.namedItem(field) as HTMLInputElement | null)?.select()`.
     - **При смене формы** (`useEffect` на `registering` и `text`): `document.title = text.loginPageTitle | text.registerPageTitle`, фокус на первое поле (`form.elements[0]`).
     - **Уже вошёл:** `state.status === "signedIn"` → `<Navigate to={nextPage(location.search)} replace />`. При `loading`, `signedOut` и `failed` форма видна, как на старой странице.
     - **Отправка** — порядок из `handleSubmit` в `login.js`:
       1. `preventDefault`, затем `check()`; если вернул ошибку — показать её, запрос не уходит.
       2. Иначе `sending = true`, ошибка очищается, `await send()`.
       3. `ok` → `await reload()` из `useSession()`, переход сделает `Navigate`. Иначе — `result.error` и поле, как выше.
       4. Исключение → `text.serverDown`.
       5. `finally` → `sending = false`.

       `check` — те же проверки и константы (`USERNAME`, `NICK`, `MIN_PASSWORD`, `MAX_PASSWORD`), тексты `loginEmpty`, `badUsername`, `badNick`, `badPassword`, `passwordsDiffer`. В `register` — `{ username: trim, password, mc_nick: trim, ...(inviteCode ? { invite_code: inviteCode } : {}) }`.
  4. **`routes.tsx`:** `[{ element: <SessionProvider><Outlet /></SessionProvider>, children: [{ path: "/login", element: <LoginPage /> }] }, { path: "*", element: <StatusPage /> }]`. В шапке — комментарий: редакторы (`/ide`, `/blocks`) встанут сюда под `RequireSession` в фазах 5–6.
  5. **Тесты** через `renderRoutes([{ path: "/login", element: <LoginPage signIn={signIn} register={register} /> }, { path: "/", element: <p>home</p> }, { path: "/ide", element: <p>ide</p> }], { path })`. Помощники в файле:
     ```ts
     /** The form shown under this name ("Вход", "Регистрация"). */
     const form = (name: string) => screen.getByRole("form", { name });
     /** Types into fields of a form by their label. */
     function fill(name: string, values: Record<string, string>): void
     // для каждой пары: fireEvent.change(within(form(name)).getByLabelText(label), { target: { value } })
     ```
     Тесты:
     - `"shows the login form; the link shows the registration form"`: есть форма «Вход», нет формы «Регистрация», `document.title === "Вход — Atlantic School"`. Клик по ссылке «Регистрация» → наоборот, заголовок «Регистрация — Atlantic School».
     - `"empty fields are not sent"`: клик «Войти» → `findByText("Введи логин и пароль.")`, `signIn` не вызван.
     - `"a wrong password shows the server's error"`: `signIn = vi.fn(async () => ({ ok: false as const, error: "Неверный логин или пароль." }))`, `fill("Вход", { "Логин": " maks ", "Пароль": "x" })`, «Войти» → текст ошибки. `signIn` вызван с `"maks"`, `"x"` и третьим аргументом — объектом текстов (`expect.objectContaining({ signIn: "Войти" })`).
     - `"signing in opens the next page"`: `path: "/login?next=%2Fide"`, `signIn` → `{ ok: true }`. После рендера `refresh.mockResolvedValue(testSession())`, заполнить, «Войти» → `findByText("ide")`.
     - `"a signed-in browser goes straight to the home page"`: `session: testSession()` → `findByText("home")`.
     - `"in Portuguese with the switcher"`: выбрать «Português» в `combobox` `{ name: /Язык/ }` → форма `{ name: "Entrar" }` и кнопка «Entrar» видны, `document.title === "Entrar — Atlantic School"`.
- **Готово, когда:**
  - 6 тестов прошли, общая проверка зелёная;
  - в `LoginPage.tsx` нет `<div>`, `<span>`, `className`, hex и px;
  - `grep -n "\"[А-Яа-яЁё]" web/src/features/auth/LoginPage.tsx` пуст: русских литералов нет.
- **Проверка:** общая + `cd web && npm test -- tests/features/auth/LoginPage.test.tsx --reporter=verbose`
- **Коммит:** `Add the login page on Astryx: sign in, registration with the invite code, two languages`

### B5. Тест: код приглашения не подошёл ✅
- **Исполнитель:** haiku
- **Зависит от:** B4
- **Файлы:** `web/tests/features/auth/LoginPage.test.tsx`
- **Сделать:** дописать в конец файла один тест.
  - **Имя:** `"a used invite code: the error is shown and the code is sent"`
  - **Подготовка (есть в файле после B4):** `renderRoutes` из `../../render.tsx`, помощники `form(name)` и `fill(name, values)`, маршруты — как в соседних тестах.
  - **Действие:**
    1. `const register = vi.fn(async () => ({ ok: false as const, field: "invite_code", error: "Код приглашения не подошёл или уже использован." }));`
    2. Отрендерить как соседние тесты с `path: "/login#register"`, этим `register` и `signIn = vi.fn()`.
    3. `fill("Регистрация", { "Код приглашения": " ABC123 ", "Логин": "maks", "Ник в Minecraft": "Steve", "Пароль": "secret1", "Пароль ещё раз": "secret1" })`.
    4. `fireEvent.click(within(form("Регистрация")).getByRole("button", { name: "Зарегистрироваться" }))`.
  - **Ожидание:**
    - `expect(await screen.findByText("Код приглашения не подошёл или уже использован.")).toBeInTheDocument()`;
    - `expect(register).toHaveBeenCalledWith({ username: "maks", password: "secret1", mc_nick: "Steve", invite_code: "ABC123" }, expect.anything())`;
    - кнопка «Зарегистрироваться» не имеет `aria-disabled="true"`.
  - **Запуск одного теста:** `cd web && npm test -- tests/features/auth/LoginPage.test.tsx -t "a used invite code" --reporter=verbose` (1 passed).
- **Готово, когда:** тест прошёл, остальные тесты файла тоже, общая проверка зелёная.
- **Проверка:** общая + команда запуска выше.
- **Коммит:** `Test the login page with an invite code that does not fit`

### B6. Тест: пустой код приглашения не отправляется ✅
- **Исполнитель:** haiku
- **Зависит от:** B5 (тот же файл)
- **Файлы:** `web/tests/features/auth/LoginPage.test.tsx`
- **Сделать:** дописать в конец файла один тест.
  - **Имя:** `"an empty invite code is left out of the request"`
  - **Подготовка:** как в B5.
  - **Действие:**
    1. `const register = vi.fn(async () => ({ ok: true as const }));`, рендер с `path: "/login#register"`.
    2. `fill("Регистрация", { "Код приглашения": "   ", "Логин": "Maks", "Ник в Minecraft": "Steve", "Пароль": "secret1", "Пароль ещё раз": "secret1" })`.
    3. Нажать «Зарегистрироваться».
  - **Ожидание:**
    - `await waitFor(() => expect(register).toHaveBeenCalledTimes(1))`;
    - `expect(register.mock.calls[0]![0]).toEqual({ username: "Maks", password: "secret1", mc_nick: "Steve" })`. `toEqual` заодно проверяет, что ключа `invite_code` нет. Логин уходит как введён (`"Maks"`): `toLowerCase` в `login.js` нужен только для проверки.
  - **Запуск одного теста:** `cd web && npm test -- tests/features/auth/LoginPage.test.tsx -t "an empty invite code" --reporter=verbose` (1 passed).
- **Готово, когда:** тест прошёл, остальные тесты файла тоже, общая проверка зелёная.
- **Проверка:** общая + команда запуска выше.
- **Коммит:** `Test that an empty invite code is not sent`

---

## Исправления после аудита B

Находки 1–3 из `docs/audits/react-phase4-B.md` (все important, все в `LoginPage.tsx`, поэтому одно задание). Находка 4 (размер чанка) — в F2 / план фазы 5: ленивые маршруты. Находки 5–6 не исправляем.

### BF1. `LoginPage`: `?next=` при смене формы, своя ошибка у каждой формы, ошибка у поля ✅
- **Исполнитель:** sonnet
- **Зависит от:** —
- **Файлы:** `web/src/features/auth/LoginPage.tsx`, `web/tests/features/auth/LoginPage.test.tsx`
- **Сделать:** поведение как в старой странице (`static/login.html`, `static/js/login.js`).
  1. **`next` не теряется.** Ссылки «Регистрация»/«Войти» ведут на `${location.search}#register` / `${location.search}#login` (сейчас `to="#register"` сбрасывает query). Тест `"switching the form keeps next"`: `path: "/login?next=%2Fide"`, клик «Регистрация» → `search` прежний; после успешной регистрации — переход на `ide` (как в соседних тестах успешного входа).
  2. **У каждой формы своё состояние.** Значения полей и ошибка у входа и у регистрации раздельные (как две формы старой страницы). При смене формы ошибка другой формы не видна. При смене языка показанная ошибка пересчитывается на новый язык или сбрасывается (выбрать простое; в отчёт). Тест `"switching the form clears the error"`: вход только с логином → «Войти» → ошибка; «Регистрация» → ошибки нет, поле «Логин» регистрации пустое.
  3. **Ошибка у поля и для диктора.** Если у ошибки есть поле (`errorField`), это поле получает `status={{ type: "error", message: error }}`, а `Banner` не показывается. Если поля нет (`check()` формы, сервер недоступен) — `Banner status="error"` с `role="alert"` (проверить через `npx astryx component Banner`, принимает ли он `role`; если нет — обёртка, которую даёт Astryx для live-region, в отчёт). Предупреждение Astryx `TextInput: an error status has no message` больше не появляется (`npm test -- tests/features/auth --silent=false`). Тест: ошибка без поля → `getByRole("alert")` с её текстом.
- **Готово, когда:** три новых теста проходят, старые тесты файла не ослаблены; общая проверка зелёная; предупреждения Astryx нет.
- **Проверка:** общая + `cd web && npm test -- tests/features/auth --silent=false`
- **Коммит:** `Keep next, give each login form its own error and show the error at its field`

## Группа C. Главная

### C1. `HomePage` на Astryx ✅
- **Исполнитель:** sonnet
- **Зависит от:** B4 (тот же `routes.tsx`), B2, A3
- **Файлы:** `web/src/features/home/HomePage.tsx` (новый), `web/src/routes.tsx`, `web/tests/features/home/HomePage.test.tsx` (новый)
- **Сделать:** поведение — `static/home.html` и `home.js`, вид — шаблон `centered-hero` с двумя карточками.
  1. Прочитать `npx astryx template centered-hero --type page`, `npx astryx template ClickableCardShowcase` и `npx astryx component ClickableCard Heading Text Code HStack`. Создать файл: `npx astryx template centered-hero src/features/home/HomePage.tsx --type page`. Рамку и отступы шаблона сохранить, его кнопки и картинку заменить.
  2. **Содержимое:**
     - вверху `Heading` «Atlantic School» и `LocaleSwitcher`;
     - вопрос `text.homeQuestion`;
     - две `ClickableCard` рядом (раскладка — `Grid` или `HStack` с переносом, как велит `docs layout`):
       - «McConstructor»: `label="McConstructor"`, `href="/blocks"`, внутри `Heading` «McConstructor» и `Text` `text.blocksHint`;
       - «Python IDE»: `href="/ide"`, `Heading` и `text.ideHint`, превью — `Code` или `CodeBlock` (`hasCopyButton={false}`, `hasLanguageLabel={false}`) с кодом из `home.html` символ в символ:
         ```
         for x in range(5):
             mc.world.place(x, 64, 0, "stone")
         ```

       Стопку цветных блоков старой карточки не переносить: в Astryx её нечем нарисовать без своих стилей.
  3. **Ссылки** карточек — обычный `href` на **старые** страницы, без `as={AppLink}`. Над ними комментарий: `// The old pages until phases 5–6 move them here; then as={AppLink}.`
  4. `useEffect`: `document.title = text.titleHome`.
  5. `routes.tsx`: первым — `{ path: "/", element: <HomePage /> }`, вне `SessionProvider`: старая главная не спрашивала сессию.
  6. Тесты через `renderRoutes([{ path: "/", element: <HomePage /> }])`:
     - `"offers both modes, in Russian"`: текст «Где будем программировать?»; ссылки `{ name: /McConstructor/ }` с `href="/blocks"` и `{ name: /Python IDE/ }` с `href="/ide"`; `document.title === "Atlantic School"`;
     - `"in Portuguese with the saved language"`: `locale: "pt-br"` → «Onde vamos programar?», «Monte o programa com blocos, como no Scratch».
- **Готово, когда:** 2 теста прошли, общая проверка зелёная, в `HomePage.tsx` нет `<div>`, `<span>`, hex и px.
- **Проверка:** общая + `cd web && npm test -- tests/features/home/HomePage.test.tsx --reporter=verbose`
- **Коммит:** `Add the home page on Astryx with the choice of mode and the language switcher`

### C2. Тест: смена языка на главной без перезагрузки ✅
- **Исполнитель:** haiku
- **Зависит от:** C1
- **Файлы:** `web/tests/features/home/HomePage.test.tsx`
- **Сделать:** дописать в конец файла один тест.
  - **Имя:** `"picking Português switches the page at once and keeps it"`
  - **Подготовка (есть):** `renderRoutes` из `../../render.tsx`. Он очищает `localStorage` перед рендером.
  - **Действие:**
    1. `renderRoutes([{ path: "/", element: <HomePage /> }]);`
    2. `fireEvent.click(screen.getByRole("combobox", { name: /Язык/ }))`.
    3. `fireEvent.click(screen.getByRole("option", { name: "Português" }))`.
  - **Ожидание:**
    - `expect(await screen.findByText("Onde vamos programar?")).toBeInTheDocument()`;
    - `expect(localStorage.getItem("mcide:locale")).toBe("pt-br")`;
    - `expect(screen.queryByText("Где будем программировать?")).toBeNull()`.
  - **Запуск одного теста:** `cd web && npm test -- tests/features/home/HomePage.test.tsx -t "picking Português" --reporter=verbose` (1 passed).
- **Готово, когда:** тест прошёл, общая проверка зелёная.
- **Проверка:** общая + команда запуска выше.
- **Коммит:** `Test the language switch on the home page`

---

## Группа D. Каркас редактора

Общее для D. `EditorShell` — это бывший `startPage` из `app-shell.js`, а `EditorPage` становится его пропсом `page`. Логика без React (запуск, стоп, точка Python, ошибки) — в `run-session.ts` с обычными тестами. Компоненты тонкие, на Astryx. Тексты берутся из `useText()` во время отрисовки, поэтому смена языка сразу видна. Строки консоли, которые уже выведены, остаются на прежнем языке.

D1, D3 и D5 не зависят друг от друга, и их файлы не пересекаются: их можно вести параллельно, когда готовы их зависимости.

### D1. Консоль ✅
- **Исполнитель:** sonnet
- **Зависит от:** A3
- **Файлы:** `web/src/components/console-log.ts` (новый), `web/src/components/Console.tsx` (новый), `web/tests/components/console-log.test.ts` (новый), `web/tests/components/Console.test.tsx` (новый)
- **Сделать:** перенос `static/js/console.js`. Модуль-одиночка становится объектом, а вставка в DOM — состоянием для `useSyncExternalStore`.
  1. **`console-log.ts`:**
     ```ts
     export type OutputKind = "stdout" | "stderr" | "error" | "system";
     export interface OutputEntry { id: number; text: string; kind: OutputKind }
     /** Where a page writes: the console, or nothing (a page without one). */
     export interface ConsoleLog { write(text: string, kind?: OutputKind): void; system(text: string): void; error(text: string): void; clear(): void }
     export interface ConsoleStore extends ConsoleLog { subscribe(listener: () => void): () => void; getSnapshot(): readonly OutputEntry[] }
     export const MAX_ENTRIES = 2000;
     export const NO_CONSOLE: ConsoleLog;   // Object.freeze, all methods do nothing
     export function createConsoleLog(requestFrame: (callback: () => void) => unknown = (cb) => requestAnimationFrame(cb)): ConsoleStore
     ```
     Логика — как в `console.js`:
     - `write` ставит кусок в очередь и, если кадр ещё не запрошен, вызывает `requestFrame(flush)`;
     - `flush` переносит очередь в **новый** массив (`id` растут с 1), оставляет последние `MAX_ENTRIES` и оповещает подписчиков;
     - `system` добавляет `\n`, `error` — `\n`, если его нет;
     - `clear` очищает очередь и записи, затем оповещает;
     - `getSnapshot` между изменениями отдаёт тот же массив.

     Комментарии `console.js` перенести.
  2. **`Console.tsx`:** `Console({ log, label }: { log: ConsoleStore; label: string })`. Прочитать `npx astryx component ScrollableArea Text`.
     - Корень — `<ScrollableArea label={label} role="region" height="100%" padding={3}>`, внутри `<Text type="code" display="block" textWrap="wrap">` с атрибутами `role="log"` и `aria-live="polite"`. Если `Text` не пропускает `role`, взять `<pre>` или `<output>` с `style={{ margin: 0, whiteSpace: "pre-wrap", fontFamily: "var(--font-family-code)" }}` и назвать это в отчёте.
     - Каждая запись — `<Text key={id} type="inherit" color={kind === "system" ? "secondary" : undefined} style={kind === "stderr" || kind === "error" ? { color: "var(--color-error)" } : undefined}>{text}</Text>`.
     - Прокрутка как в `flush`: `onScroll` прокручиваемого элемента хранит в `useRef` «у низа» (`scrollHeight - scrollTop - clientHeight <= 30`, константа `STICK_DISTANCE`). `useLayoutEffect` на смену записей ставит `scrollTop = scrollHeight`, если «у низа». Если `ScrollableArea` не даёт `ref` и `onScroll`, взять ближайший родитель с прокруткой через `ref` содержимого и назвать это в отчёте.
  3. **Тесты `console-log.test.ts`** (ручной кадр: `const frames: (() => void)[] = []; createConsoleLog((cb) => frames.push(cb))`):
     - `"chunks arrive together on the next frame"`: `write("a")`, `write("b", "stderr")` → снимок пуст, `frames.length === 1`; выполнить кадр → 2 записи `stdout` и `stderr`;
     - `"system and error lines end with a newline"`: `system("x")`, `error("y\n")` → `"x\n"`, `"y\n"`;
     - `"only the last MAX_ENTRIES are kept"`: записать `MAX_ENTRIES + 5` строк, кадр → длина `MAX_ENTRIES`, первая — `"5"`;
     - `"clear drops the queue too"`: `write("a")`, `clear()`, кадр → пусто.

     **`Console.test.tsx`**, внутри `<Theme>`: `"shows the entries as text"` — записать `<b>x</b>` (`stdout`) и выполнить кадр в `act` → в `getByRole("log")` есть текст `<b>x</b>`, а элемента `b` нет.
- **Готово, когда:** 5 тестов прошли, общая проверка зелёная.
- **Проверка:** общая + `cd web && npm test -- tests/components/console-log.test.ts tests/components/Console.test.tsx --reporter=verbose`
- **Коммит:** `Add the console: output batched per frame, capped, kept at the bottom`

### D2. Меню аккаунта ✅
- **Исполнитель:** sonnet
- **Зависит от:** B1, B3
- **Файлы:** `web/src/components/AccountMenu.tsx` (новый), `web/tests/components/AccountMenu.test.tsx` (новый)
- **Сделать:** прочитать `npx astryx template DropdownMenuShowcase` и `npx astryx component DropdownMenu DropdownMenuItem DropdownMenuRadioGroup DropdownMenuRadioItem DropdownMenuDivider`. `shared/menu.js` не переносится: меню ставит Astryx.
  - `AccountMenu({ user, onSignOut }: { user: UserInfo; onSignOut: () => void })` (`UserInfo` — `components["schemas"]["UserInfo"]`) отдаёт `<DropdownMenu button={{ label: user.mc_nick, variant: "ghost" }} alignment="end" header={<Text type="supporting">{\`${user.username} · ${user.mc_nick}\`}</Text>}>`. Если `header` не подходит, первой строкой — `DropdownMenuItem` с `isDisabled`.
  - Внутри: `<DropdownMenuRadioGroup label={text.language} value={locale} onChange={(v) => changeLocale(v as Locale)}>` с `DropdownMenuRadioItem` на каждый язык (`label={LOCALE_NAMES[l]}`), затем `DropdownMenuDivider`, затем `<DropdownMenuItem label={text.logout} onClick={onSignOut} />`.
  - Язык в меню — на **всех** редакторских страницах, и в Python IDE тоже (решение Максима). Пропса `hasLanguage` нет.
  - **Тесты** (`<Theme>`, `<LocaleProvider initial="ru">`; `user = { id: "user-1", username: "maks", mc_nick: "Steve" }`):
    - `"the button shows the nick, the menu the login and nick"`: клик по кнопке `{ name: /Steve/ }` → видно `maks · Steve`;
    - `"Log out signs out"`: открыть меню, клик по `menuitem` «Выйти» → `onSignOut` вызван 1 раз;
    - `"the language is picked in the menu"`: открыть меню, клик по `menuitemradio` (или `menuitem`, как отрисует Astryx) «Português» → `localStorage.getItem("mcide:locale") === "pt-br"`. После повторного открытия меню пункт выхода — «Sair».
- **Готово, когда:** 3 теста прошли, общая проверка зелёная.
- **Проверка:** общая + `cd web && npm test -- tests/components/AccountMenu.test.tsx --reporter=verbose`
- **Коммит:** `Add the account menu with the language and log out`

### D3. Кнопка «Старт»/«Стоп» и точка Python ✅
- **Исполнитель:** sonnet
- **Зависит от:** A3, B1
- **Файлы:** `web/src/components/RunButton.tsx` (новый), `web/src/components/PythonStatus.tsx` (новый), `web/tests/components/RunButton.test.tsx` (новый)
- **Сделать:** прочитать `npx astryx component Button StatusDot Icon`.
  1. **`RunButton({ canRun, running, stopDisabled, onRun, onStop })`** — **одна** `Button` на месте «Старт»/«Стоп» (`docs/design.md`: одно место).
     - Пока программа не идёт: `label={text.run}`, `variant="primary"`, `icon={<Icon icon={PlayIcon} />}`, `isDisabled={!canRun}`, `onClick={onRun}`.
     - Пока идёт: `label={text.stop}`, `variant="destructive"`, `icon={<Icon icon={StopIcon} />}`, `isDisabled={stopDisabled}`, `onClick={onStop}`.
     - Иконки — из `@heroicons/react/24/outline`.

     Элемент кнопки один и тот же, поэтому фокус остаётся на ней сам: это бывшее правило фокуса из `updateButtons`.
  2. **`PythonStatus({ state, tooltip })`** → `<StatusDot variant={…} label={tooltip} tooltip={tooltip} isPulsing={state === "loading"} />`. Варианты: `loading` → `warning`, `ready` → `success`, `error` → `error` (как старые цвета золото, трава, редстоун).
  3. **Тесты** (`<Theme>`, `<LocaleProvider initial="ru">`):
     - `"Start while nothing runs, Stop while a program runs, in one place"`: `running={false}` → одна кнопка «Старт». `rerender` с `running` → одна кнопка «Стоп», «Старт» нет;
     - `"Start is disabled until it can run"`: `canRun={false}` → `aria-disabled="true"`;
     - `"the focus stays on the button when the program starts"`: фокус на «Старт», `rerender` с `running` и `stopDisabled={false}` → `document.activeElement` — кнопка «Стоп»;
     - `"the status dot says why"`: `PythonStatus state="error" tooltip="Python не запустился: x"` → есть элемент с `aria-label` «Python не запустился: x».
- **Готово, когда:** 4 теста прошли, общая проверка зелёная.
- **Проверка:** общая + `cd web && npm test -- tests/components/RunButton.test.tsx --reporter=verbose`
- **Коммит:** `Add the Start/Stop button that keeps one place and the Python status dot`

### D4. `run-session`: запуск, стоп и ошибки без React ✅
- **Исполнитель:** sonnet
- **Зависит от:** A2, D1
- **Файлы:** `web/src/features/shell/run-session.ts` (новый), `web/tests/features/shell/fake-runner.ts` (новый), `web/tests/features/shell/run-session.test.ts` (новый)
- **Сделать:** перенос логики `startPage` из `app-shell.js` (от `setStatus("loading", …)` до `runner.start(...)`), без входа, меню и проектов.
  1. **`run-session.ts`:**
     ```ts
     export interface ExplainedError { /** What the student reads instead of the traceback. */ message: string; /** The Python error itself, shown below in a quieter line. */ technical?: string }
     /** What the run needs from the page (EditorPage in EditorShell.tsx). */
     export interface RunPage { getFiles(): Record<string, string>; getEntry?(): string; onRunStart?(): void; explainError?(error: string, details: ErrorDetails | null): ExplainedError | null }
     /** core/runner.ts; tests give a fake. */
     export interface RunnerLike { start(handlers: RunnerCallbacks): boolean; run(files: Record<string, string>, entry?: string): boolean; stop(): void; isRunning(): boolean; dispose(): void }
     /** Why the dot is what it is; the tooltip is made from it in the current language. */
     export type PythonState =
       | { state: "loading" } | { state: "ready" }
       | { state: "error"; reason: "pythonFailed" | "editorFailed"; error: string };
     export function statusTooltip(status: PythonState, text: UiText): string
     // loading → text.loadingPython; ready → text.pythonReady; error → fillIn(text[reason], { error })
     export interface RunSnapshot { python: PythonState; canRun: boolean; running: boolean; stopDisabled: boolean }
     export interface RunSession {
       subscribe(listener: () => void): () => void;
       getSnapshot(): RunSnapshot;
       /** log.system(loadingPython), then runner.start; false → log.system(runUnavailable). */
       start(token: string): boolean;
       editorLoaded(): void;
       editorFailed(error: unknown): void;
       run(): void;
       stop(): void;
       dispose(): void;
     }
     /** getText: the texts of the language at the moment of writing (the page may switch it). */
     export function createRunSession(options: { runner: RunnerLike; getText: () => UiText; log: ConsoleLog; page: RunPage }): RunSession
     ```
     Перенос по функциям `app-shell.js`. Тексты берутся через `getText()` в момент записи.
     - Состояние: `pythonReady`, `editorReady`, `stopRequested`, `python` (сначала `loading`). `canRun = pythonReady && editorReady && !runner.isRunning()`.
     - `start`: обработчики раннера:
       - `onReady` → `pythonReady = true`, `python = ready`, `log.system(text.pythonReady)`;
       - `onStdout` и `onStderr` → `log.write(chunk, …)`;
       - `onError` → `showError`;
       - `onStopped` → `log.system(text.stopped)`;
       - `onDone` → `stopRequested = false`, оповещение.
     - `pythonFailed(error)`: `pythonReady = false`, `python = { state: "error", reason: "pythonFailed", error }`, `log.error(error)`. `showError(error, details)` — как в старом коде, с `fillIn(text.pythonDetails, …)`.
     - `run`: если `!canRun` — ничего. Иначе `log.clear()`, `page.onRunStart?.()`, `runner.run(page.getFiles(), page.getEntry?.())`; если `true` — оповещение.
     - `stop`: если `!runner.isRunning()` — ничего. Иначе `runner.stop()`, `stopRequested = true`, `log.system(text.stopping)`, оповещение.
     - `editorLoaded`: `editorReady = true`. `editorFailed(err)`: `error = String((err as { message?: unknown } | null)?.message ?? err)`, `python = { state: "error", reason: "editorFailed", error }`, `log.error(fillIn(text.editorFailed, { error }))`. `pythonReady` не меняется, как в старом коде.
     - Снимок: `running = runner.isRunning()`, `stopDisabled = !running || stopRequested`. Новый объект создаётся только при оповещении (`useSyncExternalStore`).
     - `dispose`: `runner.dispose()`, подписчиков забыть.
  2. **`tests/features/shell/fake-runner.ts`** — для D4, D7 и группы E:
     ```ts
     export function fakeRunner(): RunnerLike & {
       handlers: RunnerCallbacks; runs: { files: Record<string, string>; entry: string | undefined }[];
       stops: number; disposed: number; startResult: boolean;
       ready(): void;   // handlers.onReady?.()
       done(): void;    // running = false; handlers.onDone?.()
     }
     ```
     - `start` запоминает `handlers` последнего вызова и возвращает `startResult` (по умолчанию `true`).
     - `run`: если уже идёт — `false`; иначе запись в `runs`, `running = true`, `true`.
     - `stop` — `stops++`. `dispose` — `disposed++`, `running = false`.
  3. **Тесты** (`setup()` в файле: `fakeRunner()`, лог-зонд `lines: [kind, text][]`, где `clear` пишет `["clear", ""]`; `page = { getFiles: () => ({ "main.py": "print(1)" }) }`; `let text = uiText("ru")`, `getText = () => text`):
     - `"Run is possible once Python and the editor are both ready"`: после `start("t")` и после `ready()` `canRun` ложно, после `editorLoaded()` истинно. В логе `["system", "Загрузка Python…\n"]` и `["system", "Python готов. Нажми «Старт» или Ctrl+Enter.\n"]`.
     - `"run clears the console and runs the entry file of the page"`: `getEntry: () => "house.py"` → `runs[0]` равен `{ files: { "main.py": "print(1)" }, entry: "house.py" }`, после запуска первая строка лога — `clear`, `running: true`, `canRun: false`.
     - `"Stop waits for the end of the program"`: запуск, затем `stop()` → `stops === 1`, `stopDisabled: true`, в логе «Остановка…\n»; `done()` → `running: false`, `canRun: true`.
     - `"an explained error shows the message and the Python line below"`: `explainError: () => ({ message: "Нет такого блока", technical: "ValueError: x" })`. `handlers.onError!("Traceback…", details)`, где `details: ErrorDetails = { type: "WrongTypeError", message: "x", code: "not_a_number", field: "x", name: null, line: 1 }` → `["error", "Нет такого блока\n"]`, `["system", "Python: ValueError: x\n"]`.
     - `"no explanation shows the traceback"`: без `explainError` → `["error", "Traceback…\n"]`.
     - `"Python failing to start turns the dot red and disables Run"`: `ready()`, `editorLoaded()`, `handlers.onError!("boom", null)` → `python` `{ state: "error", reason: "pythonFailed", error: "boom" }`, `canRun: false`, `statusTooltip(python, uiText("ru")) === "Python не запустился: boom"`.
     - `"a page that is not isolated says Run is unavailable"`: `startResult = false` → `start` вернул `false`, в логе «Запуск программ недоступен: обнови страницу или сообщи учителю.\n».
     - `"an editor that fails to load turns the dot red"`: `editorFailed(new Error("no monaco"))` → `statusTooltip(…, uiText("ru")) === "Редактор не загрузился: no monaco"`.
     - `"messages follow the language switched meanwhile"`: `start("t")`, затем `text = uiText("pt-br")`, `ready()` → последняя строка `["system", "Python pronto. Clique em «Executar» ou Ctrl+Enter.\n"]`.
     - `"dispose ends the runner"`: `dispose()` → `disposed === 1`.
- **Готово, когда:** 10 тестов прошли, общая проверка зелёная.
- **Проверка:** общая + `cd web && npm test -- tests/features/shell/run-session.test.ts --reporter=verbose`
- **Коммит:** `Port the run logic of the editor pages to a run session without React`

### D5. Диалог «Мои проекты» ✅
- **Исполнитель:** sonnet
- **Зависит от:** A4, A6, B1
- **Файлы:** `web/src/components/project-errors.ts` (новый), `web/src/components/ProjectsDialog.tsx` (новый), `web/tests/components/fake-projects.ts` (новый), `web/tests/components/ProjectsDialog.test.tsx` (новый)
- **Сделать:** перенос части `static/js/shared/project-panel.js`: от `// --- The dialog` до обработчиков формы имени, плюс `describe`, `attempt`, `mayDiscard`, `formatDate`, `startNew`. Прочитать `npx astryx template DialogShowcase` (если такого нет — `npx astryx search "dialog form"`) и `npx astryx component Dialog DialogHeader TextInput Button IconButton List ListItem Banner Text Timestamp`.
  1. **`project-errors.ts`:** `describeProjectError(err: unknown, text: UiText): string` — бывший `describe`, ветки в том же порядке. Поля читать через `const e = err as { code?: unknown; status?: unknown; message?: unknown } | null`.
  2. **`ProjectsDialog.tsx`:**
     ```ts
     export interface ProjectsDialogHandle {
       /** "My projects": the list, without the name form. */ showList(): void;
       /** Work that was never saved: the name form for saving it, over the list. */ askCreateName(): void;
       /** "New project": asks before losing unsaved work, then starts a new one. */ startNew(): Promise<void>;
       isOpen(): boolean;
     }
     export interface ProjectsDialogProps { session: ProjectSession; ref?: Ref<ProjectsDialogHandle> }   // React 19: ref is a prop; useImperativeHandle
     ```
     Тексты — `useText()`, язык дат — `useLocale().locale`.
     - Окно — `<Dialog isOpen={open} onOpenChange={setOpen} purpose="form">`, шапка — `<DialogHeader title={text.myProjects} onOpenChange={setOpen} />` (у неё своя кнопка «закрыть»).
     - **Форма имени** — `<form>`, только пока спрашиваем имя:
       - `TextInput` (`label={text.projectName}`, `placeholder={text.projectName}`, `autoComplete="off"`, `hasAutoFocus`). Ограничение 64 символа — в `onChange` (`value.slice(0, 64)`), так как у `TextInput` нет `maxLength`;
       - кнопка `type="submit" variant="primary"`: `text.save` при создании, `text.rename` при переименовании;
       - кнопка `text.cancel`;
       - ошибка формы — `Banner status="error"`.
     - Ниже — `<Button variant="primary" label={text.newProject} />` и ошибка списка (`Banner status="error"`).
     - **Список** — `<List>`, на проект `<ListItem label={name} description={formatDate(updated_at)} onClick={() => void openProject(id)} isSelected={id === openId} endContent={…} />`. В `endContent` — `IconButton` (`label={text.rename}`, иконка `PencilIcon`) и `IconButton` (`label={text.delete}`, `TrashIcon`, `variant="destructive"`). Пустой список — `Text` с `text.noProjects`.
     - `formatDate` — как в старом коде (`toLocaleString(locale, { dateStyle: "short", timeStyle: "short" })`), а не `Timestamp`: так дата та же.
     - **Поведение** — функции `showDialog`, `askName`, `hideName`, `refreshList`, `openProject`, `removeProject`, `attempt`, `mayDiscard`, обработчик формы имени, `startNew` — 1-в-1, через состояние React. Подтверждения — `window.confirm`, как в старом коде.
  3. **`tests/components/fake-projects.ts`** — для D5–D7 и группы E. Перенести `fakeEditor`, `fakeApi` и `memoryStorage` из `web/tests/core/shared/project-session.test.ts` (там их меняли A5 и A6) с отличиями:
     - `fakeApi().list(language)` отдаёт `ProjectSummary[]`: `{ id, name, language, revision, created_at: "2026-12-01T10:00:00Z", updated_at: "2026-12-01T10:00:00Z" }`;
     - у результата `fakeApi()` есть поле `api: ProjectsApi` (тот же объект, `as unknown as ProjectsApi`);
     - `fakeEditor().adapter.onChange` возвращает отписку.

     Плюс `/** A project session on the fakes. */ export function fakeSession(options?: { api?: ReturnType<typeof fakeApi>; editor?: ReturnType<typeof fakeEditor> }): { session: ProjectSession; api: ReturnType<typeof fakeApi>; editor: ReturnType<typeof fakeEditor> }` (`createProjectSession` с `userId: "user-1"`, `memoryStorage()`). Сам `project-session.test.ts` не менять.
  4. **Тесты.** Рендер `<Theme><LocaleProvider initial="ru"><ProjectsDialog ref={ref} session={session} /></LocaleProvider></Theme>`, `ref = createRef<ProjectsDialogHandle>()`, перед рендером `await session.start()`. Действия с `ref` — в `await act(...)`. Проекты в подделке: `api.projects.set(1, { id: 1, name: "Дом", data: { format: "python", version: 1, files: { "main.py": "a" } }, revision: 1 })` и так же 2 — «Башня».
     - `"the list shows the projects, the open one selected"`: `await session.open(1)`, `showList()` → есть «Дом» и «Башня», у строки «Дом» `aria-current="true"`.
     - `"an empty list says so"`: без проектов → «Пока нет сохранённых проектов.».
     - `"saving new work asks for a name, then closes"`: `askCreateName()`, ввести «Дом» в поле «Название», нажать «Сохранить» → `ref.current!.isOpen() === false`, `session.state().project?.name === "Дом"`.
     - `"a taken name is explained in the form"`: `api.create = vi.fn(async () => { throw Object.assign(new Error("x"), { status: 409, code: "name_taken" }) })` → видно «Проект с таким названием уже есть.», диалог открыт.
     - `"deleting asks first"`: проект «Дом», `showList()`, `vi.spyOn(window, "confirm").mockReturnValue(false)`, клик `{ name: "Удалить" }` → `confirm` вызван с «Удалить проект «Дом»? Вернуть его не получится.», в `api.calls` нет `remove`.
- **Готово, когда:** 5 тестов прошли, общая проверка зелёная, `tests/core/shared/project-session.test.ts` не изменён этим заданием.
- **Проверка:** общая + `cd web && npm test -- tests/components/ProjectsDialog.test.tsx --reporter=verbose`
- **Коммит:** `Add the My projects dialog`

### D6. `ProjectPanel`: проект в верхней панели ✅
- **Исполнитель:** sonnet
- **Зависит от:** D5
- **Файлы:** `web/src/components/ProjectPanel.tsx` (новый), `web/tests/components/ProjectPanel.test.tsx` (новый)
- **Сделать:** остальная часть `project-panel.js`: `render(state)`, меню проекта, `saveNow`, Ctrl+S, `beforeunload`.
  1. **`ProjectPanel({ session, state }: { session: ProjectSession | null; state: ProjectState | null })`**, тексты — `useText()`.
     - **Меню** — `<DropdownMenu button={{ label: name, variant: "ghost", isDisabled: session === null, tooltip: text.myProjects }}>`, где `name = state?.project?.name ?? text.untitled`. Пункты:
       - `<DropdownMenuItem label={text.save} endContent={<Kbd keys="Ctrl+S" />} isDisabled={…как в render…} onClick={saveNow} />`;
       - `text.myProjects` → `dialog.showList()`;
       - `text.newProject` → `dialog.startNew()`.

       Меню закрывает сам Astryx.
     - **Статус** рядом — `Text type="supporting"`. Пока `state === null` — ничего. Потом текст `labels[status]` или `text.notSaved`, как в `render`.
     - **Цвет статуса** — токеном через `style`, по смыслу «Слоёв»:
       - `saved` — `color="secondary"`;
       - `changed`, `saving` и новая работа — `{ color: "var(--color-warning)" }`;
       - `error` — `{ color: "var(--color-error)" }`.

       При `error` у текста подсказка (`Tooltip` Astryx вокруг `Text`) `fillIn(text.saveFailed, { error: describeProjectError(state.error, text) })`.
     - `<ProjectsDialog ref={dialogRef} session={session} />`, когда `session !== null`.
  2. **`saveNow`** — как в старом коде: `NeedsNameError` → `dialog.askCreateName()`, другие ошибки — молча (их покажет статус).
  3. **Обработчики окна.** Пока `session !== null`, эффект вешает на `window`:
     - `keydown` с `{ capture: true }`: Ctrl/⌘+S без Alt, `event.code === "KeyS"` → `preventDefault`; если диалог не открыт — `saveNow`;
     - `beforeunload`: `session.hasUnsavedWork()` → `preventDefault`, `returnValue = ""`.

     Cleanup снимает оба.
  4. **Тесты** (`<Theme><LocaleProvider initial="ru">`, `fakeSession()`). `await session.start()`, рендер с `state={session.state()}`; после действия — `rerender` с новым `session.state()`.
     - `"new work is untitled and not saved"`: кнопка `{ name: /Без названия/ }`, текст «Не сохранено».
     - `"Ctrl+S on new work asks for a name"`: `fireEvent.keyDown(window, { code: "KeyS", ctrlKey: true })` → `findByLabelText("Название")`.
     - `"a failed save says why"`: `state = { project: { id: 1, name: "Дом" }, status: "error", error: Object.assign(new Error("x"), { code: "network" }) }` → текст «Не сохранено». При наведении (`fireEvent.mouseEnter` или `focus` по `Tooltip`) видно «Не сохранилось: Нет связи с сервером.».
     - `"before a session the menu is disabled"`: `session={null} state={null}` → кнопка «Без названия» с `aria-disabled="true"`.
- **Готово, когда:** 4 теста прошли, общая проверка зелёная.
- **Проверка:** общая + `cd web && npm test -- tests/components/ProjectPanel.test.tsx --reporter=verbose`
- **Коммит:** `Add the project panel of the top bar: name, save status, menu and Ctrl+S`

### D7. `EditorShell` ✅
- **Исполнитель:** sonnet
- **Зависит от:** D1, D2, D3, D4, D6, B3, B4 (`AppLink`)
- **Файлы:** `web/src/features/shell/EditorShell.tsx` (новый), `web/tests/features/shell/EditorShell.test.tsx` (новый)
- **Сделать:**
  1. **Рамка.** Прочитать `npx astryx template ide --type page` и `npx astryx component Layout LayoutContent LayoutPanel TopNav TopNavHeading`, а также `npx astryx docs layout`. Взять из шаблона `ide` внешнюю рамку `Layout` → `LayoutContent` с панелью, прикреплённой снизу (как его нижний «drawer»), с теми же `padding` и разделителями. Дерево файлов, инспектор и `CodeBlock` шаблона не нужны.
     - В `header` — `TopNav`:
       - `heading`: `<TopNavHeading heading="Atlantic School" headingHref="/" as={AppLink} />`;
       - `startContent`: `ProjectPanel`;
       - `centerContent`: `RunButton` и, если `hasPythonStatus`, `PythonStatus`;
       - `endContent`: `AccountMenu`.
     - В содержимом — `children` (редактор страницы).
     - Снизу — `Console`, если `hasConsole`.
  2. **Типы** (комментарии полей — из typedef `EditorPage` в `app-shell.js`):
     ```ts
     export interface EditorPage extends RunPage {
       load(actions: { onRun: () => void }): Promise<void>;
       project?: ProjectAdapter;
     }
     export interface EditorShellProps {
       page: EditorPage;
       /** document.title: the key of the page's title. */
       titleKey: "titleIde" | "titleBlocks";
       /** The Python IDE: output under the editor. */ hasConsole?: boolean;
       /** McConstructor: the Python dot next to Start. */ hasPythonStatus?: boolean;
       /** The page's editor. */ children: ReactNode;
       runner?: RunnerLike;                             // import * as runner from core/runner.ts
       createApi?: (session: Session) => ProjectsApi;   // createProjectsApi(authorizedFetch(session))
     }
     ```
     Хука `beforeLocaleChange` больше нет: язык меняется без перезагрузки. Страница блоков в фазе 6 сама следит за `useLocale().locale`.
  3. **Поведение** — порядок `startPage`. Сессия — `useSignedIn()`, выход — `useSession().signOut`, тексты — `useText()`.
     - `textRef` обновляется каждую отрисовку, `getText = () => textRef.current`.
     - `useEffect([text, titleKey])`: `document.title = text[titleKey]`.
     - `consoleLog` — `useState(() => createConsoleLog())`; лог для `run-session` — `hasConsole ? consoleLog : NO_CONSOLE`.
     - **Один эффект запуска** (`[]`) с флагом `let active = true`:
       1. `const run = createRunSession({ runner, getText, log, page })` — в состояние. Снимок — через `useSyncExternalStore`; пока сессии нет: `{ python: { state: "loading" }, canRun: false, running: false, stopDisabled: true }`.
       2. `run.start(session.accessToken)`.
       3. `page.load({ onRun: () => run.run() })`, затем:
          - `.then(async () => { if (!active) return; run.editorLoaded(); if (page.project) { projects = createProjectSession({ adapter: page.project, api: createApi(session), userId: session.user.id, onState: (s) => { if (active) setProjectState(s); } }); setProjects(projects); await projects.start(); } })`;
          - `.catch((err: unknown) => { if (active) run.editorFailed(err); })`.
       4. Cleanup: `active = false; projects?.dispose(); run.dispose();`.
     - `RunButton`: `canRun`, `running`, `stopDisabled` — из снимка; `onRun = () => run?.run()`, `onStop = () => run?.stop()`.
     - `PythonStatus`: `state = python.state`, `tooltip = statusTooltip(python, text)`.
     - `AccountMenu`: `user = session.user`, `onSignOut = () => void signOut()`.
     - Комментарий сверху — бывшая шапка `app-shell.js` под React. Плюс строка: в `StrictMode` эффект запуска идёт дважды, cleanup завершает воркер и сессию проектов (`dispose`).
  4. **Тесты** через `renderRoutes([{ element: <RequireSession />, children: [{ path: "/ide", element: <EditorShell page={page} titleKey="titleIde" hasConsole runner={runner} createApi={() => api.api}><main>editor</main></EditorShell> }] }], { path: "/ide", session: testSession() })`. Подделки: `runner = fakeRunner()`, `api = fakeApi()` из `../../components/fake-projects.ts`; `page = { load: vi.fn(async () => {}), getFiles: () => ({ "main.py": "print(1)" }), project: fakeEditor().adapter }`.
     - `"Start is enabled once Python and the editor are ready"`: «Старт» с `aria-disabled="true"`; `act(() => runner.ready())` → `waitFor`: без `aria-disabled`, в `getByRole("log")` текст «Python готов. Нажми «Старт» или Ctrl+Enter.».
     - `"Start runs the program, Stop waits for its end"`: клик «Старт» → `runner.runs.length === 1`, есть «Стоп» без `aria-disabled`. Клик «Стоп» → `aria-disabled="true"`, в консоли «Остановка…». `act(() => runner.done())` → снова «Старт».
     - `"the top bar shows the school, the nick and the project"`: есть ссылка «Atlantic School», кнопки `{ name: /Steve/ }` и `{ name: /Без названия/ }`, `document.title === "Atlantic School IDE"`.
     - `"leaving the page ends the runner"`: `const before = runner.disposed` (в `StrictMode` первый cleanup уже вызывал `dispose`), `unmount()` → `runner.disposed === before + 1`.
     - `"switching the language keeps the page and its runner"`: открыть меню `Steve`, выбрать «Português» → кнопка «Executar», `runner.disposed` не изменился, `page.load` вызван столько же раз, сколько до смены.
- **Готово, когда:**
  - 5 тестов прошли, общая проверка зелёная;
  - в `EditorShell.tsx` нет `<div>`, `<span>`, hex и px;
  - Monaco и Blockly не попали в основной бандл: `grep -l "Blockly" web/dist/assets/index-*.js` пуст.
- **Проверка:** общая + `cd web && npm test -- tests/features/shell --reporter=verbose`
- **Коммит:** `Add EditorShell: the top bar, start and stop, console, projects and language of the editor pages`

---

## Исправления после аудита C и D

Находки из `docs/audits/react-phase4-CD.md` (C/D: 1–5, 7, 8) и повторного аудита BF1 в `docs/audits/react-phase4-B.md` (nit 1–2). Файлы заданий не пересекаются. Принятые отличия, без заданий: D7 обновляет `textRef` в эффекте, а не при отрисовке (lint React 19 запрещает запись в ref при отрисовке) — находка 6. Таймауты тестов под нагрузкой (находка 9 и nit 6 аудита B) — решить в F1. Цвета ошибок консоли через тему — F2. Группу E запускать после этих заданий: они меняют те же файлы тестов.

### CDF1. `EditorShell`: подписи диктора из `ui-text`, без подавления lint ✅
- **Исполнитель:** sonnet
- **Зависит от:** —
- **Файлы:** `web/src/core/shared/ui-text.ts`, `web/src/features/shell/EditorShell.tsx`, `web/tests/features/shell/EditorShell.test.tsx`
- **Сделать:**
  1. В `ui-text.ts` ключи `consoleLabel` (ru `Консоль`, pt-br `Console`) и `resizeConsole` (ru `Изменить высоту консоли`, pt-br `Ajustar a altura do console`), в обоих языках, рядом с ключами консоли.
  2. `EditorShell.tsx:177`, `:181`: `ResizeHandle label={text.resizeConsole}`, `Console label={text.consoleLabel}` вместо литералов `"Console"`/`"Python"`.
  3. Эффект запуска (около `:134`): убрать `eslint-disable react-hooks/exhaustive-deps`, вынести то, что эффект читает из пропсов, в `useEffectEvent` (React 19.3), зависимости — по правилам lint. Поведение не меняется: сессия запуска создаётся один раз на монтирование (StrictMode — как сейчас, тесты D7 зелёные без правок ожиданий).
  4. Тест `"the console has a name in the student's language"`: `getByRole("region", { name: "Консоль" })` (или та роль, которую даёт `Console`; в отчёт), после смены языка на pt-br — `Console`.
- **Готово, когда:** литералов `"Console"`/`"Python"` в `EditorShell.tsx` нет, `eslint-disable` нет; общая проверка зелёная.
- **Проверка:** общая + `cd web && npm test -- tests/features/shell --reporter=verbose`
- **Коммит:** `Name the console in the student's language and drop the lint override in EditorShell`

### CDF2. «Мои проекты»: ошибки для диктора, «нет проектов» только после ответа, фокус на имени ✅
- **Исполнитель:** sonnet
- **Зависит от:** —
- **Файлы:** `web/src/components/ProjectsDialog.tsx`, `web/tests/components/ProjectsDialog.test.tsx`
- **Сделать:** как в старом `static/js/shared/project-panel.js`.
  1. Оба `Banner` ошибок (`:178`, `:183`) получают `role="alert"` (Banner его принимает: `Banner.js:37`). Тест: ошибка загрузки → `getByRole("alert")` с её текстом.
  2. Список — `ProjectSummary[] | null`: `null`, пока не пришёл ответ или если загрузка упала. «Пока нет сохранённых проектов.» — только при успешном пустом ответе. Тест `"a failed load does not say there are no projects"`.
  3. При каждом запросе имени (`askName`) поле имени получает фокус и выделяет текст (`focus()` + `select()`, как `project-panel.js:163-164`). Через `ref` поля Astryx, если он его отдаёт (`npx astryx component TextInput`), иначе — в отчёт и пропустить. Тест: после открытия запроса имени `document.activeElement` — поле имени.
- **Готово, когда:** три новых теста проходят, старые не ослаблены; общая проверка зелёная.
- **Проверка:** общая + `cd web && npm test -- tests/components/ProjectsDialog.test.tsx --reporter=verbose`
- **Коммит:** `Announce project dialog errors, say "no projects" only after an answer and focus the name`

### CDF3. Консоль: `ref` и `onScroll` у `ScrollableArea`, `style` напрямую ✅
- **Исполнитель:** sonnet
- **Зависит от:** —
- **Файлы:** `web/src/components/Console.tsx`, `web/tests/components/Console.test.tsx`
- **Сделать:** `ScrollableArea` отдаёт `ref` на viewport и принимает `onScroll` (`ScrollableArea.d.ts:55-56`). Взять их вместо поиска прокручиваемого родителя через `getComputedStyle`, неверный комментарий `:12-19` переписать. `<pre>` оставить (у `Text` нет `pre-wrap`). `style` у `Text` передавать напрямую, без spread (`:63-65`, он есть в `BaseProps`). Поведение не меняется: тесты D1 зелёные без правок ожиданий.
- **Готово, когда:** `getComputedStyle` и spread `{...{ style }}` в `Console.tsx` нет; общая проверка зелёная.
- **Проверка:** общая + `cd web && npm test -- tests/components/Console.test.tsx tests/components/console-log.test.ts --reporter=verbose`
- **Коммит:** `Scroll the console through ScrollableArea's own ref and onScroll`

### CDF4. Вход: ошибка сбрасывается при смене языка, `role` у самого `Banner` ✅
- **Исполнитель:** sonnet
- **Зависит от:** —
- **Файлы:** `web/src/features/auth/LoginPage.tsx`, `web/tests/features/auth/LoginPage.test.tsx`
- **Сделать:**
  1. Ошибку на другом языке не прятать, а сбрасывать: после ru → pt-br → ru старая ошибка сейчас возвращается. Сбрасывать ошибки обеих форм при смене `text` (без `setState` в эффекте, если lint против: например, хранить ошибку вместе с `text`, для которого она создана, и сравнивать по ссылке плюс обнулять при следующем действии — выбрать простое, в отчёт). Тест: ошибка → pt-br → ru → ошибки нет.
  2. `<Banner role="alert" …>` без обёртки `<VStack role="alert">` (`:242-246`). Тест на `alert` не меняется.
- **Готово, когда:** новый тест проходит; общая проверка зелёная.
- **Проверка:** общая + `cd web && npm test -- tests/features/auth --reporter=verbose`
- **Коммит:** `Drop the login error when the language changes and put the alert role on the banner`

### CDF5. Тесты «Моих проектов»: текст ошибки и фокус при повторном запросе имени ✅
- **Исполнитель:** sonnet
- **Зависит от:** E12, E13 (тот же файл)
- **Файлы:** `web/tests/components/ProjectsDialog.test.tsx`
- **Сделать:** находки 2–3 повторного аудита исправлений C/D (`docs/audits/react-phase4-CD.md`). Код компонента не менять.
  1. Тест `"a load error is announced as an alert"`: загрузка бросает ошибку `network`, ждать `alert` с текстом «Нет связи с сервером.» (вместо `textContent.length > 0`).
  2. Тест на фокус: два «Переименовать» подряд (у разных проектов), после второго — `document.activeElement` это поле имени, выделение `[0, value.length]`. Тест должен падать на компоненте из `b9e7e8a` (`hasAutoFocus` без `select()`); проверить подменой и вернуть.
- **Готово, когда:** оба теста проходят и ловят то, что заявляют; общая проверка зелёная.
- **Проверка:** общая + `cd web && npm test -- tests/components/ProjectsDialog.test.tsx --reporter=verbose`
- **Коммит:** `Pin the dialog's error text and the focus on a second rename in tests`

Принятое отличие (находка 1 того же аудита): если ответ на вход пришёл уже после смены языка, ошибка показывается на прежнем языке. Редко и безвредно, не чиним.

## Группа E. Сценарии RTL для каркаса

Детализировано на коммите `2712103`. Все сценарии проверены пробными тестами на этом коммите: проходят на текущем коде, предупреждений нет. Код `web/src/` в группе не меняется. Только тесты в трёх файлах D: `web/tests/features/shell/EditorShell.test.tsx`, `web/tests/components/ProjectPanel.test.tsx`, `web/tests/components/ProjectsDialog.test.tsx`. Подделки `fake-runner.ts` и `fake-projects.ts` не меняются.

**Правила группы E** (вдобавок к общим):
- Тест упал на текущем коде, хотя сделан по заданию, — остановиться, ничего не коммитить, описать в отчёте. Тест под код не подгонять: это может быть баг, его решает оркестратор.
- Тесты, которые уже есть в файле, не менять: только дописать новый `it(...)` в конец `describe`. Исключение — E1, оно меняет `setup`.
- Недостающие имена дописать в существующие строки `import` (сказано в задании). Других импортов и помощников не добавлять.

**Кандидаты из заглушки → задания:**

| Кандидат | Где | Задание |
|---|---|---|
| объяснение ошибки через `page.explainError` | `EditorShell` | E2 |
| `editorFailed` → красная точка и текст в консоли | `EditorShell` | E3 |
| Ctrl+Enter редактора запускает (чек-лист 3.3) | `EditorShell` | E4 |
| «Выйти» в шапке редактора | `EditorShell` | E5 |
| `409 project_changed` → подсказка статуса (чек-лист 5.7), работа на месте | `EditorShell`: от правки до панели | E6 |
| автосохранение через 2 с (чек-лист 5.2) | `EditorShell`, ненастоящий `setTimeout` | E7 |
| открыть другой проект из списка (чек-лист 5.4) | `EditorShell`: меню проекта → диалог → строка | E8 |
| проект прошлого визита открывается сам (чек-лист 5.3) | `EditorShell` | E1 (тест вместе с обвязкой) |
| Ctrl+S у проекта с именем сохраняет без диалога | `ProjectPanel` | E9 |
| «Новый проект» при несохранённой работе спрашивает (чек-лист 5.6) | `ProjectPanel` | E10 |
| `beforeunload` при несохранённой работе | `ProjectPanel` | E11 |
| переименовать проект (чек-лист 5.4) | `ProjectsDialog` | E12 |
| удалить с подтверждением «да» (чек-лист 5.4; «нет» уже в D5) | `ProjectsDialog` | E13 |
| смена языка при открытом диалоге | — | не делаем: диалог модальный (`showModal`), меню аккаунта под ним недоступно, сменить язык нельзя. Вопрос в отчёте planner |

Уже покрыто в D, не повторять: доступность «Старт», «Старт»/«Стоп», шапка, `dispose` при уходе, смена языка без перезапуска (D7). Новая работа «Без названия», Ctrl+S новой работы → форма имени, подсказка ошибки `network`, меню без сессии (D6). Список с выбранным, пустой список, сохранение новой работы, `name_taken`, отказ от удаления (D5). Вся логика `run-session` (D4).

Порядок: задания в одном файле идут по очереди. Три цепочки не пересекаются по файлам и могут идти параллельно: E1 → E2 → … → E8 (`EditorShell.test.tsx`), E9 → E10 → E11 (`ProjectPanel.test.tsx`), E12 → E13 (`ProjectsDialog.test.tsx`).

### E1. Обвязка `EditorShell.test.tsx`: страница, точка Python, проекты на сервере, проект прошлого визита ✅
- **Исполнитель:** sonnet
- **Зависит от:** —
- **Файлы:** `web/tests/features/shell/EditorShell.test.tsx`
- **Сделать:**
  1. Заменить `function setup()` на `setup(options: SetupOptions = {})`, оставив поведение без опций прежним. Пять тестов D7 не менять, они должны пройти как есть.
     ```ts
     /** Where project-session remembers the open project: `mcide:project:<language>:<user id>`. */
     const REMEMBERED_KEY = "mcide:project:python:user-1";

     interface SetupOptions {
       /** Replaces fields of the default page: load, explainError… */
       page?: Partial<EditorPage>;
       /** McConstructor's Python dot next to Start. */
       hasPythonStatus?: boolean;
       /** Projects on the fake server before the page opens; each has one file main.py with this text. */
       projects?: { id: number; name: string; text: string }[];
       /** The project open on the last visit: the page reopens it. */
       remembered?: number;
     }
     ```
     - `const editor = fakeEditor();` отдельной переменной. `page.project = editor.adapter`, `editor` — в возвращаемом объекте.
     - Каждый проект из `options.projects` → `api.projects.set(id, { id, name, data: { format: "python", version: 1, files: { "main.py": text } }, revision: 1 })` до рендера.
     - `page = { load, getFiles: () => ({ "main.py": "print(1)" }), project: editor.adapter, ...options.page }`. Значение по умолчанию `load = vi.fn(async () => {})` возвращается как сейчас. Если тест подменил `page.load`, это поле — просто неиспользуемый `vi.fn`.
     - `<EditorShell … hasPythonStatus={options.hasPythonStatus} …>`.
     - **После** вызова `renderRoutes(...)`: если задан `remembered`, `localStorage.setItem(REMEMBERED_KEY, String(options.remembered))`. Комментарий: `// renderRoutes clears localStorage; the shell reads it only after the session check resolves.` Так работает: `RequireSession` ждёт асинхронный `refresh`, поэтому `EditorShell` и сессия проектов стартуют позже этой строки. Проверено пробным тестом.
     - Возвращать `{ runner, api, editor, page, load, ...view }`.
  2. Дописать тест `"the project of the last visit opens with the page"`:
     - `const { editor, api } = setup({ projects: [{ id: 1, name: "Дом", text: "saved" }], remembered: 1 });`
     - `expect(await screen.findByRole("button", { name: /Дом/ })).toBeTruthy();`
     - `expect(screen.getByText("Сохранено")).toBeTruthy();`
     - `expect(editor.text).toBe("saved");`
     - `expect(api.calls).toContainEqual(["get", 1]);`
- **Готово, когда:** 6 тестов файла прошли (5 старых без изменений + новый), общая проверка зелёная.
- **Проверка:** общая + `cd web && npm test -- tests/features/shell/EditorShell.test.tsx --reporter=verbose`
- **Коммит:** `Let the EditorShell tests set the page, the Python dot and the projects on the server`

### E2. Тест: объяснение ошибки в консоли редактора ✅
- **Исполнитель:** haiku
- **Зависит от:** E1
- **Файлы:** `web/tests/features/shell/EditorShell.test.tsx`
- **Сделать:** дописать в конец `describe("EditorShell", …)` один тест.
  - **Имя:** `"an explained error shows the explanation and the Python line, not the traceback"`
  - **Подготовка (есть в файле после E1):** `setup(options)`. Опция `page` подменяет поля страницы, возвращает `runner` (подделка из `./fake-runner.ts`; `runner.handlers` — обработчики, которые `EditorShell` передал раннеру). Импорты `act`, `screen`, `waitFor`, `within` уже есть.
  - **Действие:**
    1. `const { runner } = setup({ page: { explainError: () => ({ message: "Нет такого блока", technical: "ValueError: x" }) } });`
    2. `await screen.findByRole("button", { name: "Старт" });`
    3. `act(() => runner.handlers.onError!("Traceback…", { type: "WrongTypeError", message: "x", code: "not_a_number", field: "x", name: null, line: 1 }));` Второй аргумент обязательно не `null`: при `null` `run-session` считает, что упал сам Python, а не программа.
  - **Ожидание:**
    - `await waitFor(() => expect(within(screen.getByRole("log")).getByText(/Нет такого блока/)).toBeTruthy());` (консоль выводит на следующем кадре, поэтому `waitFor`);
    - `expect(within(screen.getByRole("log")).getByText(/Python: ValueError: x/)).toBeTruthy();`
    - `expect(within(screen.getByRole("log")).queryByText(/Traceback/)).toBeNull();`
  - **Запуск одного теста:** `cd web && npm test -- tests/features/shell/EditorShell.test.tsx -t "an explained error" --reporter=verbose` (1 passed).
- **Готово, когда:** тест прошёл, остальные тесты файла тоже, общая проверка зелёная.
- **Проверка:** общая + команда запуска выше.
- **Коммит:** `Test the explained error in the console of the editor shell`

### E3. Тест: редактор не загрузился → красная точка и строка в консоли ✅
- **Исполнитель:** haiku
- **Зависит от:** E2 (тот же файл)
- **Файлы:** `web/tests/features/shell/EditorShell.test.tsx`
- **Сделать:** дописать в конец `describe` один тест.
  - **Имя:** `"an editor that fails to load turns the dot red and says why"`
  - **Подготовка:** `setup(options)` из файла. Опция `hasPythonStatus: true` показывает точку Python. У точки (`StatusDot` Astryx) `aria-label` — текст подсказки.
  - **Действие:**
    1. `setup({ hasPythonStatus: true, page: { load: () => Promise.reject(new Error("no monaco")) } });`
  - **Ожидание:**
    - `expect(await screen.findByLabelText("Редактор не загрузился: no monaco")).toBeTruthy();`
    - `await waitFor(() => expect(within(screen.getByRole("log")).getByText(/Редактор не загрузился: no monaco/)).toBeTruthy());`
    - `expect(screen.getByRole("button", { name: "Старт" })).toHaveAttribute("aria-disabled", "true");`
  - **Запуск одного теста:** `cd web && npm test -- tests/features/shell/EditorShell.test.tsx -t "an editor that fails to load" --reporter=verbose` (1 passed).
- **Готово, когда:** тест прошёл, остальные тесты файла тоже, общая проверка зелёная.
- **Проверка:** общая + команда запуска выше.
- **Коммит:** `Test the red Python dot when the editor fails to load`

### E4. Тест: Ctrl+Enter редактора запускает программу ✅
- **Исполнитель:** haiku
- **Зависит от:** E3 (тот же файл)
- **Файлы:** `web/tests/features/shell/EditorShell.test.tsx`
- **Сделать:** дописать в конец `describe` один тест. `EditorShell` передаёт странице `onRun` в `page.load({ onRun })`. Его зовёт Ctrl+Enter редактора. Тест берёт `onRun` и вызывает сам.
  - **Имя:** `"the editor's Ctrl+Enter runs the program"`
  - **Подготовка:** `setup(options)`, `runner.ready()` и `runner.runs` (подделка `./fake-runner.ts`).
  - **Действие:**
    1. `let onRun = (): void => {};`
    2. `const { runner } = setup({ page: { load: vi.fn(async (actions: { onRun: () => void }) => { onRun = actions.onRun; }) } });`
    3. `await screen.findByRole("button", { name: "Старт" });`
    4. `act(() => runner.ready());`
    5. `await waitFor(() => expect(screen.getByRole("button", { name: "Старт" })).not.toHaveAttribute("aria-disabled"));`
    6. `act(() => onRun());`
  - **Ожидание:**
    - `expect(runner.runs).toEqual([{ files: { "main.py": "print(1)" }, entry: undefined }]);`
    - `expect(await screen.findByRole("button", { name: "Стоп" })).toBeTruthy();`
  - **Запуск одного теста:** `cd web && npm test -- tests/features/shell/EditorShell.test.tsx -t "Ctrl\+Enter" --reporter=verbose` (1 passed).
- **Готово, когда:** тест прошёл, остальные тесты файла тоже, общая проверка зелёная.
- **Проверка:** общая + команда запуска выше.
- **Коммит:** `Test that the editor's Ctrl+Enter runs the program`

### E5. Тест: «Выйти» в шапке редактора ✅
- **Исполнитель:** haiku
- **Зависит от:** E4 (тот же файл)
- **Файлы:** `web/tests/features/shell/EditorShell.test.tsx`
- **Сделать:** дописать в конец `describe` один тест.
  - **Имя:** `"Log out in the account menu signs out to the login page"`
  - **Подготовка:** `setup()` возвращает `signOut` — подделку из `renderRoutes` (`web/tests/render.tsx`). `SessionProvider` вызывает её с адресом страницы входа: в тестах это `"/login"` (`import.meta.env.BASE_URL` в Vitest — `/`).
  - **Действие:**
    1. `const { signOut } = setup();`
    2. `fireEvent.click(await screen.findByRole("button", { name: /Steve/ }));`
    3. `fireEvent.click(await screen.findByRole("menuitem", { name: "Выйти" }));`
  - **Ожидание:**
    - `expect(signOut).toHaveBeenCalledTimes(1);`
    - `expect(signOut).toHaveBeenCalledWith("/login");`
  - **Запуск одного теста:** `cd web && npm test -- tests/features/shell/EditorShell.test.tsx -t "Log out" --reporter=verbose` (1 passed).
- **Готово, когда:** тест прошёл, остальные тесты файла тоже, общая проверка зелёная.
- **Проверка:** общая + команда запуска выше.
- **Коммит:** `Test log out from the editor shell`

### E6. Тест: проект сохранили в другой вкладке (409) → подсказка у статуса, работа на месте ✅
- **Исполнитель:** haiku
- **Зависит от:** E5 (тот же файл)
- **Файлы:** `web/tests/features/shell/EditorShell.test.tsx`
- **Сделать:** дописать в конец `describe` один тест. Подделка `fakeApi().update` бросает `{ status: 409, code: "project_changed" }`, если ревизия в запросе не равна ревизии проекта на «сервере». «Другая вкладка» — это поднятая вручную ревизия.
  - **Имя:** `"a project saved in another tab: the status says so and the work stays"`
  - **Подготовка:** `setup(options)` с `projects` и `remembered` (E1). Возвращает `api` (`api.projects` — `Map` проектов «сервера») и `editor` (`editor.type(text)` — ученик печатает, `editor.text` — текст в редакторе).
  - **Действие:**
    1. `const { api, editor } = setup({ projects: [{ id: 1, name: "Дом", text: "saved" }], remembered: 1 });`
    2. `await screen.findByText("Сохранено");`
    3. `api.projects.get(1)!.revision = 5;`
    4. `act(() => editor.type("mine"));`
    5. `expect(await screen.findByText("Есть изменения")).toBeTruthy();`
    6. `fireEvent.keyDown(window, { code: "KeyS", ctrlKey: true });`
    7. `const status = await screen.findByText("Не сохранено");`
    8. `fireEvent.mouseEnter(status); fireEvent.focus(status);` — так же открывается подсказка в тесте D6 `"a failed save says why"` (`web/tests/components/ProjectPanel.test.tsx`).
  - **Ожидание:**
    - `expect(await screen.findByText("Не сохранилось: Проект уже сохранили в другой вкладке. Открой его заново в «Мои проекты».")).toBeTruthy();`
    - `expect(editor.text).toBe("mine");`
    - `expect(api.projects.get(1)!.data.files["main.py"]).toBe("saved");`
  - **Запуск одного теста:** `cd web && npm test -- tests/features/shell/EditorShell.test.tsx -t "another tab" --reporter=verbose` (1 passed).
- **Готово, когда:** тест прошёл, остальные тесты файла тоже, общая проверка зелёная.
- **Проверка:** общая + команда запуска выше.
- **Коммит:** `Test a save after another tab saved the project`

### E7. Тест: автосохранение через 2 с ✅
- **Исполнитель:** haiku
- **Зависит от:** E6 (тот же файл)
- **Файлы:** `web/tests/features/shell/EditorShell.test.tsx`
- **Сделать:** дописать в конец `describe` один тест. `EditorShell` создаёт сессию проектов с настоящим таймером: `setTimeout`, 2000 мс (`AUTOSAVE_DELAY_MS` в `web/src/core/shared/project-session.ts`). Тест подменяет только `setTimeout`/`clearTimeout` и только на время ожидания. `findBy…` и `waitFor` сами работают на таймерах, поэтому до и после — настоящие.
  - **Имя:** `"a named project saves by itself two seconds after a change"`
  - **Подготовка:** как в E6.
  - **Действие:**
    1. `const { api, editor } = setup({ projects: [{ id: 1, name: "Дом", text: "saved" }], remembered: 1 });`
    2. `await screen.findByText("Сохранено");`
    3. `vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });`
    4. В `try { … } finally { vi.useRealTimers(); }`:
       - `act(() => editor.type("mine"));`
       - `expect(screen.getByText("Есть изменения")).toBeTruthy();`
       - `await act(async () => { await vi.advanceTimersByTimeAsync(1999); });`
       - `expect(api.calls.some(([kind]) => kind === "update")).toBe(false);`
       - `await act(async () => { await vi.advanceTimersByTimeAsync(1); });`
  - **Ожидание** (после `finally`):
    - `expect(await screen.findByText("Сохранено")).toBeTruthy();`
    - `expect(api.calls).toContainEqual(["update", 1, { data: { format: "python", version: 1, files: { "main.py": "mine" } }, revision: 1 }]);`
  - **Запуск одного теста:** `cd web && npm test -- tests/features/shell/EditorShell.test.tsx -t "saves by itself" --reporter=verbose` (1 passed).
- **Готово, когда:** тест прошёл, остальные тесты файла тоже (ненастоящие таймеры не утекли в них), общая проверка зелёная.
- **Проверка:** общая + `cd web && npm test -- tests/features/shell/EditorShell.test.tsx --reporter=verbose` (весь файл).
- **Коммит:** `Test the autosave of the editor shell after two seconds`

### E8. Тест: открыть другой проект через меню проекта и «Мои проекты» ✅
- **Исполнитель:** haiku
- **Зависит от:** E7 (тот же файл)
- **Файлы:** `web/tests/features/shell/EditorShell.test.tsx`
- **Сделать:** дописать в конец `describe` один тест.
  - **Имя:** `"another project opens from My projects in the project menu"`
  - **Подготовка:** как в E6. Меню проекта — `DropdownMenu` Astryx: клик по кнопке с именем проекта, затем `menuitem`. Строки списка проектов — `ListItem` Astryx, клик по тексту имени открывает проект.
  - **Действие:**
    1. `const { editor } = setup({ projects: [{ id: 1, name: "Дом", text: "saved" }, { id: 2, name: "Башня", text: "tower" }], remembered: 1 });`
    2. `fireEvent.click(await screen.findByRole("button", { name: /Дом/ }));`
    3. `fireEvent.click(await screen.findByRole("menuitem", { name: "Мои проекты" }));`
    4. `fireEvent.click(await screen.findByText("Башня"));`
  - **Ожидание:**
    - `expect(await screen.findByRole("button", { name: /Башня/ })).toBeTruthy();`
    - `expect(editor.text).toBe("tower");`
    - `expect(localStorage.getItem("mcide:project:python:user-1")).toBe("2");`
  - **Запуск одного теста:** `cd web && npm test -- tests/features/shell/EditorShell.test.tsx -t "another project opens" --reporter=verbose` (1 passed).
- **Готово, когда:** тест прошёл, остальные тесты файла тоже, общая проверка зелёная.
- **Проверка:** общая + команда запуска выше.
- **Коммит:** `Test opening another project from the project menu of the editor shell`

### E9. Тест: Ctrl+S у проекта с именем сохраняет без диалога ✅
- **Исполнитель:** haiku
- **Зависит от:** —
- **Файлы:** `web/tests/components/ProjectPanel.test.tsx`
- **Сделать:** дописать в конец `describe("ProjectPanel", …)` один тест.
  - **Имя:** `"Ctrl+S on a named project saves it without asking"`
  - **Подготовка (есть в файле):** `panel(session, state)` — панель в `Theme` и `LocaleProvider initial="ru"`. `fakeSession()` из `./fake-projects.ts` возвращает `{ session, api, editor }`. `api.calls` — список вызовов «сервера» `[kind, id, changes?]`, на пустом «сервере» первый созданный проект получает id 1. В строку `import { fireEvent, render, screen } from "@testing-library/react";` дописать `waitFor`.
  - **Действие:**
    1. `const { session, editor, api } = fakeSession();`
    2. `await session.start();`
    3. `await session.saveAs("Дом");`
    4. `editor.type("new");`
    5. `render(panel(session, session.state()));`
    6. `fireEvent.keyDown(window, { code: "KeyS", ctrlKey: true });`
  - **Ожидание:**
    - `await waitFor(() => expect(api.calls).toContainEqual(["update", 1, { data: { format: "python", version: 1, files: { "main.py": "new" } }, revision: 1 }]));`
    - `expect(screen.queryByLabelText("Название")).toBeNull();`
    - `expect(session.state().status).toBe("saved");`
  - **Запуск одного теста:** `cd web && npm test -- tests/components/ProjectPanel.test.tsx -t "Ctrl\+S on a named project" --reporter=verbose` (1 passed).
- **Готово, когда:** тест прошёл, остальные тесты файла тоже, общая проверка зелёная.
- **Проверка:** общая + команда запуска выше.
- **Коммит:** `Test Ctrl+S on a named project`

### E10. Тест: «Новый проект» при несохранённой работе спрашивает ✅
- **Исполнитель:** haiku
- **Зависит от:** E9 (тот же файл)
- **Файлы:** `web/tests/components/ProjectPanel.test.tsx`
- **Сделать:** дописать в конец `describe` один тест.
  - **Имя:** `"New project asks before losing unsaved work"`
  - **Подготовка:** как в E9. `editor.text` — текст в редакторе. `fakeEditor().adapter.reset()` ставит его в `"start"`. Меню проекта — `DropdownMenu` Astryx: клик по кнопке «Без названия», затем `menuitem`. В строку `import { describe, expect, it } from "vitest";` дописать `onTestFinished` и `vi`.
  - **Действие:**
    1. `const { session, editor } = fakeSession();`
    2. `await session.start();`
    3. `editor.type("mine");`
    4. `render(panel(session, session.state()));`
    5. `const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);`
    6. `onTestFinished(() => confirm.mockRestore());`
    7. `fireEvent.click(screen.getByRole("button", { name: /Без названия/ }));`
    8. `fireEvent.click(await screen.findByRole("menuitem", { name: "Новый проект" }));`
  - **Ожидание:**
    - `expect(confirm).toHaveBeenCalledWith("Эта программа не сохранена и пропадёт. Продолжить?");`
    - `expect(editor.text).toBe("mine");`
  - **Запуск одного теста:** `cd web && npm test -- tests/components/ProjectPanel.test.tsx -t "New project asks" --reporter=verbose` (1 passed).
- **Готово, когда:** тест прошёл, остальные тесты файла тоже, общая проверка зелёная.
- **Проверка:** общая + команда запуска выше.
- **Коммит:** `Test that New project asks before losing unsaved work`

### E11. Тест: уход со страницы с несохранённой работой ✅
- **Исполнитель:** haiku
- **Зависит от:** E10 (тот же файл)
- **Файлы:** `web/tests/components/ProjectPanel.test.tsx`
- **Сделать:** дописать в конец `describe` один тест. Панель вешает на `window` обработчик `beforeunload`: при несохранённой работе он вызывает `preventDefault()`, и браузер спрашивает.
  - **Имя:** `"leaving the page asks only when there is unsaved work"`
  - **Подготовка:** как в E9. Новых импортов не нужно.
  - **Действие и ожидание:**
    1. `const { session, editor } = fakeSession();`
    2. `await session.start();`
    3. `render(panel(session, session.state()));`
    4. `const clean = new Event("beforeunload", { cancelable: true });`
    5. `window.dispatchEvent(clean);`
    6. `expect(clean.defaultPrevented).toBe(false);`
    7. `editor.type("mine");`
    8. `const dirty = new Event("beforeunload", { cancelable: true });`
    9. `window.dispatchEvent(dirty);`
    10. `expect(dirty.defaultPrevented).toBe(true);`
  - **Запуск одного теста:** `cd web && npm test -- tests/components/ProjectPanel.test.tsx -t "leaving the page" --reporter=verbose` (1 passed).
- **Готово, когда:** тест прошёл, остальные тесты файла тоже, общая проверка зелёная.
- **Проверка:** общая + команда запуска выше.
- **Коммит:** `Test the warning on leaving with unsaved work`

### E12. Тест: переименовать проект в «Мои проекты» ✅
- **Исполнитель:** haiku
- **Зависит от:** —
- **Файлы:** `web/tests/components/ProjectsDialog.test.tsx`
- **Сделать:** дописать в конец `describe("ProjectsDialog", …)` один тест.
  - **Имя:** `"renaming a project renames it in the list and keeps the dialog open"`
  - **Подготовка (есть в файле):**
    - `await setup()` — сессия на подделках с проектами 1 «Дом» и 2 «Башня» и диалог. Возвращает `{ session, api, editor, ref }`, `ref.current` — `ProjectsDialogHandle` (`showList()`, `isOpen()`).
    - `afterEach` восстанавливает подмены `vi`.
    - У каждой строки списка кнопки «Переименовать» и «Удалить» (`IconButton`). У формы имени кнопка отправки тоже называется «Переименовать», поэтому её ищем внутри `<form>`.
    - В строку `import { act, fireEvent, render, screen } from "@testing-library/react";` дописать `within`.
  - **Действие:**
    1. `const { ref, api } = await setup();`
    2. `await act(async () => ref.current!.showList());`
    3. `await screen.findByText("Дом");`
    4. `fireEvent.click(screen.getAllByRole("button", { name: "Переименовать" })[0]!);`
    5. `const field = await screen.findByLabelText("Название");`
    6. `expect(field).toHaveValue("Дом");`
    7. `fireEvent.change(field, { target: { value: "Дворец" } });`
    8. `await act(async () => fireEvent.click(within(field.closest("form")!).getByRole("button", { name: "Переименовать" })));`
  - **Ожидание:**
    - `expect(await screen.findByText("Дворец")).toBeTruthy();`
    - `expect(api.projects.get(1)!.name).toBe("Дворец");`
    - `expect(ref.current!.isOpen()).toBe(true);`
    - `expect(screen.queryByLabelText("Название")).toBeNull();` (форма имени скрылась)
  - **Запуск одного теста:** `cd web && npm test -- tests/components/ProjectsDialog.test.tsx -t "renaming a project" --reporter=verbose` (1 passed).
- **Готово, когда:** тест прошёл, остальные тесты файла тоже, общая проверка зелёная.
- **Проверка:** общая + команда запуска выше.
- **Коммит:** `Test renaming a project in My projects`

### E13. Тест: удалить проект, если ученик согласился ✅
- **Исполнитель:** haiku
- **Зависит от:** E12 (тот же файл)
- **Файлы:** `web/tests/components/ProjectsDialog.test.tsx`
- **Сделать:** дописать в конец `describe` один тест. Отказ от удаления уже проверяет тест D5 `"deleting asks first"`. Здесь — согласие.
  - **Имя:** `"deleting after yes removes the project from the list"`
  - **Подготовка:** как в E12. `api.calls` — список вызовов «сервера» `[kind, id]`. В строку импорта из `@testing-library/react` дописать `waitFor`.
  - **Действие:**
    1. `const { ref, api } = await setup();`
    2. `await act(async () => ref.current!.showList());`
    3. `await screen.findByText("Дом");`
    4. `vi.spyOn(window, "confirm").mockReturnValue(true);`
    5. `await act(async () => fireEvent.click(screen.getAllByRole("button", { name: "Удалить" })[0]!));`
  - **Ожидание:**
    - `await waitFor(() => expect(screen.queryByText("Дом")).toBeNull());`
    - `expect(api.calls).toContainEqual(["remove", 1]);`
    - `expect(screen.getByText("Башня")).toBeTruthy();`
  - **Запуск одного теста:** `cd web && npm test -- tests/components/ProjectsDialog.test.tsx -t "deleting after yes" --reporter=verbose` (1 passed).
- **Готово, когда:** тест прошёл, остальные тесты файла тоже, общая проверка зелёная.
- **Проверка:** общая + команда запуска выше.
- **Коммит:** `Test deleting a project after the student agrees`

---

## Исправления после аудита E

Находки 1–3 из `docs/audits/react-phase4-E.md`. Файлы не пересекаются.

### EF1. E10: дождаться «Нового проекта», прежде чем проверять работу ✅
- **Исполнитель:** sonnet
- **Зависит от:** —
- **Файлы:** `web/tests/components/ProjectPanel.test.tsx`
- **Сделать:** в тесте E10 клик по `menuitem` «Новый проект» обернуть в `await act(async () => …)` (`act` — в импорт), чтобы `session.newProject()` успел дойти до `adapter.reset()` после `await flush()`. Проверить подменой: в `ProjectsDialog.tsx` `|| window.confirm(text.confirmDiscard)` → `|| (window.confirm(text.confirmDiscard), true)` — тест падает (`expected 'start' to be 'mine'`); вернуть код.
- **Готово, когда:** тест ловит подмену и проходит на текущем коде; общая проверка зелёная.
- **Проверка:** общая + `cd web && npm test -- tests/components/ProjectPanel.test.tsx --reporter=verbose`
- **Коммит:** `Wait for New project before checking the work stays`

### EF2. Тест: цвет точки Python ✅
- **Исполнитель:** haiku
- **Зависит от:** —
- **Файлы:** `web/tests/components/RunButton.test.tsx`
- **Сделать:** один тест `"the Python dot is red on error and green when ready"`: отрендерить `PythonStatus` с `state="error"` и `state="ready"` и `StatusDot` Astryx с `variant="error"` / `variant="success"` (те же импорты, что в `PythonStatus.tsx`); `className` точки у `error` совпадает с `StatusDot variant="error"`, у `ready` — с `variant="success"`, и они различаются. Проверить подменой `error: "success"` в `VARIANTS` (`PythonStatus.tsx:7`) — тест падает; вернуть.
- **Готово, когда:** тест проходит и ловит подмену.
- **Проверка:** `cd web && npm test -- tests/components/RunButton.test.tsx --reporter=verbose`
- **Коммит:** `Test the colour of the Python dot`

Находка 3 (`focus return` в тесте D5): в живой странице (F1) после сохранения диалог закрывается и фокус не теряется — только в тесте; запись в `docs/bugs-found.md` не нужна, не исправляем.

## Группа F. Закрытие (оркестратор)

### F1. Проверка вручную в браузере ✅
- **Исполнитель:** opus
- **Зависит от:** D7, E
- **Файлы:** — (временная страница не коммитится); при находках — `docs/bugs-found.md`
- **Сделать:** запустить `uv run uvicorn main:app` и `cd web && npm run dev` (или `npm run build` и `http://localhost:8000/next/`). Бэкенд — с `registration_invite_required = true` (`app/config.py`, по умолчанию так) и кодами из `uv run python -m app.cli create-invite --count 3`.
  - **`/next/`:** главная на Astryx. Русский текст набран Inter: в DevTools → Computed → Rendered Fonts — `Inter Variable`, не системный шрифт. Ошибок COEP в консоли нет. ru ↔ pt-br меняется сразу и запоминается. Карточки ведут на старые `/blocks` и `/ide`. Проверить в светлой и тёмной теме ОС.
  - **`/next/login`:**
    - неверный пароль;
    - вход → `/next/`;
    - `#register` с пустым кодом, с неверным и с кодом из `create-invite` → вход;
    - всё то же на pt-br;
    - при остановленном API — понятная ошибка и «Попробовать ещё раз».
  - **Временный маршрут без коммита:** под `RequireSession` страница `EditorShell` вокруг `TextArea` Astryx (`load` сразу успешен, `getFiles` берёт текст, `project` — адаптер `python` с отпиской в `onChange`). Проверить:
    - без входа — редирект на `/next/login?next=…` и обратно;
    - «Загрузка Python…» → «Python готов»;
    - `print`;
    - «Стоп» на `while True: pass` и на `mc.wait(5)`;
    - меню аккаунта: язык меняется без перезагрузки, текст в поле остаётся; «Выйти» → `/next/login`;
    - меню проекта: «Сохранить» (Ctrl+S) с именем, **автосохранение через 2 с**, «Мои проекты», переименование, удаление;
    - 409 в двух вкладках;
    - узкое окно.

    Затем убрать маршрут: `git status` по `web/` чистый.
- **Сделано (2026-12-09):** ✅. Отдельный API на `:8001` (SQLite в scratchpad, Redis db 15, плагин отключён, `COOKIE_SECURE=false`) — Docker-стек беты на `:8000` не трогали; headless Chrome через DevTools-протокол; временный маршрут `/probe` удалён. Работает: изоляция (`crossOriginIsolated`), Inter с кириллицей, ru ↔ pt-br без перезагрузки и запоминается, светлая и тёмная тема, карточки → `/blocks`, `/ide`; вход (неверный пароль — понятная ошибка), регистрация с пустым, неверным, использованным и верным кодом на ru и pt-br, `?next=` возвращает на страницу; редирект без входа; `print`; «Стоп» на `while True` и `mc.wait(5)` (< 0,3 с с учётом опроса); язык в меню аккаунта без перезагрузки, текст остаётся; «Выйти»; Ctrl+S с запросом имени и без него, автосохранение через 2 с (`PATCH`), «Мои проекты», переименование, удаление (работа остаётся как новая), 409 — красный статус и подсказка, работа на месте; после входа открывается запомненный проект; узкое окно 400 px без горизонтальной прокрутки; при остановленном API — ошибка и «Попробовать ещё раз». Два `/api/auth/refresh` при загрузке без входа — задуманный повтор после 401 (`core/auth.ts`). Замечания — в `docs/bugs-found.md`: необработанный `KeyboardInterrupt` в консоли браузера после «Стоп»; английский текст `Sign-in check failed: HTTP 502` в русской ошибке сессии.
- **Готово, когда:** всё работает как на старых страницах, кроме изменений из «Решений». Расхождения записаны: баг — в `bugs-found.md`, ошибка переноса — задание в группе исправлений.

### F2. Документы ✅
- **Исполнитель:** opus
- **Зависит от:** F1 и итоговый аудит без `important`
- **Файлы:** `docs/PLAN_react_migration.md`, `docs/PLAN.md`, `CLAUDE.md`, `docs/design.md`
- **Сделать:**
  - статус и итог фазы 4 в `PLAN_react_migration.md` и `docs/PLAN.md`;
  - `CLAUDE.md`: структура `web/src` (`shared/i18n.tsx`, `shared/app-link.tsx`, `components/`, `features/{auth,home,shell}`, `themes/school/`). В «Стеке» — Astryx и тема `school` (Inter). Блок Astryx не трогать;
  - `docs/design.md`: React-фронт использует Astryx с темой `school` (`web/src/themes/school/`). «Слои» и `school.css` описывают старые страницы до фазы 7. Смысл цветов (зелёный — пуск, красный — стоп и ошибка, жёлтый — ожидание) держится вариантами Astryx (`primary`/`destructive`, `StatusDot`, токены `--color-warning`/`--color-error`);
  - португальские тексты A7 и B3 показать Максиму на вычитку.

  Изменения `CLAUDE.md` показать Максиму.
- Аудиты групп и итоговый делает `auditor`, отчёты — `docs/audits/react-phase4-<группа>.md` и `react-phase4-final.md`. После закрытия этот файл переезжает в `docs/plans/done/`.
