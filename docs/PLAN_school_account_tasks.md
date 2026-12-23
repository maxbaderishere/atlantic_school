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

## Группа D. Mercado Pago: Pix и карты
- **Цель:** настоящая оплата Pix и картами через Orders API; карта — на странице Mercado Pago, номер карты к нам не попадает
- **Факты и что проверить в песочнице:** `docs/PLAN_school_account.md`, раздел 5

### D1. Провайдер Mercado Pago ✅
- **Исполнитель:** opus — деньги
- **Файлы:** `app/modules/payments/providers/{http,mercadopago,paypal,registry}.py`, `app/core/config.py`, `app/modules/payments/{schemas,watch}.py`, `tests/{fake_mercadopago,test_mercadopago,test_payments,test_payments_fake,test_compose}.py`, `web/src/core/account.ts`, `web/src/features/account/`
- **Сделано:** провайдер по документации, общий HTTP с PayPal, почта плательщика и для карты, фоновая проверка смотрит и отклонённые платежи.
- **Коммит:** `feat(payments): take Pix and cards through Mercado Pago`

### D2. Тестовая покупка ⬜ ждёт `MERCADOPAGO_ACCESS_TOKEN`
- **Исполнитель:** opus — деньги
- **Сделать:** Pix и карта в песочнице по списку из раздела 5, исправить расхождения с документацией.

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

### P3. Провайдер PayPal ✅ (осталась оплата тестовым покупателем)
- **Исполнитель:** opus — деньги
- **Зависит от:** P2
- **Файлы:** `app/modules/payments/providers/{paypal,registry}.py`, `app/core/config.py`, `main.py`, `pyproject.toml`, `uv.lock`, `.env.example`, `docker-compose.yml`, `docs/deploy.md`, `tests/{test_paypal,test_payments_fake,test_compose}.py`
- **Сделать:** провайдер по тестам P2, `httpx` — в основные зависимости, сборка в `registry.py`. В `docs/deploy.md` — вебхук: адрес, события, где взять ID. Затем пройти в песочнице полный путь: заказ, согласие, списание, возврат.
- **Проверка:** `uv run pytest`
- **Коммит:** `feat(payments): take payments through PayPal`

### P4. Находки аудита P ✅
- **Исполнитель:** opus — деньги
- **Сделать:** `docs/audits/school-account-P.md` № 1–3, 5–7 и `docs/audits/school-account-C-fix.md` № 1–3. Не чиним P № 4 (`fetch` раньше проверки по базе): такое бывает, только если одни ключи отданы двум системам.
- **Коммит:** `fix(payments): tell the admin why PayPal refused`

## Группа E. Прогресс курса на сервере

После H4: E7 меняет тот же `use-lesson-mode.ts`. E1–E6 с группой H не пересекаются.

### Правила группы E

- Урок никогда не ждёт сервер и не ломается без него. Источник для экрана — прогресс на этом компьютере, сервер догоняет.
- Сделанное не отменяется: слияние с обеих сторон — объединение `done` и максимум `hints`.
- Сервер не знает списка уроков: он хранит id шагов, как хранит проекты. Id урока, которого уже нет, никому не мешает.
- Чужой прогресс не виден никому, учителю и админу тоже: ручек с чужим id нет.
- «Свободный режим» (какой проект был открыт до урока) остаётся на компьютере.

### Контракт группы E

`LessonRecord` (ответ): `{"lesson_id": str, "done": [str], "hints": {str: int}, "project_id": int | null, "updated_at": str}`.

- `GET /api/my/progress` → `[LessonRecord]`, по `lesson_id`. Нет записей — `[]`.
- `POST /api/my/progress`, тело `[{"lesson_id", "done", "hints", "project_id"}]`, 1–100 уроков, `lesson_id` не повторяется → слить и вернуть **все** записи пользователя, как GET. Повтор того же тела ничего не меняет, `updated_at` тоже.
- Слияние: `done` — объединение, прежний порядок, новые в конец; `hints` — больший по каждому шагу; `project_id` — присланный, если не `null`, иначе прежний. Проект не проверяется: страница умеет жить с удалённым.
- Проверка тела: id — `^[a-z0-9]+(-[a-z0-9]+)*$`, до 64 символов; до 100 шагов в уроке; `hints` 0–50; иначе 422. Больше 300 уроков у пользователя или больше 100 шагов после слияния — 409 `too_much_progress`, не записано ничего.
- Обе ручки — любому вошедшему (`ActorDep`), гостю 401.

Таблица `lesson_progress`: `user_id` (→ `users.id`, `CASCADE`) и `lesson_id` — первичный ключ; `done` и `hints` — JSON; `project_id` — просто число, без внешнего ключа; `updated_at`.

### E1. Тесты на прогресс на сервере ✅
- **Исполнитель:** sonnet
- **Зависит от:** —
- **Файлы:** `tests/test_progress.py` (новый)
- **Сделать:** через API на фикстуре `school` из `tests/panel.py` (`person`, `headers`), все с `xfail(strict=True, reason="E2")`:
  1. ученик сделал шаги на одном компьютере → GET отдаёт их же с `updated_at`;
  2. второй компьютер прислал другие шаги того же урока → видны и те и другие, подсказок — больше из двух;
  3. старый компьютер прислал меньше, чем уже есть → ничего не пропало;
  4. то же тело ещё раз → ответ тот же, `updated_at` прежний;
  5. `project_id: null` не стирает проект, другое число заменяет;
  6. прогресс одного ученика не виден другому, учителю и админу; то, что прислал второй, не меняет первого;
  7. гость → 401 на обеих ручках;
  8. плохой id, повтор урока, 101 урок, 101 шаг, подсказка -1 → 422; больше 300 уроков → 409 `too_much_progress`, и прежнее на месте.
- **Готово, когда:** тесты падают из-за отсутствия ручек (404)
- **Проверка:** `uv run pytest`
- **Коммит:** `test(progress): cover the progress of a student on the server (expected to fail)`

### E2. Модуль `progress` ✅
- **Исполнитель:** sonnet
- **Зависит от:** E1
- **Файлы:** `app/modules/progress/{__init__,models,repository,schemas,service,dependencies,router}.py` (новые), `app/core/db/models.py`, `main.py`, `app/core/{errors,exceptions,exception_handlers}.py`, `migrations/versions/<новая>.py`, `tests/test_progress.py`, `tests/test_init_db.py`, `web/src/api/{openapi.json,schema.ts}`
- **Сделать:** по контракту, образец — `app/modules/balance/`. Сервис: `UserService.hold(user_id)`, прочитать строки, слить, записать, `commit` — два запроса одного ученика идут по очереди. `updated_at` ставит сервис и только если строка изменилась. Миграция — после `e5c9f73a0d42`; сначала проверить `uv run alembic heads`: если голова другая, взять её. Колонка с JSON — тот же тип, что у `projects.data`.
- **Готово, когда:** в `tests/test_progress.py` нет `xfail`; `tests/test_migrations.py`, `tests/test_error_codes.py`, `tests/test_openapi_spec.py` зелёные
- **Проверка:** `uv run pytest`; `cd web && npm run gen && npm run typecheck`
- **Коммит:** `feat(progress): keep the progress of lessons on the server`

### E3. Тест: чужой вход в соседней вкладке ✅
- **Исполнитель:** haiku
- **Зависит от:** —
- **Файлы:** `web/tests/core/auth.test.ts`
- **Сделать:** один тест после «renews an expired access token once…». Имя: `does not go on as another user who signed in in another tab`, вид — `it.fails`, строкой выше комментарий `// E4`.
  - Подготовка: `session` как в соседнем тесте (`accessToken: "expired"`, `user.id: "1"`). `fetch` подменить тем же способом: `/api/auth/refresh` отвечает `{ access_token: "other", user: { id: "2", username: "anna", mc_nick: "Alex", role: "student" } }`; любой другой адрес складывает значение заголовка `Authorization` в массив `sent` и отвечает 200, если это `Bearer other`, иначе 401.
  - Действие: `const response = await authorizedFetch(session)("/api/my/progress", { method: "POST" })`.
  - Ожидание: `response.status` — `401`; `sent` — `["Bearer expired"]`; `session.accessToken` — `"expired"`.
- **Готово, когда:** тест падает, потому что статус 200, а в `sent` два значения
- **Проверка:** `cd web && npm test -- tests/core/auth.test.ts`
- **Коммит:** `test(web): cover a session taken over by another user (expected to fail)`

### E4. Запросы не уходят от имени другого ученика ✅
- **Исполнитель:** sonnet
- **Зависит от:** E3
- **Файлы:** `web/src/core/auth.ts`, `web/tests/core/auth.test.ts`
- **Сделать:** в `authorizedFetch` новый токен берётся, только если `renewed.user.id === session.user.id`; иначе вызвавший видит 401, как после выхода. Сейчас открытая вкладка первого ученика после входа второго сохраняла бы свою работу второму. Снять `it.fails`.
- **Готово, когда:** остальные тесты файла не менялись
- **Проверка:** команды нового фронта
- **Коммит:** `fix(web): never go on under another user's session`

### E5. Тесты: прогресс на двух компьютерах ✅
- **Исполнитель:** sonnet
- **Зависит от:** E2
- **Файлы:** `web/tests/features/lessons/fake-progress-server.ts`, `web/tests/features/lessons/lesson-sync.test.tsx` (новые)
- **Сделать:** поддельный сервер — `vi.stubGlobal("fetch")` только на `/api/my/progress`, хранит записи по токену и сливает по контракту; умеет «нет связи» и «не отвечает». Сценарии через `setupLessons` (`it.fails`, комментарий `// E7`); проекты там идут мимо `fetch`:
  1. на сервере урок пройден, на этом компьютере пусто → в списке уроков «Пройден»;
  2. на компьютере есть прогресс, на сервере пусто → после открытия страницы он на сервере, на экране ничего не пропало;
  3. разное там и там → на экране и на сервере — всё вместе;
  4. ученик сделал шаг → он на сервере без перезагрузки;
  5. нет связи: шаг засчитан и виден; связь вернулась (`online`) → шаг на сервере;
  6. сервер помнит проект урока → на новом компьютере открывается он, второй не создаётся;
  7. сервер не отвечает → урок открывается сам, проект создаётся не позже чем через 5 секунд (поддельные часы);
  8. два ученика на одном компьютере: у второго (другой `user.id`) урок не начат, на сервер от его имени ничего из прогресса первого не ушло.
