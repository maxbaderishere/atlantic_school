// Sign-in on the school pages (/ide, /blocks, later the rest of the school site).
//
// /api/auth/login answers with a short-lived access token and sets the refresh token as an
// HttpOnly cookie, which page scripts cannot read. A page keeps no token of its own: on load it
// calls /api/auth/refresh, which turns the cookie into a fresh access token. So a page reload
// keeps the user signed in, and the cookie stays out of reach of scripts.

const LOGIN_PAGE = "/login";
/** After signing in without a `next` page: the choice between McConstructor and the Python IDE. */
const DEFAULT_PAGE = "/";
/** Another tab may have just replaced the refresh cookie: one retry picks up the new one. */
const REFRESH_RETRY_DELAY_MS = 300;

/**
 * @typedef {object} Session
 * @property {string} accessToken For "Authorization: Bearer".
 * @property {{ id: string, username: string, mc_nick: string }} user
 */

/**
 * Gets a fresh access token with the refresh cookie.
 * @returns {Promise<Session | null>} Null when the browser is not signed in.
 */
export async function refreshSession() {
  for (let attempt = 0; attempt < 2; attempt++) {
    const response = await fetch("/api/auth/refresh", { method: "POST", credentials: "same-origin" });
    if (response.ok) {
      const body = await response.json();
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
 * @returns {Promise<Session>}
 */
export async function requireSession() {
  const session = await refreshSession();
  if (session) {
    return session;
  }
  location.replace(`${LOGIN_PAGE}?next=${encodeURIComponent(location.pathname)}`);
  return new Promise(() => {});
}

/**
 * fetch for the API with the session's access token. The token lives 15 minutes: on 401 it is
 * renewed with the refresh cookie (the session gets the new one) and the request is sent again.
 * @param {Session} session
 * @returns {(url: string, init?: RequestInit) => Promise<Response>}
 */
export function authorizedFetch(session) {
  const send = (url, init) => fetch(url, {
    ...init,
    credentials: "same-origin",
    headers: { ...init.headers, Authorization: `Bearer ${session.accessToken}` },
  });
  return async (url, init = {}) => {
    const response = await send(url, init);
    if (response.status !== 401) {
      return response;
    }
    const renewed = await refreshSession();
    if (!renewed) {
      return response; // signed out meanwhile: the caller sees the 401
    }
    session.accessToken = renewed.accessToken;
    return send(url, init);
  };
}

/**
 * Signs in with login and password; on success the refresh cookie is set.
 * @param {string} username
 * @param {string} password
 * @returns {Promise<{ ok: true } | { ok: false, error: string }>}
 */
export async function signIn(username, password) {
  const response = await fetch("/api/auth/login", {
    method: "POST",
    credentials: "same-origin",
    body: new URLSearchParams({ username, password }),
  });
  if (response.ok) {
    return { ok: true };
  }
  if (response.status === 401) {
    return { ok: false, error: "Неверный логин или пароль." };
  }
  if (response.status === 429) {
    const minutes = Math.ceil(Number(response.headers.get("Retry-After") || 60) / 60);
    return { ok: false, error: `Слишком много попыток. Попробуй через ${minutes} мин.` };
  }
  return { ok: false, error: `Не получилось войти (HTTP ${response.status}).` };
}

/** Messages for a refused field of the registration form. */
const REGISTER_FIELD_ERRORS = {
  username: "Логин: 3–32 символа из латинских букв, цифр, _ . -",
  password: "Пароль: от 6 до 128 символов.",
  mc_nick: "Ник: 3–16 латинских букв, цифр или _, как в Minecraft.",
};

const REGISTER_CONFLICTS = {
  username_taken: "Такой логин уже занят.",
  nick_taken: "Этот ник уже привязан к другому аккаунту.",
};

/**
 * Whether registration needs an invite code; when the server cannot tell, the form asks for one.
 * @returns {Promise<boolean>}
 */
export async function inviteRequired() {
  try {
    const response = await fetch("/api/auth/registration", { credentials: "same-origin" });
    if (!response.ok) {
      return true;
    }
    const body = await response.json();
    return body.invite_required !== false;
  } catch {
    return true;
  }
}

/**
 * Creates an account and signs in with it; on success the refresh cookie is set.
 * @param {{ username: string, password: string, mc_nick: string, invite_code?: string }} account
 * @returns {Promise<{ ok: true } | { ok: false, error: string, field?: string }>}
 */
export async function register(account) {
  const response = await fetch("/api/auth/register", {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(account),
  });
  if (response.ok) {
    return { ok: true };
  }
  const body = await response.json().catch(() => null);
  if (response.status === 400 && body?.data?.code === "invalid_invite") {
    return { ok: false, field: "invite_code", error: "Код приглашения не подошёл или уже использован." };
  }
  if (response.status === 409) {
    const code = body?.data?.code;
    const field = code === "nick_taken" ? "mc_nick" : "username";
    return { ok: false, field, error: REGISTER_CONFLICTS[code] ?? "Логин или ник уже заняты." };
  }
  if (response.status === 422) {
    const field = body?.data?.errors?.[0]?.loc?.[1];
    return { ok: false, field, error: REGISTER_FIELD_ERRORS[field] ?? "Проверь поля формы." };
  }
  return { ok: false, error: `Не получилось зарегистрироваться (HTTP ${response.status}).` };
}

/** Signs out this browser and opens the login page. */
export async function signOut() {
  await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
  location.replace(LOGIN_PAGE);
}

/**
 * Where to go after signing in: the page that sent the user to the login, if it is ours.
 * @returns {string}
 */
export function nextPage() {
  const next = new URLSearchParams(location.search).get("next");
  // Only paths of this site: "//evil.example" and "/\evil.example" would leave it
  return next && /^\/(?![/\\])/.test(next) ? next : DEFAULT_PAGE;
}
