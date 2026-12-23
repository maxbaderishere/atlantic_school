# Личный кабинет, баланс уроков и оплата по заданиям

Общий план — `docs/PLAN_school_account.md`. Одно задание = один коммит. Ответы Максима внесены 2026-12-23. Начинать с группы A. Решений для групп A–C хватает; открытый вопрос 7 касается только уроков Python.

## Правила (читать перед каждым заданием)

- Деньги — целые сентаво, `float` для денег запрещён. Уроки — целые числа.
- Журнал `lesson_ledger` только пополняется: `UPDATE` и `DELETE` его строк нет нигде.
- `balance` не импортирует `payments` и `schedule`. Они зовут `BalanceService`.
- Списание и начисление — в транзакции того, кто их вызвал: `BalanceService` сам не делает `commit`.
- Новая ручка панели проходит `tests/test_panel_security.py`, новый код ошибки — `tests/test_error_codes.py`.
- В логах нет почты плательщика, кода Pix, токенов и тела уведомлений.
- Внешний вид не трогать: им занимается ChatGPT по `docs/design-brief.md`.

## Группа A. Баланс на сервере

### Контракт API группы A

Уточнён перед началом группы (2026-12-23), тесты A1 пишутся по нему.

- `GET /api/my/balance` → `Balance`: `{"tracked": bool, "group": {"left": int, "low": bool, "used": bool}, "individual": {...}}`. `used` — по этому виду есть хотя бы одна запись; `low` — `used` и `left <= 2`. Без записей: `tracked: false`, нули и `false`.
- `GET /api/my/balance/history?before=<id>&limit=<1..100, по умолчанию 50>` → список от новых к старым: `{"id", "lesson_kind", "amount", "kind", "lesson_starts_at": str | null, "comment", "created_at"}`. `before` — `id` последней полученной строки. Кто сделал запись, ученику не показываем.
- `GET /api/people/{id}/balance` (админ) → `Balance`.
- `POST /api/people/{id}/balance` (админ), тело `{"lesson_kind", "amount", "comment"}` → 200 и новый `Balance`. `amount` — целое от -200 до 200, не ноль; `comment` — 1–200 символов без пробелов по краям; иначе 422. Нет такого человека — 404 `person_not_found`, это не ученик — 409 `wrong_role`.
- `kind` группы (`group` | `individual`) — поле `Group`, необязательное в `POST /api/groups` (по умолчанию `group`) и `PATCH /api/groups/{id}`. Больше одного ученика в `individual` — 409 `individual_group_full`, в том числе при смене вида.
- `PUT /api/lessons/{id}/attendance`, тело `{"absent_ids": [id, ...]}` — полный список тех, кто не пришёл, остальные были → `Lesson`, у каждого `participants[]` поле `attended`. Урок не проведён — 409 `lesson_not_conducted`, id не из участников — 404 `person_not_found`, чужой урок — 404 `lesson_not_found`.
- Отметка «был» списывает урок снова, только если его раньше списали и вернули, и на том же балансе. Урок, который прошёл до начала учёта, от отметок не списывается.

### A1. Тесты на сценарии баланса ✅
- **Исполнитель:** sonnet
- **Зависит от:** —
- **Файлы:** `tests/test_balance.py`
- **Сделать:** через API на фикстурах `tests/panel.py`, все с `xfail(strict=True, reason="A3")` или `"A4"`; вид группы и отметка появляются в A2 и A4. Каждый пункт — один или несколько отдельных тестов: метку снимают с теста целиком. `A3` — то, что пройдёт сразу после ручек баланса: 1, 4, 5, ручное снятие из 7 и 9; остальное — `A4`. Пока идёт A2, падения в других файлах тестов не чинить:
  1. админ начислил 8 групповых с комментарием → ученик видит 8 групповых и 0 индивидуальных, в истории одна строка;
  2. групповой урок проведён → у каждого участника с балансом на 1 групповой меньше, индивидуальные не тронуты, в истории дата урока; урок группы `individual` списывает индивидуальный;
  3. урок проведён дважды (панель и `/internal/classroom/lessons/{id}/end`) → списан один раз;
  4. урок отменён → баланс прежний;
  5. ученик без записей → `tracked: false`, после урока записей по-прежнему нет;
  6. при остатке 0 урок проведён → `-1`, `/api/execute` работает;
  7. учитель отметил «не пришёл» → урок вернулся; повторная отметка ничего не меняет; отметку сняли → списан снова, в истории три строки; чужой урок учителю → 404; админ вручную снял урок → `-1` с комментарием;
  8. админ удалил проведённый урок → списание возвращено, дата в истории осталась;
  9. ученик и учитель на ручках админа → 403; чужой баланс ученик не получает никак.
- **Готово, когда:** тесты падают из-за отсутствия ручек, а не из-за опечатки
- **Проверка:** `uv run pytest`
- **Коммит:** `test(balance): cover the lesson balance (expected to fail)`

### A2. Таблица журнала, вид группы и миграция ✅
- **Исполнитель:** sonnet
- **Зависит от:** —
- **Файлы:** `app/modules/balance/{__init__,models,repository}.py`, `app/modules/schedule/{models,schemas,service,repository}.py`, `app/core/db/models.py`, `app/core/{errors,exceptions,exception_handlers}.py` (только `individual_group_full`), `migrations/versions/<новая>.py`, `tests/test_groups.py`, `tests/test_init_db.py` и `tests/test_lessons.py` (только новая таблица и колонка в списках схемы), `app/modules/schedule/router.py` (только описание 409), `web/src/api/*`
- **Сделать:** тип `LessonKind = Literal["group", "individual"]` живёт в `balance/models.py`. `LessonLedgerModel` по разделу 4 плана. `student_id` — `RESTRICT`, `lesson_id` — `SET NULL`, `payment_id` пока без внешнего ключа (таблицы ещё нет, ключ добавит C2). `CHECK amount <> 0`, обе уникальности, индекс `(student_id, created_at)`. Репозиторий: `add`, `total`, `totals(ids)` по видам, `history(student_id, before, limit)`. Поля `groups.kind` (у существующих групп — `group`) и `lesson_participants.attended` (по умолчанию `true`). Вид группы меняет только админ; в `individual` второго ученика добавить нельзя. На оба правила — тесты в `tests/test_groups.py`.
- **Готово, когда:** `tests/test_migrations.py` и `tests/test_groups.py` зелёные
- **Проверка:** `uv run pytest`; `cd web && npm run gen && npm run typecheck`
- **Коммит:** `feat(balance): add the ledger of lessons and the kind of a group`

