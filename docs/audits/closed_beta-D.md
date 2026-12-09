# Аудит: closed_beta, группа D (c7a508f..46f1e36)

Итог: ❌ есть important (D3: `backup.ps1` не может заархивировать мир, пока `mc` работает)

## Прогон
- `docker compose config --quiet` (в `.env` нет `NGROK_*`) — прошло (rc 0)
- `NGROK_AUTHTOKEN=x NGROK_DOMAIN=example.ngrok-free.dev docker compose --profile ngrok config --quiet` — прошло (rc 0)
- Копия `docker-compose.yml` с `${NGROK_*:?...}` вместо `:-` (в scratchpad, `-f ... --project-directory .`) — `config --quiet` падает: `required variable NGROK_DOMAIN is missing a value`. Значит, замена на `:-` в D1 оправдана условием задания.
- `docker manifest inspect ngrok/ngrok:3` — тег есть
- Скрипты itzg в работающем контейнере `mc` (`/image/scripts/start-setupServerProperties`, `start-setupRbac`) — `ENABLE_WHITELIST` ставит `white-list=true` и `enforce-whitelist=true`. `whitelist.json` меняется только при `WHITELIST` / `WHITELIST_FILE` (`EXISTING_WHITELIST_FILE` и `OVERRIDE_WHITELIST` читаются только в этих ветках). Список, который ведёт плагин, образ не перезапишет.
- `ParseFile('scripts/backup.ps1')` в PowerShell 5.1.26100 — ошибок разбора нет
- `bash -n scripts/backup.sh` — ошибок нет
- `uv run pytest` — 443 прошло, 0 упало, 0 пропущено
- `npm test` (корень) — 838 прошло, 0 упало, 0 пропущено
- `cd web && npm test`:
  - первый запуск шёл одновременно с `npm test` в корне: 13 из 20 файлов, 816 тестов прошло, 7 errors (похоже на тайм-ауты старта воркеров под нагрузкой);
  - повтор отдельно: 20 файлов, 870 прошло, 0 упало. К группе D не относится (см. nit 6).

## Находки
| # | Уровень | Задание | Где | Что не так | Как проверить | Предлагаемое задание для исправления |
|---|---|---|---|---|---|---|
| 1 | important | D3 | `scripts/backup.ps1:35` | `Compress-Archive` в PS 5.1 открывает файлы через `[IO.File]::Open(path, Open, Read)` (`Microsoft.PowerShell.Archive.psm1`, стр. 800), то есть с `FileShare.Read`. Пока `mc` работает, 35 файлов в `./mc` открыты на запись (`plots/region/*.mca`, `plots/entities/*.mca`, `plots/session.lock`, `logs/latest.log`). `save-off`/`save-all flush` их не закрывают. Поэтому `Compress-Archive` падает с «файл используется другим процессом», а скрипт по документу запускается при работающих `db` и `mc`. Итог: бэкап мира на хосте Максима не получится никогда, скрипт выходит с кодом 1 (`save-on` при этом выполняется верно). | При работающем `mc`: `$ErrorActionPreference='Stop'; Compress-Archive -Path 'mc\plots\region\*' -DestinationPath <scratch>\z.zip` — исключение по `r.-1.-1.mca`, zip не создан. Тот же каталог `& "$env:SystemRoot\System32\tar.exe" -czf <scratch>\t.tgz -C mc\plots region` — rc 0, все 15 файлов в архиве. | sonnet. Файлы: `scripts/backup.ps1`, `docs/deploy.md`. Архивировать мир через `tar.exe` из Windows (`& "$env:SystemRoot\System32\tar.exe" -czf <папка>\mc.tar.gz mc`, проверка `$LASTEXITCODE`, при ошибке — сбой и `save-on` в `finally`, как сейчас) вместо `Compress-Archive`. Можно и в контейнере: `docker compose exec -T mc tar czf /tmp/mc.tar.gz -C /data .` + `docker compose cp`. В `deploy.md` заменить `mc.zip` / `Expand-Archive` на `mc.tar.gz` / `tar xzf` для обеих ОС. Проверка: парсер PS, затем прогон в F1. |
| 2 | nit | D2 | `docs/deploy.md:16` (и раздел «После запуска», стр. 60) | Схема варианта с Caddy по-прежнему говорит `Minecraft-клиент ──25565──▶ mc`. После D1 порт 25565 опубликован только на `127.0.0.1`, а `ENABLE_WHITELIST` включён для всех профилей, так что и при Caddy игроки снаружи не зайдут, а пользователь из `create-user` без `sync-whitelist` в игру не попадёт. В D2 об этом не просили, но документ теперь противоречит `docker-compose.yml`. | `grep -n 25565 docs/deploy.md docker-compose.yml` | haiku. Файл: `docs/deploy.md`. В схеме Caddy указать, что Minecraft снаружи идёт только через туннель (playit) или Tailscale, раз порт на `127.0.0.1`. В «После запуска» после `create-user` добавить `sync-whitelist`. |
| 3 | nit | D1 | `docs/PLAN.md:74`, `:119`, `:387` | Устарели пункты «порт 25565 опубликован наружу / на всех интерфейсах». | `grep -n 25565 docs/PLAN.md` | opus (оркестратор, при закрытии темы, группа Z): обновить статусы в `docs/PLAN.md`. |
| 4 | nit | D3 | `scripts/backup.sh` (mode `100644`) | `deploy.md` предлагает `./scripts/backup.sh`, но в git у файла нет бита исполнения: на Linux после клона будет `Permission denied`. | `git ls-files -s scripts/backup.sh` → `100644` | haiku. Файл: `scripts/backup.sh`. `git update-index --chmod=+x scripts/backup.sh` (или в `deploy.md` писать `bash scripts/backup.sh`). |
| 5 | nit | D3 | `scripts/backup.ps1:17,35` | Папка именуется с точностью до минуты. Повторный запуск в ту же минуту: дамп перезапишется, а `Compress-Archive` упадёт, потому что `mc.zip` уже есть, и скрипт выйдет с кодом 1. Если `Compress-Archive` уберут по находке 1, `tar` просто перезапишет архив. Проверено чтением кода, не запуском. | Чтение кода | Решить заодно с находкой 1 (секунды в имени папки или явная ошибка «папка уже есть»). |
| 6 | nit | — (вне группы) | коммит `2f43a1c` `web/tests/core/constructor/shadows.test.ts` | Коммит «Cover shadowEntity in the shadow helpers test» лежит в диапазоне группы D, но ни одному заданию D не принадлежит. Это та самая «чужая незакоммиченная правка», о которой говорилось в задании на аудит: на момент аудита она уже закоммичена. По содержанию правка корректна: строка `shadowEntity` / `ENTITIES` в таблице хелперов, тесты web зелёные. | `git show --stat 2f43a1c` | Оркестратору: подтвердить, что коммит намеренный, и учесть его вне группы D. |

