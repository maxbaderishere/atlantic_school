# Аудит: react-phase4, группа A (c462be2..81327a7)

Итог: ✅ можно закрывать

## Прогон
- `cd web && npm run typecheck`: прошло
- `cd web && npm run lint`: прошло
- `cd web && npm run format:check`: прошло
- `cd web && npm test`: 882 прошло, 0 упало, 0 пропущено
- `cd web && npm run build`: прошло. В `dist/assets/` есть `inter-cyrillic-wght-normal-*.woff2` и `inter-cyrillic-ext-wght-normal-*.woff2`. В собранном CSS есть `@font-face{font-family:Inter Variable; … unicode-range:U+301,U+400-45F,…}`, а `--font-family-body/heading: "Inter Variable", …` лежит в `@scope([data-astryx-theme=school])`, вне `@layer`, поэтому перекрывает Figtree из `neutral`.
- `cd web && npx astryx theme build src/themes/school/schoolTheme.ts --check`: «Theme outputs are up to date» (`school.css`, `school.css.d.ts`, `school.js`, `school.d.ts`, `school.variants.d.ts`). Сгенерированные файлы руками не правлены.
- `cd web && npx astryx doctor`: pass 21, warn 3, fail 0. Предупреждение `theme-fonts` («school: Inter Variable (font stylesheet is not imported)») ожидаемо: по плану шрифт импортирует `main.tsx`, см. находку 4.
- `npm test` (корень, node --test): 838 прошло, 0 упало, 0 пропущено
- `uv run pytest`: 440 прошло, **4 упало** (`tests/test_auth.py`: refresh/logout/register). Причина — локальный `.env`, а не эта работа (находка 2). С `COOKIE_SECURE=false uv run pytest` прошло 444 из 444. На базе `c462be2` в чистом worktree без `.env` `tests/test_auth.py` проходит 30 из 30.
- Сверка A1 (node, импорт `static/js/shared/ui-text.js` и `web/src/core/shared/ui-text.ts`): ключи и значения `ru` и `pt-br` старого файла совпадают, порядок тот же. В новом файле на 34 ключа больше: это ключи A7, по таблице задания.
- Сверка A7: все 34 ключа и значения ru/pt-br совпадают с таблицей. Русские тексты найдены символ в символ в `static/login.html` и `static/js/login.js`.

