# Аудит: closed_beta, группа D-fix (3b60d76..94a55eb)

Итог: ❌ есть important. `backup.ps1` по-прежнему не делает бэкап: он падает на первой же команде (`pg_dump ... -d mcide`), ещё до мира. Ошибка внесена в D3, аудит D её не поймал, D4 переписал этот помощник и оставил её.

## Прогон
- `bash -n scripts/backup.sh`: ошибок нет.
- `[Parser]::ParseFile('scripts/backup.ps1')` (PowerShell 5.1): 0 ошибок. `Compress-Archive` в файле не встречается.
- `git ls-files -s scripts/backup.sh`: `100755`.
- `grep -rn "mc\.zip\|Expand-Archive\|Compress-Archive" docs/deploy.md scripts/`: совпадений нет.
- Копия `backup.ps1` в scratchpad с заглушкой `docker.cmd` в `PATH` (заглушка печатает свои аргументы и возвращает 0) и папкой `mc/plots/a.txt`:
  - скрипт как есть: `Backup failed: Не удается найти позиционный параметр, принимающий аргумент "compose".`, exit 1 (находка 1);
  - в копии `-d mcide` заменён на `--dbname=mcide`: все команды docker получают верные аргументы, `mc.tar.gz` содержит `mc/plots/a.txt`, `save-on` вызван, exit 0;
  - тот же вариант, `a.txt` открыт с `FileShare.None`: `tar.exe: Couldn't open ... Permission denied`, `... failed with exit code 1`, `save-on` вызван в `finally`, exit 1;
  - тот же вариант, `a.txt` открыт на запись с `FileShare.ReadWrite` (как `mc` держит `.mca`): exit 0, архив создан.
- `& "$env:SystemRoot\System32\tar.exe" -czf <scratchpad>\real.tar.gz -C mc plots logs` на живом `./mc` (`mc` работает, `docker compose ps`): rc 0, в архиве 83 записи. Архив удалён.
- `docker compose --profile proxy --profile tunnel config --services`: db, mc, playit, redis, api, caddy.
- `uv run pytest`: 443 прошло, 0 упало, 0 пропущено.
- `npm test` (корень): 838 прошло, 0 упало, 0 пропущено.
- `web/` не затронут, `npm test` в нём не запускался. `docker compose up/down/restart` и сами скрипты бэкапа на настоящем docker не запускались, по указанию.

