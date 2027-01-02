# Развёртывание на сервере

Два способа:

- **Свой домен с Caddy** (сервис `caddy`, профиль `proxy`, конфиг — `Caddyfile`): нужен белый IP и DNS. Описан ниже.
- **Туннели без белого IP** (ngrok для сайта, playit.gg для Minecraft): для закрытого теста, см. раздел
  «Закрытый тест: ngrok и playit».

Сайт отдаётся по HTTPS: в первом случае его даёт Caddy, во втором — ngrok.
HTTPS обязателен: `SharedArrayBuffer`, на котором держатся «Стоп» и `wait()`, браузер даёт только защищённой
странице (исключение — `localhost`). Заголовки COOP/COEP ставят сервис `web` (`web/Caddyfile`, React-фронт по `/next/`) и API
(`app/core/isolation.py`), Caddy и ngrok их только пропускают. Вход сайта внутри Docker — `web`: он отдаёт сборку
фронта и передаёт остальное в `api`. Фронт и бэкенд — разные образы и пересобираются отдельно:
`docker compose up -d --build web` или `--build api`.

```
браузер ──https:443──▶ caddy ──http──▶ web:80 ──/next/*──▶ сборка web/
                                          └─остальное──▶ api:8000 ──▶ mc / redis / db (внутри Docker)
Minecraft-клиент ──<домен>:25565──▶ mc:25565  (мимо Caddy; запасной путь — playit.gg, профиль tunnel)
```

Порт 25565 у `mc` открыт наружу: игроки заходят по адресу сервера. Нужны запись DNS типа A (например `play`)
на IP сервера и разрешённый TCP 25565 в файрволе хостинга. Docker публикует порты в обход `ufw`, поэтому закрыть
порт правилом `ufw` нельзя: только в файрволе хостинга или вернув `127.0.0.1:` в `ports`. RCON (25575) и порт
плагина (8765) остаются на `127.0.0.1`. Туннель playit (профиль `tunnel`) работает параллельно, но свой домен на
бесплатном тарифе не принимает: запись SRV на адрес `*.ply.gg` не поможет, соединение с чужим именем он разрывает.
Whitelist включён во всех профилях: зайти сможет только ник из БД.

Туннели закрытого теста:

```
браузер ──https──▶ ngrok (sequel-coherent-celtic.ngrok-free.dev) ──http──▶ web:80 ──▶ api:8000
Minecraft-клиент ──▶ playit.gg (lr-signal.tun.ply.gg) ──▶ mc:25565
```

## Перед первым запуском

1. **DNS.** A-запись домена (и AAAA, если у хоста есть IPv6) указывает на хост.
2. **Порты.** На хосте открыты 80 и 443 (TCP, 443 ещё и UDP для HTTP/3). Порт 80 нужен Let's Encrypt
   для выдачи сертификата и для редиректа на https. Порты 8000 и 8080 наружу не открывать: `api` и `web`
   опубликованы только на `127.0.0.1`.
3. **`.env`** (из `.env.example`): секреты как обычно, плюс
   ```
   DOMAIN=school.example.com
   COOKIE_SECURE=true
   PLAYIT_SECRET_KEY=...        # ключ агента playit.gg, см. раздел «Закрытый тест: ngrok и playit»
   ```
   Команда запуска ниже идёт с профилем `tunnel`, а без `PLAYIT_SECRET_KEY` compose не стартует.
   `COOKIE_SECURE=true` отправляет refresh-куку только по HTTPS. Для локальной работы по
   `http://localhost:8080` оставить `false`, иначе вход не переживёт обновление страницы.
4. **Плагин.** Jar-ы собраны в `plugin/build/libs` (`plugin/README.md`).

## Запуск

```sh
docker compose --profile proxy --profile tunnel up -d --build    # mc + api + web + redis + db + caddy + playit
docker compose logs -f caddy                     # первый сертификат: строка "certificate obtained successfully"
```

Без `--profile proxy` всё работает как раньше, без Caddy: так удобно разрабатывать локально.
Проверить HTTPS локально: `DOMAIN` не задан (по умолчанию `localhost`),
`docker compose --profile proxy up -d`, открыть `https://localhost/`. Caddy подпишет сертификат своим
локальным центром, браузер предупредит один раз.

Сертификаты лежат в томе `caddy_data`: не удалять его, иначе Caddy при каждом пересоздании будет просить
новые и быстро упрётся в лимиты Let's Encrypt.

## Автодеплой

