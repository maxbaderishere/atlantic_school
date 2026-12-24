// The props of the account views: what a screen shows, already worded or sorted. A view asks the
// server for nothing; the requests and states live next to it, one level up.
import type { ReactNode } from "react";

import type { AvatarId, LessonKind, MyLesson, Payment, PaymentMethod, Role } from "../../../core/account.ts";

/** One balance in words. */
export interface BalanceLine {
  kind: LessonKind;
  text: string;
  /** Few lessons are left (not said about a debt: the line names it). */
  few: boolean;
}

export interface BalanceLinesViewProps {
  lines: BalanceLine[];
}

export type BalanceViewProps =
  { status: "failed"; retry: () => Promise<void> } | { status: "ready"; lines: BalanceLine[] };

export interface LessonsViewProps {
  /** Lessons that are not over, the nearest first; one finished early has its `charge` already. */
  upcoming: PastLesson[];
  /** Lessons that are over, the newest first. */
  past: PastLesson[];
}

/** A package on sale, in words. */
export interface ShopItem {
  id: number;
  name: string;
  price: string;
  perLesson: string;
}

export interface ShopViewProps {
  /** The kinds that have packages on sale. */
  groups: { kind: LessonKind; items: ShopItem[] }[];
  buy: (packageId: number) => void;
}

export interface PurchaseViewProps {
  /** What is bought, and its price. */
  name: string;
  price: string;
  methods: PaymentMethod[];
  method: PaymentMethod;
  chooseMethod: (method: PaymentMethod) => void;
  /** The payer's address, asked for Pix only. */
  email: string;
  changeEmail: (email: string) => void;
  /** Why the last try failed; empty when there is nothing to say. */
  error: string;
  busy: boolean;
  submit: () => void;
  close: () => void;
}

export interface PaymentStatusViewProps {
  /** Undefined until the server has told. */
  payment: Payment | undefined;
  /** The price that was on the screen when the server asked another one; undefined otherwise. */
  priceWas: string | undefined;
  /** There is no such payment. */
  missing: boolean;
  /** The last request did not get through; the page keeps asking. */
  offline: boolean;
  /** The Pix code is past its time, so it is not shown. */
  codeOver: boolean;
  copied: "no" | "yes" | "failed";
  copy: (code: string) => void;
  /** Starts a new attempt for the same package; undefined when there is none to offer. */
  retry: (() => void) | undefined;
}

/** A payment of the student, in words. */
export interface PaymentRow {
  id: string;
  name: string;
  details: string;
  status: string;
  /** Goes on with an unpaid payment; undefined when there is nothing to go on with. */
  resume: (() => void) | undefined;
}

export type MyPaymentsViewProps =
  { status: "failed"; retry: () => Promise<void> } | { status: "ready"; rows: PaymentRow[] };

/** Data of a screen: on its way, not loaded, or here. */
export type Loadable<T> =
  { status: "loading" } | { status: "failed"; retry: () => void } | { status: "ready"; data: T };

export interface AccountFrameViewProps {
  title: string;
  children: ReactNode;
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

export interface ProfileCardViewProps {
  /** The name, or the nick while there is none. */
  name: string;
  role: Role;
  nick: string;
  choices: AvatarId[];
  avatar: AvatarId;
  chooseAvatar: (avatar: AvatarId) => void;
  /** The last choice was not saved. */
  hasFailed: boolean;
}

export interface AboutViewProps {
  /** `empty` is said when there is no `value`. */
  facts: { label: string; value: string | null; empty: string }[];
  /** The family has told something. */
  isFilled: boolean;
  /** The form was saved a moment ago. */
  isSaved: boolean;
  open: () => void;
  /** The open form; null when closed. */
  form: ReactNode | null;
}

export interface AboutValues {
  name: string;
  /** YYYY-MM-DD, empty when not told. */
  birthDate: string;
  gender: "boy" | "girl" | "none";
}

export interface AboutFormViewProps {
  values: AboutValues;
  change: (changes: Partial<AboutValues>) => void;
  /** Only a student is asked for the date of birth and the gender. */
  isStudent: boolean;
  /** YYYY-MM-DD, the last date of birth there can be. */
  today: string;
  /** Why it was not saved; empty when there is nothing to say. */
  error: string;
  isBusy: boolean;
  submit: () => void;
  cancel: () => void;
}

/** What a person signs in with. */
export type AccessId = "email" | "username" | "password";

export interface AccessViewProps {
  values: { email: string | null; username: string };
  /** What was changed a moment ago. */
  saved: AccessId | null;
  open: (id: AccessId) => void;
  openId: AccessId | null;
  /** The form of `openId`. */
  form: ReactNode | null;
}

export interface AccessFormViewProps {
  id: AccessId;
  /** There is no email yet: the form adds one. */
  isFirst: boolean;
  next: string;
  current: string;
  changeNext: (next: string) => void;
  changeCurrent: (current: string) => void;
  /** The rule of the new value: "broken" once a wrong one was sent, "open" before. */
  rule: "open" | "kept" | "broken";
  /** Why the server refused the new value, the current password, or all of it; empty otherwise. */
  nextError: string;
  currentError: string;
  error: string;
  /** Both passwords are readable. */
  areShown: boolean;
  flipShown: () => void;
  isBusy: boolean;
  submit: () => void;
  cancel: () => void;
}

export interface ProfileViewProps {
  card: ProfileCardViewProps;
  about: AboutViewProps;
  access: AccessViewProps;
}