### A3. BalanceService и ручки ✅
- **Исполнитель:** sonnet
- **Зависит от:** A1, A2
- **Файлы:** `app/modules/balance/{service,schemas,dependencies,router}.py`, `app/core/errors.py`, `app/core/exceptions.py`, `app/core/exception_handlers.py`, `main.py`, `web/src/api/*` (генерируется), `tests/test_balance.py`, `tests/test_panel_security.py`
- **Сделать:** `of(student_id)`, `history`, `adjust(actor, student_id, lesson_kind, amount, comment)`, `charge_lesson(lesson, lesson_kind, student_ids, actor)`, `return_lesson(...)` (возвращает на тот баланс, с которого списали), `charge_again(...)` (для снятой отметки: только тем, кому урок списали и вернули, на том же балансе, `round` + 1). Повторный вызов любого из трёх ничего не меняет. Урок передаётся своим типом модуля `balance` (id и начало), не `LessonModel`. `charge_lesson` пропускает учеников без записей. Ручки из раздела 4 плана. Порог `low` — 2, константа с docstring. Тесты на отказы, которых нет в A1: 422 на `amount` 0, 201 и -201 и на пустой комментарий, 404 `person_not_found`, 409 `wrong_role`; `before` и `limit` истории (страницы без пропусков и повторов).
- **Готово, когда:** в `tests/test_balance.py` нет меток `A3`; `charge_lesson`, `return_lesson` и `charge_again` проверены тестами сервиса в том же файле
- **Проверка:** `uv run pytest`; `cd web && npm run gen && npm run typecheck`
- **Коммит:** `feat(balance): let admins credit lessons and students see their balance`

### A4. Списание за проведённый урок ✅
- **Исполнитель:** opus — меняется главная точка расписания
- **Зависит от:** A3
- **Файлы:** `app/modules/schedule/lesson_service.py`, `app/modules/schedule/dependencies.py`, `app/modules/schedule/lessons_router.py`, `app/modules/schedule/{lesson_schemas,lesson_views,lesson_repository}.py`, `tests/test_balance.py`, `tests/test_panel_security.py`, `web/src/api/*`, `web/tests/features/teacher/fake-schedule-server.ts` (только новое поле)
- **Сделать:** `charge_lesson` в `_mark_conducted` до `commit`; возврат в `delete` для проведённых уроков; `PUT /api/lessons/{id}/attendance` (под `ScheduleLock`, только проведённый урок) возвращает и списывает по отметке. Тесты, которых нет в A1: 409 `lesson_not_conducted`, 404 `person_not_found` для чужого id; урок, который прошёл до начала учёта, от отметок не списывается; после смены вида группы возврат и новое списание идут на прежний баланс.
- **Готово, когда:** в `tests/test_balance.py` нет `xfail`; старые тесты расписания не менялись, кроме нового поля `attended` в наборе ключей участника
- **Проверка:** `uv run pytest`; одновременные `/end` и `conduct` на Postgres списывают один раз
- **Коммит:** `feat(balance): charge a lesson when it is conducted`

### A5. Отзыв учителя виден ученику ✅
- **Исполнитель:** sonnet
- **Зависит от:** —
- **Файлы:** `app/modules/schedule/{models,lesson_service,lesson_schemas,lesson_views}.py`, `migrations/versions/<новая>.py`, `tests/test_lessons.py` и `tests/test_account.py` (там, где проверяется набор полей `MyLesson` или колонок), `web/src/api/*`, `web/tests/features/app/AccountPage.test.tsx` (только новые поля)
- **Сделать:** раздел 4а плана. Поля `MyLesson`: `feedback` — общий отзыв, `my_feedback` — личный; пустая строка, если отзыва нет или он не открыт. Отметка «не пришёл» отзыв не скрывает. Сначала тесты (`xfail`, отдельный коммит): ученик видит общий и свой отзыв; отзыв об однокласснике не приходит; отзыв, записанный до миграции, не виден; после пересохранения виден. Обновить docstring `MyLesson`: там сказано, что отзывов ученик не видит.
- **Проверка:** `uv run pytest`; `cd web && npm run gen && npm run typecheck`
- **Коммит:** `feat(schedule): show students the feedback of their lessons`

### A6. Баланс в списках панели ✅
- **Исполнитель:** sonnet
- **Зависит от:** A4, A5
- **Файлы:** `app/modules/people/{schemas,service,router}.py`, `app/modules/users/schemas.py`, `app/modules/schedule/{lesson_schemas,lesson_views}.py`, `app/modules/balance/{service,repository}.py`, `tests/test_balance.py`, `web/src/api/*`, `web/tests/features/teacher/{fake-panel-server,fake-schedule-server}.ts`, `web/src/features/teacher/GroupDialog.tsx`, `tests/test_people.py`, `tests/test_lessons.py` (только новые поля)
- **Сделать:** раздел 4 плана, без этого группе B нечего показывать. Сначала тесты (`xfail`, отдельный коммит). `GET /api/people` и `PATCH /api/people/{id}`: `balance_tracked` — есть ли у человека записи. Участник в `Lesson`: `out_of_lessons` — баланс ведётся, а остаток по виду этой группы 0 или меньше. Учитель не получает ни чисел, ни платежей. Остатки читаются одним запросом на список, а не по запросу на человека.
- **Готово, когда:** новые тесты без метки; в ответах учителю нет чисел баланса
- **Проверка:** `uv run pytest`; `cd web && npm run gen && npm run typecheck && npm test`
- **Коммит:** `feat(balance): tell the panel whose lessons are not counted or have run out`