Когда тесты на `main` прошли, задание `deploy` из `.github/workflows/ci.yml` подключается к серверу по SSH, и скрипт
`deploy/deploy.sh` обновляет сайт до этого коммита:

1. Собирает образы `api` и `web`, делает дамп базы в `/root/backups` (хранятся 10 последних) и применяет миграции.
   Если что-то из этого не удалось, сайт продолжает работать на прежней версии.
2. Запускает новую версию и ждёт ответа страницы и API. Не дождался — возвращает прежнюю. Миграции назад не
   откатываются, поэтому они должны подходить и прежней версии.

`mc`, `db`, `redis` и `caddy` скрипт не трогает: в игре могут быть дети, а через Caddy работают и другие сайты. Во время
перезапуска `api` сайт несколько секунд не отвечает, и запущенная учеником программа может прерваться: не отправляйте
изменения в `main` во время урока.

Если изменились `plugin/`, `assets/` или `docker-compose.yml`, в логе GitHub Actions появится предупреждение. Плагин тогда
собирается и перезапускается руками, когда в игре никого нет (`plugin/README.md`, затем `docker compose restart mc`).

Правки, сделанные прямо на сервере (например, чужие сайты в `Caddyfile`), сохраняются. Если коммит меняет тот же файл,
деплой остановится до сборки, и файл нужно объединить руками.

### Настройка, один раз

1. На сервере `/opt/atlantic_school` должен быть клоном репозитория на ветке `main`. Проверить: `git status -sb`.
   Установить скрипт вне репозитория (новая версия скрипта сама не ставится, после его правки команду повторить):
   ```sh
   install -m 755 deploy/deploy.sh /usr/local/sbin/school-deploy
   ```
2. Создать отдельный ключ без пароля: `ssh-keygen -t ed25519 -N "" -C school-deploy -f school_deploy`. Открытую часть добавить
   в `/root/.ssh/authorized_keys` так, чтобы ключ умел только запускать скрипт:
   ```
   restrict,command="/usr/local/sbin/school-deploy" ssh-ed25519 AAAA... school-deploy
   ```
3. В репозитории на GitHub: Settings → Environments → `production`, разрешить только ветку `main` и добавить секреты
   `DEPLOY_SSH_KEY` (закрытая часть), `DEPLOY_KNOWN_HOSTS` (вывод `ssh-keyscan -t ed25519 <адрес>`, сверенный с сервером)
   и `DEPLOY_TARGET` (`root@<адрес>`). Потом удалить закрытую часть с компьютера.

Подробный лог — `/var/log/school-deploy.log` на сервере: лог GitHub Actions публичный, в нём только шаги. Повторить
деплой: запустить workflow CI на `main` вручную. Вернуть версию до последнего обновления:

```sh
docker tag atlantic_school-api:previous atlantic_school-api:latest
docker tag atlantic_school-web:previous atlantic_school-web:latest
docker compose up -d --no-build --no-deps api web
```

## После запуска

- В DevTools на `/ide` в консоли `crossOriginIsolated` должно быть `true`. Если `false` — страница открыта
  не по HTTPS или потерялись заголовки COOP/COEP.
- Пользователи: `docker compose exec api python -m app.cli create-user --username ... --nick ...`.
- Первый админ: `docker compose exec api python -m app.cli set-role --username ... --role admin`. Учителей он назначает на сайте: «Панель учителя» → «Люди».
- После `create-user` новый пользователь попадает в whitelist не сам, выполнить:
  `docker compose exec api python -m app.cli sync-whitelist` (иначе он зайдёт в Minecraft только после
  следующей синхронизации, например при регистрации другого пользователя или перезапуске `api`).

## Оплата уроков

Пока ни один провайдер не включён, покупки в кабинете нет, а баланс уроков работает. До настоящих денег —
раздел 6 в `docs/PLAN_school_account.md`.

**`SITE_URL`** — адрес сайта без пути, например `https://school.example.com`. На него страница оплаты
возвращает плательщика. Без него плательщик вернётся на `http://localhost:8080`, то есть в никуда. За ngrok
это адрес из `NGROK_DOMAIN` с `https://`.

### Mercado Pago: Pix и карты

