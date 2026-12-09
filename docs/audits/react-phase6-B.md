# Аудит: react-phase6, группа B (e4aa778..59fa654)

Итог: ❌ есть important

Проверки `web/` шли на снимке `59fa654` (`git archive` во временную папку, `node_modules` — junction на `web/node_modules`), потому что в рабочей копии параллельно шла группа C. Python и старый фронт группа не трогала (`git diff --stat e4aa778..59fa654 -- . ':!web' ':!docs'` пуст), их проверял в рабочей копии.

## Прогон
- `uv run pytest` — 446 прошло, 0 упало, 0 пропущено.
- `npm test` (корень, `tests/js`) — 838 прошло, 0 упало, 0 пропущено.
- `cd web && npm run typecheck` — без ошибок.
- `cd web && npm run lint` — без ошибок.
- `cd web && npm run format:check` — «All matched files use Prettier code style!».
- `cd web && npm test`, три полных прогона на `59fa654`:
  - 1: 1008 прошло, 1 упал (параллельно шли pytest и `npm test` в корне);
  - 2: 1008 прошло, 1 упал (машина почти не нагружена);
  - 3: 1009 прошло, 0 упало.

  - для сравнения: один полный прогон на текущем HEAD `245cdcc` (с группой C) — 1016 прошло, 0 упало.

  Оба раза падал `BlocksPage > Start sends the program of the blocks as main.py`: `Unable to find role="button" and name /Чат/` за 5,9–7,2 с. На панели ещё «Без названия», то есть страница не успела загрузиться (это не гонка с `remembered`). Если запустить только этот файл (`npm test -- tests/features/blocks/BlocksPage.test.tsx`), 2 из 2 проходят. Это находка 1.
- `cd web && npm run build` — без «Some chunks are larger»:
  - `index` 39,26 kB, `react` 313,88 kB, `astryx` 1064,68 kB, `blockly` 956,31 kB, `BlocksPage` 144,12 kB;
  - `grep -c blockly web/dist/index.html` = 0;
  - во входном `index-*.js` `blocklyToolboxCategoryLabel` встречается 0 раз, `grep -l` находит его в `BlocksPage-*.js` и `blockly-*.js`;
  - `index.html` заранее грузит (`modulepreload`) только `rolldown-runtime`, `react` и `astryx`.
- `npm run gen` не нужен: API не менялся.
- Пробный тест (не в репозитории, `leave-probe.test.tsx` во временной папке) — находка 2. С уходом по ссылке: `update` 0 раз. Без ухода (контрольный): `update` 1 раз.

## Механика
- Коммиты:
  - B1 — `2c4f54d`, B2 — `5bf5b27`, B3 — `63d57ed`, B4 — `7fc5849`, B5 — `c6c4efc`;
  - записи статусов — `620d697`, `b3f9247`, `0929773`, `9df66af`, `59fa654`;
  - строка в `bugs-found.md` — `bb38db9`.

  Сообщения на английском, у всех есть `Co-Authored-By:`.
- В коммитах B1, B2, B3 и B5 только файлы из «Файлы» задания. B4 трогает ещё `App.tsx`, `shared/app-link.tsx`, `tests/render.tsx` и `tests/shared/app-link.test.tsx`: это решение оркестратора, оно записано под B4.
- В файле заданий у B1–B5 стоит ✅, это совпадает с коммитами.
- Чек-листы «Соглашений» (команды, коды ошибок, `mc`, блоки) к этой группе не относятся: новых блоков, команд и кодов нет.

## Отступления из промпта
- **B1, ошибка строки без блока.** Тест проверяет `technical` и значок на `mc_when_run`, но не русский текст. Это обоснованно: `static/js/constructor/errors.js:335` (`context.arg ?? details.field`) подставляет сырое `text`, и новый код (`blocks-editor.ts`, `explainError`) переносит это 1-в-1. Строка в `docs/bugs-found.md` верная.

  Сравнение `blockTexts` в тесте проекта: тень `text` считается блоком, сравнение «до/после» от этого не слабее.