## Исправления после аудита A

Отчёт — `docs/audits/school-account-A.md`. Находки 6 и 7 были до этой работы, они в `docs/bugs-found.md`.

### A7. Вид урока запоминается вместе с составом ✅
- **Исполнитель:** opus — меняется правило, по которому списываются деньги
- **Зависит от:** A6
- **Файлы:** `app/modules/schedule/{models,lesson_members,service,lesson_service,router}.py`, `migrations/versions/<новая>.py`, `tests/test_balance.py`, `tests/test_lessons.py` (колонка), `web/src/api/*`
- **Сделать:** находка 1. Прошедший урок списывается с баланса того вида, который был у группы, когда он прошёл. `lessons.kind` пуст, пока урок следует за группой: `LessonMembers.fix` записывает вид вместе с составом, `release` очищает. `GroupService.update` фиксирует прошедшие уроки до смены вида или состава. Описание `PATCH /api/groups/{id}` упоминает `kind`.
- **Готово, когда:** оба случая из отчёта списывают групповой урок; урок, который ещё не прошёл, следует за новым видом группы
- **Проверка:** `uv run pytest`; миграция на PostgreSQL
- **Коммит:** `fix(balance): charge a past lesson by the kind the group had then`

### A8. Мелкие находки аудита A ✅
- **Исполнитель:** sonnet
- **Зависит от:** A7
- **Файлы:** `app/modules/schedule/{lesson_schemas,lesson_views}.py`, `app/modules/balance/schemas.py`, `tests/test_lessons.py`, `tests/test_balance.py`, `web/src/api/*`, `web/tests/features/teacher/fake-schedule-server.ts` (только новое поле)
- **Сделать:** находки 2, 3, 4. `feedback_shared: bool` в `Lesson`, чтобы форма в B2 отличала прежний отзыв от открытого. Комментарий к начислению с управляющими символами — 422 (как `TEXT_PATTERN` в `app/modules/gallery/schemas.py`). Тест границы `low`: остаток 3 — `false`, 2 — `true`.
- **Готово, когда:** на каждую находку есть тест
- **Проверка:** `uv run pytest`; `cd web && npm run gen && npm run typecheck`
- **Коммит:** `fix(balance): close the small findings of the audit of group A`

### A9. Подсказка об остатке и тест миграции ✅
- **Исполнитель:** opus (оркестратор, несколько строк)
- **Зависит от:** A7
- **Файлы:** `app/modules/schedule/{lesson_views,schemas}.py`, `tests/test_balance.py`, `tests/test_lesson_members.py`, `web/src/api/*`
- **Сделать:** находки 1 и 2 из `docs/audits/school-account-A-fix.md`: `out_of_lessons` прошедшего, но не отмеченного урока считается по виду, с которого он спишется; тест миграции проверяет `lessons.kind`
- **Коммит:** `fix(balance): warn about the balance a past lesson will be charged to`

### A10. Ученик видит только общий отзыв ✅
- **Исполнитель:** opus (оркестратор) — решение Максима 2026-12-23
- **Зависит от:** A5
- **Файлы:** `app/modules/schedule/{lesson_schemas,lesson_views,lesson_service,lesson_repository,models}.py`, `tests/test_account.py`, `web/src/api/*`, `web/tests/features/app/AccountPage.test.tsx` (подмена сети)
- **Сделать:** убрать `my_feedback` из `MyLesson`: личные заметки остаются у учителя и админа и ученику не приходят никогда
- **Коммит:** `feat(schedule): keep the notes about students away from them`

**Группа A закрыта 2026-12-23:** повторный аудит без `important`.

## Группа B. Баланс на экране

**Не выкатывать на сервер A5 без B2:** после A5 новый отзыв сразу открыт ученику, а предупреждение учителю в форме появляется только в B2.

### Контракт экранов группы B

Уточнён перед началом группы (2026-12-23). Тесты B1 ищут эти подписи буквально (ключей `ui-text.ts` ещё нет), B2 добавляет их на двух языках.

**Кабинет** (`/account`), только для роли «ученик»: учителю и админу баланс не запрашивается.
- Заголовок «Баланс уроков» / «Saldo de aulas». По каждому виду с `used: true` одна строка:

| Остаток | Русский | Português |
|---|---|---|
| 0 и больше | «Групповые уроки: осталось 5», «Индивидуальные уроки: осталось 5» (1 — «остался 1») | «Aulas em grupo: restam 5», «Aulas individuais: restam 5» (1 — «resta 1») |
| долг | «Групповые уроки: 1 урок пока не оплачен», 2 «урока пока не оплачены», 5 «уроков пока не оплачены» | «Aulas em grupo: 1 aula ainda não foi paga», 2 «aulas ainda não foram pagas» |

- При `low` и остатке 0–2 рядом «Осталось мало уроков» / «Restam poucas aulas». При долге её нет: он уже назван словами.
- Под остатком правило: «Урок списывается после занятия. Если ты не был на уроке, он остаётся.» / «A aula é descontada depois de acontecer. Se você faltou, ela continua no saldo.»
- `tracked: false` — нет ни блока, ни заголовка. Ошибка загрузки баланса — сообщение и «Попробовать ещё раз» только в этом блоке.
- Уроки запрашиваются одним запросом: 60 дней назад и 30 вперёд. Закончившиеся показаны отдельно, от новых к старым, под заголовком «Прошедшие уроки» / «Aulas anteriores»; их нет — нет и заголовка. Непустой отзыв — под уроком, подпись «Что мы сделали на уроке» / «O que fizemos na aula». Текст учителя выводится как текст.

