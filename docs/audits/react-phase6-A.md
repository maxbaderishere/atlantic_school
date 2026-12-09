# Аудит: react-phase6, группа A (0777d13..31a6a75)

Итог: ✅ можно закрывать

## Объём

- 6 коммитов: A2 `1dda891`, A1 `3010fd1`, A3 `6b8d8bd`, A5 `49abc48`, A4 `e88406b`, статусы `31a6a75`. Сообщения совпадают с полем «Коммит» заданий, все на английском, у всех есть `Co-Authored-By:` (A1–A5 — Sonnet, статусы — Opus).
- Файлы коммитов совпадают с «Файлами» заданий. Единственное отличие: A1 (`3010fd1`) ещё меняет `web/src/core/constructor/blocks/entities/spawn-entity.ts`, там `DEFAULT_VARIABLE` стал `export`. Это решение оркестратора, см. nit 1.
- `static/`, `tests/js/`, `app/`, `pylib/`, `web/src/api/*` и корневой `package.json` не менялись. API не менялся, `npm run gen` не нужен.
- В `31a6a75` у A1–A5 стоит ✅, других изменений в коммите нет.

## Прогон

- `cd web && npm run typecheck`: 0 ошибок.
- `cd web && npm run lint`: 0 ошибок.
- `cd web && npm run format:check`: всё отформатировано.
- `cd web && npm test`, первый прогон (холодный): 40 файлов, 985 прошло / 0 упало / 0 пропущено.
- `cd web && npm test`, одновременно с `uv run pytest` и корневым `npm test` (под нагрузкой): 985 прошло / 0 упало / 0 пропущено. Таймаут фазы 4 в этих двух прогонах не воспроизвёлся (см. находку 2).
- `cd web && npm test -- <localize, workspace, error-marker, EditorShell> --reporter=verbose`: 31 прошло / 0 упало. Новые тесты: localize — 4, workspace — 6, error-marker — 5, EditorShell — 2.
- `cd web && npm run build`: собирается. `index-*.js` весит 1064 kB, Vite предупреждает о чанке больше 500 kB. Так и должно быть до B5.
- `diff <(ls web/dist/blockly-media) <(ls web/node_modules/blockly/media)`: пусто, 16 файлов. В `dist/index.html` нет ссылок на `blockly-media`.
- Dev-сервер (`npx vite --port 5199`, после проверки остановлен):
  - `curl -sI …/next/blockly-media/sprites.svg` → `200`, `Content-Type: image/svg+xml`, `Cross-Origin-Embedder-Policy: require-corp`, `Cross-Origin-Opener-Policy: same-origin`;
  - `click.mp3` → `audio/mpeg`;
  - `nope.svg` → SPA-`index.html`, а не файл Blockly;
  - `..%2F..%2Fpackage.json` → html (обход пути не проходит: `basename` и проверка по списку файлов папки).
- `uv run pytest`: 446 прошло / 0 упало / 0 пропущено.
- `npm test` (корень): 838 прошло / 0 упало / 0 пропущено.
- Docker-стек не трогал.

## Отклонения исполнителей

1. **A1, нейтральное имя переменной в тесте «same Python in both languages».** Принимаю.
   - Блок `mc_spawn_entity` создаёт переменную с именем на языке страницы (`существо` / `criatura`). Поэтому Python примеров на двух языках законно отличается только этим именем.
   - Замена идёт по границе слова (`\p{L}\p{N}_`) и только по двум значениям `DEFAULT_VARIABLE`, остальной код сравнивается побайтно. Для остальных примеров тест не ослаблен.
   - Экспорт из модуля блока ничего не ломает: `blocks/index.ts` берёт только `default`, `contract.test.ts` зелёный.
2. **A2, COOP/COEP в middleware и SPA-ответ на отсутствующий файл.** Принимаю.
   - Middleware из `configureServer` стоит до внутренних middleware Vite, поэтому `server.headers` к его ответам не применяются. Без своих заголовков файлы отдавались бы без COEP. Проверено `curl`: заголовки есть.
   - На отсутствующий файл production (`app/routers/web_router.py`) тоже отвечает `index.html` любого пути под `/next/`. Dev ведёт себя так же. Условие «Готово, когда» («не отдаёт файл Blockly») выполнено.
3. **A3, подмена `fetch` для `/blockly-media/` в `tests/blockly-dom.ts`.** Принимаю.
   - При `inject` Blockly грузит звуки через `fetch` по относительному URL. В Node это отклонённый промис, то есть необработанная ошибка в прогоне.
   - Подмена касается только строк с `/blockly-media/`, остальное уходит в настоящий `fetch`. Живёт только в тестовых файлах, которые импортируют `blockly-dom.ts`.
4. **A4, выделение по классу `blocklySelected` и проверка переноса без «≤ 48».** Принимаю, с nit 3.
   - Выделение: `block.select()` вызывается как в старом `error-marker.js`. Тест проверяет класс у `mc_message` и его отсутствие у `mc_when_run`, этого достаточно. Видно ли выделение в браузере, проверяет D1.
   - Перенос: проверил на Blockly 13.5.0. `Blockly.utils.string.wrap("слово "×20, 48)` даёт 2 строки по 59 символов. Это `wrap` Blockly, а не порт: старый файл ведёт себя так же.

## Смысл

