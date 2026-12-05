# Баги, найденные при переезде фронта

Переносятся как есть; чинить отдельно.

| Файл | Что не так | Как проверить |
|---|---|---|
| `static/js/shared/items.js` (и `web/src/core/shared/items.ts`) | Комментарий ссылается на `plugin/src/main/resources/config.yml`; после разделения плагинов файл лежит в `plugin/mcide/src/main/resources/config.yml` | Открыть путь из комментария: его нет |
