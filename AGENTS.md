# AGENTS.md

Правила для ИИ-агентов (Codex и других) в этом репозитории. Claude Code работает по тем же правилам.

## Сначала прочитай

1. **`CLAUDE.md` целиком, до первой правки.** Там стек, структура, команды и «Соглашения». Он обязателен для всех агентов, не только для Claude. Здесь он не повторяется: при расхождении прав `CLAUDE.md`.
2. Документ своей области: IDE — `docs/architecture.md`, плагины — `plugin/README.md`, уроки — `docs/writing-lessons.md`, новый блок — `docs/adding-a-block.md`, дизайн — `docs/design.md`.
3. Если дали задание из `docs/PLAN_*_tasks.md` — раздел «Правила» этого файла, своё задание и `docs/orchestration.md`.

## Общение

- Отвечай Максиму **на русском**. Код, комментарии, docstring-и и коммиты — на английском, документация в `docs/` — на русском.
- Пиши честно: что сделано, что проверено и чем, что не проверено. Тесты упали или шаг пропущен — так и скажи. Имитация сервера — не проверка в Minecraft.
- Решай сам то, что ясно из кода и документов. Спрашивай, когда меняются контракт API или протокол, поведение для ученика или план.
- На вопрос отвечай, не меняя код. Если просят сделать что-то «только если…», сначала проверь условие.

## Как работать

1. Перед началом посмотри `git status` и `git log`. Чужие незакоммиченные правки не трогай, не откатывай и не прячь в stash: в репозитории может работать другая сессия.
2. Сначала тест на сценарий пользователя, потом логика. Как помечать ожидаемо падающие тесты — в «Соглашениях» `CLAUDE.md`.
3. Делай ровно то, что просили. Не переписывай соседний код заодно. Баг в чужом коде опиши в ответе.
4. Запусти проверки затронутой части (таблица ниже).
5. Закоммить законченное изменение сразу (см. «Git»).
6. Закрыл этап — обнови статусы в `docs/PLAN.md`. Изменилась структура, стек или команды — обнови `CLAUDE.md`.

Если что-то сломалось, начни с `git diff` к последнему рабочему коммиту, а не с догадок.

## Проверки

| Что менялось | Команды |
|---|---|
| бэкенд (`app/`, `main.py`, `pylib/`, `migrations/`) | `uv run pytest` |
| фронт и уроки (`web/`) | `cd web`, затем `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm test`, `npm run build` |
| API (схемы, ручки) | обе строки выше и `cd web`, `npm run gen`; сгенерированное закоммитить |
| плагины (`plugin/`) | `cd plugin`, `./gradlew build` |

Нельзя ради зелёной проверки:

- ослаблять, пропускать или удалять тесты, подгонять ожидания;
- обновлять снапшоты, не прочитав их diff;
- ставить `any`, `@ts-ignore`, `# type: ignore` или отключать линтер.

## Git

- Один коммит — одно логическое изменение. Не оставляй законченную работу незакоммиченной: если сессия оборвётся на лимите, её придётся разбирать вручную.
- Добавляй только свои файлы: `git add <пути>`, затем `git commit -m "..." -- <пути>`. Никогда `git add -A`, `git add .` и `git commit` без путей: так в коммит попадут чужие правки.
- Сообщение на английском, в конце — пустая строка и `Co-Authored-By:` с твоей моделью, а не с моделью Claude.
- `git push`, слияние веток, `reset --hard`, `clean`, force-push и `--no-verify` — только если Максим прямо попросил.

## Не трогать

- `.env` и любые секреты: не выводить, не коммитить, не вписывать в код значениями по умолчанию.
- `mc/` (данные сервера), `backups/`, `server/` (легаси).
- `pylib/atlantic_school/game/**` — этот SDK Максим пишет сам. Не планируй и не реализуй его.
- Тома Docker и данные в базе: никаких `docker compose down -v`. Проекты и аккаунты настоящих пользователей не меняй, для проверок бери тестовые данные.

## Docker

- Пересобирай только нужный сервис: `docker compose up -d --build web` или `--build api`.
- После сборки убедись, что контейнер пересоздан и отдаёт новую версию: ответ 200 этого не доказывает. Если остался старый, запусти `docker compose up -d --no-deps --force-recreate web`.
- Не перезапускай `mc` без необходимости: на сервере могут быть ученики.

## Приоритет

Первый пользователь — ребёнок, брат Максима. При выборе решения важнее то, что помогает ему: блоки, понятные ошибки на его языке, сохранность его программ.

## Интерфейс: Astryx

Блок ниже генерирует CLI Astryx, руками его не правь.

<!-- ASTRYX:START -->
Astryx v0.7.21 · 90+ components
CLI: run every command as `npx @astryxdesign/cli@0.7.21 <cmd>` (shown below as `astryx ...`).

SETUP (once, in app entry e.g. main.tsx) — without these, components render unstyled:
  import "@astryxdesign/core/reset.css";
  import "@astryxdesign/core/astryx.css";

WORKFLOW — start every page from a template, never from scratch:
1. `astryx build "<idea>"` — names the template to scaffold from and the parts it lacks.
2. `astryx template <name> <path>` — scaffold it; keep its frame, gap and padding; replace the content.
3. `astryx component <Name>` to read props before using one; `astryx template <Block>` prints a block example to read for a part it lacks. Astryx names differ from other libraries: buttons, badges, tokens and tabs take their text in `label` (Text, Heading and Link take children), booleans start with `is` or `has` (`isOpen`, `isDisabled`), and every input takes `value` and `onChange`.
Changing an existing page? Keep it: skip step 2 and add components inside its sections; read a block example when it helps.

RULES:
- No <div> — components handle all layout and spacing.
- Read `astryx docs layout` before changing a template's frame.
- Dense data = rows (Table, List/Item), not Card-wrapped lists. Badge = counts only.
- Style with component props first, then tokens (var(--color-*|--spacing-*|--radius-*)). No raw hex/px. No StyleX/Tailwind compiler here — don't use xstyle/utility classes directly. Some templates use StyleX and need a compiler plugin; see `astryx docs styling-overview`.
- Palettes and custom colors go through the theme, never :root overrides; so does a denser or roomier app, never gap and padding changes page by page. A change to one kind of part (the sidebar, its selected item, the gaps in a form) is a theme change too, not props on one page. Run `astryx theme add <slug>` to import; in code, extend an imported theme to customize it; `theme eject <slug>` only forks source. See `astryx docs theme`.
- SELF-CHECK: re-read the file; replace any raw <div>/<span>, imported .css/@apply, or hardcoded #hex/px with the component or a token.

`astryx help` lists every command. Key ones beyond the workflow:
  search "<query>"   find any component / hook / doc / template
  discover <words>   integrations you could add
  docs <topic>       getting-started, principles, tokens, theme … (`astryx docs` lists all)
  docs cli           commands and API reference
  docs authoring     build an integration package, and every field it holds
  upgrade --from <old version> --apply   run after a dependency bump
To remove this block, run `astryx init --remove-agents`, which removes it from the agent files at the project root and in the folder you run it in; from any other file it leaves, delete everything from ASTRYX:START to ASTRYX:END.
<!-- ASTRYX:END -->