- **A1.**
  - `localizeBlocks` — цикл `Msg` / `delete Blockly.Blocks[type]` / `defineBlocksWithJsonArray` / `recolourBuiltin`.
  - `installBlocks` — `localizeBlocks`, затем `WeakSet tuned`, и обёртки генераторов ставятся один раз. `isCommand` считается по `definition` того же языка.
  - Расширений и мутаторов, которые при повторной регистрации бросили бы ошибку, в `core/constructor` нет (`Extensions.register` не найден).
  - `programs`, `examples` и `contract` зелёные, снапшоты не тронуты.
- **A2.** По заданию. Имена в сборке без хеша, `BLOCKLY_MEDIA_URL` берётся от `BASE_URL`.
- **A3.**
  - Перенос `workspace.js` 1-в-1: `inject`, `disableOrphans`, `load` с запасным `STARTER`, `ResizeObserver`.
  - Отличия ровно те, что в задании: тема на `var(--color-…)`, литералы курсора и сетки с комментарием, Inter, `Css.register` один раз, `media` параметром, `OpenWorkspace.dispose`.
  - В `defineTheme` дописано `name: THEME_NAME`, на поведение это не влияет.
  - Импорт Blockly во время выполнения — только `import type`.
- **A4.** Перенос 1-в-1. Отличия только заданные: `IconType.WARNING`, вызовы без `?.`, `BlockSvg`.
- **A5.** `page.dispose?.()` вызывается в очистке после `runSession.dispose()`. Тест StrictMode проверяет порядок `load → dispose → load` (`tests/render.tsx` рендерит в `<StrictMode>`).
- **Инварианты.**
  - Главный поток не блокируется.
  - Вывода ученика через `innerHTML` нет.
  - Ресурсов с CDN больше нет: медиа своего origin.
  - Python ученику не показывается.
  - `any`, `@ts-ignore`, `.only` и `.skip` в новых файлах не найдены.

## Находки

| # | Уровень | Задание | Где | Что не так | Как проверить | Предлагаемое задание для исправления |
|---|---|---|---|---|---|---|
| 1 | nit | A1 | `web/src/core/constructor/blocks/entities/spawn-entity.ts:7` | Коммит A1 меняет файл, которого нет в «Файлах» A1 (`export const DEFAULT_VARIABLE`). Это решение оркестратора, по существу верное, но в задании не записано | `git show --stat 3010fd1` | Исправлять код не нужно. Оркестратору — дописать файл в «Файлы» A1 в `docs/PLAN_react_phase6_tasks.md` при переносе плана в `plans/done` |
| 2 | nit | — (с фазы 4) | `web/vite.config.ts:77-82` (блок `test`) | Нет `testTimeout`, у vitest по умолчанию 5000 мс. В `docs/audits/react-phase4-CD.md` под нагрузкой `EditorShell … Start is enabled once Python and the editor are ready` упал на 5210 мс. Оркестратор говорит, что после правок 1–2 случайных UI-теста регулярно падают с `TestTimeoutError`. Файлы с Blockly уже получают по 20 с через `describe(…, { timeout: 20_000 })`, остальные UI-тесты — нет. В этом аудите не воспроизвелось: 2 полных прогона, один одновременно с `uv run pytest` и корневым `npm test`, 0 падений | `cd web && npm test`, одновременно `uv run pytest` и `npm test` в корне. Ищется `TestTimeoutError` | **haiku**, файл `web/vite.config.ts`. В `test` добавить `testTimeout: 15_000` с комментарием: в jsdom под нагрузкой полного прогона (pytest и корневой `npm test` рядом) холодный старт UI-теста превышает 5 с, а сами тесты идут < 1 с, поэтому лимит только ловит зависания. Больше ничего не менять: `describe`-опции 20 с в файлах Blockly и `asyncUtilTimeout` не трогать. Готово, когда `npm test` зелёный и `npm run typecheck` проходит |
| 3 | nit | A4 | `web/tests/core/constructor/error-marker.test.ts:66` | Проверка `line.length < text.length` проходит при любом разбиении на ≥ 2 строки, в том числе при разбиении «по слову». Фактически `wrap` даёт 2 строки по 59 символов | Временно заменить в `error-marker.ts` `wrap(text, LINE_LENGTH)` на `text.split(" ").join("\n")`: тест останется зелёным | **haiku**, файл `web/tests/core/constructor/error-marker.test.ts`. В «a long explanation is wrapped» вместо `< text.length` проверить: строк 2 или 3, и каждая не длиннее 64 символов. С комментарием: Blockly выравнивает строки около предела 48, а не режет по нему. Проверка `lines.join(" ") === text` остаётся |
| 4 | pre_existing | A4 | `web/src/core/constructor/error-marker.ts:12`, `static/js/constructor/error-marker.js:11` | Комментарий `LINE_LENGTH`: «Characters per line in the bubble: Blockly does not wrap its text». `Blockly.utils.string.wrap(…, 48)` даёт строки длиннее 48 (выравнивание), так что 48 — ориентир, а не предел | `cd web && node -e "const B=require('blockly');console.log(B.utils.string.wrap(Array(20).fill('слово').join(' '),48).split('\n').map(l=>l.length))"` → `[59, 59]` | **haiku**, файл `web/src/core/constructor/error-marker.ts`. Комментарий: «About this many characters per line in the bubble: Blockly balances the lines around it and does not wrap by itself». `static/` не трогать (фаза 7) |