**Люди.** У ученика без учёта в строке текст «Баланс не ведётся» / «Saldo não acompanhado». Кнопка «Баланс уроков: {who}» / «Saldo de aulas: {who}» есть только у учеников. Она открывает диалог: остаток теми же строками, что в кабинете (или «Баланс не ведётся»), поля «Вид уроков» / «Tipo de aula» («Групповые» / «Em grupo», «Индивидуальные» / «Individuais»), «Сколько уроков» / «Quantas aulas» (с минусом — снять), «Комментарий» / «Comentário» с подсказкой, что его увидит ученик, и кнопка «Записать» / «Registrar». Пустой комментарий, ноль, дробь или число вне ±200 — `role="alert"`, запрос не уходит. После записи диалог остаётся открытым: новый остаток, поля количества и комментария пусты, `role="status"` «Записано.» / «Registrado.»; в списке пометка «Баланс не ведётся» пропадает. Двойное нажатие шлёт один запрос.

**Группа.** В форме выбор «Вид уроков» с теми же вариантами. При создании `kind` уходит всегда, при правке — только если изменился. `individual_group_full`: «В индивидуальной группе может быть только один ученик.» / «Um grupo individual pode ter só um aluno.»

**Карточка урока.**
- У участника с `out_of_lessons` — текст «уроки закончились» / «sem aulas no saldo», при любом статусе урока.
- У проведённого урока на каждого участника переключатель «Был на уроке: {who}» / «Esteve na aula: {who}». Нажатие сразу шлёт `PUT …/attendance` с полным списком `absent_ids`; пока ответа нет, переключатели недоступны; при ошибке отметка возвращается и видно сообщение. Несохранённый текст отзыва при этом не теряется.
- Отзыв один, общий: что сделали на уроке (Максим, 2026-12-23). Подсказка формы: «Расскажите, что вы сделали на уроке. Текст прочитают ученики и их родители. До {max} знаков.» / «Conte o que vocês fizeram na aula. Os alunos e os pais vão ler o texto. Até {max} caracteres.» Подпись поля «Отзыв об уроке» прежняя. Полей для личных отзывов нет; прежние личные заметки уходят в запросе без изменений.
- `feedback_shared: false`, и общий текст непустой: предупреждение «Ученики ещё не видят этот отзыв. После сохранения они его прочитают.» / «Os alunos ainda não veem este comentário. Depois de salvar, eles vão ler.» Сохранить такой отзыв можно и без правок, после сохранения предупреждения нет.

### B1. Тесты ✅
- **Исполнитель:** sonnet
- **Зависит от:** A
- **Файлы:** `web/tests/features/account/balance.test.tsx`, `web/tests/features/teacher/{people,groups,schedule}.test.tsx`, `web/tests/features/teacher/{fake-panel-server,fake-schedule-server}.ts` (ручки баланса и посещения, `kind` группы, `feedback_shared`; значения по умолчанию такие, чтобы старые тесты не изменились)
- **Сделать:** по контракту экранов, `it.fails`: ученик видит остаток по каждому виду, на который ему начисляли или с которого списывали; пустого вида нет; «Осталось мало» при 2 и меньше; долг словами, а не только цветом; при `tracked: false` блока нет; ошибка загрузки не ломает остальной кабинет; админ начисляет уроки в «Людях», пустой комментарий не отправляется, двойное нажатие шлёт один запрос; учитель отмечает «не пришёл» в карточке проведённого урока; админ выбирает вид группы; ученик читает отзыв, а форма отзыва предупреждает учителя. Остаток и начисление есть только у учеников.
- **Проверка:** `cd web && npm test`
- **Коммит:** `test(web): cover the lesson balance (expected to fail)`

### B2. Баланс и отзыв в кабинете, начисление, посещение и вид группы в панели ✅
- **Исполнитель:** sonnet
- **Зависит от:** B1
- **Файлы:** `web/src/core/account.ts`, `web/src/features/account/*`, `web/src/features/app/AccountPage.tsx`, `web/src/features/teacher/{PeoplePage,GroupDialog}.tsx`, `web/src/features/teacher/schedule/*`, `web/src/features/teacher/panel-errors.ts` (`individual_group_full`), `web/src/core/shared/{panel-api,ui-text}.ts`, `web/tests/features/app/AccountPage.test.tsx` и `web/tests/features/teacher/*` (снять метки, подмены сети)
- **Сделать:** сразу по схеме Page / View из раздела 3 плана, на обычных компонентах Astryx. Тексты ru и pt-br, множественное число — через `Intl.PluralRules`.
- **Готово, когда:** B1 без меток; прежние тесты кабинета и панели проходят, в них меняются только подмены сети (`/api/my/balance` в `AccountPage.test.tsx`), подпись, которую меняет контракт, и тело создания группы в `groups.test.tsx` «creates a group with a teacher and students»: к нему добавляется `kind: "group"`
- **Проверка:** команды нового фронта из `docs/orchestration.md`
- **Коммит:** `feat(web): show the lesson balance and let admins credit lessons`

**После группы B баланс уже можно использовать:** деньги приходят на счёт школы, админ начисляет уроки.

## Исправления после аудита B

Отчёт — `docs/audits/school-account-B.md`. Находки 3 и 6 — в `docs/bugs-found.md`.

### B3. Начисление без связи, кнопки на телефоне, слова об ошибке отметки ✅
- **Исполнитель:** opus (оркестратор)
- **Зависит от:** B2
- **Файлы:** `web/src/features/account/AdjustBalanceDialog.tsx`, `web/src/features/teacher/{PeoplePage,RemoteView}.tsx`, `web/src/features/teacher/schedule/{LessonCard.tsx,lesson-errors.ts}`, `web/src/core/shared/ui-text.ts`, `web/tests/features/{account,teacher}/*`
- **Сделать:** находки 1, 2, 4, 5. Записать уроки можно, только пока на экране загруженный остаток. После потерянного ответа остаток перечитывается, а диалог говорит, что уроки могли записаться
- **Коммиты:** `fix(web): never credit lessons again without seeing the balance, fit the actions on a phone`, `fix(web): explain a refused mark of attendance in its own words`

