// The props of the account views: what a screen shows, already worded or sorted. A view asks the
// server for nothing; the requests and states live next to it, one level up.
import type { LessonKind, MyLesson, Payment, PaymentMethod } from "../../../core/account.ts";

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
  /** Lessons that are not over, the nearest first. */
  upcoming: MyLesson[];
  /** Lessons that are over, the newest first. */
  past: MyLesson[];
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
