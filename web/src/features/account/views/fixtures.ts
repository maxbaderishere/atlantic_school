// Named states of every view of the account, for /design: how each screen looks without a server.
// The words a real page would compose are composed here too, so both languages can be looked at.
import type { Balance, MyLesson, Payment } from "../../../core/account.ts";
import type { Locale } from "../../../core/shared/locale.ts";
import { fillIn, uiText } from "../../../core/shared/ui-text.ts";
import { balanceLines } from "../balance-text.ts";
import type {
  AccountFrameViewProps,
  AvatarPickerViewProps,
  BalanceViewProps,
  Course,
  CourseStep,
  HistoryRow,
  HistoryViewProps,
  LessonsViewProps,
  Loadable,
  MyPaymentsViewProps,
  NextLesson,
  OverviewViewProps,
  PasswordViewProps,
  PaymentStatusViewProps,
  ProgressViewProps,
  PurchaseViewProps,
  SettingsViewProps,
  ShopViewProps,
} from "./contract.ts";

/** Shown by the page; a search of the build for it proves these data are not shipped. */
export const FIXTURES_MARK = "account-fixtures";

const noop = (): void => {};
const done = async (): Promise<void> => {};

/** The balance section as it is composed: the page puts the shop in as a node. */
export interface PaymentsState {
  balance: BalanceViewProps | null;
  shop: ShopViewProps;
  history: HistoryViewProps | null;
}