**Группа B закрыта 2026-12-23:** повторный аудит без `important` (`docs/audits/school-account-B-fix.md`).

## Группа C. Оплата: контракт и поддельный провайдер

### Контракт API группы C

Уточнён перед началом группы (2026-12-23). Общее устройство — раздел 5 плана.

**Способы оплаты** (Максим, 2026-12-23): `pix`, `card`, `paypal`. Pix и карты принимает Mercado Pago, PayPal — свой провайдер. Ученик выбирает способ, сервер находит провайдера сам: `get_payment_providers` отдаёт словарь «способ → провайдер».

**Включение.** Способ доступен, если в `.env` есть ключи его провайдера (группы D и P). `PAYMENTS_FAKE=true` включает все три способа на поддельном провайдере; вместе с `COOKIE_SECURE=true` сервер с ним не стартует. Нет ни одного способа — оплаты нет, баланс работает. `SITE_URL` — адрес сайта, на который платёжная страница возвращает плательщика.

**Ученик** (только своя роль: учителю и админу — 409 `wrong_role`):
- `GET /api/my/packages` → `{"methods": ["pix" | "card" | "paypal", ...], "packages": [Package]}`. `Package`: `{"id", "lesson_kind", "lessons", "label": "lessons" | "full_course", "price_cents", "currency": "BRL"}`, только доступные, по порядку. Оплаты нет — оба списка пустые.
- `POST /api/payments`, заголовок `Idempotency-Key` (8–64 символа `A-Za-z0-9_-`, иначе 422), тело `{"package_id", "method", "payer_email"?}` → 200 `Payment`. Почта обязательна для `pix`, для остальных необязательна. Сумму сервер берёт из пакета, лишние поля — 422. Повтор с тем же ключом → тот же платёж; тот же ключ с другим пакетом или способом — 409 `payment_key_reused`. Пакета нет или он выключен — 404 `package_not_found`. Пять неоплаченных платежей за последний час — 409 `too_many_payments`. Способ не включён или провайдер не ответил — 503 `payments_unavailable`; повтор с тем же ключом продолжает тот же платёж.
- `Payment`: `{"public_id", "status", "method", "lesson_kind", "lessons", "label", "amount_cents", "currency", "created_at", "paid_at": str | null, "checkout"}`. `checkout` — `{"kind": "pix", "copy_paste", "expires_at"}`, `{"kind": "redirect", "url"}` или `null`; он есть только у платежа в статусе `pending`.
- `GET /api/payments/{public_id}` → свой `Payment`; чужой и несуществующий — одинаковый 404 `payment_not_found`. Читает базу, провайдера не зовёт.
- `GET /api/my/payments` → последние 20 своих, от новых к старым.

**Админ** (`AdminDep`):
- `GET /api/payments/packages` → все пакеты, у каждого ещё `is_active`. `PATCH /api/payments/packages/{id}` `{"price_cents"?, "is_active"?}` → пакет; цена — целое от 100 до 1 000 000 сентаво. Другие поля пакета не меняются: новый набор — новая миграция.
- `GET /api/payments?before=<id>&limit=<1..100, по умолчанию 50>` → `Payment` без `checkout`, ещё `id`, `student` (как в уроках: `id`, `name`, `mc_nick`, `username`) и `provider`.
- `POST /api/payments/{public_id}/refund` → платёж из этого списка. Не оплачен — 409 `payment_not_paid`, провайдер не ответил — 503. Возвращается вся сумма, снимаются все уроки пакета; если часть прошла, баланс уходит в минус, и это видно админу до подтверждения.

**Провайдер** `POST /api/payments/webhooks/{provider}`, без входа: 200 — принято или не о платеже; неверная подпись — 401 `bad_signature`, `fetch` не вызывается; провайдер с таким именем не включён — 404; `fetch` не удался — 503, чтобы уведомление повторили. Незнакомый нам платёж — 200 и предупреждение в логе.

**Статусы:** `pending` → любой; `failed`, `expired`, `cancelled` → `paid` (деньги пришли поздно); `paid` → `refunded`, `charged_back`. Остальные переходы ничего не меняют, поэтому запоздавший ответ провайдера не откатывает платёж.
- `paid` начисляет уроки (`purchase`), переход из `paid` в `refunded` или `charged_back` снимает их (`refund`), оба раза в транзакции смены статуса.
- `fetch` идёт до блокировки строки: сеть не держит базу, а порядок ответов не важен из-за правила переходов.
- Платёж ищем по `key` из ответа провайдера (это `public_id`). Не совпали провайдер, `external_id`, сумма или валюта — `ERROR` в логе, статус прежний, уроков нет.
- Строка `payments` коммитится до запроса к провайдеру: после обрыва повтор создаст у провайдера тот же платёж, а не второй.
- Раз в минуту сервер перепроверяет платежи `pending` и `expired` не старше суток.
- Провайдер зовётся вне транзакции. Если ответ на `create` потерялся и `external_id` у нас пуст, его ставит первое же уведомление с верными суммой и валютой.
- `checkout` хранится в базе, пока платёж ждёт оплаты, и стирается вместе со статусом `pending`. Почта плательщика не хранится нигде.

**Уточнено в C1–C2:**
- Повторный возврат уже возвращённого платежа — 409 `payment_not_paid`. Лимит в пять считает только `pending`; начатый платёж можно продолжить и на лимите.
- Провайдер по имени не включён — 404 `payment_provider_not_found`. Сумма не совпала — 200 и `ERROR` в логе: повтор уведомления не поможет.
- `POST /api/people/{id}/balance` с ключом другого начисления — 409 `entry_key_reused`.
- Платёжная страница возвращает на `/next/account?payment=<public_id>`.
- Поддельный провайдер сам «оплачивает» платёж через 10 секунд, сервер узнаёт об этом при очередной проверке (`PAYMENTS_CHECK_SECONDS`, по умолчанию 60).