- **B3, `export { blockTexts, messageProject, setup, warningOf }`.** Временный экспорт ради lint. Его уже убрал `35ca213` (группа C), то есть за пределами этого диапазона.
- **B4.**
  - У `ClickableCard` действительно нет `as`: он берёт `useLinkComponent()` без аргумента (`node_modules/@astryxdesign/core/dist/ClickableCard/ClickableCard.js:210`).
  - `useLinkComponent(as)` выбирает `as ?? ctx.component ?? 'a'` (`Link/useLinkComponent.js`). Поэтому `as={AppLink}` в `LoginPage.tsx:289` и `EditorShell.tsx:151` по-прежнему сильнее `LinkProvider`. Их тесты зелёные.
  - Других ссылок Astryx с `href` в `web/src` нет (`grep -rn href web/src`). Под `LinkProvider` изменились только две карточки главной:
    - McConstructor теперь Link роутера (`/next/blocks`), так и задумано;
    - Python IDE — `<a href="{origin}/ide">`, то есть та же старая страница, что и раньше.

  `SafeLink` передаёт адаптеру и `href`, и `to`, и `LinkAdapter` это обрабатывает.
- **B5.** Порог 1200 kB, `astryx` — 1064,68 kB, запас около 135 kB. В «Что уже есть» была оценка около 890 kB. Пока это не ошибка (nit 5).

## Находки
| # | Уровень | Задание | Где | Что не так | Как проверить | Предлагаемое задание для исправления |
|---|---|---|---|---|---|---|
| 1 | important | B3 | `web/tests/features/blocks/BlocksPage.test.tsx:111` (на `59fa654`) | В полном `npm test` первый `findByRole` теста «Start sends…» не дожидается страницы за 5 с: загрузка ленивой страницы и Blockly в jsdom под нагрузкой дольше. Общая проверка у головы группы падала в 2 из 3 полных прогонов, а с тестами группы C (они ждут так же) таких мест больше. В `35ca213` (C) добавлено `configure({ asyncUtilTimeout: 5_000 })`, но `tests/blockly-dom.ts:32` уже ставит те же 5000, так что ожидание не изменилось (один полный прогон на `245cdcc` зелёный, этого мало, чтобы считать, что тест больше не мигает) | `cd web && npm test` 2–3 раза подряд; в выводе `× … Start sends the program of the blocks as main.py`, `Unable to find role="button" and name /Чат/` | sonnet: `web/tests/features/blocks/BlocksPage.test.tsx`. Дать первому ожиданию загрузки страницы явный запас: `findByRole(…, {}, { timeout: 15_000 })` или общий помощник `pageLoaded()` с таким таймаутом для всех тестов файла. Проверка: три полных `npm test` подряд зелёные |
| 2 | important | B3 (маршрут), B4 | `web/src/features/shell/EditorShell.tsx:132-137` (`projectSession.dispose()` отменяет автосохранение), `EditorShell.tsx:151` (`TopNavHeading as={AppLink}`) | С `/blocks` теперь можно уйти внутри SPA: «Atlantic School» в шапке ведёт на `/` через роутер. Уход не спрашивает о несохранённой работе: `beforeunload` из `ProjectPanel.tsx:56` при навигации роутера не срабатывает. Изменение именованного проекта, не дождавшееся автосохранения (2 с), теряется: `dispose` снимает таймер и ничего не сохраняет. Безымянная программа пропадает целиком. На старой `/blocks` (`static/blocks.html:16`, `<a href="/">`) была перезагрузка, и `beforeunload` спрашивал (`static/js/shared/project-panel.js:242`). Нарушено правило 1 «поведение 1-в-1» | Пробный тест в `web/tests/features/blocks/`. `setup` с проектом «Чат» и `remembered: 1`; маршрут `/` → `<p>home</p>`. `Blockly.serialization.blocks.append({ type: "mc_message" }, Blockly.common.getMainWorkspace())`, дождаться «Есть изменения», клик по ссылке «Atlantic School», подождать 2,5 с. В `api.calls` нет `update` (без клика — 1 `update`). Вручную: `/next/blocks`, сдвинуть блок, сразу нажать «Atlantic School», вернуться — изменения нет | opus (решение) → sonnet. Варианты: `useBlocker` в `web/src/components/ProjectPanel.tsx` с тем же `confirm`, что и при «Новый проект», когда `hasUnsavedWork()`; и/или сохранять отложенное изменение именованного проекта при уходе (`project-session.ts`: `dispose` с `flush`, вызов из `EditorShell.tsx`). Тест — в `web/tests/features/blocks/BlocksPage.test.tsx` или `web/tests/components/ProjectPanel.test.tsx`. Можно отложить до D1 или фазы 5, но тогда записать в план |
| 3 | nit | B4 | `web/tests/features/home/HomePage.test.tsx` (тест «the Python IDE card is a plain link…») | `expect(href).not.toContain("/next/")` всегда истинно: `renderRoutes` создаёт роутер без `basename` (`web/tests/render.tsx:46-58`). Важную часть (`<a>`, а не Link роутера) проверяет `web/tests/shared/app-link.test.tsx` с `basename: "/next"`, так что тест просто лишний | Прочитать `renderRoutes`: `createMemoryRouter(..., { initialEntries: [path] })` без `basename` | haiku: `web/tests/features/home/HomePage.test.tsx`. Убрать тест или проверить, что клик по карточке не меняет `router.state.location` |
| 4 | nit | B4 | `web/src/shared/app-link.tsx:26` | Если адаптер получил только `to` и это не путь приложения, рисуется `<a href={undefined}>`: в ветке берётся `href`, а не `target`. Сейчас Astryx всегда передаёт и `href`, и `to` (`createSafeLink`), поэтому на работу это не влияет | Прочитать `LinkAdapter`: `const target = to ?? href; … return <a href={href} …/>` | haiku: `web/src/shared/app-link.tsx`. `<a href={target} …/>` и тест в `web/tests/shared/app-link.test.tsx` |
| 5 | nit | B5 | `web/vite.config.ts` (`chunkSizeWarningLimit: 1200`) | Чанк `astryx` 1064,68 kB, а не около 890 kB, как в «Что уже есть». До порога около 135 kB: после обновления Astryx или новых компонентов предупреждение вернётся | `cd web && npm run build`, строка `astryx-*.js` | Действий не нужно. Оркестратору: в D2 записать реальный размер в документ сборки |

