import { createApiClient } from "../api/client.ts";
import type { FetchWithAuth } from "../api/client.ts";
import type { components } from "../api/schema.ts";
import { authorizedFetch, retryAfterMinutes } from "./auth.ts";
import type { Session } from "./auth.ts";
import { PanelApiError } from "./shared/panel-api.ts";
import { rangeQuery } from "./shared/schedule-dates.ts";
import { fillIn } from "./shared/ui-text.ts";
import type { UiText } from "./shared/ui-text.ts";

export type AvatarId = components["schemas"]["AvatarChoice"]["avatar"];
export type MyLesson = components["schemas"]["MyLesson"];
export type LedgerEntry = components["schemas"]["LedgerEntry"];
export type Balance = components["schemas"]["Balance"];
export type LessonKind = components["schemas"]["BalanceAdjustment"]["lesson_kind"];
export type Shop = components["schemas"]["Shop"];
export type ShopPackage = components["schemas"]["Package"];
export type Payment = components["schemas"]["Payment"];
export type PaymentMethod = Payment["method"];
export type PaymentRequestBody = components["schemas"]["PaymentCreate"];
export type AdminPackage = components["schemas"]["AdminPackage"];
export type AdminPayment = components["schemas"]["AdminPayment"];
export type PackageUpdate = components["schemas"]["PackageUpdate"];

/** How many payments the admin's list asks for at once. */
export const PAYMENTS_PAGE = 50;

/** A started payment, or why it was not: `data.code` of the refusal, null when it has none. */
export type StartedPayment = { payment: Payment } | { code: string | null };

/** PayPal knows who signs in; Mercado Pago asks the school for the payer's address. */
export function needsEmail(method: PaymentMethod): boolean {
  return method !== "paypal";
}

/** A new `Idempotency-Key`; not randomUUID, which a site without HTTPS does not have. */
export function newPaymentKey(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

/** The same fetch with an `Idempotency-Key` on every request: for a record that may be sent again. */
export function withIdempotencyKey(fetchWithAuth: FetchWithAuth, key: string): FetchWithAuth {
  return (url, init) =>
    fetchWithAuth(url, {
      ...init,
      headers: { ...(init?.headers as Record<string, string> | undefined), "Idempotency-Key": key },
    });
}

/** Lessons that are not over, as they came; lessons that are over, the newest first. */
export function splitLessons(lessons: MyLesson[], now: Date): { upcoming: MyLesson[]; past: MyLesson[] } {
  const over = (lesson: MyLesson): boolean => new Date(lesson.ends_at) <= now;
  return {
    upcoming: lessons.filter((lesson) => !over(lesson)),
    past: lessons.filter(over).sort((a, b) => Date.parse(b.starts_at) - Date.parse(a.starts_at)),
  };
}

function read<T>({ data, response }: { data?: T; response: Response }): T {
  if (!response.ok || data === undefined) {
    throw new Error(`HTTP ${response.status}`);
  }
  return data;
}

/**
 * The data of a successful answer.
 * @throws {PanelApiError} No answer came ("network"), or it is a refusal: the panel's texts explain both.
 */
async function unwrap<T>(request: Promise<{ data?: T; error?: unknown; response: Response }>): Promise<T> {
  let answer: Awaited<typeof request>;
  try {
    answer = await request;
  } catch (err) {
    throw new PanelApiError(0, "network", String(err));
  }
  const { data, error, response } = answer;
  if (!response.ok || data === undefined) {
    const refusal = error as { data?: { code?: string } | null } | null | undefined;
    throw new PanelApiError(response.status, refusal?.data?.code ?? null, `HTTP ${response.status}`);
  }
  return data;
}

/** What only the admin may ask about payments. */
export function createSalesApi(session: Session) {
  const client = createApiClient(authorizedFetch(session));
  return {
    packages: () => unwrap<AdminPackage[]>(client.GET("/api/payments/packages")),
    changePackage: (id: number, changes: PackageUpdate) =>
      unwrap<AdminPackage>(
        client.PATCH("/api/payments/packages/{package_id}", {
          params: { path: { package_id: id } },
          body: changes,
        }),
      ),
    /** Newest first; `before` is the `id` of the last payment already received. */
    payments: (before?: number) =>
      unwrap<AdminPayment[]>(
        client.GET("/api/payments", { params: { query: { before, limit: PAYMENTS_PAGE } } }),
      ),
    refund: (publicId: string) =>
      unwrap<AdminPayment>(
        client.POST("/api/payments/{public_id}/refund", { params: { path: { public_id: publicId } } }),
      ),
  };
}

export function createAccountApi(session: Session) {
  const client = createApiClient(authorizedFetch(session));
  return {
    profile: async () => read(await client.GET("/api/auth/me")),
    saveAvatar: async (avatar: AvatarId) =>
      read(await client.PUT("/api/auth/avatar", { body: { avatar } })).avatar,
    lessons: async (from: Date, to: Date) =>
      read(await client.GET("/api/my/lessons", { params: { query: rangeQuery(from, to) } })),
    balance: async () => read(await client.GET("/api/my/balance")),
    /** Newest first; `before` is the `id` of the last entry already received. */
    history: async (before?: number, limit?: number) =>
      read(await client.GET("/api/my/balance/history", { params: { query: { before, limit } } })),
    shop: async () => read(await client.GET("/api/my/packages")),
    payments: async () => read(await client.GET("/api/my/payments")),
    /** Null when the student has no such payment; rejects when it cannot be asked now. */
    payment: async (publicId: string): Promise<Payment | null> => {
      const answer = await client.GET("/api/payments/{public_id}", {
        params: { path: { public_id: publicId } },
      });
      // 422: the address holds something that is no payment id at all
      return answer.response.status === 404 || answer.response.status === 422 ? null : read(answer);
    },
    /** Rejects when no answer came: the payment may be there, so send the same key again. */
    startPayment: async (body: PaymentRequestBody, key: string): Promise<StartedPayment> => {
      const { data, error, response } = await client.POST("/api/payments", {
        params: { header: { "Idempotency-Key": key } },
        body,
      });
      if (response.ok && data) {
        return { payment: data };
      }
      const refusal = error as { data?: { code?: string } | null } | undefined;
      return { code: refusal?.data?.code ?? (response.status === 422 ? "invalid" : null) };
    },
    changePassword: async (current: string, password: string, text: UiText): Promise<string | null> => {
      const { data, error, response } = await client.POST("/api/auth/password", {
        body: { current_password: current, new_password: password },
      });
      if (response.ok && data) {
        session.accessToken = data.access_token;
        return null;
      }
      if (response.status === 400 && error?.data?.code === "wrong_password") {
        return text.accountWrongPassword;
      }
      if (response.status === 429) {
        return fillIn(text.tooManyAttempts, { minutes: retryAfterMinutes(response) });
      }
      if (response.status === 422) {
        return text.badPassword;
      }
      return text.accountPasswordFailed;
    },
  };
}