- **Готово, когда:** тесты падают, потому что запросов нет. Сценарий, который проходит уже сейчас (часть 8, часть 7), — обычный `it`
- **Проверка:** команды нового фронта
- **Коммит:** `test(web): cover progress kept on two computers (expected to fail)`

### E6. Хранилище, которое догоняет сервер ✅
- **Исполнитель:** sonnet
- **Зависит от:** E2
- **Файлы:** `web/src/core/progress-api.ts`, `web/src/core/lessons/progress-sync.ts` (новые), `web/src/core/lessons/progress.ts`, `web/tests/core/lessons/progress-sync.test.ts` (новый), `web/tests/core/lessons/progress.test.ts`
- **Сделать:**
  1. `createProgressApi(session)` → `{ all(), merge(records) }` поверх `authorizedFetch`, образец — `createAccountApi`. Тип `LessonRecord` — из `schema.ts`.
  2. `LessonProgressStore` получает `lessonIds(): string[]`.
  3. `syncProgress(api, local): Promise<LessonRecord[]>`: прочитать сервер, слить в `local` (проект этого компьютера важнее серверного), отправить уроки, где на сервере меньше, вернуть итоговые записи. Нечего отправлять — POST нет. Больше 100 — частями. Этой функцией пользуется и кабинет (F7, F8).
  4. `createSyncedProgressStore(api, local)` — тот же `LessonProgressStore` и ещё `start(): () => void`, `firstSync: Promise<void>` (исполняется после первой попытки, удачной или нет, но не позже 5 с), `subscribe(listener)`. `save` пишет сразу в `local` и в память (на случай закрытого `localStorage`), отправка — в фоне: один запрос за раз, изменения во время него уходят следующим. После неудачи — на следующий `save`, на событие `online` и при следующем открытии. 401, 409 и 422 не повторять до следующего открытия.
- **Готово, когда:** тесты: слияние в обе стороны, один запрос за раз, повтор после неудачи, `localStorage` бросает исключение, `start()` дважды (StrictMode) не шлёт лишнего
- **Проверка:** команды нового фронта
- **Коммит:** `feat(web): keep the progress of lessons in step with the server`

### E7. Режим урока на новом хранилище ✅
- **Исполнитель:** sonnet
- **Зависит от:** E4, E5, E6, H4
- **Файлы:** `web/src/features/lessons/use-lesson-mode.ts`, `web/src/features/ide/Ide.tsx`, `web/tests/features/lessons/lesson-sync.test.tsx`, `docs/writing-lessons.md` (раздел 7), `docs/architecture.md`
- **Сделать:** `Ide` отдаёт хуку сессию вместо `userId`; хранилище создаётся на пользователя, `start()` — в эффекте, только если есть уроки. На `subscribe` хук перечитывает показанный прогресс. Проект урока: если номер известен — открыть сразу; если нет — дождаться `firstSync`, перечитать и только потом создавать. Снять `it.fails`. Не править `writing-lessons.md` одновременно с H10.
- **Готово, когда:** в `lesson-sync.test.tsx` нет `it.fails`; остальные тесты `tests/features/lessons` и `tests/features/ide` не менялись
- **Проверка:** команды нового фронта; вручную: два профиля браузера, один ученик
- **Коммит:** `feat(web): show the same progress on every computer`

### E8. Python-воркер не меняет ученика ✅
- **Исполнитель:** sonnet
- **Зависит от:** E4, H1 (тот же `_client.py`)
- **Файлы:** `pylib/atlantic_school/_client.py`, его тест в `tests/`; если воркер не знает id ученика — `web/src/core/protocol.ts` и `web/src/core/worker/py-worker.ts`
- **Сделать:** `_renew_token` берёт новый токен, только если он того же ученика; иначе программа получает ту же ошибку, что после выхода. Сейчас команды могли бы уйти на плот другого ученика, который вошёл в соседней вкладке. Тест первым коммитом.
- **Проверка:** `uv run pytest`; команды нового фронта, если менялся `web/`
- **Коммит:** `fix(mc): never go on under another student's session`

## Группа F. Новый кабинет

После E6 (данные курсов) и коммитов группы D: они меняют те же `ShopSection.tsx`, `ui-text.ts` и `payments.test.tsx`.

### Правила группы F

- Простые компоненты Astryx, без своего дизайна: отступы, цвета и картинки потом делает ChatGPT и меняет только `views/`. Нынешние стили при переносе не улучшать.
- **Page** — запросы, состояния, действия, слова (даты, числа, «Осталось…»). **View** — только props из `views/contract.ts`: без `fetch`, `useSession`, `useNavigate`, `core/*-api`. `useLocale` во View можно: подписи кнопок и заголовки.
- Новых ручек нет.
- Все прежние сценарии остаются: ожидания в `AccountPage.test.tsx`, `balance.test.tsx`, `payments.test.tsx` не меняются. Менять можно адрес страницы в помощниках, шаг «открыть раздел» и новые адреса в подмене `fetch`.
- `/next/account?payment=<id>` строит сервер и он уже есть у провайдеров: адрес работает всегда.
- Ширина 320–390 px: всё нужное видно и нажимается, страница не прокручивается вбок.
- Общие файлы меняют только названные задания: `views/contract.ts`, `ui-text.ts`, `core/account.ts` — F2; `routes.tsx` — F3, F7, F9.

### Контракт экранов F

Дополняет `views/contract.ts`; прежние типы остаются, кроме `LessonsViewProps.past` и `LessonsViewProps.upcoming` (оба — `PastLesson[]`).

```ts
/** Data of a screen: on its way, not loaded, or here. */
export type Loadable<T> =
  { status: "loading" } | { status: "failed"; retry: () => void } | { status: "ready"; data: T };

export type SectionId = "overview" | "lessons" | "progress" | "payments" | "settings";

export interface AccountFrameViewProps {
  person: Loadable<{ name: string; role: string; avatar: AvatarId }>;
  /** Only the sections this person has. */
  sections: { id: SectionId; label: string; href: string }[];
  current: SectionId;
  children: ReactNode;
}

export interface NextLesson {
  group: string;
  teacher: string;
  /** Day and time, in words. */
  when: string;
  /** "soon": less than an hour is left. */
  state: "later" | "soon" | "now";
}
export interface CourseStep {
  /** The course and the lesson, in words. */
  course: string;
  title: string;
  done: number;
  total: number;
  isStarted: boolean;
  href: string;
}
export interface ProjectCard {
  id: number;
  name: string;
  /** The language and when it was changed. */
  details: string;
  open: () => void;
}
export interface OverviewViewProps {
  next: Loadable<NextLesson | null>;
  /** Null: lessons are not counted, or this is no student. */
  balance: BalanceViewProps | null;
  /** Null inside: every lesson of both courses is done. */
  course: Loadable<CourseStep | null>;
  projects: Loadable<ProjectCard[]>;
  /** The panel, for teachers and admins. */
  panelHref: string | null;
}

/** A lesson that may be over; `charge` says what happened to the balance, absent when nothing did. */
export type PastLesson = MyLesson & { charge?: string };

export interface CourseLesson {
  id: string;
  title: string;
  state: "new" | "started" | "done";
  done: number;
  total: number;
  href: string;
}
export interface Course {
  id: "blocks" | "python";
  name: string;
  /** Lessons done, and all of them. */
  done: number;
  total: number;
  lessons: CourseLesson[];
}
export interface ProgressViewProps {
  courses: Loadable<Course[]>;
}

export interface HistoryRow {
  id: number;
  date: string;
  title: string;
  /** The comment, and the kind of lessons when both are used. */
  note: string;
  /** "+8" or "−1". */
  amount: string;
  isCredit: boolean;
  /** Lessons of this kind left after it. */
  after: string;
}
export type HistoryViewProps = Loadable<{
  rows: HistoryRow[];
  more: (() => void) | null;
  isBusy: boolean;
  /** The older rows did not come; `more` asks again. */
  moreFailed: boolean;
}>;
export interface PaymentsViewProps {
  balance: BalanceViewProps | null;
  shop: ReactNode;
  /** Null while lessons are not counted. */
  history: HistoryViewProps | null;
}
export interface ShopFrameViewProps {
  children: ReactNode;
  /** The open dialog of a purchase or a payment; null when closed. */
  dialog: ReactNode | null;
  closeDialog: () => void;
}

export interface SettingsViewProps {
  profile: Loadable<{ name: string | null; nick: string; username: string; avatar: AvatarId }>;
  changeAvatar: () => void;
  locales: { id: Locale; name: string }[];
  locale: Locale;
  chooseLocale: (locale: Locale) => void;
  password: PasswordViewProps;
}
export interface PasswordViewProps {
  current: string;
  next: string;
  confirmation: string;
  change: (field: "current" | "next" | "confirmation", value: string) => void;
  /** Why it failed; empty when there is nothing to say. */
  error: string;
  isSaved: boolean;
  isBusy: boolean;
  submit: () => void;
}
export interface AvatarPickerViewProps {
  choices: AvatarId[];
  choice: AvatarId;
  choose: (avatar: AvatarId) => void;
  canSave: boolean;
  isBusy: boolean;
  hasFailed: boolean;
  save: () => void;
  close: () => void;
}
```

Тексты (`ui-text.ts`; в тестах F1 — литералами):

| Ключ | ru | pt-br |
|---|---|---|
| `sectionOverview` | Обзор | Visão geral |
| `sectionLessons` | Уроки | Aulas |
| `sectionProgress` | Курсы | Cursos |
| `sectionPayments` | Баланс | Saldo |
| `sectionSettings` | Профиль | Perfil |
| `nextLesson` | Следующий урок | Próxima aula |
| `nextLessonSoon` | Скоро начнётся | Começa em breve |
| `nextLessonNow` | Урок идёт сейчас | A aula está acontecendo agora |
| `continueCourse` | Продолжить курс | Continuar o curso |
| `continueLesson` | Продолжить урок | Continuar a lição |
| `startLesson` | Начать урок | Começar a lição |
| `coursesDone` | Все уроки пройдены! | Todas as lições concluídas! |
| `courseLessonsDone` | Пройдено уроков: {done} из {total} | Lições concluídas: {done} de {total} |
| `courseStepsDone` | Шагов: {done} из {total} | Etapas: {done} de {total} |
| `courseLessonNew` | Не начат | Não começada |
| `courseLessonStarted` | Начат | Começada |
| `lastProjects` | Последние проекты | Últimos projetos |
| `noProjectsYet` | Здесь появятся твои проекты. | Seus projetos vão aparecer aqui. |
| `lessonCharged` | Списан один урок | Uma aula foi descontada |
| `lessonGivenBack` | Урок вернулся на баланс | A aula voltou para o saldo |
| `historyTitle` | История баланса | Histórico do saldo |
| `historyEmpty` | Записей пока нет. | Ainda não há registros. |
| `historyMore` | Показать ещё | Mostrar mais |
| `historyPurchase` | Покупка уроков | Compra de aulas |
| `historyManual` | Изменение от школы | Ajuste da escola |
| `historyLesson` | Урок {date} | Aula de {date} |
| `historyLessonReturn` | Возврат урока {date} | Devolução da aula de {date} |
| `historyRefund` | Возврат денег | Reembolso |
| `historyMoreFailed` | Не удалось загрузить записи. | Não foi possível carregar os registros. |
| `historyGroup` | групповые уроки | aulas em grupo |
| `historyIndividual` | индивидуальные уроки | aulas individuais |