export function accountFixtures(locale: Locale) {
  const text = uiText(locale);
  const words = (ru: string, pt: string): string => (locale === "ru" ? ru : pt);
  const longName = words(
    "Александра-Виктория Константинопольская-Рождественская",
    "Maria Eduarda Albuquerque Vasconcelos de Figueiredo",
  );
  const group = words("Строители", "Construtores");
  const longGroup = words(
    "Группа юных архитекторов и программистов по субботам",
    "Turma dos jovens arquitetos e programadores de sábado",
  );
  const date = words("5 декабря", "5 de dezembro");

  const balance = (left: { group?: number; individual?: number }): BalanceViewProps => {
    const of = (value: number | undefined) => ({
      left: value ?? 0,
      low: value !== undefined && value <= 2,
      used: value !== undefined,
    });
    const data: Balance = { tracked: true, group: of(left.group), individual: of(left.individual) };
    return { status: "ready", lines: balanceLines(data, locale, text) };
  };
  const balanceFailed: BalanceViewProps = { status: "failed", retry: done };

  const lesson = (id: number, name: string, day: string, extra: Partial<MyLesson> = {}): MyLesson => ({
    id,
    group: name,
    teacher: { name: null, mc_nick: "Annie" },
    starts_at: `${day}T18:00:00Z`,
    ends_at: `${day}T19:00:00Z`,
    status: "conducted",
    feedback: "",
    ...extra,
  });

  const next: NextLesson = {
    group,
    teacher: "Annie",
    when: words("суббота, 20 декабря · 15:00–16:00", "sábado, 20 de dezembro · 15:00–16:00"),
    state: "later",
  };
  const step: CourseStep = {
    course: "McConstructor",
    title: words("Дом по координатам", "Casa por coordenadas"),
    done: 2,
    total: 5,
    isStarted: true,
    href: "/blocks?lesson=first-blocks",
  };
  const cards = [
    { id: 1, name: words("Замок", "Castelo"), details: `McConstructor · ${date}`, open: noop },
    { id: 2, name: words("Змейка", "Cobrinha"), details: `Python · ${date}`, open: noop },
  ];
  const overview: OverviewViewProps = {
    next: { status: "ready", data: next },
    balance: balance({ group: 7 }),
    course: { status: "ready", data: step },
    projects: { status: "ready", data: cards },
    panelHref: null,
  };
  const failed = { status: "failed" as const, retry: noop };
  const loading = { status: "loading" as const };
  /** The states of a block that waits for the server: these, loading and failed. */
  const remote = <T>(states: Record<string, T>): Record<string, Loadable<T>> => ({
    ...Object.fromEntries(
      Object.entries(states).map(([name, data]) => [name, { status: "ready" as const, data }]),
    ),
    loading,
    failed,
  });

  const sections = [
    { id: "overview" as const, label: text.sectionOverview, href: "/design?screen=frame" },
    { id: "lessons" as const, label: text.sectionLessons, href: "/design?screen=lessons" },
    { id: "progress" as const, label: text.sectionProgress, href: "/design?screen=progress" },
    { id: "payments" as const, label: text.sectionPayments, href: "/design?screen=payments" },
    { id: "settings" as const, label: text.accountProfile, href: "/design?screen=settings" },
  ];
  const frame: AccountFrameViewProps = {
    person: { status: "ready", data: { name: words("Максим", "Miguel"), role: "student", avatar: "fox" } },
    sections,
    current: "overview",
    children: null,
  };

  const course = (id: Course["id"], name: string, total: number): Course => ({
    id,
    name,
    done: 1,
    total,
    lessons: [
      {
        id: `${id}-1`,
        title: words("Первые блоки", "Primeiros blocos"),
        state: "done",
        done: 5,
        total: 5,
        href: `/${id}-1`,
      },
      { id: `${id}-2`, title: longGroup, state: "started", done: 2, total: 6, href: `/${id}-2` },
      {
        id: `${id}-3`,
        title: words("Координаты", "Coordenadas"),
        state: "new",
        done: 0,
        total: 4,
        href: `/${id}-3`,
      },
    ],
  });

  const row = (id: number, extra: Partial<HistoryRow>): HistoryRow => ({
    id,
    date,
    title: fillIn(text.historyLesson, { date }),
    note: "",
    amount: "\u22121",
    isCredit: false,
    after: fillIn(text.balanceLeftMany, { count: 7 }),
    ...extra,
  });
  const rows = [
    row(3, {
      title: text.historyManual,
      note: words("Подарок за проект", "Presente pelo projeto"),
      amount: "+2",
      isCredit: true,
    }),
    row(2, { note: text.historyGroup }),
    row(1, { title: text.historyPurchase, amount: "+8", isCredit: true }),
  ];
  const history: HistoryViewProps = {
    status: "ready",
    data: { rows, more: null, isBusy: false, moreFailed: false },
  };

  const items = (kind: "group" | "individual", price: string) => ({
    kind,
    items: [1, 10].map((count) => ({
      id: kind === "group" ? count : count + 100,
      name: fillIn(count === 1 ? text.shopLessonsOne : text.shopLessonsMany, { count }),
      price,
      perLesson: fillIn(text.shopPerLesson, { price: "R$ 55,00" }),
    })),
  });
  const shop: ShopViewProps = {
    groups: [items("group", "R$ 550,00"), items("individual", "R$ 1.000,00")],
    buy: noop,
  };

  const purchase: PurchaseViewProps = {
    name: fillIn(text.shopLessonsMany, { count: 10 }),
    price: "R$ 550,00",
    methods: ["pix", "card", "paypal"],
    method: "pix",
    chooseMethod: noop,
    email: "",
    changeEmail: noop,
    error: "",
    busy: false,
    submit: noop,
    close: noop,
  };

  const pix: Payment = {
    public_id: "11111111-1111-4111-8111-111111111111",
    status: "pending",
    method: "pix",
    lesson_kind: "group",
    lessons: 10,
    label: "lessons",
    amount_cents: 55000,
    currency: "BRL",
    created_at: "2026-12-20T15:00:00Z",
    paid_at: null,
    checkout: { kind: "pix", copy_paste: "00020126-PIX-EXAMPLE-CODE", expires_at: "2027-01-01T12:00:00Z" },
  };
  const status: PaymentStatusViewProps = {
    payment: pix,
    priceWas: undefined,
    missing: false,
    offline: false,
    codeOver: false,
    copied: "no",
    copy: noop,
    retry: undefined,
  };

  const password: PasswordViewProps = {
    current: "",
    next: "",
    confirmation: "",
    change: noop,
    error: "",
    isSaved: false,
    isBusy: false,
    submit: noop,
  };
  const settings: SettingsViewProps = {
    profile: {
      status: "ready",
      data: { name: longName, nick: "Steve", username: "maks", avatar: "panda" },
    },
    changeAvatar: noop,
    locales: [
      { id: "ru", name: "Русский" },
      { id: "pt-br", name: "Português" },
    ],
    locale,
    chooseLocale: noop,
    password,
  };

  const picker: AvatarPickerViewProps = {
    choices: ["student", "freckles", "headphones", "ribbons", "fox", "panda", "axolotl", "robot", "dragon"],
    choice: "fox",
    choose: noop,
    canSave: true,
    isBusy: false,
    hasFailed: false,
    save: noop,
    close: noop,
  };

  return {
    frame: {
      student: frame,
      teacher: {
        ...frame,
        person: { status: "ready", data: { name: "Annie", role: "teacher", avatar: "robot" } },
        sections: sections.filter((section) => section.id !== "payments"),
      },
      "long-name": {
        ...frame,
        person: { status: "ready", data: { name: longName, role: "student", avatar: "bee" } },
      },
      loading: { ...frame, person: loading },
      failed: { ...frame, person: failed },
    } satisfies Record<string, AccountFrameViewProps>,
    overview: {
      usual: overview,
      soon: { ...overview, next: { status: "ready", data: { ...next, state: "soon" } } },
      now: { ...overview, next: { status: "ready", data: { ...next, state: "now" } } },
      "few-lessons": { ...overview, balance: balance({ group: 1 }) },
      "zero-lessons": { ...overview, balance: balance({ group: 0 }) },
      debt: { ...overview, balance: balance({ group: -2 }) },
      "both-kinds": { ...overview, balance: balance({ group: 5, individual: 2 }) },
      newcomer: {
        ...overview,
        next: { status: "ready", data: null },
        balance: null,
        course: { status: "ready", data: { ...step, done: 0, isStarted: false } },
        projects: { status: "ready", data: [] },
      },
      "courses-done": { ...overview, course: { status: "ready", data: null } },
      teacher: { ...overview, balance: null, panelHref: "/teacher" },
      "long-names": {
        ...overview,
        next: { status: "ready", data: { ...next, group: longGroup, teacher: longName } },
        projects: {
          status: "ready",
          data: [{ id: 1, name: longName, details: `Python · ${date}`, open: noop }],
        },
      },
      loading: { ...overview, next: loading, balance: null, course: loading, projects: loading },
      failed: { ...overview, next: failed, balance: balanceFailed, course: failed, projects: failed },
    } satisfies Record<string, OverviewViewProps>,
    lessons: remote({
      empty: { upcoming: [], past: [] },
      usual: {
        upcoming: [lesson(1, group, "2026-12-27", { status: "planned" })],
        past: [
          {
            ...lesson(2, group, "2026-12-20", {
              feedback: words("Построили дом и крышу.", "Fizemos a casa e o telhado."),
            }),
            charge: text.lessonCharged,
          },
          { ...lesson(3, group, "2026-12-13"), charge: text.lessonGivenBack },
          lesson(4, group, "2026-12-06", { status: "cancelled" }),
        ],
      },
      "long-names": {
        upcoming: [
          lesson(1, longGroup, "2026-12-27", {
            status: "planned",
            teacher: { name: longName, mc_nick: "Annie" },
          }),
        ],
        past: [],
      },
    } satisfies Record<string, LessonsViewProps>),
    progress: {
      usual: {
        courses: {
          status: "ready",
          data: [course("blocks", "McConstructor", 24), course("python", "Python", 36)],
        },
      },
      loading: { courses: loading },
      failed: { courses: failed },
    } satisfies Record<string, ProgressViewProps>,
    balance: {
      usual: balance({ group: 7 }),
      "few-lessons": balance({ group: 2 }),
      zero: balance({ group: 0 }),
      debt: balance({ individual: -1 }),
      "both-kinds": balance({ group: 5, individual: 1 }),
      failed: balanceFailed,
    } satisfies Record<string, BalanceViewProps>,
    history: {
      usual: history,
      "more-pages": { status: "ready", data: { rows, more: noop, isBusy: false, moreFailed: false } },
      "reading-more": { status: "ready", data: { rows, more: noop, isBusy: true, moreFailed: false } },
      "more-failed": { status: "ready", data: { rows, more: noop, isBusy: false, moreFailed: true } },
      empty: { status: "ready", data: { rows: [], more: null, isBusy: false, moreFailed: false } },
      loading,
      failed,
    } satisfies Record<string, HistoryViewProps>,
    payments: {
      usual: { balance: balance({ group: 7 }), shop, history },
      debt: { balance: balance({ group: -3 }), shop, history },
      "not-counted": { balance: null, shop, history: null },
    } satisfies Record<string, PaymentsState>,
    shop: {
      "both-kinds": shop,
      "one-kind": { groups: [items("group", "R$ 550,00")], buy: noop },
    } satisfies Record<string, ShopViewProps>,
    myPayments: {
      usual: {
        status: "ready",
        rows: [
          {
            id: "1",
            name: fillIn(text.shopLessonsMany, { count: 10 }),
            details: `R$ 550,00 · Pix · ${date}`,
            status: text.payWaiting,
            resume: noop,
          },
          {
            id: "2",
            name: fillIn(text.shopLessonsOne, { count: 1 }),
            details: `R$ 60,00 · PayPal · ${date}`,
            status: words("Оплачено", "Pago"),
            resume: undefined,
          },
        ],
      },
      empty: { status: "ready", rows: [] },
      failed: { status: "failed", retry: done },
    } satisfies Record<string, MyPaymentsViewProps>,
    purchase: {
      pix: purchase,
      paypal: { ...purchase, method: "paypal" },
      error: { ...purchase, email: "mae@", error: text.payEmailInvalid },
      sending: { ...purchase, email: "mae@example.com", busy: true },
    } satisfies Record<string, PurchaseViewProps>,
    paymentStatus: {
      "waiting-pix": status,
      "waiting-page": {
        ...status,
        payment: { ...pix, method: "card", checkout: { kind: "redirect", url: "https://example.com/pay" } },
      },
      "code-over": { ...status, codeOver: true },
      "price-changed": { ...status, priceWas: "R$ 500,00" },
      offline: { ...status, offline: true },
      paid: { ...status, payment: { ...pix, status: "paid", checkout: null } },
      expired: { ...status, payment: { ...pix, status: "expired", checkout: null }, retry: noop },
      failed: { ...status, payment: { ...pix, status: "failed", checkout: null }, retry: noop },
      cancelled: { ...status, payment: { ...pix, status: "cancelled", checkout: null }, retry: noop },
      refunded: { ...status, payment: { ...pix, status: "refunded", checkout: null } },
      "charged-back": { ...status, payment: { ...pix, status: "charged_back", checkout: null } },
      "code-copied": { ...status, copied: "yes" },
      "code-not-copied": { ...status, copied: "failed" },
      loading: { ...status, payment: undefined },
      missing: { ...status, payment: undefined, missing: true },
    } satisfies Record<string, PaymentStatusViewProps>,
    settings: {
      usual: settings,
      "password-error": { ...settings, password: { ...password, error: text.passwordsDiffer } },
      "password-saved": { ...settings, password: { ...password, isSaved: true } },
      "password-sending": { ...settings, password: { ...password, isBusy: true } },
      loading: { ...settings, profile: loading },
      failed: { ...settings, profile: failed },
    } satisfies Record<string, SettingsViewProps>,
    avatarPicker: {
      choosing: picker,
      saving: { ...picker, isBusy: true },
      failed: { ...picker, hasFailed: true },
    } satisfies Record<string, AvatarPickerViewProps>,
  };
}
