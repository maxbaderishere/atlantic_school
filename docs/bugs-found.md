# Баги, найденные при переезде фронта

Переносятся как есть; чинить отдельно.

| Файл | Что не так | Как проверить |
|---|---|---|
| `static/js/shared/items.js` (и `web/src/core/shared/items.ts`) | Комментарий ссылается на `plugin/src/main/resources/config.yml`; после разделения плагинов файл лежит в `plugin/mcide/src/main/resources/config.yml` | Открыть путь из комментария: его нет |
| `static/js/shared/project-session.js` (и `web/src/core/shared/project-session.ts`) | Автосохранение не работает в браузере: таймер по умолчанию `{ set: setTimeout, clear: clearTimeout }` вызывается как `timer.set(...)` с `this = timer`, и браузер бросает `TypeError: Illegal invocation` (проверено в headless Edge). `project-panel.js` свой таймер не передаёт, тесты передают поддельный | Открыть сохранённый проект, изменить программу, подождать 2 с: в консоли браузера ошибка, статус не становится «Сохранено» |
| `static/js/python-project.js` (и `web/src/core/python-project.ts`) | В запасных правилах `FALLBACK_RULES.file_name_pattern` обратная косая черта в `\.py` теряется в строке JS: точка совпадает с любым символом, а у сервера — только с точкой. В TS записано без черты (то же значение, иначе не проходит lint). На `checkFileName` не влияет: имя там всегда кончается на `.py` | Сравнить `FALLBACK_RULES.file_name_pattern` с `file_name_pattern` из `GET /api/projects/python-rules` |