Правила данных:

- **Ближайший урок** — первый из `upcoming` со статусом `planned` на 30 дней вперёд.
- **Продолжить курс:** начатый и не законченный урок, который меняли последним (`updated_at`); нет такого — следующий по `order` не законченный после последнего изменённого, в том же курсе; прогресса нет — первый урок McConstructor. Весь курс пройден — первый не законченный другого.
- **Последние проекты** — три самых новых по `updated_at` из обоих языков. Открыть: записать id в `mcide:project:<язык>:<id пользователя>` (этот ключ читает `project-session.ts`) и перейти на `/ide` или `/blocks`.
- **Списание у урока** — пометка только у урока со статусом `conducted` (в том числе законченного раньше своего `ends_at`): отменённый урок время не занимает, и на то же время могли поставить другой. Это последняя по `id` запись `lesson` или `lesson_return` с тем же `lesson_starts_at`. Записи: одна страница истории, `limit=100`. История не загрузилась — уроки видны без пометки.
- **Остаток после операции** — от нынешнего баланса этого вида назад по записям. Баланс и первая страница истории спрашиваются вместе.
- **Раздел «Баланс»** — только у ученика. Учителя и админа с `/account/payments` переводит на `/account`; ссылка на панель в «Обзоре» — у всех учителей и админов.

### F1. Тесты на разделы кабинета ✅
- **Исполнитель:** sonnet
- **Зависит от:** E2
- **Файлы:** `web/tests/features/account/account-server.ts`, `web/tests/features/account/account-{frame,lessons,history,settings,progress,overview}.test.tsx` (все новые)
- **Сделать:** `account-server.ts` — подмена `fetch` для всех адресов кабинета (`/api/auth/me`, `/api/my/{lessons,balance,balance/history,progress,packages,payments}`, `/api/payments/{id}`, `/api/projects`), неизвестный адрес — ошибка; `openAccount(path, { role, locale, ... })` открывает маршруты приложения, как `open` в `balance.test.tsx`. Сценарии — `it.fails` с комментарием, какое задание снимет:
  - **frame (F3):** ученик видит пять ссылок и открывает каждую; на `/account/lessons` ссылка «Уроки» — текущая; учитель видит четыре, без «Баланса», и с `/account/payments` попадает на `/account`; `/account?payment=<id>` открывает окно этого платежа в «Балансе», адрес — `/account/payments?payment=<id>`; гость с `/account/lessons` попадает на вход; ошибка профиля не прячет раздел. В каркасе до F7 четыре ссылки: тест на пятую снимает F7;
  - **lessons (F4):** списанный урок, возвращённый, без пометки; история не загрузилась — уроки на месте;
  - **history (F5):** строки «Покупка уроков» +8, «Урок …» −1, «Изменение от школы» с комментарием и верные остатки; «Показать ещё» дописывает старые; баланс не ведётся — истории нет; после оплаты история обновилась;
  - **settings (F6):** ник, логин, выбор языка меняет язык страницы сразу;
  - **progress (F7):** два курса, 24 и 36 уроков; пройденный, начатый и не начатый урок; ссылка ведёт на `/ide?lesson=<id>` или `/blocks?lesson=<id>`; прогресс только с этого компьютера виден и уходит на сервер;
  - **overview (F8):** ближайший урок, «Скоро начнётся» за полчаса, отменённый пропущен; продолжить начатый урок; новичку — первый урок; последние три проекта, нажатие открывает проект; у учителя ссылка на панель; упал один запрос — остальные блоки на месте.
- **Готово, когда:** тесты падают из-за отсутствия разделов, а не из-за подмены
- **Проверка:** команды нового фронта
- **Коммит:** `test(web): cover the sections of the account (expected to fail)`

### F2. Контракт экранов, тексты и история в клиенте ✅
- **Исполнитель:** sonnet
- **Зависит от:** — (после коммитов группы D)
- **Файлы:** `web/src/features/account/views/contract.ts`, `web/src/features/account/views/LessonsView.tsx` (только показать `charge`), `web/src/core/shared/ui-text.ts`, `web/src/core/account.ts`, `web/src/features/account/loadable.ts` (новый), `web/tests/features/account/loadable.test.ts` (новый)
- **Сделать:** типы и тексты из контракта; `createAccountApi(...).history(before?, limit?)`; `loadable(remote)` — `RemoteHandle<T>` из `teacher/use-remote.ts` → `Loadable<T>`. Ключи, которые уже есть с тем же смыслом (`accountProfile`, `lessonDone`), не дублировать: `sectionSettings` не заводить, если подходит `accountProfile`.
- **Готово, когда:** прежние тесты не менялись
- **Проверка:** команды нового фронта
- **Коммит:** `feat(web): agree on what the screens of the account show`

### F3. Каркас кабинета и разделы на прежних блоках ✅
- **Исполнитель:** sonnet
- **Зависит от:** F1, F2
- **Файлы:** `web/src/routes.tsx`, `web/src/features/app/AccountPage.tsx` (удалить), `web/src/features/app/coast.webp` → `web/src/features/account/views/coast.webp`, `web/src/features/account/{AccountLayout,OverviewPage,LessonsPage,PaymentsPage,SettingsPage}.tsx`, `web/src/features/account/{BalanceSection.tsx,use-balance.ts,ShopSection.tsx}`, `web/src/features/account/views/{AccountFrameView,OverviewView,PaymentsView,ShopFrameView,RemoteBlock}.tsx`, `web/tests/features/app/AccountPage.test.tsx`, `web/tests/features/account/{balance,payments,account-frame}.test.tsx`
- **Сделать:**
  1. `/account` — `AccountLayout` с детьми: `index`, `lessons`, `payments`, `settings`. `AccountLayout` один раз грузит профиль и отдаёт его детям через `Outlet context`; каркас — `AccountFrameView` (`TabList` + `Tab href`, как `teacher/PanelFrame.tsx`). Неизвестный адрес внутри — «Обзор».
  2. `/account?payment=…` → `replace` на `/account/payments` с тем же запросом, у ученика. Код возврата в `ShopSection` не меняется.
  3. Блоки `AccountPage` разложить по страницам: баланс и ближайший урок — «Обзор» (`course` и `projects` добавит F8; до этого props `OverviewView` — `Omit<OverviewViewProps, "course" | "projects">`), уроки — `LessonsPage`, баланс и покупка — `PaymentsPage`, аватарка, имя, пароль — `SettingsPage`.
  4. `BalanceSection` превратить в `useBalance(load, version): BalanceViewProps | null` и удалить; рамку `Card` и `Dialog` из `ShopSection` вынести в `ShopFrameView`. `RemoteBlock` показывает `Loadable` (загрузка, ошибка с «Попробовать ещё раз», данные) — его берут все View.
  5. Тесты: первый тест `AccountPage.test.tsx` берёт маршруты приложения; помощники открывают нужный раздел; в подмены `fetch` сразу добавить `/api/my/balance/history`, `/api/my/progress` и `/api/projects` с `[]`, чтобы F4–F8 их не трогали.
- **Готово, когда:** сняты метки F3; прежние ожидания не менялись; `grep` не находит `AccountPage` в `web/src`
- **Проверка:** команды нового фронта
- **Коммит:** `refactor(web): split the account into sections`

### F4. Уроки: что стало с балансом ✅
- **Исполнитель:** sonnet
- **Зависит от:** F3
- **Файлы:** `web/src/features/account/LessonsPage.tsx`, `web/src/features/account/lesson-charge.ts` (новый), `web/tests/features/account/{account-lessons.test.tsx,lesson-charge.test.ts}`
- **Сделать:** чистая функция «урок + записи → пометка» по правилам данных, время сравнивать как момент, не как строку. Историю спрашивать только у ученика и не ждать её: уроки видны сразу.
- **Готово, когда:** сняты метки F4
- **Проверка:** команды нового фронта
- **Коммит:** `feat(web): say which lessons were charged`

### F5. Баланс: история ✅
- **Исполнитель:** sonnet
- **Зависит от:** F3
- **Файлы:** `web/src/features/account/PaymentsPage.tsx`, `web/src/features/account/history-rows.ts` (новый), `web/src/features/account/views/{HistoryView,PaymentsView}.tsx`, `web/tests/features/account/{account-history.test.tsx,history-rows.test.ts}`
- **Сделать:** чистая функция «баланс + записи → `HistoryRow[]`»; минус — знак «−». Страница — 50 строк, «Показать ещё» — `before` последней; пришло меньше 50 — кнопки нет. После оплаты (`onPaid`) баланс и история читаются заново с первой страницы. На телефоне строка складывается, а не сжимается: `List`, не таблица.
- **Готово, когда:** сняты метки F5; тест функции: два вида вперемешку, долг, возврат урока
- **Проверка:** команды нового фронта
- **Коммит:** `feat(web): show the history of the balance`

### F6. Профиль: вид отдельно от логики ✅
- **Исполнитель:** sonnet
- **Зависит от:** F3
- **Файлы:** `web/src/features/account/{SettingsPage,AvatarPicker,ChangePasswordForm}.tsx` (два последних переезжают из `features/app/`), `web/src/features/account/views/{SettingsView,PasswordView,AvatarPickerView}.tsx`, `web/tests/features/account/account-settings.test.tsx`
- **Сделать:** логика и слова остаются в Page и двух компонентах, вид — во View по контракту. Язык — через `useLocale().changeLocale`, как в `AccountMenu`. Форма пароля остаётся `<form>`: Enter отправляет, `autoComplete` прежние. Тему не добавлять.
- **Готово, когда:** сняты метки F6; тесты пароля и аватарки не менялись
- **Проверка:** команды нового фронта
- **Коммит:** `refactor(web): keep the look of the profile apart from its logic`

