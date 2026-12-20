# Аудит: lessons, группа G (1b1faae..5d61a57)

Итог: ✅ можно закрывать

Коммиты группы: d2029c2 (G1), a52c68b (G2), a5cae3f (G3), 30b4ce0 (правка подсказок оркестратором), 5486b39 (G4) и отметки 052213a, 91132b0, 4792e7d, 5d61a57. Остальные коммиты диапазона относятся к фазе 5 и аудитам, их здесь не проверял.

## Прогон
Проверял на чистой копии `5d61a57` (`git worktree`, `node_modules` подключены junction-ом). `uv run pytest` и корневой `npm test` гонял в рабочем дереве, Python и `tests/js` группа не меняла.
- `cd web && npm run typecheck`: прошло
- `npm run lint`: прошло
- `npm run format:check`: прошло
- `npm test`: 64 файла, 1239 прошли, 3 expected fail (`it.fails` других групп), 0 упало, 0 пропущено
- `npm run build`: прошло; в `dist/assets/` лежат `blocks-*.svg`, `hello-*.svg`, `place-*.svg`. В чанке `BlocksPage-*.js` картинки подключены как `/next/assets/blocks-CTBZ6xoW.svg`, а не `data:`. `tower.svg` шаблона и его тексты в сборку не попали.
- `npm test -- tests/lessons tests/features/blocks/BlocksPage.test.tsx --reporter=verbose`: 13 из 13 прошли, в том числе 3 теста уроков и «a lesson in the address opens next to the blocks».
- Проверка G1 «Готово, когда»: временно удалил `_template/intro.pt-br.md`, после чего упали тесты «every lesson folder reads without errors» и «every blocks starter opens» с сообщением `LessonError: Lesson "template": intro.pt-br.md is missing`. Файл вернул.
- `uv run pytest`: 454 прошли
- `npm test` (корень): 838 прошли, 0 упало, 0 пропущено
- Безопасность URL в Markdown: `isSafeMarkdownParserUrl` из Astryx пропускает `/next/assets/…svg` и путь dev-сервера `/next/src/lessons/…`, а `data:` отклоняет. Это совпадает с комментарием в `vite.config.ts`. Что Markdown показывает картинку по такому URL, проверяет `tests/features/lessons/lesson-panel.test.tsx:48` (`img` «Башня»).

## Проверено отдельно
- **Механика.** У каждого задания свой коммит, в коммите только файлы из «Файлы», сообщения на английском и с `Co-Authored-By:`. API не менялся, `npm run gen` не нужен. Запрещённые пути (`core/constructor`, `static/`, `app/` …) не тронуты.
- **first-blocks.** Названия блоков совпадают с `messages` блоков:
  - «когда нажали «Старт»» / «quando clicar em «Executar»» (`blocks/events/when-run.ts`);
  - «написать в чат» / «escrever no chat» (`other/message.ts`);
  - «поставить» / «colocar» (`world/place.ts`).

  Разделы в подсказках («Прочее»/«Outros», «Мир»/«Mundo») совпадают с `CATEGORIES` в `categories.ts` и с категориями блоков (`other`, `world`). Кнопка называется «Старт» / «Executar», как в `ui-text.ts`. «Привет!» / «Olá!» — значения по умолчанию у `mc_message` (`MC_MESSAGE_EXAMPLE`), так что ребёнку не нужно ничего вводить. В `place` по умолчанию стоит камень (`shadowMaterial("stone")`) и координаты 0, как и сказано в подсказке. pt-br — настоящий перевод на «você», в обоих языках подсказок поровну. Тексты короткие и на «ты». Стартовая программа открывается: это проверяют тест «every blocks starter opens in McConstructor» (harness падает на предупреждениях Blockly) и сценарий G2.