Прочие проверки без находок:
- Перенос `main.js` 1-в-1. Отличия — только из «Решений»: нет черновика, язык меняется без перезагрузки, Blockly из npm, `onChange` с отпиской, `dispose`.
- Настоящий импорт Blockly есть только в `blockly-kit.ts`.
- Нет `innerHTML`, `dangerouslySetInnerHTML`, `any`, `@ts-ignore`, `.only`, `.skip`, `eslint-disable` в файлах группы.
- Снапшоты и `core/constructor/**` не менялись.
- `setLocale` после `replaceWorkspace` шлёт события изменения. Проверил: `project-session` тогда сохраняет тот же JSON, и статус остаётся «saved», так что вреда нет.
- `createErrorMarker` не вешает слушателей, поэтому новый маркер в `setLocale` ничего не оставляет за собой.

Вне диапазона (для сведения оркестратору): коммиты группы C `7eeb25a` и `fb46d74` не проходят `prettier --check` по `web/tests/features/blocks/BlocksPage.test.tsx`. Исправлено в `35ca213`, на `245cdcc` формат чистый.

## Повторный аудит (a028323..d8354a5)

Итог: ✅ можно закрывать. Находки 1–4 закрыты, 5 по плану ждёт D2.

Полные проверки шли в рабочей копии на `d8354a5`, мутации — в снимке `d8354a5` (подробно — в `docs/audits/react-phase6-C.md`). Параллельные коммиты оркестратора `51d82ac`, `97d25bb`, `f195aec` (проверка в браузере) в этот повторный аудит не входят.

### Прогон
- `uv run pytest` — 446 прошло, 0 упало, 0 пропущено.
- `npm test` (корень) — 838 прошло, 0 упало, 0 пропущено.
- `cd web && npm run typecheck`, `npm run lint` — без ошибок. `npm run format:check` — чисто.
- `cd web && npm test`, три полных прогона подряд: 1020/0, 1020/0, 1020/0 (прошло/упало; 109,5 с, 102,9 с, 93,9 с).
- `cd web && npm run build` — собралось, без «Some chunks are larger»; `astryx` по-прежнему 1064,68 kB (nit 5).

