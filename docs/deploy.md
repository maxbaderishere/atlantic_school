# Развёртывание на сервере

Сайт отдаётся по HTTPS через Caddy (сервис `caddy` в `docker-compose.yml`, профиль `proxy`, конфиг — `Caddyfile`).
HTTPS обязателен: `SharedArrayBuffer`, на котором держатся «Стоп» и `wait()`, браузер даёт только защищённой
странице (исключение — `localhost`). Заголовки COOP/COEP ставит сам API (`app/middleware/isolation.py`),
Caddy их только пропускает.

```
браузер ──https:443──▶ caddy ──http──▶ api:8000 ──▶ mc / redis / db (внутри Docker)
Minecraft-клиент ──25565──▶ mc  (мимо Caddy)
```

## Перед первым запуском

1. **DNS.** A-запись домена (и AAAA, если у хоста есть IPv6) указывает на хост.
2. **Порты.** На хосте открыты 80 и 443 (TCP, 443 ещё и UDP для HTTP/3). Порт 80 нужен Let's Encrypt
   для выдачи сертификата и для редиректа на https. Порт 8000 наружу не открывать: `api` опубликован
   только на `127.0.0.1`.
3. **`.env`** (из `.env.example`): секреты как обычно, плюс
   ```
   DOMAIN=school.example.com
   COOKIE_SECURE=true
   ```
   `COOKIE_SECURE=true` отправляет refresh-куку только по HTTPS. Для локальной работы по
   `http://localhost:8000` оставить `false`, иначе вход не переживёт обновление страницы.
4. **Плагин.** Jar-ы собраны в `plugin/build/libs` (`plugin/README.md`).

## Запуск

```sh
docker compose --profile proxy up -d --build    # mc + api + redis + db + caddy
docker compose logs -f caddy                     # первый сертификат: строка "certificate obtained successfully"
```

Без `--profile proxy` всё работает как раньше, без Caddy: так удобно разрабатывать локально.
Проверить HTTPS локально: `DOMAIN` не задан (по умолчанию `localhost`),
`docker compose --profile proxy up -d`, открыть `https://localhost/`. Caddy подпишет сертификат своим
локальным центром, браузер предупредит один раз.

Сертификаты лежат в томе `caddy_data`: не удалять его, иначе Caddy при каждом пересоздании будет просить
новые и быстро упрётся в лимиты Let's Encrypt.

## После запуска

- В DevTools на `/ide` в консоли `crossOriginIsolated` должно быть `true`. Если `false` — страница открыта
  не по HTTPS или потерялись заголовки COOP/COEP.
- Пользователи: `docker compose exec api python -m app.cli create-user --username ... --nick ...`.

## Что ещё не закрыто

Прокси защищает только сайт. Перед тем как пускать чужих детей:

- Порт Minecraft 25565 открыт всем, а сервер в offline-mode: зайти можно с любым ником. Нужен whitelist
  или доступ через Tailscale (`docs/PLAN.md`, 2.1).
- `/api/auth/register` открыт всем: любой может занять чужой ник (Q1 в `docs/PLAN.md`).
- Бэкапы тома `pgdata` (проекты учеников) и папки `./mc` (мир).
