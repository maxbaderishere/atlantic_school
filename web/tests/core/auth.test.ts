import { afterEach, describe, expect, it, vi } from "vitest";

import { authorizedFetch, inviteRequired, nextPage, register, signIn } from "../../src/core/auth.ts";
import { uiText } from "../../src/core/shared/ui-text.ts";

function stubFetch(response: () => Response): void {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => response()),
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

it("renews an expired access token once for concurrent requests from the same client", async () => {
  const session = {
    accessToken: "expired",
    user: { id: "1", username: "maks", mc_nick: "Steve", role: "student" as const },
  };
  const renew = vi.fn(() => Response.json({ access_token: "fresh", user: session.user }));
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init: RequestInit) => {
      if (url === "/api/auth/refresh") {
        return renew();
      }
      const authorized = new Headers(init.headers).get("Authorization") === "Bearer fresh";
      return new Response(null, { status: authorized ? 200 : 401 });
    }),
  );

  const fetch = authorizedFetch(session);
  const results = await Promise.all([fetch("/api/auth/me"), fetch("/api/my/lessons")]);

  expect(results.map((response) => response.status)).toEqual([200, 200]);
  expect(renew).toHaveBeenCalledTimes(1);
});

// E4
it.fails("does not go on as another user who signed in in another tab", async () => {
  const session = {
    accessToken: "expired",
    user: { id: "1", username: "maks", mc_nick: "Steve", role: "student" as const },
  };
  const sent: (string | null)[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init: RequestInit) => {
      if (url === "/api/auth/refresh") {
        const user = { id: "2", username: "anna", mc_nick: "Alex", role: "student" };
        return Response.json({ access_token: "other", user });
      }
      const authorization = new Headers(init.headers).get("Authorization");
      sent.push(authorization);
      return new Response(null, { status: authorization === "Bearer other" ? 200 : 401 });
    }),
  );

  const response = await authorizedFetch(session)("/api/my/progress", { method: "POST" });

  expect(response.status).toBe(401);
  expect(sent).toEqual(["Bearer expired"]);
  expect(session.accessToken).toBe("expired");
});

describe("auth messages", () => {
  it("a wrong password is told in the student's language", async () => {
    stubFetch(() => new Response(null, { status: 401 }));
    expect(await signIn("maks", "secret", uiText("pt-br"))).toEqual({
      ok: false,
      error: "Usuário ou senha incorretos.",
    });
    expect(await signIn("maks", "secret", uiText("ru"))).toEqual({
      ok: false,
      error: "Неверный логин или пароль.",
    });
  });

  it("too many attempts says in how many minutes", async () => {
    stubFetch(() => new Response(null, { status: 429, headers: { "Retry-After": "120" } }));
    expect(await signIn("maks", "secret", uiText("ru"))).toEqual({
      ok: false,
      error: "Слишком много попыток. Попробуй через 2 мин.",
    });
  });

  it("a used invite code points at its field", async () => {
    stubFetch(
      () =>
        new Response(JSON.stringify({ data: { code: "invalid_invite" } }), {
          status: 400,
          headers: { "Content-Type": "application/json" },
        }),
    );
    const account = { username: "maks", password: "secret1", mc_nick: "Steve", invite_code: "x" };
    expect(await register(account, uiText("pt-br"))).toEqual({
      ok: false,
      field: "invite_code",
      error: "O código de convite não serve ou já foi usado.",
    });
  });

  it("inviteRequired reads the server's answer", async () => {
    stubFetch(() => Response.json({ invite_required: false }));
    expect(await inviteRequired()).toBe(false);
    stubFetch(() => Response.json({ invite_required: true }));
    expect(await inviteRequired()).toBe(true);
  });

  it("inviteRequired keeps the field when the server cannot tell", async () => {
    stubFetch(() => new Response(null, { status: 502 }));
    expect(await inviteRequired()).toBe(true);
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("network");
      }),
    );
    expect(await inviteRequired()).toBe(true);
  });

  it("nextPage keeps only paths of this site", () => {
    expect(nextPage("?next=%2Fide")).toBe("/ide");
    expect(nextPage("?next=%2F%2Fevil.example")).toBe("/");
    expect(nextPage("")).toBe("/");
  });
});