### C0. Типы контракта провайдера ✅
- **Исполнитель:** opus — контракт
- **Зависит от:** B
- **Файлы:** `app/modules/payments/{__init__,dependencies}.py`, `app/modules/payments/providers/{__init__,base}.py`
- **Сделать:** `PaymentProvider`, `PaymentRequest`, `Money`, `Checkout`, `ProviderPayment`, `RawWebhook`, `PaymentStatus`, ошибки `ProviderUnavailableError` и `BadSignatureError`; `get_payment_providers` (способ → провайдер), который тесты подменяют. Без таблиц, ручек и логики: это то, что импортируют тесты C1
- **Проверка:** `uv run pytest`
- **Коммит:** `feat(payments): add the contract of a payment provider`

### C1. Тесты на путь платежа ✅
- **Исполнитель:** sonnet
- **Зависит от:** C0
- **Файлы:** `tests/test_payments.py`, `tests/fake_payments.py`
- **Сделать:** по контракту группы C, `xfail`. `tests/fake_payments.py` — провайдер теста по контракту C0: помнит вызовы, умеет оплатить, вернуть, не ответить и отклонить подпись. Сценарии: оплата начисляет уроки пакета на баланс его вида; то же уведомление три раза — начислено один раз; два `settle` подряд — один раз; сумма или валюта не совпали — уроков нет, в логе ошибка; неверная подпись — 401 и ни одного `fetch`; повтор с тем же `Idempotency-Key` возвращает тот же платёж; оплата после срока начисляет; чужой платёж — 404; выключенный пакет не купить; цена пакета изменилась — старый платёж по старой цене; после миграции в продаже шесть пакетов с ценами из плана; провайдер недоступен — 503, повтор не создаёт второй платёж; возврат снимает уроки один раз.
- **Проверка:** `uv run pytest`
- **Коммит:** `test(payments): cover buying lessons (expected to fail)`

### C2. Контракт, таблицы и сервис ✅
- **Исполнитель:** opus — контракт
- **Зависит от:** C1
- **Файлы:** `app/modules/payments/**`, `app/core/db/models.py`, `app/core/{errors,exceptions,exception_handlers,config}.py`, `migrations/versions/<новая>.py`, `main.py`, `.env.example`, `docker-compose.yml`, `tests/test_payments.py`, `tests/test_compose.py`, `web/src/api/*`
- **Сделать:** раздел 5 плана: `providers/base.py` (контракт), `providers/fake.py`, `PaymentService` с единственным `settle()`, шесть стартовых пакетов в миграции, ручки админа для цены и доступности пакета, фоновая проверка зависших платежей в `lifespan`. Старт с `PAYMENTS_FAKE=true` и `COOKIE_SECURE=true` запрещён, на это тест. Ручное начисление `POST /api/people/{id}/balance` получает необязательный `Idempotency-Key`: повтор с тем же ключом не начисляет второй раз.
- **Готово, когда:** в `tests/test_payments.py` нет `xfail`
- **Проверка:** `uv run pytest`; `cd web && npm run gen && npm run typecheck`
- **Коммит:** `feat(payments): sell lesson packages through a provider contract`

### C3. Покупка уроков в кабинете ✅
- **Исполнитель:** sonnet
- **Зависит от:** C2, B2
- **Файлы:** `web/src/features/account/*`, `web/src/features/app/AccountPage.tsx`, `web/src/core/account.ts`, `web/src/core/shared/ui-text.ts`, `web/package.json`, `web/package-lock.json`, `web/tests/features/account/payments.test.tsx`
- **Сделать:** тест первым коммитом (`it.fails`), затем логика. Данные и состояния — рядом с `BalanceSection`, вид — в `views/` по пропсам из `contract.ts`. Только обычные компоненты Astryx: внешний вид делает ChatGPT. Тексты на ru и pt-br.
  - `methods` пустой → покупки в кабинете нет совсем. Иначе — пакеты двух видов с ценой, ценой одного урока и «Купить».
  - Выбор способа из `methods`. Для Pix — поле почты (`autocomplete="email"`), она нигде не сохраняется.
  - **Ключ.** Один `Idempotency-Key` на попытку: повтор после 503 или обрыва связи идёт с тем же ключом. Новый ключ — только если изменили пакет или способ. Пока запрос идёт, второй не отправить.
  - Pix: QR из `copy_paste` (библиотека `uqr`, рисуем SVG сами, чёрное на белом в обеих темах), «Скопировать код», до какого времени оплатить.
  - Карта и PayPal: переход всей вкладки на `checkout.url`. Возврат — `/next/account?payment=<public_id>`: кабинет открывает этот платёж. Сам возврат ничего не значит, верим только статусу.
  - Пока `pending`, раз в 3 секунды `GET /api/payments/{public_id}`, но не в скрытой вкладке. Обрыв связи ожидание не прерывает. Любой другой статус или закрытие окна — запросы прекращаются.
  - `paid` → «Оплачено», баланс и история обновились без перезагрузки. `expired` → «Время вышло» и «Попробовать ещё раз» с новым ключом. Если `expires_at` прошёл, а статус ещё `pending`, код больше не показываем, но проверять продолжаем: деньги могли уйти.
  - Окно закрыли — неоплаченный платёж виден в списке своих платежей с «Продолжить» (по `checkout`, без нового платежа).
  - Коды `too_many_payments`, `payments_unavailable`, `package_not_found`, `payment_key_reused` и обрыв связи — понятные тексты.
- **Проверка:** команды нового фронта
- **Коммиты:** `test(web): cover buying lessons (expected to fail)`, `feat(web): buy lesson packages in the account`