## Находки
| # | Уровень | Задание | Где | Что не так | Как проверить | Предлагаемое задание для исправления |
|---|---|---|---|---|---|---|
| 1 | nit | A2 | `web/src/core/runner.ts:109-117` (`dispose`), `web/tests/core/runner.test.ts:63-72` | `dispose()` не отвязывает `onmessage`/`onerror` старого воркера. Его обработчик по-прежнему зовёт `route()`, а тот берёт модульные `callbacks` и `ready`. Если после `dispose()` + `start(newHandlers)` придёт сообщение от старого воркера, вызовется `onReady` **новой** страницы, `ready` станет `true`, и `run()` примет программу до готовности нового воркера. Задание выполнено буквально («Остальное не менять»). Тест «callbacks of the old page are not called after dispose» проходит только потому, что у новой страницы нет `onReady`, хотя по названию обещает больше. Дойдёт ли в браузере сообщение после `terminate()`, не подтверждено: по спецификации очередь обычно сбрасывается. | Скрипт с поддельным `Worker` (`node --experimental-strip-types`): `start({})`, `old = workers[0]`, `dispose()`, `start({ onReady })`, `old.onmessage({data:{type:"ready"}})` → `onReady` вызван 1 раз, `run({"main.py":""}) === true` | sonnet: `web/src/core/runner.ts`: в `dispose()` до `terminate()` обнулить `worker.onmessage` и `worker.onerror` (или сверять в обработчике, что событие пришло от текущего `worker`). `web/tests/core/runner.test.ts`: в третьем тесте `start({ onReady: onReady2 })` и проверить, что `onReady2` не вызван, а `run()` возвращает `false` |
| 2 | pre_existing | — | `tests/conftest.py:136-142` (`auth_settings`) | Фикстура не задаёт `cookie_secure`, и `AuthSettings` читает `.env` (`app/config.py:89`). При `COOKIE_SECURE=true` в локальном `.env` (так советует `docs/deploy.md` для сервера) refresh-кука `Secure` не уходит по `http://test`, и 4 теста `test_auth.py` падают. Тесты зависят от окружения разработчика. | `uv run pytest tests/test_auth.py` при `COOKIE_SECURE=true` в `.env`: 4 failed; `COOKIE_SECURE=false uv run pytest tests/test_auth.py`: 30 passed | haiku: `tests/conftest.py`: в `AuthSettings(...)` фикстуры `auth_settings` передать `cookie_secure=False` (или `_env_file=None`, если остальным полям `.env` не нужен) |
| 3 | nit | — (вне группы) | коммит `0387835` (`pylib/mcide_hints.py`, `tests/test_mcide_hints.py`) | Коммит оркестратора (Opus) про Jedi попал в диапазон группы, но заданием группы A не является и в файле заданий не описан. Содержание проверено: `jedi_type`/`jedi_parent` ловят ошибку вывода типа Jedi. Тест подменяет `Completion.type` через `monkeypatch` и проверяет запасной тип `"unknown"`, а не повторяет реализацию. `tests/test_mcide_hints.py`: 12 прошло. Это замечание к учёту, к коду претензий нет. | `git show --stat 0387835` | — (оркестратору: отметить коммит в журнале темы или в `bugs-found.md`, если это была находка) |
| 4 | nit | A3 | `web/src/main.tsx:2`, `web/src/astryx-themes.ts` | Inter подключён в `main.tsx`, а не в `<slug>.fonts.css` рядом с темой, поэтому `astryx doctor` предупреждает `theme-fonts`. Так велит план (шаг 5), сборка шрифт содержит. Но всё, что берёт тему из `astryx-themes.ts` без `main.tsx` (будущие витрины, пробные страницы), останется без Inter. При этом `@astryxdesign/theme-neutral/fonts.css` (Figtree) по-прежнему импортируется, хотя тема по умолчанию его не использует. | `cd web && npx astryx doctor` → `[warn] theme-fonts` | — (решение плана; пересмотреть в F2, если doctor должен быть чистым) |
| 5 | nit | A6 | `web/src/core/shared/project-session.ts:107-111`, `web/tests/core/shared/project-session.test.ts:388-399` | Флаг `disposed` выполняет пункт задания «больше не звать `onState`», в нём нет лишней логики. Но тест проверяет только изменения в редакторе, и их глушит уже отписка. Случай «сохранение шло и закончилось после `dispose()`» (`finally { report() }`) тестом не покрыт: если убрать флаг `disposed`, все тесты останутся зелёными. | Мысленно или локально убрать `if (!disposed)` в `report`: `npm test -- tests/core/shared/project-session.test.ts` зелёный | haiku: `web/tests/core/shared/project-session.test.ts`: тест «a save that ends after dispose reports nothing». `api.update` ждёт отложенный промис, `session.save()`, `dispose()`, промис разрешить, `await` сохранение → `states.length` не вырос |

Проверено и в порядке:
- **Объём.** На каждое задание по одному коммиту: A1 `2527575`, A2 `783d77f`, A3 `ba0f350`, A4 `4ff17ce` + `fc51ce6`, A5 `dc84782`, A6 `d3894e8`, A7 `135bd59`. Файлы коммитов совпадают с полем «Файлы». У A3 список полей уточнён в `81327a7`: `schoolTheme.ts`, `schoolTheme.doc.mjs`, `eslint.config.js`. В `package-lock.json` добавлены только `@fontsource-variable/inter` и `@heroicons/react`. Сообщения на английском, у всех есть `Co-Authored-By:`.
- **A4 + `fc51ce6`.** Подмены `dialog` стоят под `typeof HTMLDialogElement !== "undefined"` и ставятся, только если метода нет. Файл с `@vitest-environment node` (`tests/themes/school.test.ts`) больше не падает.
- **A5.** Если откатить таймер по умолчанию на старый `{ set: setTimeout }`, параметр по умолчанию возьмёт подменённый `setTimeout` и вызовет его с `this = timer`, а подмена бросит `Illegal invocation`. Значит, на старом коде тест падает. Строка в `bugs-found.md` дописана по тексту задания.
- **A7.** Порядок веток `signIn`/`register` не изменён, по умолчанию сообщения русские, `signOut(loginPage)` и `nextPage(search)` сделаны по заданию. Токены нигде не сохраняются.
- **Тесты.** Нет `skip`, `.only`, `any`, `@ts-ignore`, `type: ignore`. Старые проверки `project-session.test.ts` не ослаблены: меняется только `fakeEditor().onChange`, по заданию.
- **Контракты.** API не менялся, поэтому `npm run gen` не нужен. Протокол «страница ⇄ воркер» не тронут. `static/`, `tests/js/`, `app/` не изменены.
- **Статусы.** У A1–A7 в файле заданий стоит ✅, и это совпадает с коммитами.

