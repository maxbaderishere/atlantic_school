# Закрытое тестирование: инструкция

Два раздела: для тестеров и чек-лист Максима перед сессией. Адреса и команды те же, что в `docs/deploy.md`
(раздел «Закрытый тест: ngrok и playit»).

## Для тестеров

### Что это

Школа программирования в Minecraft. Ты пишешь код в браузере (блоками или на Python), и он управляет миром
настоящего Minecraft-сервера: ставит блоки, строит, двигает существ. Проект ещё сырой, твоя задача — попробовать и
сказать, что не так.

### Регистрация

1. Открой `https://sequel-coherent-celtic.ngrok-free.dev/login#register`.
2. Бесплатный ngrok сначала показывает страницу-предупреждение. Нажми «Visit Site».
3. Заполни форму. В поле «Код приглашения» впиши код, который дал Максим. Один код — один аккаунт, повторно он
   не сработает.
4. **Ник Minecraft** — точно тот, с которым будешь играть, с тем же регистром букв (`Steve` и `steve` — разные
   ники). Если ошибёшься, сервер тебя не пустит.

### Minecraft

- Нужна Java Edition **1.21.4**.
- «Сетевая игра» → «Добавить сервер», адрес `lr-signal.tun.ply.gg`.
- Заходи с ником из регистрации. Другой ник сервер не пустит: на нём включён whitelist.
- После регистрации в игру пускает не сразу. Подожди минуту и попробуй снова. Если не пускает и потом, напиши
  об этом в отзывах.

### Что попробовать

- `https://sequel-coherent-celtic.ngrok-free.dev/blocks` — McConstructor: блоки по типу Scratch. Попробуй блоки
  «когда нажали», поставь блок в мире, сделай цикл.
- `https://sequel-coherent-celtic.ngrok-free.dev/ide` — Python. Например, `mc.place(0, 0, 0, "stone")`. Справа
  панель «Документация» со всеми функциями `mc`.
- Свой плот. У каждого ученика свой участок мира. В игре команда `/plot`: `/plot home` — на свой плот,
  `/plot tp <ник>` — в гости к другому игроку (если его плот открыт), `/plot spawn` — на спавн. Остальные команды
  показывает `/plot`, полный список — в `plugin/README.md`, раздел «Core: `/plot`».

### Браузер

Нужен свежий Chrome, Edge или Firefox на компьютере (не на телефоне). Если кнопка «Стоп» или `wait()` не работают,
напиши об этом.

### Отзывы

Пиши Максиму лично в Telegram (контакт ты знаешь). Google-форма: ссылка появится позже.

Что написать:

- что делал;
- что ждал;
- что получилось на деле;
- скриншот, если есть.

## Чек-лист Максима перед сессией

1. `git pull`, собрать плагин (`plugin/README.md`), jar-ы появятся в `plugin/build/libs`.
2. `.env` по `docs/deploy.md`: `NGROK_AUTHTOKEN`, `NGROK_DOMAIN=sequel-coherent-celtic.ngrok-free.dev`,
   `PLAYIT_SECRET_KEY`, `COOKIE_SECURE=true`, `COMPOSE_PROFILES=tunnel,ngrok`; остальные секреты на месте.
3. Бэкап: `.\scripts\backup.ps1`.
4. Запуск: `docker compose up -d --build` (профили `tunnel,ngrok` берутся из `COMPOSE_PROFILES`).
5. `docker compose ps`: все сервисы `healthy` или `running`; `docker compose logs ngrok` показывает туннель на
   нужном домене.
6. Выдать коды: `docker compose exec api python -m app.cli create-invite --count 10`. Коды видны один раз.
   Пользователей, созданных через `create-user`, добавить в whitelist:
   `docker compose exec api python -m app.cli sync-whitelist`.
7. Открыть сайт, пройти предупреждение ngrok, на `/ide` проверить в консоли DevTools `crossOriginIsolated === true`.
8. Зайти в Minecraft через `lr-signal.tun.ply.gg` своим ником.
9. После сессии: ещё один бэкап `.\scripts\backup.ps1`.