1. **Приложение.** [mercadopago.com.br/developers](https://www.mercadopago.com.br/developers) → Suas integrações →
   Criar aplicação. Продукт — Checkout Pro (Orders API). Access Token лежит в разделе Credenciais: у тестового
   и настоящего режима он свой.
2. **`.env`:**
   ```
   SITE_URL=https://school.example.com
   MERCADOPAGO_ACCESS_TOKEN=...
   MERCADOPAGO_WEBHOOK_SECRET=...      # без него оплату школа узнаёт раз в минуту, а о долгом возврате и споре не узнаёт
   ```
3. **Вебхук**, когда у сайта есть публичный HTTPS. В приложении → Webhooks → Configurar notificações:
   - адрес: `https://<сайт>/api/payments/webhooks/mercadopago`;
   - событие: `Order (Mercado Pago)`.

   После сохранения появится Assinatura secreta, это и есть `MERCADOPAGO_WEBHOOK_SECRET`.
4. **Перезапуск:** `docker compose up -d api`. В кабинете ученика появятся Pix и карта.

Номер карты вводят на странице Mercado Pago, к школе он не попадает. По токену нельзя понять, тестовый он или
настоящий: с тестовым уроки достаются бесплатно, поэтому на сайте с учениками его не оставлять.

Провайдер написан по документации и **ещё не проверен в песочнице**: список того, что проверить первой тестовой
покупкой, — в `docs/PLAN_school_account.md`, раздел 5.

### PayPal

1. **Приложение.** [developer.paypal.com](https://developer.paypal.com) → Apps & Credentials → Create App.
   Переключатель Sandbox / Live вверху страницы: у песочницы и у настоящих денег разные ключи.
2. **Вебхук.** Нужен сайт с публичным HTTPS на порту 443. В том же приложении → Webhooks → Add Webhook:
   - адрес: `https://<сайт>/api/payments/webhooks/paypal`;
   - события: `Checkout order approved`, `Payment capture completed`, `Payment capture pending`,
     `Payment capture denied`, `Payment capture refunded`, `Payment capture reversed`.

   После сохранения в списке появится Webhook ID.
3. **`.env`:**
   ```
   SITE_URL=https://school.example.com
   PAYPAL_CLIENT_ID=...
   PAYPAL_SECRET=...
   PAYPAL_WEBHOOK_ID=...
   #PAYPAL_SANDBOX=false       # настоящие деньги, вместе с ключами Live
   ```
   Если задана только часть, `api` не стартует и в логе называет, чего не хватает. Песочница работает и без
   `PAYPAL_WEBHOOK_ID`: так удобно на своём компьютере, куда уведомления не дойдут. Для настоящих денег
   (`PAYPAL_SANDBOX=false`) нужны все три. У Live свои ключи, и вебхук в нём создают заново, с новым ID.
4. **Перезапуск:** `docker compose up -d api`. В кабинете ученика появится способ PayPal.

Без `PAYPAL_SANDBOX=false` работает песочница: деньги там ненастоящие, и уроки может получить любой, у кого
есть тестовый счёт. `api` предупреждает об этом в логе при старте. На сайте с настоящими учениками так не
оставлять.

**Проверить, что уведомления доходят:** после тестовой покупки в приложении PayPal → Webhooks → Webhook
Events у события должно стоять `Success`. Если там ошибка 401, а в логе `api` есть строка про
`PAYPAL_WEBHOOK_ID`, в `.env` чужой ID.

Уведомление только ускоряет зачисление: статус школа всегда спрашивает у PayPal сама, а ждущие платежи
проверяет раз в минуту. События из симулятора PayPal проверку подписи не проходят, это нормально: проверять
покупкой с тестового счёта (Testing Tools → Sandbox Accounts, счёт Personal).

## Закрытый тест: ngrok и playit

Сайт даёт ngrok (HTTPS, статический бесплатный домен), Minecraft — playit.gg. Caddy и открытые порты не нужны.

1. **`.env`** (из `.env.example`), помимо обычных секретов:
   ```
   NGROK_AUTHTOKEN=...                                   # dashboard.ngrok.com -> Your Authtoken
   NGROK_DOMAIN=sequel-coherent-celtic.ngrok-free.dev    # Domains, бесплатный статический
   PLAYIT_SECRET_KEY=...                                 # playit.gg -> Agents -> Add agent -> Docker
   COOKIE_SECURE=true
   COMPOSE_PROFILES=tunnel,ngrok
   ```
   `NGROK_AUTHTOKEN` и `NGROK_DOMAIN` обязательны для профиля `ngrok`. Compose не проверяет их: пустые значения
   не дадут ошибки при запуске, а контейнер `ngrok` просто не поднимет туннель. Проверить —
   `docker compose logs ngrok`. Регистрация открыта для всех, у кого есть ссылка; чтобы пускать
   только по коду приглашения, задать `REGISTRATION_INVITE_REQUIRED=true`.
2. **Запуск:**
   ```sh
   docker compose up -d --build
   ```
3. **Туннель playit.** В панели playit.gg туннель агента настроить на `mc:25565` (агент сидит в сети compose,
   как сказано в комментарии сервиса `playit` в `docker-compose.yml`). Туннель нужен, когда
   у хоста нет белого IP; иначе игроки заходят напрямую на порт 25565.
4. **Адреса для тестеров:**
   - сайт для учеников: `https://sequel-coherent-celtic.ngrok-free.dev/next/`;
   - лендинг для родителей: `https://sequel-coherent-celtic.ngrok-free.dev/` («Войти» ведёт на `/next/login`, запись на урок — в чат WhatsApp);
   - IDE: `https://sequel-coherent-celtic.ngrok-free.dev/ide`;
   - Minecraft: `lr-signal.tun.ply.gg`.

Инструкция для тестеров и чек-лист Максима перед сессией — `docs/testers.md`.

### Проверка после запуска

- Открыть сайт. Бесплатный ngrok сначала показывает страницу-предупреждение: нажать «Visit Site».
- На `/ide` в консоли DevTools `crossOriginIsolated` должно быть `true`. Если `false` — записать, это блокер
  (заголовки COOP/COEP ставит API, `app/core/isolation.py`).

### Инвайты

```sh
docker compose exec api python -m app.cli create-invite --count 10
```

Коды показываются один раз, в БД лежит только хеш. Один код — один аккаунт.

### Whitelist сервера

`mc` запускается с `ENABLE_WHITELIST` и `ENFORCE_WHITELIST` (`docker-compose.yml`): штатный whitelist Paper
включён, а игроков не из списка сервер выгоняет. Образ ники сам не добавляет (`WHITELIST` не задан): список ведёт
плагин McIde из БД школы действием `server.whitelist_sync` (`plugin/README.md`, «Whitelist в протоколе»). API
шлёт плагину полный список ников при каждом подключении и после каждой регистрации. Лишних плагин удаляет,
операторов сервера не трогает.

- Ник в игре должен совпадать с ником при регистрации **с тем же регистром букв**.
- Пользователь, созданный через `create-user`, попадает в whitelist не сам. Выполнить:
  ```sh
  docker compose exec api python -m app.cli sync-whitelist
  ```

## Бэкапы

Из корня репозитория, при запущенных `db` и `mc`:

```powershell
.\scripts\backup.ps1      # Windows PowerShell
```
```sh
./scripts/backup.sh        # Linux
```

Скрипт создаёт папку `backups/<yyyy-MM-dd_HHmmss>/` (она в `.gitignore`) и печатает путь и размеры файлов:

- `mcide.dump` — дамп БД (`pg_dump -Fc`: проекты учеников, пользователи, плоты, инвайты);
- `mc.tar.gz` — папка `./mc` с миром. На время архивации скрипт выключает автосохранение
  (`save-off`, `save-all flush`) и в конце включает его снова (`save-on`), даже если что-то упало.

При ошибке любой команды docker скрипт завершается с кодом 1. Копии лежат на том же диске, что и сервер:
периодически переносите папку `backups/` на другой носитель.

### Восстановление

БД (контейнер `db` запущен; `--clean --if-exists` заменяет существующие таблицы):

```sh
docker compose cp backups/<папка>/mcide.dump db:/tmp/mcide.dump
docker compose exec -T db pg_restore --clean --if-exists -U mcide -d mcide /tmp/mcide.dump
docker compose exec -T db rm -f /tmp/mcide.dump
```

Мир: остановить `mc` (`docker compose stop mc`), переместить текущую `./mc` в сторону, распаковать архив так, чтобы
в корне репозитория снова появилась папка `mc` (архив содержит папку `mc`). На Windows из корня репозитория `tar -xzf backups\<папка>\mc.tar.gz`,
на Linux `tar xzf backups/<папка>/mc.tar.gz`; затем `docker compose start mc`.

## Что ещё не закрыто

Для закрытого теста закрыто: whitelist ведётся из БД (регистрация открыта для всех со ссылкой), порт Minecraft 25565
открыт наружу, вход — только по whitelist. Осталось:

- Ник в игре не подтверждён паролем: сервер в offline-mode, и тот, кто знает ник тестера, может зайти под ним.
  Поэтому операторов на сервере не держим: права выдавать на время (`docker compose exec mc rcon-cli op <ник>`)
  и сразу снимать (`deop`). Список игроков в ответе сервера скрыт (`HIDE_ONLINE_PLAYERS`).
  Нужна привязка ника (Q1 в `docs/PLAN.md`), лимбо до входа.
