// Sign-in on the school pages (/ide, /blocks, later the rest of the school site).
//
// /api/auth/login answers with a short-lived access token and sets the refresh token as an
// HttpOnly cookie, which page scripts cannot read. A page keeps no token of its own: on load it
// calls /api/auth/refresh, which turns the cookie into a fresh access token. So a page reload
// keeps the user signed in, and the cookie stays out of reach of scripts.

import type { components } from "../api/schema.ts";
import { DEFAULT_LOCALE } from "./shared/locale.ts";
import { fillIn, uiText, type UiText } from "./shared/ui-text.ts";

type Schemas = components["schemas"];

const LOGIN_PAGE = "/login";
/** After signing in without a `next` page: the choice between McConstructor and the Python IDE. */
const DEFAULT_PAGE = "/";
/** Another tab may have just replaced the refresh cookie: one retry picks up the new one. */
const REFRESH_RETRY_DELAY_MS = 300;
export const MIN_PASSWORD = 6;
export const MAX_PASSWORD = 128;

export function validPasswordLength(password: string): boolean {
  const length = Array.from(password).length;
  return length >= MIN_PASSWORD && length <= MAX_PASSWORD;
}

const USERNAME = /^[a-z0-9_.-]{3,32}$/;

/** Whether the login, already trimmed and in lower case, may be one. */
export function validUsername(username: string): boolean {
  return USERNAME.test(username);
}

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/** Whether the trimmed address has the shape of one. */
export function validEmail(email: string): boolean {
  return EMAIL.test(email);
}

export function retryAfterMinutes(response: Response): number {
  return Math.ceil(Number(response.headers.get("Retry-After") || 60) / 60);
}

export interface Session {
  /** For "Authorization: Bearer". */
  accessToken: string;
  user: Schemas["UserInfo"];
}

/**
 * Gets a fresh access token with the refresh cookie.
 * @returns Null when the browser is not signed in.
 */
export async function refreshSession(): Promise<Session | null> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const response = await fetch("/api/auth/refresh", { method: "POST", credentials: "same-origin" });
    if (response.ok) {
      const body = (await response.json()) as Schemas["TokenResponse"];
      return { accessToken: body.access_token, user: body.user };
    }
    if (response.status !== 401) {
      throw new Error(`Sign-in check failed: HTTP ${response.status}`);
    }
    if (attempt === 0) {
      await new Promise((resolve) => setTimeout(resolve, REFRESH_RETRY_DELAY_MS));
    }
  }
  return null;
}

/**
 * Returns the session, or sends the browser to the login page and never resolves.
 */
export async function requireSession(): Promise<Session> {
  const session = await refreshSession();
  if (session) {
    return session;
  }
  location.replace(`${LOGIN_PAGE}?next=${encodeURIComponent(location.pathname)}`);
  return new Promise<never>(() => {});
}

/**
 * fetch for the API with the session's access token. The token lives 15 minutes: on 401 it is
 * renewed with the refresh cookie (the session gets the new one) and the request is sent again.
 * A token of another user is not taken: the caller sees the 401, as after signing out.
 * @param session
 */
export function authorizedFetch(session: Session): (url: string, init?: RequestInit) => Promise<Response> {
  let renewing: Promise<boolean> | undefined;
  const send = (url: string, init: RequestInit) =>
    fetch(url, {
      ...init,
      credentials: "same-origin",
      headers: {
        ...(init.headers as Record<string, string> | undefined),
        Authorization: `Bearer ${session.accessToken}`,
      },
    });
  return async (url: string, init: RequestInit = {}) => {
    const sentWith = session.accessToken;
    const response = await send(url, init);
    if (response.status !== 401) {
      return response;
    }
    if (session.accessToken === sentWith) {
      renewing ??= refreshSession()
        .then((renewed) => {
          // Another user signed in in another tab: the cookie is theirs, not this page's
          if (renewed?.user.id !== session.user.id) {
            return false;
          }
          if (session.accessToken === sentWith) {
            session.accessToken = renewed.accessToken;
          }
          return true;
        })
        .finally(() => {
          renewing = undefined;
        });
      if (!(await renewing)) {
        return response; // no session of this user any more: the caller sees the 401
      }
    }
    return send(url, init);
  };
}