### F7. Курсы ✅
- **Исполнитель:** sonnet
- **Зависит от:** F3, E6
- **Файлы:** `web/src/features/lessons/course-index.ts`, `web/src/features/account/{ProgressPage.tsx,course-progress.ts}`, `web/src/features/account/views/ProgressView.tsx` (новые), `web/src/core/lessons/progress.ts` (только тип параметра `lessonProgress`), `web/src/features/account/AccountLayout.tsx` (раздел «Курсы»), `web/src/routes.tsx`, `web/tests/lessons/course-index.test.ts` (новый), `web/tests/features/account/{account-progress.test.tsx,course-progress.test.ts,account-frame.test.tsx}`
- **Сделать:**
  1. `course-index.ts`: `import.meta.glob` только по `lesson.json`, наружу — `{ id, order, language, title, steps: { id }[] }`. Полный `catalog.ts` (около 320 КБ текстов) кабинет не грузит. Подключать через `import()`. Тест: id, порядок, названия и шаги совпадают с `LESSONS`.
  2. `course-progress.ts`: чистые функции «уроки + записи → `Course[]`» и «→ `CourseStep`» по правилам данных; вторую использует F8.
  3. Записи — `syncProgress` из E6 с локальным хранилищем этого пользователя. Сервер недоступен — показать то, что есть на компьютере, без ошибки.
  4. Маршрут `progress` и пятая ссылка — между «Уроками» и «Балансом».
- **Готово, когда:** сняты метки F7; после `npm run build` текстов уроков нет в чанке кабинета
- **Проверка:** команды нового фронта
- **Коммит:** `feat(web): show the progress of both courses`

### F8. Обзор ✅
- **Исполнитель:** sonnet
- **Зависит от:** F7
- **Файлы:** `web/src/features/account/{OverviewPage.tsx,recent-projects.ts}`, `web/src/features/account/views/OverviewView.tsx`, `web/tests/features/account/{account-overview.test.tsx,recent-projects.test.ts}`
- **Сделать:** четыре блока, каждый со своим `Loadable`: один упал — остальные работают. Проекты — `createProjectsApi(authorizedFetch(session)).list` по двум языкам; ключ для `localStorage` — по правилам данных, закрытый `localStorage` не мешает перейти. Блок баланса — тот же `BalanceView`. «Скоро» и «сейчас» считаются при открытии и раз в минуту.
- **Готово, когда:** сняты метки F8, во всей группе нет `it.fails`
- **Проверка:** команды нового фронта
- **Коммит:** `feat(web): open the account with what comes next`

### F9. Данные состояний и страница `/next/design` ✅
- **Исполнитель:** sonnet
- **Зависит от:** F4, F5, F6, F8
- **Файлы:** `web/src/features/account/views/fixtures.ts`, `web/src/features/design/DesignPage.tsx` (новые), `web/src/routes.tsx`, `web/tests/features/design/design-page.test.tsx` (новый), `docs/design-brief.md` (как открыть страницу; курсы: Python — 36 уроков)
- **Сделать:** `fixtures.ts` — для каждого View именованные состояния: загрузка, ошибка, пусто, обычное, мало уроков, 0, долг, один вид и оба, скоро и сейчас, списан и возвращён, платёж ждёт, оплачен, просрочен, длинные имена. Все типы — из `contract.ts`. `DesignPage` показывает их по разделам, `?screen=<раздел>` — один. Маршрут есть только при `import.meta.env.DEV`, под `AppLayout`, вне `RequireSession`, через `lazy`: страница работает без сервера и входа.
- **Готово, когда:** тест: каждое состояние рисуется на двух языках без запросов; в сборке их нет: `cd web && npm run build && ! grep -rl "account-fixtures" dist` (строка `account-fixtures` — константа в `fixtures.ts`, которую страница выводит)
- **Проверка:** команды нового фронта
- **Коммит:** `feat(web): show every state of the account without a server`

### F10. Проверка на телефоне и документация ✅
- **Исполнитель:** opus — ручная проверка в браузере
- **Зависит от:** F9
- **Файлы:** `docs/architecture.md` (пункт «Личный кабинет»); правки найденного — в `web/src/features/account/**`
- **Сделать:** `/next/design` и живой кабинет на ширине 320, 360 и 390 px и на широком экране; светлая и тёмная тема; оба языка. Нет прокрутки вбок (`document.documentElement.scrollWidth <= innerWidth`), все пять разделов достижимы, окно оплаты и выбор аватарки помещаются, клавиатурой можно пройти разделы и формы. Возврат с `/next/account?payment=<id>` с поддельным провайдером. Ученик, учитель и админ.
- **Готово, когда:** найденное исправлено
- **Проверка:** команды нового фронта
- **Коммит:** `docs: describe the sections of the account`

### F11. Находки аудита кабинета ✅
- **Зависит от:** F10
- **Файлы:** `web/src/features/account/**`, `web/src/features/design/DesignPage.tsx`, `web/src/features/teacher/{PanelFrame.tsx,use-remote.ts}`, `web/src/core/shared/ui-text.ts`, тесты этих папок
- **Сделать:** находки `docs/audits/school-account-F.md`: переход по вкладке — одна запись в истории, щелчок с Ctrl/⌘ открывает только новую вкладку (и в панели учителя); пометка о списании только у проведённого урока, в том числе законченного раньше времени; ответ на создание платежа, пришедший после ухода из раздела, не теряет ключ попытки и не уводит к провайдеру; «Показать ещё» показывает ошибку; названия переносятся, а не обрезаются; «остался 1»; недостающие состояния в `/next/design`; старый ответ в `use-remote` не затирает новый
- **Коммит:** `test(web): cover what the audit of the account found (expected to fail)`, затем `fix(web): …`

## Группа G. Редизайн остального сайта 📝 детализировать
- **Готово 2026-12-23:** лендинг, вход и главная (море и острова, `docs/design.md`)
- **Осталось:** галерея, панель, в конце редакторы
- **Границы:** только `web/`, поведение и тесты сценариев не меняются
- **Зависит от:** F
- **Почему отложено:** сначала дизайн проверяется на кабинете

## Группа H. Настоящая проверка заданий

Выполняется **первой** из H, E, F. Задание засчитывается за то, что сделала программа: мир и плагин не читаем, хватает списка команд, которые сервер выполнил в этом запуске.

### Правила группы H

- Проверка — данные в `lesson.json`, а не код под задание. Нового вида требования ради одного задания не вводить.
- Проверка щедрая: блок в другом месте, другой материал (если задание его не назвало), цикл вместо отдельных команд — верно. Нетронутая стартовая и пустая программа — неверно.
- Главный поток не блокируется: список команд ограничен, оценка — тоже (см. ниже).
- `run-ok` остаётся там, где стартовая программа и есть нужная: `beacon/once`, `golden-key/setup`, `gates/wall`, `bridge/deck`, `rest/listen`, `rest/define`. Больше нигде. `none` не трогаем.
- Прогресс, заработанный старой проверкой, остаётся.
- Проверки из таблиц прогнаны на решениях (Python — на обоих языках и семи `random.seed`, блоки — на решениях, написанных по текстам). Если решение не проходит, это блокер, а не повод ослабить проверку или поправить текст урока.
- Тексты урока (`*.md`) и `pylib/atlantic_school/game/**` не менять.

### Контракт группы H

**Список команд.** `SentCommand = { type: string; name: string; args: Record<string, unknown> }` в `web/src/core/protocol.ts` — ровно то, что ушло в `/api/execute` и выполнено без отказа, по порядку. Воркер отдаёт его один раз, в `FromWorker.DONE { commands }`. Команды с отказом, `mc.wait`, `print` и события в список не входят.

**Проверка в `lesson.json`:** `{ "type": "commands", "needs": [ ... ] }`. Выполнены все требования и запуск закончился без ошибки и без «Стоп» → сделано. У требования ровно один вид:

| Вид | Поля | Что считает |
|---|---|---|
| `blocks` | `block?`, `in?`, `count?`, `max?` | клетки, где **в конце** программы стоит такой блок. Без `block` — любой, кроме воздуха. `in` — массив клеток `[x,y,z]` и коробок `[x1,y1,z1,x2,y2,z2]` |
| `put` | `block`, `count?`, `max?` | сколько раз такой блок ставили, вместе с теми, что потом заменили |
| `chat` | `contains?`, `without?`, `count?`, `max?` | сообщения `player.message` |
| `sent` | `command`, `args?`, `count?`, `max?` | команды, `"world.play_sound"`; `args` — поля, которые должны совпасть |

Пример: `{ "blocks": { "block": "stone", "in": [[3,0,-4]] } }`, `{ "chat": { "count": 1, "max": 1 } }`, `{ "sent": { "command": ["world.play_sound","player.play_sound"] } }`.

- `block` и `command` — строка или массив вариантов. `block` сравнивается без `minecraft:` и без `[состояний]`.
- `count` по умолчанию 1, а у `blocks` с `in` — все клетки из `in` (повторы считаются один раз). `max` по умолчанию нет. `count: 0, max: 0` — «ни одного».
- `contains` — массив, элемент — строка или массив вариантов. Сообщения, прошедшие `without`, склеиваются через `\n`; каждый элемент ищется без учёта регистра **после конца предыдущего**. `without` — строки: сообщение, где есть любая из них, не считается совсем.
- `fill`: `replace` — вся коробка, `outline` — только грани, `hollow` — грани, а внутри воздух.
- У любого требования может быть `text: { "ru", "pt-br" }` — рядом с видом (`{ "blocks": {...}, "text": {...} }`): показывается вместо готового текста. Он обязателен, когда вариантов `block` больше трёх или у `sent` есть `args`.

**Результат:** `CheckResult = "passed" | "failed" | { missing: Missing }`, `Missing = { need: Need; found: number; count: number; max?: number }` — первое невыполненное требование. Обычный `"failed"` — для ошибки, «Стоп» и `run-ok`.