### C4. Пакеты, платежи и возврат в панели ✅
- **Исполнитель:** sonnet
- **Зависит от:** C3
- **Файлы:** `web/src/features/teacher/*`, `web/src/features/account/AdjustBalanceDialog.tsx`, `web/src/core/account.ts`, `web/src/core/shared/ui-text.ts`, `web/tests/features/teacher/payments.test.tsx`, `web/tests/features/teacher/people.test.tsx`
- **Сделать:** тест первым коммитом (`it.fails`), затем логика. Вкладка «Оплата» в панели учителя, только у админа.
  - Пакеты: цена в реалах (понимает `55`, `55,00` и `55.00`; от R$ 1 до R$ 10 000, без дробных сентаво) и «В продаже». Деньги считаются целыми сентаво, не через `float`.
  - Платежи: ученик, пакет, способ, сумма, статус, дата; «Показать ещё» по `before`.
  - Возврат — только у `paid`, с подтверждением: сумма, сколько уроков снимется и какой станет баланс (`GET /api/people/{id}/balance`), минус показан явно. Баланс не загрузился — это сказано, возврат возможен. После 503 повтор безопасен. `payment_not_paid` — список обновляется.
  - Диалог начисления в «Людях» шлёт `Idempotency-Key`: повтор того же начисления — с тем же ключом, изменили сумму, вид или комментарий — новый. После потерянного ответа повтор теперь безопасен, текст ошибки это говорит.
- **Проверка:** команды нового фронта
- **Коммиты:** `test(web): cover selling lessons in the panel (expected to fail)`, `feat(web): manage packages, payments and refunds`

## Исправления после аудита C (`docs/audits/school-account-C.md`)

Не чиним: № 7 (потерянный ответ на возврат: админ повторяет, это безопасно, или приходит уведомление) и № 8 (окно начисления закрыли после обрыва: при новом открытии админ видит свежий баланс; ключ, который живёт дольше окна, мог бы молча съесть настоящее второе начисление). № 11 (`SITE_URL`) — в P3.

### CF1. Проверка платежей, лимит и откат миграции ✅
- **Исполнитель:** opus — деньги
- **Файлы:** `app/modules/payments/{watch,service,repository}.py`, `app/modules/users/service.py`, `migrations/versions/2026_12_23_2100-d4b8e62f9c31_payments.py`, `tests/{test_payments,test_migrations}.py`
- **Сделать:** № 1 — сбой на одном платеже не мешает остальным: он уходит в конец очереди следующего прохода, неожиданное исключение пишется в лог и не прерывает проход. № 4 — платёж, на который провайдер так и не ответил, через час становится `expired`. № 5 — лимит держится и при одновременных запросах. № 9 — после отката и повторной миграции база с платежами поднимается.
- **Проверка:** `uv run pytest`, гонки на временном PostgreSQL
- **Коммит:** `fix(payments): keep checking the other payments when one fails`

### CF2. Экраны говорят только то, что подтвердил сервер ✅
- **Исполнитель:** sonnet
- **Файлы:** `web/src/features/account/*`, `web/src/features/teacher/{PaymentList,RefundDialog}.tsx`, `web/src/core/shared/ui-text.ts`, `web/tests/features/account/payments.test.tsx`, `web/tests/features/teacher/payments.test.tsx`
- **Сделать:** тест первым коммитом.
  - № 2 — в окне платежа всегда видны пакет и сумма из ответа сервера. Если сумма не та, что была на экране при нажатии «Оплатить», сказать об этом и показать новую; для карты и PayPal не уходить на оплату, пока плательщик сам не нажмёт ссылку. Список пакетов перечитать.
  - № 3 — ключ прошлой попытки забывается, когда открыт платёж из списка или любой платёж завершился: новая покупка всегда получает новый платёж.
  - № 6 — сервер ответил на возврат, но статус ещё `paid`: сказать, что возврат принят и деньги ещё возвращаются, а уроки снимутся после подтверждения.
  - № 10 — «Отмена» недоступна, пока идёт запрос.
  - № 4 — текст о пяти неоплаченных платежах предлагает продолжить один из них или подождать час.
- **Проверка:** команды нового фронта
- **Коммиты:** `test(web): cover what the payment screens promise (expected to fail)`, `fix(web): show only what the server has confirmed about a payment`

## Группа D. Mercado Pago: Pix и карты 📝 детализировать
- **Цель:** настоящая оплата Pix и картами через Orders API; карта — на странице Mercado Pago, номер карты к нам не попадает
- **Границы:** `app/modules/payments/providers/mercadopago.py`, настройки, `docs/deploy.md`. Контракт не менять: если он не подходит, это вопрос Максиму
- **Зависит от:** C; тестовый ключ Mercado Pago от Максима; раздел 6 плана — до боевого ключа
- **Почему отложено:** три факта проверяются только в песочнице (раздел 5 плана)

## Группа P. PayPal
- **Цель:** оплата через PayPal: заказ, страница PayPal, списание (capture) внутри `fetch`, возврат
- **Границы:** `app/modules/payments/`, настройки, `docs/deploy.md`. Факты об API — раздел 5 плана, «PayPal»
- **Настройки:** `PAYPAL_CLIENT_ID`, `PAYPAL_SECRET`, `PAYPAL_WEBHOOK_ID` (`SecretStr`), `PAYPAL_SANDBOX` (по умолчанию `true`: боевой режим включают явно). Способ `paypal` доступен, когда заданы ключи; задана часть — сервер не стартует и называет, чего нет. В песочнице можно без `PAYPAL_WEBHOOK_ID`: локальному сайту уведомления не дойдут, хватает фоновой проверки. С настоящими деньгами нужны все три.
- **Адрес вебхука:** `https://<сайт>/api/payments/webhooks/paypal`