### Проверено, замечаний нет
- **Объём и статусы.** Коммиты D1 `07b1d44`, D2 `bc6fed4`, D3 `2e71a7c`, статусы `46f1e36`. Каждый коммит трогает только файлы из «Файлы» своего задания. Сообщения совпадают с заданными, в каждом есть `Co-Authored-By:`. ✅ D1–D3 в файле заданий соответствуют коммитам.
- **D1.** ngrok сделан по образцу `playit`, комментарии на английском. `127.0.0.1:25565`. Whitelist без `WHITELIST`. В `.env.example` есть `NGROK_*`, `COMPOSE_PROFILES=tunnel,ngrok`, приписка к `COOKIE_SECURE`. Секретов со значениями по умолчанию нет: `:-` даёт пустую строку.
- **Как отступление `:-` отражено в `docs/deploy.md` (стр. 73–76).** Документ прямо говорит, что Compose не проверяет `NGROK_*` и пустые значения не дадут ошибки. Он отсылает к `docker compose logs ngrok`. Этого достаточно.
- **D2 сверен с кодом групп A и C.**
  - `create-invite --count` и `sync-whitelist` есть в `app/cli.py:147,151`.
  - Раздел «Whitelist в протоколе» есть в `plugin/README.md:194`.
  - Операторов `WhitelistDiff` не удаляет.
  - Про регистр ника в документе есть предупреждение.
  - Адреса совпадают с «Решениями Максима».
  - Упомянутые пути существуют: `app/middleware/isolation.py`, `plugin/README.md`, `docs/PLAN.md`, `Caddyfile`.
- **D3 `backup.ps1`.**
  - Двоичный дамп не идёт через `>`: `pg_dump -f` в контейнере, затем `docker compose cp`.
  - Любой ненулевой `$LASTEXITCODE` у docker приводит к `throw`, `catch`, `exit 1`. `save-on` в `finally` выполняется, если `save-off` прошёл.
  - Отдельно проверено: при `$ErrorActionPreference='Stop'` вывод docker в stderr не превращается в ложную ошибку, даже когда вывод самого `powershell -File` перенаправлен.
- **D3 `backup.sh`.** `set -euo pipefail`. `trap save_on EXIT` ставится сразу после успешного `save-off`. `save_on` не меняет код выхода (`|| echo`).
- **D3 прочее.** `/backups/` в `.gitignore` (`git check-ignore` подтверждает). Пункт про бэкапы из «Что ещё не закрыто» убран.
- Настоящие бэкапы и `docker compose up` не запускались, по указанию: это F1.
