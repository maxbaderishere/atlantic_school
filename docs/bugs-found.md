# Баги, найденные при переезде фронта

Переносятся как есть; чинить отдельно.

| Файл | Что не так | Как проверить |
|---|---|---|
| `static/js/shared/items.js` (и `web/src/core/shared/items.ts`) | Комментарий ссылается на `plugin/src/main/resources/config.yml`; после разделения плагинов файл лежит в `plugin/mcide/src/main/resources/config.yml` | Открыть путь из комментария: его нет |
| `static/js/shared/project-session.js` (и `web/src/core/shared/project-session.ts`) | Автосохранение не работает в браузере: таймер по умолчанию `{ set: setTimeout, clear: clearTimeout }` вызывается как `timer.set(...)` с `this = timer`, и браузер бросает `TypeError: Illegal invocation` (проверено в headless Edge). `project-panel.js` свой таймер не передаёт, тесты передают поддельный | Открыть сохранённый проект, изменить программу, подождать 2 с: в консоли браузера ошибка, статус не становится «Сохранено» |