### Механика
- BF1 `869d066` — только `web/tests/features/blocks/BlocksPage.test.tsx`.
- BF2 `523b0ba` — только `web/src/components/ProjectPanel.tsx` и `web/tests/components/ProjectPanel.test.tsx`.
- Мелкие находки 3, 4 — `79d03c5` (оркестратор): `web/src/shared/app-link.tsx`, `web/tests/features/home/HomePage.test.tsx`, `web/tests/shared/app-link.test.tsx`.

Всё по «Файлам» заданий, сообщения на английском, есть `Co-Authored-By:`. Статусы ✅ у BF1 и BF2 (`d8354a5`) совпадают с коммитами.

### Находка 1 (BF1) — закрыта
- `configure({ asyncUtilTimeout: 5_000 })` и импорты `configure`, `getConfig`, `beforeAll`, `afterAll` удалены.
- Помощник `pageLoaded(name, role?)` ждёт с `{ timeout: 15_000 }`. Через него идёт первое ожидание каждого из 9 тестов файла, остальные ожидания не тронуты.
- Таймаут `describe` — 20 с, это больше 15 с.
- Три полных `npm test` подряд зелёные (см. «Прогон»).

### Находка 2 (BF2) — закрыта
- `useBlocker` в `ProjectPanel.tsx:71-84`: блокирует, когда `session.hasUnsavedWork()` и `pathname` меняется. При `blocked` — `window.confirm(text.confirmDiscard)`, затем `proceed()` или `reset()`. Оба роутера приложения — data router (`App.tsx` — `createBrowserRouter`, `tests/render.tsx` — `createMemoryRouter`), других мест с `ProjectPanel` нет (только `EditorShell.tsx:152`).
- Мутации (по одной, с точным возвратом; `npm test -- tests/components/ProjectPanel.test.tsx`):
  - предикат `useBlocker` → `false`: падают тесты «…asks and stays when refused» и «…leaves when confirmed»;
  - без `session.hasUnsavedWork() &&`: падает «…leaves without a question when the work is saved»;
  - без `currentLocation.pathname !== nextLocation.pathname`: закоммиченные тесты не падают, падает только мой пробный тест (nit 6);
  - без `window.addEventListener("beforeunload", …)`: падает старый «leaving the page asks only when there is unsaved work». `beforeunload` работает как раньше, код его не менялся.
- Переход в пределах той же страницы не спрашивает. Пробный тест (не в репозитории): несохранённая работа, `Link to="/editor?tab=2#x"` с `/editor`. На `d8354a5` `search` стал `?tab=2`, `confirm` не вызван.
- Остальные тесты `ProjectPanel` (обёртка `panel()` теперь с `createMemoryRouter`), `EditorShell` и `BlocksPage` зелёные во всех трёх полных прогонах.

### Мелкие находки 3, 4 (`79d03c5`) — закрыты
- 3: тест карточки Python IDE проверяет `href` = `${location.origin}/ide`. Мутация `HomePage.tsx`: `href={serverPage("/ide")}` → `href="/ide"`. Падает этот тест (и старый «offers both modes, in Russian»): `href` получается `/ide`, а не `http://localhost:3000/ide`.
- 4: `LinkAdapter` рисует `<a href={target}>`. Мутация обратно на `href={href}`: падает новый тест «a full URL given only as `to` keeps its address».

### Находки повторного аудита
| # | Уровень | Задание | Где | Что не так | Как проверить | Предлагаемое задание для исправления |
|---|---|---|---|---|---|---|
| 6 | nit | BF2 | `web/tests/components/ProjectPanel.test.tsx` | Правило «переход внутри той же страницы (тот же `pathname`) не блокировать» реализовано (`ProjectPanel.tsx:73`), но тестом не закреплено. Без условия по `pathname` все закоммиченные тесты зелёные | В снимке убрать `&& currentLocation.pathname !== nextLocation.pathname` в `ProjectPanel.tsx`, затем `npm test -- tests/components/ProjectPanel.test.tsx`: 10/10 зелёные | haiku: `web/tests/components/ProjectPanel.test.tsx`. Тест «a link to the same page with unsaved work does not ask»: `renderRoutes` с `/editor`, на нём `ProjectPanel` и `<Link to="/editor?tab=2">`; несохранённая работа, `confirm` → false. После клика `router.state.location.search === "?tab=2"`, `confirm` не вызван. Проверить мутацией выше |
