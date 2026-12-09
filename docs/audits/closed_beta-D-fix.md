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

---

# Повторный аудит D6 (a771609..054170f)

Итог: ✅ можно закрывать. Находки 1–3 закрыты. Остался один nit: при перенаправлении вывода внутри PowerShell любая строка docker в stderr роняет скрипт (находка 4).

## Прогон
- `[Parser]::ParseFile('scripts/backup.ps1')` (PowerShell 5.1): 0 ошибок.
- Копия `backup.ps1` в scratchpad, папка `mc/` с двумя файлами. В начале `PATH` лежит заглушка `docker.cmd` → `node args.js %*`: она пишет argv в JSON-лог, на `compose cp` создаёт файл назначения, а по `STUB_MODE` пишет в stderr и/или падает на `save-all`. Запуск через `powershell -NoProfile -File .\backup.ps1`:
  - обычный режим: exit 0. Шесть вызовов docker с точными argv: `["compose","exec","-T","db","pg_dump","-U","mcide","-d","mcide","-Fc","-f","/tmp/mcide.dump"]`, `cp db:/tmp/mcide.dump backups\<папка>\mcide.dump`, `rm -f`, `save-off`, `save-all flush`, `save-on`. В папке есть `mc.tar.gz` (185 Б) и `mcide.dump`;
  - заглушка пишет в stderr на каждый вызов: exit 0, всё то же самое (вывод `-File` не перенаправлен внутри PowerShell);
  - то же в настоящем окне консоли (`Start-Process powershell -File`): exit 0, 6 вызовов, оба файла;
  - `save-all` → exit 1: скрипт выходит с кодом 1 и печатает `Backup failed: docker compose exec -T mc rcon-cli save-all flush failed with exit code 1` и `The folder ... is incomplete`, `save-on` вызван, в папке только `mcide.dump`;
  - `a.txt` открыт с `FileShare.None`: `tar.exe: Couldn't open ... Permission denied`, exit 1. Недописанный `mc.tar.gz` удалён, сообщение о неполной папке есть, `save-on` вызван.
- Настоящий docker, только чтение (`docker compose cp db:/etc/hostname <scratchpad>`): rc 0. Строки ` db Copying ...` и ` db Copied ...` идут в **stderr**, stdout пуст. Под `$ErrorActionPreference='Stop'` в `powershell.exe` 5.1: без перенаправления `ok rc=0`, с `*> file` получаем `THROWN:  db Copying db:/etc/hostname ...` (находка 4).
- `uv run pytest`: 443 прошло, 0 упало, 0 пропущено.
- `npm test` (корень): 838 прошло, 0 упало, 0 пропущено.
- `web/` не затронут. `docker compose up/down/restart` и настоящий `backup.ps1` не запускались, по указанию.

## Находки
| # | Уровень | Задание | Где | Что не так | Как проверить | Предлагаемое задание для исправления |
|---|---|---|---|---|---|---|
| 4 | nit | D3 (не D6) | `scripts/backup.ps1:5` (`$ErrorActionPreference = 'Stop'`) вместе с `Invoke-Native` (`:13`) | Если вывод скрипта перенаправлен внутри сеанса PowerShell (`.\scripts\backup.ps1 *> backup.log`, `... 2>&1 \| Tee-Object log`, PowerShell ISE), Windows PowerShell 5.1 превращает каждую строку stderr нативной команды в `ErrorRecord`, и при `Stop` это исключение. Настоящий `docker compose cp` всегда пишет ` db Copying ...` в stderr, поэтому такой запуск падает на втором шаге с `Backup failed:  db Copying ...`, хотя docker вернул 0. В контейнере `db` остаётся `/tmp/mcide.dump`. Документированный запуск (`.\scripts\backup.ps1` в консоли, `powershell -File`, VS Code / Windows Terminal) не затронут: это проверено на заглушке и в настоящем окне консоли. Поэтому это nit. Но первое желание при автоматизации бэкапа — писать лог. | Копия скрипта с заглушкой, которая пишет в stderr: `powershell -NoProfile -Command "& .\backup.ps1 *> out.txt; exit $LASTEXITCODE"` → exit 1, 1 вызов docker, в `out.txt` `Backup failed: stub stderr: compose exec -T db pg_dump ...`. Без stderr у заглушки тот же запуск → exit 0, 6 вызовов. С настоящим docker из корня репо: `powershell -NoProfile -Command "$ErrorActionPreference='Stop'; & docker compose cp db:/etc/hostname $env:TEMP\h.txt *> $env:TEMP\l.txt"` → исключение с текстом ` db Copying ...`. | sonnet. Файл: `scripts/backup.ps1`. В `Invoke-Native` перед `& $exe @rest` поставить `$ErrorActionPreference = 'Continue'`. Переменная локальная для функции. Успех определяет `$LASTEXITCODE`, `throw` после него останавливает скрипт и при `Continue`. Так же в `finally` для `save-on`. Проверка: сценарий выше с `*> out.txt` и заглушкой со stderr → exit 0, 6 вызовов, оба файла; сценарии из «Проверки» D6 без изменений. |

### Ответ на «на что обратить внимание»
Других мест, где 5.1 искажает аргументы, нет. Простые функции на `$args` передают `-T`, `-U`, `-d`, `-Fc`, `-f` как есть, и это видно по argv в логе заглушки. Пробелов и кавычек в аргументах нет: `$dir` относительный, `backups\<yyyy-MM-dd_HHmmss>`. Бинарные данные через конвейер PowerShell не идут: дамп забирается через `compose cp`, архив пишет сам `tar.exe`. Риск со stderr описан в находке 4. В документированном запуске он не срабатывает: под `-File` и в консоли stderr docker идёт прямо в консоль, `ErrorRecord` не создаётся.

### Проверено, замечаний нет
- Коммиты: D6 `a66936c`, только `scripts/backup.ps1` и `docs/deploy.md`. Сообщение совпадает с заданием, `Co-Authored-By:` есть. Статус ✅ D6 стоит в `054170f`, это соответствует коммиту.
- Находка 1: `Invoke-Native` и `Invoke-Docker` без `param` и атрибутов, флаги команд не менялись (`-U mcide -d mcide -Fc -f /tmp/mcide.dump`).
- Находка 3 (nit): в `catch` удаляется `mc.tar.gz` (`-ErrorAction SilentlyContinue`, так что и при отказе до tar ошибки нет) и печатается, что папка неполная.
- Находка 2 (nit): `PLAYIT_SECRET_KEY=...` в списке `.env` раздела «Перед первым запуском» ссылается на раздел «Закрытый тест: ngrok и playit», такой раздел есть. Добавленная строка-пояснение о профиле `tunnel` стоит в том же пункте 3, за его пределы правка не выходит.
