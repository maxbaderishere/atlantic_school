// The session of the page: asked from the server once, shared by every page under RequireSession.
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Center } from "@astryxdesign/core/Center";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { JSX, ReactNode } from "react";
import { Navigate, Outlet, useLocation } from "react-router";

import type { AvatarId } from "../../core/account.ts";
import { refreshSession, signOut as signOutOfServer } from "../../core/auth.ts";
import type { Session } from "../../core/auth.ts";
import { fillIn } from "../../core/shared/ui-text.ts";
import { useText } from "../../shared/i18n.tsx";

export type SessionState =
  | { status: "loading" }
  | { status: "signedOut" }
  | { status: "signedIn"; session: Session }
  | { status: "failed"; error: unknown };

export interface SessionContextValue {
  state: SessionState;
  /** Apply a confirmed profile change only to the session that submitted it. */
  updateAvatar: (session: Session, avatar: AvatarId) => void;
  /** Asks the server again (after signing in, or "try again"). */
  reload: () => Promise<void>;
  /** Ends the session and opens the login page of this app, reloading the document. */
  signOut: () => Promise<void>;
}

export interface SessionProviderProps {
  children: ReactNode;
  /** refreshSession by default. */
  refresh?: () => Promise<Session | null>;
  /** signOut from core/auth.ts by default. */
  signOut?: (loginPage: string) => Promise<void>;
}

const SessionContext = createContext<SessionContextValue | null>(null);

function settle(promise: Promise<Session | null>): Promise<SessionState> {
  return promise.then(
    (session): SessionState => (session ? { status: "signedIn", session } : { status: "signedOut" }),
    (error: unknown): SessionState => ({ status: "failed", error }),
  );
}

export function SessionProvider({
  children,
  refresh = refreshSession,
  signOut: signOutProp = signOutOfServer,
}: SessionProviderProps): JSX.Element {
  const [state, setState] = useState<SessionState>({ status: "loading" });
  // One first request per provider, even when StrictMode runs the effect twice
  const first = useRef<Promise<Session | null> | null>(null);

  useEffect(() => {
    let active = true;
    first.current ??= refresh();
    void settle(first.current).then((next) => {
      if (active) {
        setState(next);
      }
    });
    return () => {
      active = false;
    };
  }, [refresh]);

  const reload = useCallback(async () => {
    setState({ status: "loading" });
    setState(await settle(refresh()));
  }, [refresh]);

  const signOut = useCallback(() => signOutProp(`${import.meta.env.BASE_URL}login`), [signOutProp]);

  const updateAvatar = useCallback((session: Session, avatar: AvatarId) => {
    setState((current) =>
      current.status === "signedIn" && current.session === session && current.session.user.avatar !== avatar
        ? { ...current, session: { ...session, user: { ...session.user, avatar } } }
        : current,
    );
  }, []);
  const value = useMemo(
    () => ({ state, reload, signOut, updateAvatar }),
    [state, reload, signOut, updateAvatar],
  );
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionContextValue {
  const value = useContext(SessionContext);
  if (!value) {
    throw new Error("useSession outside SessionProvider");
  }
  return value;
}

export function useSignedIn(): Session {
  const { state } = useSession();
  if (state.status !== "signedIn") {
    throw new Error("useSignedIn without a session");
  }
  return state.session;
}

export type Role = Session["user"]["role"];

/** Roles that may open the teacher panel. */
export const STAFF_ROLES: readonly Role[] = ["teacher", "admin"];

/** Roles that may open the admin-only screens of the panel. */
export const ADMIN_ROLES: readonly Role[] = ["admin"];

/** True when the session is signed in and its role is one of `roles`. */
export function hasRole(state: SessionState, roles: readonly Role[]): boolean {
  return state.status === "signedIn" && roles.includes(state.session.user.role);
}

/**
 * Lets only the given roles through; others go to the home page. Renders nothing until the session
 * is known, so a wrong role never sees the page. Nest it inside RequireSession (guests, loading and
 * failures are handled there). The server enforces rights; this only hides.
 */
export function RequireRole({ roles }: { roles: readonly Role[] }): JSX.Element | null {
  const { state } = useSession();
  if (state.status !== "signedIn") {
    return null;
  }
  return hasRole(state, roles) ? <Outlet /> : <Navigate to="/" replace />;
}

export function RequireSession(): JSX.Element | null {
  const { state, reload } = useSession();
  const text = useText();
  const location = useLocation();

  switch (state.status) {
    case "loading":
      return null;
    case "signedOut":
      return (
        <Navigate to={`/login?next=${encodeURIComponent(location.pathname + location.search)}`} replace />
      );
    case "signedIn":
      return <Outlet />;
    case "failed": {
      const message = state.error instanceof Error ? state.error.message : String(state.error);
      return (
        <Center>
          <Banner
            status="error"
            title={text.sessionFailed}
            description={fillIn(text.sessionFailedDetails, { error: message })}
            endContent={<Button label={text.tryAgain} onClick={() => void reload()} />}
          />
        </Center>
      );
    }
  }
}