- **Коммит 30b4ce0** заменяет расплывчатые «в списке блоков» и «в разделе про мир» точными названиями разделов на обоих языках. Названия верные, число подсказок не изменилось.
- **docs/writing-lessons.md** сверен с `format.ts`, `markdown.ts`, `catalog.ts` и `use-lesson-mode.ts`. Всё совпадает с кодом:
  - регулярка id и пример `-first`;
  - сортировка по `order`, затем по `id`;
  - `order >= 1`, `MAX_TITLE` = 56, список полей и ошибка на лишнее поле;
  - `check` есть только у `task`, `run-ok` и `none`;
  - засчитывается задание, открытое в момент «Старт», «Стоп» не засчитывается, сделанное не сбрасывается;
  - лишний `.md` — ошибка, подсказки только в заданиях и поровну в обоих языках, ошибки для пустых, вложенных и неизвестных `:::`;
  - форматы картинок совпадают с glob, запрещены ссылочная форма, путь в `<…>`, путь не из `images/` и `\`;
  - формат `starter.json` по `language`;
  - прогресс хранится в `localStorage` у каждого пользователя свой, проект урока назван по `title`, при выходе в свободный режим открывается прежний проект;
  - тексты трёх примеров ошибок дословно совпадают с `fail(...)`;
  - «Мои проекты», Swagger на `/docs` (по умолчанию FastAPI), `/next/blocks`, `npm run dev`, `npm test -- tests/lessons`.

  Расхождение одно, см. находку 1.

## Находки
| # | Уровень | Задание | Где | Что не так | Как проверить | Предлагаемое задание для исправления |
|---|---|---|---|---|---|---|
| 1 | nit | G4 | `docs/writing-lessons.md:76` | «Если файла нет, проект урока создаётся пустым» — неверно. Без `starter.json` вызывается `projects.createFrom(name, null)`, а он делает `adapter.reset()` (`core/shared/project-session.ts`, ветка `if (data) … else adapter.reset()`). Для блоков `reset` кладёт `STARTER` (`core/constructor/workspace.ts:9`, `features/blocks/blocks-editor.ts:99`), то есть тот же блок «когда нажали «Старт»». Поэтому пример «у `first-blocks` — блок «когда нажали «Старт»»» не показывает, зачем нужен `starter.json`. | Прочитать `createFrom` и `reset` в указанных файлах. | haiku, `docs/writing-lessons.md`: «Если файла нет, ученик получает новый проект как обычно (у блоков — один блок «когда нажали «Старт»»). `starter.json` нужен, когда урок начинается с готовых блоков». |
| 2 | nit | G2 | `web/tests/features/blocks/BlocksPage.test.tsx` (тест «a lesson in the address opens next to the blocks», проверка `mc_when_run`) | Проверка блока `mc_when_run` в рабочей области проходит при любой реализации: в новом и сброшенном проекте этот блок есть всегда (`STARTER`), и стартовая программа `first-blocks` с ним совпадает. Что `starter.json` урока применился, сценарий не доказывает. Так было задумано в плане, исполнитель сделал всё по заданию. Применение стартовой программы покрыто тестами F на фикстурах. | Убрать `starter.json` у `first-blocks` (или передать `createFrom(name, null)`): тест останется зелёным. | Не обязательно. Если нужно — sonnet, `web/tests/features/blocks/BlocksPage.test.tsx`: проверять не `mc_when_run`, а то, что проект урока создан с данными `starter.json` (тело запроса `create` в фейковом API). |
| 3 | nit | G2 | коммит a52c68b | В плане исполнитель задания — `sonnet`, а коммит подписан `Co-Authored-By: Claude Haiku 5.5`. Тест соответствует заданию, проблема только в учёте. | `git show a52c68b --format=%B -s` | Не нужно: оркестратору исправить исполнителя в `PLAN_lessons_tasks.md` или иметь это в виду. |
| 4 | nit | G3 | `web/src/lessons/first-blocks/hello.*.md`, `place.*.md` | Проверка `run-ok` засчитывает оба задания, даже если ученик ничего не прицепил: стартовая программа из одной «шапки» выполняется без ошибки (вывод по коду `runOkCheck` и генератору `mc_when_run`, который даёт пустой код; в браузере не проверял). Это ограничение выбранной проверки (решения плана), а не ошибка G. Ребёнок может «пройти» урок, просто нажав «Старт». | Открыть урок, открыть задание «Напиши «Привет!»», нажать «Старт» без новых блоков: задание станет «Сделано». | Не в этой теме. В «что будет потом» плана — проверка в мире (сообщение в чате, поставленный блок). |