**Ограничения.** Журнал хранит команды общим весом до 50 000 (`place_many` весит столько, сколько в нём блоков, остальные — 1), лишнее выбрасывается с начала. Мир оценивается от последней команды к первой: первая запись клетки и есть итог; на оценку мира не больше 200 000 клеток, дальше старые команды не смотрим. Ключ клетки — число, не строка. Замер в H3.

**Готовые тексты** (`web/src/core/lessons/need-text.ts`, оба языка; `ui-text.ts` не трогаем). `{block}` — имя из `MATERIALS`, иначе id; два-три варианта — через « или » / « ou ».

| Случай | ru | pt-br |
|---|---|---|
| блок, есть `in` | Блок «{block}» стоит не на всех нужных местах: {found} из {count}. Проверь координаты. Считаются только блоки этого запуска. | O bloco «{block}» não está em todos os lugares certos: {found} de {count}. Confira as coordenadas. Só contam os blocos desta execução. |
| воздух, есть `in` | Освободи нужные клетки командой с воздухом: сделано {found} из {count}. | Esvazie os lugares certos com um comando de ar: feito {found} de {count}. |
| любой блок, есть `in` | Блоков на нужных местах: {found} из {count}. Проверь координаты. Считаются только блоки этого запуска. | Blocos nos lugares certos: {found} de {count}. Confira as coordenadas. Só contam os blocos desta execução. |
| блок без `in`, `max` равен `count` | Поставь «{block}»: нужно {count}, сейчас {found}. | Coloque «{block}»: precisa de {count}, agora há {found}. |
| блок без `in`, иначе | Поставь «{block}»: нужно хотя бы {count}, сейчас {found}. | Coloque «{block}»: precisa de pelo menos {count}, agora há {found}. |
| любой блок без `in`, `max` равен `count` | Поставь блоки: нужно {count}, сейчас {found}. | Coloque blocos: precisa de {count}, agora há {found}. |
| любой блок без `in`, иначе | Поставь блоки: нужно хотя бы {count}, сейчас {found}. | Coloque blocos: precisa de pelo menos {count}, agora há {found}. |
| блоков больше `max`, без `in` | «{block}» слишком много: {found}, а нужно не больше {max}. | «{block}» demais: há {found}, e o máximo é {max}. |
| блоков больше `max`, есть `in` | Часть блоков стоит там, где их быть не должно. Сверь координаты с заданием. | Alguns blocos estão onde não deveriam. Confira as coordenadas da tarefa. |
| `put`, `max` равен `count` | «{block}» нужно поставить столько раз: {count}. Сейчас: {found}. | «{block}» precisa ser colocado este número de vezes: {count}. Agora: {found}. |
| `put`, иначе | «{block}» нужно поставить хотя бы столько раз: {count}. Сейчас: {found}. | «{block}» precisa ser colocado pelo menos este número de vezes: {count}. Agora: {found}. |
| чат пуст | Программа пока ничего не написала в чат. | O programa ainda não escreveu nada no chat. |
| сообщений мало | Сообщений в чате: {found} из {count}. | Mensagens no chat: {found} de {count}. |
| сообщений больше `max` | Сообщений в чате слишком много: {found}, а нужно не больше {max}. | Mensagens demais no chat: {found}, e o máximo é {max}. |
| нет `contains` | В чате нет того, что просит задание. Сверь текст и порядок сообщений. | O chat não tem o que a tarefa pede. Confira o texto e a ordem das mensagens. |

`sent` — фраза команды; если `count` > 1, к ней добавляется « ({found} из {count})» / « ({found} de {count})»:

| Команда | ru | pt-br |
|---|---|---|
| `world.get_block` | Программа ещё не проверяет, какой блок стоит в мире. | O programa ainda não verifica qual bloco está no mundo. |
| `world.place_many` | Построй это одной командой place_many. | Construa com um só comando place_many. |
| `world.play_sound`, `player.play_sound` | Программа ещё не играет нужные звуки. | O programa ainda não toca os sons certos. |
| `world.spawn_particle` | Добавь частицы. | Adicione partículas. |
| `world.spawn_entity` | Существо ещё не появляется. | A criatura ainda não aparece. |
| `world.entity_set_name` | Дай существу имя. | Dê um nome à criatura. |
| `world.entity_glow` | Сделай так, чтобы существо светилось. | Faça a criatura brilhar. |
| `world.entity_move_to` | Отправь существо туда, куда просит задание. | Mande a criatura para onde a tarefa pede. |
| `world.entity_remove` | В конце убери существо. | No fim, remova a criatura. |
| `player.position` | Программа ещё не узнаёт, где ты стоишь. | O programa ainda não descobre onde você está. |
| `player.get_xp` | Программа ещё не узнаёт твой уровень опыта. | O programa ainda não descobre o seu nível de experiência. |
| `player.get_inventory` | Программа ещё не смотрит в инвентарь. | O programa ainda não olha o inventário. |
| `player.set_time` | Программа ещё не меняет время суток. | O programa ainda não muda a hora do dia. |
| `player.clear_inventory` | Забери плату из инвентаря. | Tire o pagamento do inventário. |
| `player.give` | Выдай покупку игроку. | Entregue a compra ao jogador. |

### Таблицы проверок

Запись сжатая: `урок/задание | требование + требование`, порядок сохранять. Буквы: `B` — `blocks`, `P` — `put`, `C` — `chat`, `S` — `sent`. `*` — без `block`; `a/b` — варианты; `@(x,y,z);(x1,y1,z1..x2,y2,z2)` — `in`; `n=` — `count`, `max=` — `max`; `has=` — `contains`; `not=` — `without`; `{...}` после команды — `args`. `COLORS` — 16 цветов Minecraft (`white, orange, magenta, light_blue, yellow, lime, pink, gray, light_gray, cyan, purple, blue, brown, green, red, black`), `CONCRETES` — они же с `_concrete`, `VOWELS` — `"а","е","и","о","у","ы","э","ю","я","a","e","i","o","u"`, `LETTERS` — все буквы, русские (с «ё») и латинские, `DIGITS_NOT_2` — `"1","3","4","5","6","7","8","9"`, `LETTERS_NOT_AIR` — `LETTERS` без латинских `a`, `i`, `r`, `ROW(z)` — коробка `(-64,0,z..63,0,z)`: ряд с любого X. Чего нет в записи, того нет и в JSON.

Перенос делать временным скриптом вне репозитория (в `lesson.json` меняется только `check`), потом `npx prettier --write` на этих файлах.

Свой `text`:

| Задание, требование | ru | pt-br |
|---|---|---|
| `coordinates-lesson-1/find-coords-and-place`, `gold_block` | Отсчитай от X = 3 пять шагов к меньшим числам: там должно стоять золото. | Conte cinco passos a partir de X = 3 para os números menores: o ouro fica ali. |
| `orchestra/tone`, `pitch` 2 | Поменяй тон ноты на 2. | Mude o tom da nota para 2. |
| `orchestra/pair`, `pitch` 1 и 2 | Сыграй ноту с тоном 1. / Сыграй ноту с тоном 2. | Toque uma nota com tom 1. / Toque uma nota com tom 2. |
| `golden-key/check`, `C n=0 max=0` | Убери сообщение: в этом задании чат остаётся пустым. | Tire a mensagem: nesta tarefa o chat fica vazio. |
| `piglet/glow`, `entity_glow` | Сделай так, чтобы Пип светился. | Faça o Pip brilhar. |
| `py-variables/material` | Поставь хотя бы два бревна другой породы, не дубовых. | Coloque pelo menos dois troncos de outra madeira, não de carvalho. |
| `py-text-tools/concrete`, `CONCRETES` | На клетке (5, 0, -4) должен стоять цветной бетон. | Na posição (5, 0, -4) deve ficar um concreto colorido. |
| `py-dicts/shop`, `player.give` | Выдай игроку алмаз. | Entregue um diamante ao jogador. |
| `py-forest/many` и `py-forest/kinds`, `world.fill` | Перед посадкой очисти поляну: заполни её воздухом. | Antes de plantar, limpe a clareira: encha tudo com ar. |

Блоки, уроки 1–12 (H5 — первый урок, H6 — остальные):

```
first-blocks/hello | C
first-blocks/place | B *
first-blocks/order | C n=2 + B *
coordinates-lesson-1/axes | B diamond_block @(3,0,0) + B glass @(3,1,0)
coordinates-lesson-1/find-coords-and-place | B diamond_block @(3,0,0) + B gold_block @(-2,0,0)
coordinates-lesson-2/stem | B oak_log @(-5,0,1..-5,2,1)
coordinates-lesson-2/torch | B oak_log @(-5,0,1..-5,2,1) + B glowstone @(-5,3,1)
coordinates-lesson-3/build-a-house-2 | B oak_planks @(0,-1,0..4,-1,4)
coordinates-lesson-3/build-a-house-3 | B * @(0,0,0..4,3,0);(0,0,4..4,3,4);(0,0,1..0,3,3);(4,0,1..4,3,3) n=60
coordinates-lesson-3/roof | B * @(0,4,0..4,4,4) + B air @(2,0,0..2,1,0)
coordinates-lesson-3/windows | B glass @(0,1,0..1,1,0) n=1 + B glass @(3,1,0..4,1,0) n=1
lantern/on | B glowstone @(6,3,0)
lantern/off | P glowstone + B blue_wool @(6,3,0)
lantern/time | P glowstone + B blue_wool @(6,3,0)
beacon/repeat | P glowstone n=3 + P blue_wool n=3
beacon/code | P glowstone n=4 + P blue_wool n=4
orchestra/tone | S world.play_sound {"pitch":2}
orchestra/pair | S world.play_sound {"pitch":1} + S world.play_sound {"pitch":2}
orchestra/concert | S world.play_sound n=6
festival/music | S world.play_sound n=2
festival/chat | S world.play_sound n=2 + C n=1 max=1
festival/show | S world.play_sound n=3 + C n=1 max=1
scoreboard/zero | C has=["0"]
scoreboard/count | C n=3 has=["1","2","3"]
scoreboard/score | C n=3 has=["2","4","6"]
path/same | P oak_planks n=5
path/path | B oak_planks @(0,0,-3..4,0,-3)
path/end | B oak_planks @(0,0,-3..4,0,-3) + C has=["5"]
lamps/step | B oak_log @(0,0,-4);(2,0,-4);(4,0,-4);(6,0,-4)
lamps/light | B oak_log @(0,0,-4);(2,0,-4);(4,0,-4);(6,0,-4) + B glowstone @(0,1,-4);(2,1,-4);(4,1,-4);(6,1,-4)
lamps/extend | B oak_log @(8,0,-4) + B glowstone @(8,1,-4)
bridge/rails | B oak_log @(0,1,-8..4,1,-8);(0,1,-6..4,1,-6)
bridge/length | B oak_planks @(0,0,-8..6,0,-6) + B oak_log @(0,1,-8..6,1,-8);(0,1,-6..6,1,-6)
```