### P1. Заказ, которого у провайдера больше нет ✅
- **Исполнитель:** opus — контракт
- **Зависит от:** C
- **Файлы:** `app/modules/payments/{service,watch}.py`, `app/modules/payments/providers/{base,fake}.py`, `tests/{fake_payments,test_payments}.py`
- **Сделать:** `fetch` получает ошибку `NoSuchPaymentError`: у провайдера такого платежа нет или уже нет. Ждущий платёж становится `expired`, остальные не меняются; уведомление о нём — 200. Такая ошибка об одном платеже не останавливает фоновую проверку остальных у того же провайдера. Тест первым.
- **Проверка:** `uv run pytest`
- **Коммит:** `feat(payments): expire a payment the provider no longer has`

### P2. Тесты провайдера PayPal ✅
- **Исполнитель:** sonnet
- **Зависит от:** P1
- **Файлы:** `tests/fake_paypal.py`, `tests/test_paypal.py`
- **Сделать:** `xfail`. `tests/fake_paypal.py` — поддельный сервер PayPal на `httpx.MockTransport` по ответам из раздела 5: токен, заказ, согласие плательщика, списание, возврат, проверка подписи. Провайдер в тестах создаётся как `PayPalProvider(client_id=..., secret=..., webhook_id=..., sandbox=True, transport=...)` из `app.modules.payments.providers.paypal`, находится по имени. Сценарии:
  - заказ: сумма строкой с двумя знаками (`550.00`, `60.00`), `custom_id` и `PayPal-Request-Id` = ключ, страница без адреса доставки, на `pt-BR`; ссылка `payer-action` стала `RedirectCheckout`; почты плательщика в запросе нет;
  - токен берётся один раз на много запросов и заново после истечения или ответа 401;
  - `fetch`: ждёт согласия → `pending`, списания не было; `APPROVED` → одно списание → `paid`; уже списан → `paid` без второго списания; `PENDING` → `pending`; `DECLINED`, `FAILED` → `failed`; `REFUNDED` → `refunded`; `PARTIALLY_REFUNDED` → `paid`; `VOIDED` → `cancelled`; 404 → `NoSuchPaymentError`;
  - карта отклонена при списании (422 `INSTRUMENT_DECLINED`) → `pending`: плательщик выбирает другую на странице PayPal;
  - два `fetch` сразу и потерянный ответ списания → деньги списаны один раз;
  - сумма, валюта и ключ — из ответа PayPal, а не из памяти;
  - возврат: тот же ключ → один возврат; ответ потерян → повтор безопасен; уже возвращён → `refunded`;
  - уведомление: тело уходит на проверку байт в байт; `SUCCESS` → номер заказа из события о заказе, о списании и о возврате; `FAILURE` или нет заголовка → `BadSignatureError`; чужое событие → `None`; PayPal не ответил → `ProviderUnavailableError`;
  - 5xx, 429, обрыв связи и ответ не JSON → `ProviderUnavailableError`; в логе и текстах ошибок нет ключей, токена и почты.
- **Проверка:** `uv run pytest`
- **Коммит:** `test(payments): cover the PayPal provider (expected to fail)`

### P3. Провайдер PayPal
- **Исполнитель:** opus — деньги
- **Зависит от:** P2
- **Файлы:** `app/modules/payments/providers/{paypal,registry}.py`, `app/core/config.py`, `main.py`, `pyproject.toml`, `uv.lock`, `.env.example`, `docker-compose.yml`, `docs/deploy.md`, `tests/{test_paypal,test_payments_fake,test_compose}.py`
- **Сделать:** провайдер по тестам P2, `httpx` — в основные зависимости, сборка в `registry.py`. В `docs/deploy.md` — вебхук: адрес, события, где взять ID. Затем пройти в песочнице полный путь: заказ, согласие, списание, возврат.
- **Проверка:** `uv run pytest`
- **Коммит:** `feat(payments): take payments through PayPal`

### P4. Находки аудита P
- **Исполнитель:** opus — деньги
- **Сделать:** `docs/audits/school-account-P.md` № 1–3, 5–7 и `docs/audits/school-account-C-fix.md` № 1–3. Не чиним P № 4 (`fetch` раньше проверки по базе): такое бывает, только если одни ключи отданы двум системам.
- **Коммит:** `fix(payments): tell the admin why PayPal refused`

## Группа E. Прогресс курса на сервере 📝 детализировать
- **Цель:** прогресс виден на любом компьютере и в кабинете
- **Границы:** новый модуль бэкенда, вторая реализация `LessonProgressStore`. Прогресс из `localStorage` объединяется с серверным и не теряется
- **Зависит от:** —
- **Почему отложено:** после баланса; формат зависит от группы H

## Группа F. Новый кабинет 📝 детализировать
- **Цель:** пять разделов из раздела 3 плана, `views/contract.ts`, `views/fixtures.ts`, страница `/next/design`
- **Границы:** `web/src/features/account/`, маршруты. Без новых ручек
- **Зависит от:** B; для раздела курсов — E; макеты ChatGPT
- **Почему отложено:** контракт View пишется вместе с первым макетом

## Группа G. Редизайн остального сайта 📝 детализировать
- **Цель:** главная, вход, галерея, панель, лендинг, в конце редакторы
- **Границы:** только `web/`, поведение и тесты сценариев не меняются
- **Зависит от:** F
- **Почему отложено:** сначала дизайн проверяется на кабинете

## Группа H. Настоящая проверка заданий 📝 детализировать
- **Цель:** задание засчитывается за постройку, а не за запуск без ошибок
- **Границы:** новый `check.type` и `TaskCheck`; возможно, хватит списка команд, которые отправила программа, без плагина
- **Зависит от:** —
- **Почему отложено:** нужен выбор между проверкой команд и проверкой мира

## Группа I. Python-курс ✅ (2026-12-23)
- 36 уроков, программа — `docs/python-course.md`; проверка — `tests/test_python_lessons.py`, `tests/test_python_course.py` и `web/tests/lessons`.

## Группа Z. Закрытие (оркестратор)
- аудит, статусы в `docs/PLAN.md`, структура в `CLAUDE.md`, перенос готовых файлов в `docs/plans/done/`