## Находки
| # | Уровень | Задание | Где | Что не так | Как проверить | Предлагаемое задание для исправления |
|---|---|---|---|---|---|---|
| 1 | important | D3 (оставлено в D4) | `scripts/backup.ps1:19` (`param([Parameter(ValueFromRemainingArguments = $true)][string[]]$DockerArgs)`), вызов на `:33` | Атрибут `[Parameter]` делает `Invoke-Docker` (и `Invoke-Native`) расширенной функцией, и PowerShell разбирает `-<имя>` в её аргументах как имена параметров по префиксу. `-d` в `pg_dump -U mcide -d mcide` привязывается к `-DockerArgs`, после чего `compose` некуда положить. Итог: исключение до первого вызова docker, `Backup failed: Не удается найти позиционный параметр, принимающий аргумент "compose".`, exit 1. Не делается ни дамп БД, ни архив мира. Код D3 `3b60d76:scripts/backup.ps1` ломается так же. Тот же риск у `Invoke-Native`: любой аргумент `-e`/`-ex…` привяжется к `-Exe`/`-ExeArgs`. | Скрипт `function Show { param([Parameter(ValueFromRemainingArguments=$true)][string[]]$DockerArgs) $DockerArgs }; Show a -d b c` в `powershell.exe` 5.1 даёт ту же ошибку про позиционный параметр `"a"`. Полный сценарий: копия скрипта, `docker.cmd` (`@node args.js %*`) в начале `PATH`, `powershell -File .\scripts\backup.ps1` → exit 1 с этой ошибкой. | sonnet. Файл: `scripts/backup.ps1`. Помощники сделать простыми функциями без `param`/`[Parameter]`: `function Invoke-Native { $exe, $rest = $args; & $exe @rest; if ($LASTEXITCODE -ne 0) { throw ... } }`, `Invoke-Docker` → `Invoke-Native docker @args`. Вариант: оставить `param`, но у `pg_dump` писать `--username=mcide --dbname=mcide --format=custom --file=/tmp/mcide.dump`. Первый вариант надёжнее. Проверка, без настоящего docker: заглушка `docker.cmd`, которая печатает аргументы, в начале `PATH`. Прогнать копию скрипта в scratchpad: все 6 команд docker с точными аргументами, exit 0, `mc.tar.gz` создан. |
| 2 | nit | D5 | `docs/deploy.md:32-45` («Перед первым запуском») | Команда запуска теперь `--profile proxy --profile tunnel`. Сервис `playit` требует `PLAYIT_SECRET_KEY` (`${...:?}` в `docker-compose.yml:151`), а в списке `.env` для варианта с Caddy его нет. Он описан только в разделе «Закрытый тест» (стр. 79). Без ключа `up` упадёт с понятным сообщением compose, поэтому это nit. | `grep -n PLAYIT docs/deploy.md` | haiku. Файл: `docs/deploy.md`. В п. 3 «Перед первым запуском» добавить `PLAYIT_SECRET_KEY=...` со ссылкой на раздел про playit. |
| 3 | nit | D4 | `scripts/backup.ps1:43` | Если tar упал, недописанный `mc.tar.gz` остаётся в папке рядом с целым `mcide.dump`. Скрипт выходит с кодом 1, но потом папку легко принять за годный бэкап. | Сценарий с заблокированным файлом из «Прогона»: после exit 1 в `backups\<папка>\` лежит `mc.tar.gz`. | sonnet, вместе с находкой 1: в `catch` удалить `mc.tar.gz` из `$dir` (или сообщить, что папка неполная). |

### Ответы на «на что обратить внимание»
1. **Находка 1 аудита D (`Compress-Archive`) по сути закрыта.** В скрипте `tar.exe` из Windows с явным путём. Открытые на запись файлы `mc` он архивирует: проверено на живом `./mc` и на файле с `FileShare.ReadWrite`. Ошибки чтения дают код 1, а `Invoke-Native` превращает его в исключение. `save-on` выполняется в `finally`, проверено на заглушке. Но скрипт целиком всё равно не работает из-за находки 1 этого отчёта, и до tar дело не доходит.
2. **В D4 (`04d9a58`) чужого нет.** Родитель — `3b60d76`, файлы `docs/deploy.md`, `scripts/backup.ps1`, `scripts/backup.sh`. В `backup.sh` изменён только режим `100644 → 100755` и строки `dir=` и комментарий `Result:`. Комментарий — та же замена формата имени папки, это допустимо. Правки `deploy.md` в D4 лежат только в разделе «Бэкапы» (стр. 126+, 146+). Сообщение совпадает с заданием, `Co-Authored-By:` есть.
3. **Смена команды в D5 на `--profile proxy --profile tunnel` допустима.** Задание прямо называет «раздел про запуск» и говорит, что игроки идут через playit (профиль `tunnel`). Без `tunnel` новый текст про туннель противоречил бы команде. Кроме того, `--profile` в командной строке перекрывает `COMPOSE_PROFILES` из `.env`, так что старая команда не запустила бы `playit`. Локальная проверка HTTPS (стр. 56) осталась с одним `--profile proxy`, так и нужно. Не хватает только строки про `PLAYIT_SECRET_KEY` (nit 2).

### Проверено, замечаний нет
- Коммиты: D4 `04d9a58`, D5 `ca49c5d`, статусы `94a55eb`. В каждом коммите только файлы своего задания, сообщения совпадают с заданными, `Co-Authored-By:` есть. ✅ у D4 и D5 в файле заданий соответствуют коммитам.
- Находка 5 аудита D: секунды в имени папки (`yyyy-MM-dd_HHmmss` / `%H%M%S`), в `deploy.md` формат тоже обновлён.
- D5: схема и текст больше не обещают прямой вход на `<домен>:25565` и говорят, как открыть порт (убрать `127.0.0.1:` в `ports`). Строка `sync-whitelist` после `create-user` есть. Утверждение «синхронизация при перезапуске `api`» верно: `main.py:82` `plugin.set_connect_handler(whitelist.sync)`. Регистрация тоже синхронизирует (`auth_router.py:88`).
- Восстановление мира в `deploy.md` (`tar -xzf backups\<папка>\mc.tar.gz` из корня) соответствует архиву: в нём папка `mc/`.