Блоки, уроки 13–24 (H7):

```
scanner/read | S world.get_block + C has=["stone"]
scanner/gold | S world.get_block + C has=["gold_block"]
scanner/secret | S world.get_block + C + B glass/stone @(-3,0,4)
golden-key/check | S world.get_block + C n=0 max=0 + B blue_wool/glowstone @(-3,1,6)
golden-key/test | S world.get_block + B gold_block @(-3,0,4) + B glowstone @(-3,1,6)
guard/welcome | C + B glowstone @(-3,1,6)
guard/else | C + B blue_wool @(-3,1,6)
guard/trial | S world.get_block + C
gates/unlock | B air @(-3,0,6..-3,1,6) + C
gates/lock | B bricks @(-3,0,6..-3,1,6) + C
piglet/spawn | S world.spawn_entity + S world.entity_remove
piglet/name | S world.spawn_entity + S world.entity_set_name + S world.entity_remove
piglet/glow | S world.spawn_entity + S world.entity_glow {"on":true} + S world.entity_remove
delivery/move | S world.entity_move_to + S world.entity_remove
delivery/arrive | S world.entity_move_to + C + S world.entity_remove
delivery/stop | S world.entity_move_to n=2 + C + S world.entity_remove
rest/twice | S world.play_sound n=4
tour/first | S world.entity_move_to + C + S world.play_sound n=2
tour/second | S world.entity_move_to n=2 + C n=2 + S world.play_sound n=4
tour/guest | S world.entity_move_to n=2 + C n=2 + S world.play_sound n=4
adventure/marks | B * n=3
route/start | B * n=4
route/loop | B * n=5
choice/rule | S world.get_block + C
choice/try | S world.get_block + C
choice/three | S world.get_block + C
premiere/fix | S world.get_block + C
premiere/change | S world.get_block + C
```

Python, уроки 1–18 (H5 — первый урок, H8 — остальные):

```
py-first-code/chat | C
py-first-code/stone | B stone @(3,0,-4)
py-first-code/repair | B stone @(3,0,-4) + B gold_block @(3,1,-4)
py-variables/move | B * @(6,0,-4..6,1,-4) + B glowstone @(6,2,-4)
py-variables/material | B birch_log/spruce_log/jungle_log/acacia_log/dark_oak_log/cherry_log/mangrove_log/pale_oak_log/stripped_birch_log/stripped_spruce_log/stripped_jungle_log/stripped_acacia_log/stripped_dark_oak_log/stripped_cherry_log/stripped_mangrove_log/stripped_pale_oak_log/birch_planks/spruce_planks/jungle_planks/acacia_planks/dark_oak_planks/cherry_planks/mangrove_planks/pale_oak_planks/crimson_stem/warped_stem n=2
py-variables/second | B glowstone n=2 + B * n=6
py-numbers/bridge | B oak_planks n=9 max=9
py-numbers/middle | B oak_planks n=9 + B glowstone
py-numbers/share | B bricks @(0,0,-8..0,5,-8);(3,0,-8..3,5,-8);(6,0,-8..6,5,-8) + B gold_block n=2 max=2
py-camp/floor | B oak_planks n=49
py-camp/hut | B oak_planks n=49 + B spruce_planks n=100 + B air @(-7,0,-8..-7,2,-8) n=2
py-camp/fire | B spruce_planks n=60 + B campfire
py-if/look | S world.get_block + C
py-if/open | S world.get_block + B air @(3,0,-8..3,1,-8)
py-if/answer | S world.get_block + C max=1
py-logic/level | S player.get_xp + B air @(3,0,-8..3,1,-8)
py-logic/both | S player.get_xp + S world.get_block + B air @(3,0,-8..3,1,-8)
py-logic/either | S player.get_xp + S world.get_block + B air @(3,0,-8..3,1,-8)
py-elif/scan | S world.get_block + C has=[["3","10"]]
py-elif/column | S world.get_block + B gold_block @(6,0,-4..6,9,-4) n=1
py-elif/nested | S world.get_block + B gold_block @(6,0,-4..6,9,-4) n=1 + C max=1
py-vault/room | B deepslate_bricks n=60 + B iron_block @(-9,0,-10..-9,1,-10) + B diamond_block @(-9,0,-13)
py-vault/keys | B deepslate_bricks n=60 + S world.get_block n=2 + C has=[[LETTERS_NOT_AIR]] not=["_block"]
py-vault/prize | S world.get_block n=2 + C + S player.play_sound/world.play_sound
py-types/glue | S player.get_xp + C has=[[LETTERS]]
py-types/here | S player.position + C + B gold_block
py-types/signal | P glowstone + B blue_wool @(0,1,-4)
py-types/ask | B bricks @(3,0,-4)
py-loops/tower | B stone @(0,0,-4..0,5,-4)
py-loops/stairs | B bricks @(1,0,-64..1,0,63);(2,1,-64..2,1,63);(3,2,-64..3,2,63);(4,3,-64..4,3,63);(5,4,-64..5,4,63);(6,5,-64..6,5,63) n=6
py-loops/inside | B bricks n=6 + C max=1
py-range/lamps | B glowstone @(0,0,-4..0,5,-4);(3,0,-4..3,5,-4);(6,0,-4..6,5,-4);(9,0,-4..9,5,-4);(12,0,-4..12,5,-4) n=5
py-range/countdown | C n=6 has=["5","4","3","2","1"] + S world.spawn_particle
py-range/pyramid | B sandstone @(0,0,-20..8,0,-12);(1,1,-19..7,1,-13);(2,2,-18..6,2,-14);(3,3,-17..5,3,-15);(4,4,-16)
py-counter/count | S world.get_block n=10 + C max=1 has=["3"]
py-counter/score | S world.get_block n=10 + C has=["25"]
py-counter/last | S world.get_block n=10 + B glowstone @(8,1,-4) + B glowstone max=1
py-while/roof | S world.get_block n=2 + B gold_block @(0,0,-4..0,20,-4) n=1 max=1
py-while/double | B copper_block @(0,0,-8);(2,0,-8..2,1,-8);(4,0,-8..4,3,-8);(6,0,-8..6,7,-8);(8,0,-8..8,15,-8)
py-while/digits | B quartz_block @(0,0,-12..0,1,-12);(2,0,-12..2,6,-12);(4,0,-12..4,3,-12);(6,0,-12)
py-break/stop | B torch @(0,0,-4..8,0,-4) + B torch @(9,0,-4..14,0,-4) n=0 max=0
py-break/skip | B torch @(0,0,-4..2,0,-4);(4,0,-4..5,0,-4);(7,0,-4..8,0,-4) + B torch @(3,0,-4);(6,0,-4);(9,0,-4..14,0,-4) n=0 max=0
py-break/safe | B torch n=7 + C
py-nested/floor | B white_concrete @(0,-1,-12..5,-1,-7)
py-nested/chess | B white_concrete n=32 + B black_concrete n=32
py-nested/table | B prismarine n=225
py-debug/error | B stone @(0,0,-4..0,3,-4)
py-debug/trace | B bricks @(0,-1,-4..9,-1,-4) + B glowstone @(0,0,-4);(3,0,-4);(6,0,-4);(9,0,-4) + B glowstone max=4
py-debug/review | B bricks @(0,-1,-4..9,-1,-4) + B glowstone @(0,0,-4);(3,0,-4);(6,0,-4);(9,0,-4) + B glowstone max=4
py-strings/length | B lime_wool n=2 + C
py-strings/vowels | B gold_block n=3 max=3 + B stone n=6 max=6
py-strings/wall | B stone_bricks n=10
py-text-tools/color | S world.get_block + C max=1 has=[COLORS] not=["_wool","_concrete","_block"]
py-text-tools/concrete | S world.get_block + B CONCRETES @(5,0,-4)
py-text-tools/mirror | B emerald_block @(0,0,-8)
```

Python, уроки 19–36 (H9):