## Повторный аудит исправлений (89f5799..a2493dc)

Итог: ✅ можно закрывать. Находки 1, 2, 5 исправлены, новых important нет.

### Прогон
Проверки на чистом HEAD `a2493dc` в отдельном `git worktree` (рабочее дерево занято B1). Мутационные проверки делались там же, потом worktree удалён.
- `uv run pytest` (в `.env` `COOKIE_SECURE=true`): 444 прошло, 0 упало, 0 пропущено
- `COOKIE_SECURE=false uv run pytest tests/test_auth.py`: 30 прошло; `COOKIE_SECURE=true …`: 30 прошло
- `npm test` (корень): 838 прошло, 0 упало, 0 пропущено
- `cd web && npm test`: 24 файла, 883 прошло, 0 упало; `npm run typecheck`: чисто; `npm run lint`: чисто
- AF1 мутация: `runner.ts` из `83290e0^` + новый тест → 1 failed (`expect(old.onmessage).toBeNull()`), 2 passed
- AF2 мутация: `conftest.py` из `ee16b4f^` при `COOKIE_SECURE=true` → 4 failed в `test_auth.py`, как было в находке 2
- AF3 мутация: в `report()` вместо `if (!disposed)` стоит `if (true)` → падает только `a save that ends after dispose reports nothing` (15 passed, 1 failed)

### Проверено
- **Объём.** Три коммита по одному на задание: `83290e0` (AF1: `runner.ts`, `runner.test.ts`), `ee16b4f` (AF2: `tests/conftest.py`, +1 строка), `5a16241` (AF3: `project-session.test.ts`, +29 строк). Других файлов нет, сообщения совпадают с полем «Коммит», у всех есть `Co-Authored-By:`. `a2493dc` только ставит ✅ у AF1–AF3, и это совпадает с коммитами.
- **AF1.** `dispose()` обнуляет `onmessage` и `onerror` до `terminate()`, остальное не тронуто. Подписок через `addEventListener` в `runner.ts` нет, поэтому обнуления свойств хватает.
- **AF1, отступление от шага 2.** Тест не вызывает сохранённый обработчик, а проверяет, что `old.onmessage` и `old.onerror` стали `null`. Отступление оправдано. Сохранённая стрелка `({data}) => route(data)` замкнута на модульные `callbacks` и `ready`. Если её вызвать, она дойдёт до новой страницы при любой реализации `dispose()`, так что тест по букве шага 2 не прошёл бы и с исправлением. Настоящий `Worker` доставляет сообщения только через свойство-обработчик, поэтому `null` — это и есть проверяемое поведение «старый воркер больше ничего не доставит». На старом коде тест падает (см. мутацию).
- **AF2.** Ровно `cookie_secure=False` в `auth_settings`. Тесты зелёные при обоих значениях `COOKIE_SECURE`.
- **AF3.** Обвязку берёт из соседних тестов (`fakeApi`, `setup`, `flushPromises`). `update` держится на своём `gate`. Число `states` запоминается после того, как сохранение началось, и до `dispose()`; после `release()` и `await saving` оно не меняется. Тест ловит именно ветку `finally { report() }`, без флага `disposed` он падает. Нет `skip`/`.only`/`any`/`@ts-ignore`.

### Находки
| # | Уровень | Задание | Где | Что не так | Как проверить | Предлагаемое задание для исправления |
|---|---|---|---|---|---|---|
| 1 | nit | AF1 | `web/tests/core/runner.test.ts:73-75` | Проверки `newOnReady` не вызван и `run(...) === false` в этом тесте выполняются при любой реализации: сообщений после `start()` никто не шлёт. Нагрузку несут только `toBeNull()`. На вывод не влияет. | Прочитать тест: между `start({ onReady: newOnReady })` и проверками нет ни одного `onmessage(...)` | — (можно оставить; или заменить на комментарий, что `null` — весь контракт) |
| 2 | nit | AF1 | `web/src/core/runner.ts:12` (шапка) | В схеме модуля написано `dispose() -> worker.terminate(); ...`, а про отвязку обработчиков ни слова. | `sed -n 12p web/src/core/runner.ts` | — (поправить попутно при следующей правке `runner.ts`) |