/**
 * Gets a run token: what the student's program sends with its commands instead of the access token.
 * @param send authorizedFetch of the session.
 */
export async function fetchRunToken(send: ReturnType<typeof authorizedFetch>): Promise<string> {
  const response = await send("/api/auth/run-token", { method: "POST" });
  if (!response.ok) {
    throw new Error(`No run token: HTTP ${response.status}`);
  }
  return ((await response.json()) as Schemas["RunTokenResponse"]).run_token;
}

/**
 * Signs in with login and password; on success the refresh cookie is set.
 * @param username
 * @param password
 * @param text Interface texts for the messages, in the default language if not given.
 */
export async function signIn(
  username: string,
  password: string,
  text: UiText = uiText(DEFAULT_LOCALE),
): Promise<{ ok: true } | { ok: false; error: string }> {
  const response = await fetch("/api/auth/login", {
    method: "POST",
    credentials: "same-origin",
    body: new URLSearchParams({ username, password }),
  });
  if (response.ok) {
    return { ok: true };
  }
  if (response.status === 401) {
    return { ok: false, error: text.wrongPassword };
  }
  if (response.status === 429) {
    return { ok: false, error: fillIn(text.tooManyAttempts, { minutes: retryAfterMinutes(response) }) };
  }
  return { ok: false, error: fillIn(text.signInFailed, { status: response.status }) };
}

/** Whether registration needs an invite code; when the server cannot tell, the form asks for one. */
export async function inviteRequired(): Promise<boolean> {
  try {
    const response = await fetch("/api/auth/registration", { credentials: "same-origin" });
    if (!response.ok) {
      return true;
    }
    const body = (await response.json()) as Schemas["RegistrationInfo"];
    return body.invite_required !== false;
  } catch {
    return true;
  }
}

/** Messages for a refused field of the registration form. */
const REGISTER_FIELD_ERRORS: Record<string, keyof UiText> = {
  username: "badUsername",
  password: "badPassword",
  mc_nick: "badNick",
};

const REGISTER_CONFLICTS: Record<string, keyof UiText> = {
  username_taken: "usernameTaken",
  nick_taken: "nickTaken",
};

/**
 * Creates an account and signs in with it; on success the refresh cookie is set.
 * @param account
 * @param text Interface texts for the messages, in the default language if not given.
 */
export async function register(
  account: Schemas["RegisterRequest"],
  text: UiText = uiText(DEFAULT_LOCALE),
): Promise<{ ok: true } | { ok: false; error: string; field?: string }> {
  const response = await fetch("/api/auth/register", {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(account),
  });
  if (response.ok) {
    return { ok: true };
  }
  const body = (await response.json().catch(() => null)) as Schemas["ErrorResult"] | null;
  if (response.status === 400 && body?.data?.code === "invalid_invite") {
    return { ok: false, field: "invite_code", error: text.inviteInvalid };
  }
  if (response.status === 409) {
    const code = body?.data?.code;
    const field = code === "nick_taken" ? "mc_nick" : "username";
    return { ok: false, field, error: text[REGISTER_CONFLICTS[code!] ?? "nameOrNickTaken"] };
  }
  if (response.status === 422) {
    const field = body?.data?.errors?.[0]?.loc?.[1] as string | undefined;
    return { ok: false, field, error: text[REGISTER_FIELD_ERRORS[field!] ?? "checkFields"] };
  }
  return { ok: false, error: fillIn(text.signUpFailed, { status: response.status }) };
}

/**
 * Signs out this browser and opens the login page.
 * @param loginPage Where to go afterwards.
 */
export async function signOut(loginPage: string = LOGIN_PAGE) {
  await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
  location.replace(loginPage);
}

/**
 * Where to go after signing in: the page that sent the user to the login, if it is ours.
 * @param search The query string to read `next` from, this page's by default.
 */
export function nextPage(search: string = location.search): string {
  const next = new URLSearchParams(search).get("next");
  // Only paths of this site: "//evil.example" and "/\evil.example" would leave it
  return next && /^\/(?![/\\])/.test(next) ? next : DEFAULT_PAGE;
}