```
py-fstrings/place | S player.position + C has=[["x","х"],"z"]
py-fstrings/bar | C n=10 has=["10%","50%","90%"]
py-fstrings/clock | S player.set_time n=12 + C n=12 has=["06:00","08:00","22:00"] without=["24:","26:","28:"], свой текст
py-cipher/shift | C has=["KHOOR"]
py-cipher/circle | C has=["CRPELH"]
py-cipher/crack | C has=["CREEPER"]
py-lists/rainbow | B red_wool @(0,0,-4) + B yellow_wool @(0,1,-4) + B lime_wool @(0,2,-4) + B blue_wool @(0,3,-4)
py-lists/append | S world.get_block n=4 + B red_wool @(3,0,-4) + B yellow_wool @(3,1,-4) + B lime_wool @(3,2,-4) + B blue_wool @(3,3,-4)
py-lists/pattern | B * @ROW(-12) n=12 + B red_wool @ROW(-12) n=2
py-list-tools/order | B stone @ROW(-4) n=1 + B glass @ROW(-4) n=1 + B tnt @ROW(-4) n=1 + B bricks @ROW(-4) n=1 + C has=["4"]
py-list-tools/change | B gold_block @ROW(-4) n=1 + B stone @ROW(-4) n=1 + B glass @ROW(-4) n=2 + B bricks @ROW(-4) n=1 + B tnt @ROW(-4) n=0 max=0
py-list-tools/queue | B * @(0,0,-8..0,20,-8) n=3 + C n=3
py-comprehension/sort | B * @(0,0,-8);(1,0,-8..1,1,-8);(2,0,-8..2,3,-8);(3,0,-8..3,4,-8);(4,0,-8..4,6,-8) + B * @(0,1,-8);(1,2,-8);(2,4,-8);(3,5,-8);(4,7,-8) n=0 max=0 + C has=["7"]
py-comprehension/squares | B copper_block @(1,0,-12);(2,0,-12..2,3,-12);(3,0,-12..3,8,-12);(4,0,-12..4,15,-12);(5,0,-12..5,24,-12)
py-comprehension/field | S world.place_many + B snow_block @(0,0,-32..15,0,-17)
py-pixels/creeper | B black_wool n=20 max=20 + B lime_wool n=44 max=44
py-pixels/fast | S world.place_many + B black_wool n=20 max=20 + B lime_wool n=44 max=44
py-pixels/own | S world.place_many + B * n=5
py-functions/street | B glowstone @(0,1,-4);(3,1,-4);(6,1,-4);(9,1,-4)
py-functions/house | B * @(0,0,-12..4,3,-8) n=60 + B air @(1,0,-8..3,2,-8) n=2
py-functions/village | B * @(0,0,-12..4,3,-8) n=60 + B * @(7,0,-12..11,3,-8) n=60 + B air @(1,0,-8..3,2,-8) n=2 + B air @(8,0,-8..10,2,-8) n=2
py-return/middle | B gold_block max=1 + B stone n=2
py-return/top | S world.get_block n=3 + B red_wool n=3
py-return/answer | S world.get_block + C
py-scope/inside | B glowstone + C
py-scope/defaults | B glowstone @(0,3,-4);(4,6,-4) + B sea_lantern @(8,3,-4)
py-scope/score | C has=["15"]
py-quarter/house | B * @(0,0,-27..4,3,-22) n=60 + B dark_oak_planks @(0,4,-27..4,4,-22) + B air @(2,0,-22..2,2,-22) n=2
py-quarter/lights | B oak_fence @(6,0,-21..6,2,-21) + B glowstone @(6,3,-21)
py-quarter/street | B dark_oak_planks n=90 + B glowstone n=3
py-dicts/bag | S player.get_inventory + C n=2 has=[["torch","bread"]]
py-dicts/worth | S player.get_inventory + C has=[[DIGITS_NOT_2, VOWELS]]
py-dicts/shop | S player.clear_inventory + S player.give {"item":"diamond"} + C
py-modules/file | B glowstone @(0,0,-64..0,10,63);(4,0,-64..4,10,63);(8,0,-64..8,10,63) n=3
py-modules/names | B oak_planks n=120 + B glowstone
py-modules/palette | B * n=160 + B glowstone n=2
py-errors/block | B stone @(0,0,-4) + C
py-errors/number | B bricks @(0,0,-8..0,2,-8);(2,0,-8..2,4,-8) + C
py-errors/safe | B stone @ROW(-12) n=1 + B glass @ROW(-12) n=1 + B bricks @ROW(-12) n=1 + C has=["3"]
py-guide/meet | S world.spawn_entity + S world.entity_glow + S world.entity_set_name + S world.entity_remove
py-guide/walk | S world.entity_move_to + C + S world.entity_remove
py-guide/stops | S world.entity_move_to n=3 + C n=3 + S world.entity_remove
py-forest/one | B oak_log n=3 + C
py-forest/many | S world.fill {"block":"air"} + P oak_log n=60
py-forest/kinds | S world.fill {"block":"air"} + P oak_log n=45
py-guess/tile | S player.position + C
py-guess/once | S player.position + C
py-guess/game | S player.position + C
py-planet/disk | S world.place_many + B smooth_stone n=105
py-planet/ball | S world.place_many + B blue_concrete n=300 + C
py-planet/ring | S world.place_many + B gold_block n=80
py-premiere/arena | B * n=9 + C n=2
py-premiere/rule | C
py-premiere/prize | C n=3
```

**Мир для прогона** (что стоит до запуска; остальным хватает пустого плота): `py-if/open` — `gold_block` на (3, 0, -4); `py-logic/level` — уровень 5; `py-logic/both` — уровень 5 и `gold_block` там же; `py-logic/either` — уровень 5 и `diamond_block` там же; `py-elif/scan`, `column`, `nested` — `iron_ore` там же; `py-text-tools/color`, `concrete` — `red_wool` там же; `py-dicts/shop` — 5 `emerald` в инвентаре.

**Где решение прошлого задания проходит и следующее** — это не ошибка, задание просит то, чего в командах не видно (пауза, испытание с другом, условие внутри условия, правка кода без новой постройки): `lantern/time`, `guard/trial`, `tour/guest`, `choice/try`, `choice/three`, `premiere/change`, `py-elif/nested`, `py-debug/review`, `py-pixels/own`, `py-dicts/worth`, `py-premiere/rule`, `py-forest/kinds`, `py-guess/once`, `py-guess/game`, `py-premiere/prize`. `premiere/fix` по той же причине проходит с программой из прошлого урока.

### H1. Программа отдаёт список выполненных команд ✅
- **Исполнитель:** sonnet
- **Зависит от:** —
- **Файлы:** `pylib/atlantic_school/_journal.py` (новый), `pylib/atlantic_school/_client.py`, `web/src/core/protocol.ts`, `web/src/core/runner.ts`, `web/src/core/worker/py-worker.ts`, `web/src/features/ide/run-session.ts`, `web/src/core/lessons/check.ts` (только поле `RunResult`), `web/src/features/lessons/use-lesson-mode.ts` (только передать список), `tests/test_pylib_client.py`, `web/tests/core/runner.test.ts`, `web/tests/core/lessons/check.test.ts`, `web/tests/features/ide/fake-runner.ts`, `web/tests/features/ide/run-session.test.ts`, `web/tests/features/lessons/lesson-setup.tsx`
- **Сделать:**
  1. `_journal.py`: `__all__: list[str] = []`, `record(type_, name, args)`, `clear()`, `dump() -> str` (JSON-массив). Вес и предел — константы с docstring. `_client.execute` записывает команду **после** ответа `_post`; `poll_events` не пишет.
  2. Воркер: перед программой `clear()`, в `finally` — `dump()`. Обе вставки — своими скоупами, как `FLUSH_OUTPUT`: в `globals` ученика ничего не появляется. Если список не прочитался, `DONE` всё равно уходит, с пустым массивом. JSON разбирает воркер.
  3. `runner.onDone(commands)` → `FinishedRun.commands` → `RunResult.commands` (`readonly SentCommand[]`). После «Стоп», когда воркер убит, список пустой.
  4. `fakeRunner().done(commands = [])` и `runProgram(runner, outcome, commands = [])`.
- **Готово, когда:** тесты: отказанная команда в список не входит, порядок сохраняется, `clear` начинает с пустого, предел выбрасывает старые; `onDone` получает список из сообщения; `lastRun` содержит команды запуска
- **Проверка:** `uv run pytest`; команды нового фронта
- **Коммит:** `feat(web): report the commands a run has carried out`

### H2. Тесты: что видит ученик после проверки ✅
- **Исполнитель:** sonnet
- **Зависит от:** H1
- **Файлы:** `web/tests/features/lessons/lesson-commands.test.tsx` (новый)
- **Сделать:** сценарии через `setupLessons`, `readyToRun`, `runProgram(runner, "ok", commands)`. Урок с проверкой собирать **внутри** теста: `buildCatalog` на копии `FIXTURE_FILES`, где у `first-steps/hello` `check` = `{ type: "commands", needs: [{ blocks: { block: "stone", in: [[3,0,-4],[3,1,-4]] } }, { chat: {} }] }`. До H4 формат такой урок не читает, поэтому все тесты — `it.fails`, рядом комментарий `// H4`:
  1. программа поставила один камень из двух → «Пока не получилось: попробуй ещё раз» и «Блок «камень» стоит не на всех нужных местах: 1 из 2. Сверь координаты с заданием.», «Сделано» нет;
  2. оба камня одной командой `world.fill` и сообщение → «Сделано», текста о недостающем нет;
  3. камни есть, сообщения нет → «Программа пока ничего не написала в чат.»;
  4. то же, что 1, с `locale: "pt-br"` → португальский текст, русского нет;
  5. у требования свой `text` → виден он, а не готовый;
  6. всё построено, но запуск закончился ошибкой → общий текст без подробностей;
  7. сделано, потом запуск с пустым списком → остаётся «Сделано»;
  8. после неудачи новый запуск с верным списком → «Сделано».
- **Готово, когда:** каждый тест падает на чтении урока с `check.type`, а не на опечатке
- **Проверка:** команды нового фронта
- **Коммит:** `test(web): cover the check of what a program built (expected to fail)`

### H3. Оценка требований ✅
- **Исполнитель:** sonnet
- **Зависит от:** H1
- **Файлы:** `web/src/core/lessons/needs.ts` (новый), `web/tests/core/lessons/needs.test.ts` (новый)
- **Сделать:** типы `Need`, `Missing` и чистая функция `firstMissing(needs, commands): Missing | null` по контракту. Без React, DOM и знания уроков. Имена блоков нормализует одна функция. Тесты: каждый вид требования выполнен и нет; блок заменён последней командой; `fill` в трёх режимах и с углами в любом порядке; `place_many`; `max` и «ни одного»; порядок `contains` и варианты; `without`; `args`; клетка дважды в `in`; `minecraft:oak_log[axis=y]`; 200 команд `fill` по 32 768 блоков оцениваются меньше чем за 200 мс.
- **Готово, когда:** в функции нет обращений к урокам и тексту
- **Проверка:** команды нового фронта
- **Коммит:** `feat(web): judge a run by the commands it sent`

### H4. Проверка `commands` в уроке и текст о том, чего не хватает ✅
- **Исполнитель:** sonnet
- **Зависит от:** H2, H3
- **Файлы:** `web/src/core/lessons/format.ts`, `web/src/core/lessons/check.ts`, `web/src/core/lessons/need-text.ts` (новый), `web/src/features/lessons/use-lesson-mode.ts`, `web/src/features/lessons/LessonStep.tsx`, `web/tests/core/lessons/{format,check}.test.ts`, `web/tests/core/lessons/need-text.test.ts` (новый), `web/tests/features/lessons/lesson-commands.test.tsx`, `web/tests/features/lessons/lesson-tasks.test.tsx` (только `taskChecks` с новым ключом)
- **Сделать:**
  1. Формат: `TaskStep.check` — `{ type: "run-ok" | "none" } | { type: "commands"; needs: readonly Need[] }`. Читатель строгий, как остальной `readVersion1`: неизвестное поле, пустой `needs`, два вида сразу, клетка не из 3 или 6 целых, `max` меньше `count`, `sent` без готовой фразы и без `text`, нет обязательного `text` — ошибка с именем урока и шага. `LESSON_VERSION` остаётся 1: старые уроки читаются как были.
  2. `DEFAULT_CHECKS.commands`: `outcome` не `ok` → `"failed"`, иначе `firstMissing`.
  3. `needText(missing, locale)` по таблицам контракта. `TaskStatus` хранит `{ missing }`, `LessonStep` показывает текст в `description` плашки под «Пока не получилось». «Нажми «Старт» — задание проверится само.» — для обоих видов автопроверки, пока нет текста о недостающем.
  4. Снять `it.fails` в `lesson-commands.test.tsx`.
