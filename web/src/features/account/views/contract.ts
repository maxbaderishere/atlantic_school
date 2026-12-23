// The props of the account views: what a screen shows, already worded or sorted. A view asks the
// server for nothing; the requests and states live next to it, one level up.
import type { ReactNode } from "react";

import type { AvatarId, LessonKind, MyLesson, Payment, PaymentMethod } from "../../../core/account.ts";
import type { Locale } from "../../../core/shared/locale.ts";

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
