// Named states of every view of the account, for /design: how each screen looks without a server.
// The words a real page would compose are composed here too, so both languages can be looked at.
import { avatars } from "../../../components/avatars.ts";
import type { AvatarId, Balance, MyLesson, Payment } from "../../../core/account.ts";
import type { Locale } from "../../../core/shared/locale.ts";
import { fillIn, uiText } from "../../../core/shared/ui-text.ts";
import { balanceLines } from "../balance-text.ts";
import type {
  AboutFormViewProps,
  AccessFormViewProps,
  AccountFrameViewProps,
  BalanceViewProps,
  Course,
  HistoryRow,
  HistoryViewProps,
  LessonsViewProps,
  Loadable,
  MyPaymentsViewProps,
  PaymentStatusViewProps,
  ProfileViewProps,
  ProgressViewProps,
  PurchaseViewProps,
  ShopViewProps,
} from "./contract.ts";

/** Shown by the page; a search of the build for it proves these data are not shipped. */
export const FIXTURES_MARK = "account-fixtures";

const avatarIds = Object.keys(avatars) as AvatarId[];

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

  const frame: AccountFrameViewProps = {
    title: text.accountProfile,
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

  const profile: ProfileViewProps = {
    card: {
      name: words("Макс Петров", "Miguel Souza"),
      role: "student",
      nick: "BuilderMax",
      choices: avatarIds,
      avatar: "fox",
      chooseAvatar: noop,
      hasFailed: false,
    },
    about: {
      facts: [
        { label: text.aboutName, value: words("Макс Петров", "Miguel Souza"), empty: text.notGivenName },
        {
          label: text.aboutBirth,
          value: words("14 марта 2015, 11 лет", "14 de março de 2015, 11 anos"),
          empty: text.notGivenBirth,
        },
        { label: text.aboutGender, value: text.genderBoy, empty: text.notGivenGender },
      ],
      isFilled: true,
      isSaved: false,
      open: noop,
      form: null,
    },
    access: {
      values: { email: "maks@example.com", username: "maks.petrov" },
      saved: null,
      open: noop,
      openId: null,
      form: null,
    },
  };
  const aboutForm: AboutFormViewProps = {
    values: { name: words("Макс Петров", "Miguel Souza"), birthDate: "2015-03-14", gender: "boy" },
    change: noop,
    isStudent: true,
    today: "2026-12-24",
    error: "",
    isBusy: false,
    submit: noop,
    cancel: noop,
  };
  const accessForm: AccessFormViewProps = {
    id: "password",
    isFirst: false,
    next: "",
    current: "",
    changeNext: noop,
    changeCurrent: noop,
    rule: "open",
    nextError: "",
    currentError: "",
    error: "",
    areShown: false,
    flipShown: noop,
    isBusy: false,
    submit: noop,
    cancel: noop,
  };

  return {
    frame: { usual: frame } satisfies Record<string, AccountFrameViewProps>,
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
    profile: remote({
      student: profile,
      newcomer: {
        card: { ...profile.card, name: "BuilderMax", avatar: "student" as const },
        about: {
          ...profile.about,
          facts: profile.about.facts.map((fact) => ({ ...fact, value: null })),
          isFilled: false,
        },
        access: { ...profile.access, values: { email: null, username: "maks" } },
      },
      teacher: {
        ...profile,
        card: { ...profile.card, name: "Annie", role: "teacher" as const, avatar: "robot" as const },
        about: { ...profile.about, facts: profile.about.facts.slice(0, 1) },
      },
      "long-names": { ...profile, card: { ...profile.card, name: longName, avatar: "bee" as const } },
      saved: {
        card: { ...profile.card, hasFailed: true },
        about: { ...profile.about, isSaved: true },
        access: { ...profile.access, saved: "username" as const },
      },
    }),
    aboutForm: {
      student: aboutForm,
      newcomer: { ...aboutForm, values: { name: "", birthDate: "", gender: "none" } },
      teacher: { ...aboutForm, isStudent: false },
      sending: { ...aboutForm, isBusy: true },
      failed: { ...aboutForm, error: text.profileSaveFailed },
    } satisfies Record<string, AboutFormViewProps>,
    accessForm: {
      password: accessForm,
      "password-kept": { ...accessForm, next: "lisenok-7", rule: "kept", areShown: true },
      "password-wrong": {
        ...accessForm,
        next: "lisenok-7",
        current: "maks2015",
        rule: "kept",
        currentError: text.accountWrongPassword,
      },
      "login-broken": { ...accessForm, id: "username", next: "ma", rule: "broken" },
      "login-taken": {
        ...accessForm,
        id: "username",
        next: "anna",
        rule: "kept",
        nextError: text.usernameTaken,
      },
      "email-first": { ...accessForm, id: "email", isFirst: true },
      sending: { ...accessForm, id: "email", next: "maks@example.com", current: "maks2015", isBusy: true },
      failed: { ...accessForm, error: text.serverDown },
    } satisfies Record<string, AccessFormViewProps>,
  };
}