- **Готово, когда:** в `lesson-commands.test.tsx` нет `it.fails`; каждая строка обеих таблиц текстов проверена на двух языках
- **Проверка:** команды нового фронта
- **Коммит:** `feat(web): tell the student what a task still needs`

### H5. Прогон всех уроков и первые два урока ✅
- **Исполнитель:** sonnet
- **Зависит от:** H4
- **Файлы:** `web/tests/lessons/run_lessons.py`, `web/tests/lessons/run-lessons.ts`, `web/tests/lessons/lesson-checks.test.ts`, `web/tests/lessons/answers/first-blocks.py` (все новые), `web/tests/lessons/lessons.test.ts`, `web/src/lessons/first-blocks/lesson.json`, `web/src/lessons/py-first-code/lesson.json`
- **Сделать:**
  1. `run_lessons.py`: на входе JSON — список программ (`files`, мир: `blocks`, `level`, `inventory`), на выходе — выполненные команды каждой и ошибка. Мир — `tests/student_world.py`, подделка браузера и часы планировщика — как в `web/tests/core/constructor/run_program.py` (`fake_browser`, `FakeClock`). Один запуск Python на все уроки. Зависимостей, кроме стандартной библиотеки, нет.
  2. `run-lessons.ts`: ищет `python` как `run-harness.ts`, но нужен 3.14 (`student_world.py` старше не читается); нет — тест пропускается с причиной.
  3. Решения. Python: последняя подсказка задания, оба языка; несколько файлов начинаются с `# имя.py` (правило — `programs_of` в `tests/test_python_lessons.py`). Блоки: `answers/<урок>.py` со словарём `ANSWERS = {"<задание>": """..."""}` — короткая программа на `mc`, которая шлёт те же команды, что верные блоки. Файл читает `run_lessons.py`.
  4. Стартовые программы: Python — `starter.json`; блоки — через `openWorkspace` в Python. У урока с `projectLesson` стартовая — решение последнего задания прошлого урока.
  5. `lesson-checks.test.ts` по каждому заданию с `commands`: решение проходит; стартовая и пустая программа — нет; решение прошлого задания урока — нет, кроме списка из «Таблиц проверок» (внести его весь сразу, с причиной; `premiere/fix` — исключение и для стартовой). Лишняя строка списка — тоже ошибка, если урок уже переведён. Все миры из «Мир для прогона» внести тоже сразу: H6–H9 этот файл не меняют.
  6. `lessons.test.ts`: «есть задание `run-ok`» → «есть задание с проверкой, не `none`».
  7. Перевести `first-blocks` и `py-first-code` по таблицам.
- **Готово, когда:** тест выполнен, а не пропущен; если испортить одну координату в `py-first-code`, он называет урок и задание (правку откатить)
- **Проверка:** команды нового фронта; `uv run pytest`
- **Коммит:** `test(lessons): run every answer and starter against the check of its task`

### H6. Проверки блочных уроков 2–12 ✅
- **Исполнитель:** sonnet
- **Зависит от:** H5
- **Файлы:** `web/src/lessons/{coordinates-lesson-1,coordinates-lesson-2,coordinates-lesson-3,lantern,beacon,orchestra,festival,scoreboard,path,lamps,bridge}/lesson.json`, `web/tests/lessons/answers/<те же id>.py`
- **Сделать:** перенести таблицу «Блоки, уроки 1–12», кроме `first-blocks`; написать решения по текстам заданий и подсказкам. Каждое решение — вся программа к концу задания, а не добавленный кусок.
- **Готово, когда:** в этих уроках `run-ok` остался только у `beacon/once` и `bridge/deck`
- **Проверка:** `cd web && npm test -- tests/lessons`; затем команды нового фронта
- **Коммит:** `feat(lessons): check what is built in block lessons 2 to 12`

### H7. Проверки блочных уроков 13–24 ✅
- **Исполнитель:** sonnet
- **Зависит от:** H5
- **Файлы:** `web/src/lessons/{scanner,golden-key,guard,gates,piglet,delivery,rest,tour,adventure,route,choice,premiere}/lesson.json`, `web/tests/lessons/answers/<те же id>.py`
- **Сделать:** как H6, по таблице «Блоки, уроки 13–24». Где задание просит несколько запусков (`golden-key/test`, `guard/*`, `gates/*`, `choice/*`), решение — тот запуск, который описан в таблице: золотой ключ у `golden-key/test`, `guard/welcome`, `gates/unlock`; камень у `golden-key/check`, `guard/else`, `gates/lock`. Проверка идёт после каждого запуска, поэтому хватает одного верного.
- **Готово, когда:** `run-ok` остался только у `golden-key/setup`, `gates/wall`, `rest/listen`, `rest/define`
- **Проверка:** как H6
- **Коммит:** `feat(lessons): check what is built in block lessons 13 to 24`

### H8. Проверки Python-уроков 2–18 ✅
- **Исполнитель:** sonnet
- **Зависит от:** H5
- **Файлы:** `web/src/lessons/{py-variables,py-numbers,py-camp,py-if,py-logic,py-elif,py-vault,py-types,py-loops,py-range,py-counter,py-while,py-break,py-nested,py-debug,py-strings,py-text-tools}/lesson.json`
- **Сделать:** перенести таблицу «Python, уроки 1–18», кроме `py-first-code`. Миры для прогона уже в тесте (H5): если их там нет, это блокер.
- **Готово, когда:** в этих уроках нет `run-ok`
- **Проверка:** как H6; `uv run pytest tests/test_python_lessons.py tests/test_python_course.py`
- **Коммит:** `feat(lessons): check what is built in Python lessons 2 to 18`

### H9. Проверки Python-уроков 19–36 ✅
- **Исполнитель:** sonnet
- **Зависит от:** H5
- **Файлы:** `web/src/lessons/{py-fstrings,py-cipher,py-lists,py-list-tools,py-comprehension,py-pixels,py-functions,py-return,py-scope,py-quarter,py-dicts,py-modules,py-errors,py-guide,py-forest,py-guess,py-planet,py-premiere}/lesson.json`
- **Сделать:** перенести таблицу «Python, уроки 19–36»
- **Готово, когда:** в этих уроках нет `run-ok`
- **Проверка:** как H8
- **Коммит:** `feat(lessons): check what is built in Python lessons 19 to 36`

### H10. Закрыть список `run-ok` и описать проверку ✅
- **Исполнитель:** sonnet
- **Зависит от:** H6, H7, H8, H9
- **Файлы:** `web/tests/lessons/lesson-checks.test.ts`, `docs/writing-lessons.md` (разделы 2 и 7), `docs/constructor-course.md` (строка о `run-ok`), `docs/python-course.md` («Проверка» и первый пункт «Что пока слабо»), `docs/architecture.md` (протокол: список команд в `DONE`)
- **Сделать:** тест: `run-ok` есть ровно у шести заданий из «Правил группы H», у каждого — причина. В `writing-lessons.md`: четыре вида требований с примером, когда оставить `run-ok`, откуда берётся текст для ученика, где лежит решение блочного задания, как запустить один прогон.
- **Готово, когда:** автор нового урока может написать проверку, не открывая код
- **Проверка:** команды нового фронта
- **Коммит:** `docs: describe the check of what a task builds`

### H11. Проверка на живом запуске ✅
- **Исполнитель:** opus — ручная проверка в браузере
- **Зависит от:** H10
- **Файлы:** —
- **Сделать:** на локальном сервере с настоящим Pyodide: `first-blocks/place`, `festival/chat`, `golden-key/test`, `py-loops/stairs`, `py-pixels/fast`, `py-planet/ball`. Для каждого: стартовая программа → текст о недостающем, решение → «Сделано». На `py-planet/ball` интерфейс после запуска не замирает. «Стоп» и ошибка — общий текст. Ширина 320 px, pt-br: текст виден целиком.
- **Готово, когда:** находки записаны заданиями или их нет
- **Проверка:** —
- **Коммит:** —

### H12. Находки аудита H ✅
- **Исполнитель:** sonnet
- **Зависит от:** H11
- **Сделать:** по таблице `docs/audits/school-account-H.md`: тест «другие верные решения», затем данные уроков (№1–5, 7–10, 14), тексты о недостающем (№11–13), очистка журнала в своём `try` (№15), название теста (№16). №6 — сам список других решений.
- **Коммит:** `test(lessons): other right answers must pass too (expected to fail)`, `fix(lessons): accept every right answer of a task`, `fix(lessons): say plainly what is missing`, `fix(web): run programs even when the journal is missing`

### H13. Находки повторного аудита H ✅
- **Исполнитель:** sonnet
- **Зависит от:** H12
- **Сделать:** по таблице `docs/audits/school-account-H-fix.md`: сначала другие верные решения, затем данные уроков. Заодно пройти все задания обоих курсов: координата, число или слово проверяются, только если названы в тексте урока или в стартовой программе. Тексты `put` и `anyIn`.
- **Коммит:** `test(lessons): more right answers must pass (expected to fail)`, `fix(lessons): do not ask for what a task does not name`, `fix(lessons): say that a count of placings is the least`

## Группа I. Python-курс ✅ (2026-12-23)
- 36 уроков, программа — `docs/python-course.md`; проверка — `tests/test_python_lessons.py`, `tests/test_python_course.py` и `web/tests/lessons`.

## Группа Z. Закрытие (оркестратор)
- аудит, статусы в `docs/PLAN.md`, структура в `CLAUDE.md`, перенос готовых файлов в `docs/plans/done/`
- **Сделано 2026-12-23:** аудиты групп A–F, H и P без находок `important` (`docs/audits/school-account-*.md`); `docs/PLAN.md`, `CLAUDE.md` и `docs/architecture.md` обновлены. Полный pytest прошёл, в полном Vitest одна проверка галереи не уложилась во время под нагрузкой, отдельно проходит.
- **Осталось:** D2 (нужен `MERCADOPAGO_ACCESS_TOKEN`), оплата PayPal тестовым покупателем и возврат, группа G (вид). Файлы переносим в `docs/plans/done/` после них.
