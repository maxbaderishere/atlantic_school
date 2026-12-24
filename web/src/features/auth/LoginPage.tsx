// Sign-in, and registration under #register: one form at a time.
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { HStack, VStack } from "@astryxdesign/core/Layout";
import { Link } from "@astryxdesign/core/Link";
import { Heading, Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useEffect, useRef, useState } from "react";
import type { FormEvent, JSX } from "react";
import { Navigate, useLocation } from "react-router";

import {
  inviteRequired as coreInviteRequired,
  nextPage,
  register as coreRegister,
  signIn as coreSignIn,
  validPasswordLength,
  validUsername,
} from "../../core/auth.ts";
import { SecretInput } from "../../components/SecretInput.tsx";
import type { UiText } from "../../core/shared/ui-text.ts";
import { AppLink } from "../../shared/app-link.tsx";
import { useText } from "../../shared/i18n.tsx";
import { useSession } from "./session.tsx";

const NICK = /^[A-Za-z0-9_]{3,16}$/;

interface FormError {
  message: string;
  /** The input the error belongs to; without it the error is shown in a banner. */
  field: string | null;
}

type SignInResult = { ok: true } | { ok: false; error: string };
type RegisterResult = { ok: true } | { ok: false; error: string; field?: string };

export interface LoginPageProps {
  /** signIn from core/auth.ts by default. */
  signIn?: (username: string, password: string, text: UiText) => Promise<SignInResult>;
  /** register from core/auth.ts by default. */
  register?: (
    account: { username: string; password: string; mc_nick: string; invite_code?: string },
    text: UiText,
  ) => Promise<RegisterResult>;
  /** inviteRequired from core/auth.ts by default. */
  inviteRequired?: () => Promise<boolean>;
}

export function LoginPage({
  signIn = coreSignIn,
  register = coreRegister,
  inviteRequired = coreInviteRequired,
}: LoginPageProps): JSX.Element {
  const text = useText();
  const location = useLocation();
  const { state, reload } = useSession();
  const registering = location.hash === "#register";

  const [loginUsername, setLoginUsername] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [regUsername, setRegUsername] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [password2, setPassword2] = useState("");
  const [nick, setNick] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [needsInvite, setNeedsInvite] = useState(true);
  const [errors, setErrors] = useState<{ login: FormError | null; register: FormError | null }>({
    login: null,
    register: null,
  });
  const [errorsText, setErrorsText] = useState(text);
  if (errorsText !== text) {
    setErrorsText(text);
    setErrors({ login: null, register: null });
  }
  const username = registering ? regUsername : loginUsername;
  const password = registering ? regPassword : loginPassword;
  const setUsername = registering ? setRegUsername : setLoginUsername;
  const setPassword = registering ? setRegPassword : setLoginPassword;
  const formKey = registering ? "register" : "login";
  const failure = errors[formKey];
  const setFailure = (value: FormError | null) => setErrors((all) => ({ ...all, [formKey]: value }));
  const [sending, setSending] = useState(false);
  // The form whose passwords are shown: the other one opens with its own masked
  const [shownForm, setShownForm] = useState<typeof formKey | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    let current = true;
    void inviteRequired().then((needed) => {
      if (current) {
        setNeedsInvite(needed);
      }
    });
    return () => {
      current = false;
    };
  }, [inviteRequired]);

  useEffect(() => {
    document.title = registering ? text.registerPageTitle : text.loginPageTitle;
    formRef.current?.querySelector("input")?.focus();
  }, [registering, text]);

  if (state.status === "signedIn") {
    return <Navigate to={nextPage(location.search)} replace />;
  }

  const edit = (set: (value: string) => void) => (value: string) => {
    set(value);
    if (failure?.field) {
      setFailure(null);
    }
  };
  const fieldStatus = (name: string) =>
    failure?.field === name ? ({ type: "error", message: failure.message } as const) : undefined;

  const check = (): string | null => {
    if (!registering) {
      return username.trim() && password ? null : text.loginEmpty;
    }
    if (!validUsername(username.trim().toLowerCase())) {
      return text.badUsername;
    }
    if (!NICK.test(nick.trim())) {
      return text.badNick;
    }
    if (!validPasswordLength(password)) {
      return text.badPassword;
    }
    if (password !== password2) {
      return text.passwordsDiffer;
    }
    return null;
  };

  const send = (): Promise<SignInResult | RegisterResult> => {
    if (!registering) {
      return signIn(username.trim(), password, text);
    }
    const code = needsInvite ? inviteCode.trim() : "";
    return register(
      {
        username: username.trim(),
        password,
        mc_nick: nick.trim(),
        ...(code ? { invite_code: code } : {}),
      },
      text,
    );
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const problem = check();
    if (problem) {
      setFailure({ message: problem, field: null });
      return;
    }
    setSending(true);
    setFailure(null);
    try {
      const result = await send();
      if (result.ok) {
        await reload();
        return;
      }
      const field = ("field" in result ? result.field : undefined) ?? "password";
      setFailure({ message: result.error, field });
      if (field === "invite_code") {
        setNeedsInvite(true);
      }
      (form.elements.namedItem(field) as HTMLInputElement | null)?.select();
    } catch {
      setFailure({ message: text.serverDown, field: null });
    } finally {
      setSending(false);
    }
  };

  const secret = {
    isReadOnly: sending,
    isShown: shownForm === formKey,
    flipShown: () => setShownForm(shownForm === formKey ? null : formKey),
  };
  const plain = {
    size: "lg",
    statusVariant: "detached",
    autoCapitalize: "none",
    hasAutoCorrect: false,
    hasSpellCheck: false,
    isReadOnly: sending,
  } as const;
  /** The rule of a field; the error takes its place. */
  const hint = (name: string, words: string) =>
    fieldStatus(name) ? null : (
      <Text type="supporting" color="secondary">
        {words}
      </Text>
    );

  return (
    <form
      key={formKey}
      ref={formRef}
      aria-label={registering ? text.registerTitle : text.loginForm}
      noValidate
      onSubmit={(event) => void handleSubmit(event)}
    >
      <VStack gap={5} hAlign="stretch">
        <VStack gap={1}>
          <Heading level={1} style={{ fontSize: "1.6rem", fontWeight: 680, letterSpacing: "-0.03em" }}>
            {registering ? text.registerTitle : text.loginTitle}
          </Heading>
          {registering ? null : <Text color="secondary">{text.loginSubtitle}</Text>}
        </VStack>

        <VStack gap={4}>
          {registering && needsInvite ? (
            <VStack gap={1}>
              <TextInput
                {...plain}
                htmlName="invite_code"
                autoComplete="off"
                label={text.inviteCode}
                value={inviteCode}
                onChange={edit(setInviteCode)}
                status={fieldStatus("invite_code")}
              />
              {hint("invite_code", text.inviteCodeHint)}
            </VStack>
          ) : null}
          <VStack gap={1}>
            <TextInput
              {...plain}
              htmlName="username"
              autoComplete="username"
              label={text.username}
              hasAutoFocus={!registering}
              value={username}
              onChange={edit(setUsername)}
              status={fieldStatus("username")}
            />
            {registering ? hint("username", text.usernameHint) : null}
          </VStack>
          {registering ? (
            <VStack gap={1}>
              <TextInput
                {...plain}
                htmlName="mc_nick"
                autoComplete="nickname"
                label={text.mcNick}
                value={nick}
                onChange={edit(setNick)}
                status={fieldStatus("mc_nick")}
              />
              {hint("mc_nick", text.mcNickHint)}
            </VStack>
          ) : null}
          <VStack gap={1}>
            <SecretInput
              {...secret}
              htmlName="password"
              autoComplete={registering ? "new-password" : "current-password"}
              label={text.password}
              value={password}
              onChange={edit(setPassword)}
              status={fieldStatus("password")}
            />
            {registering ? hint("password", text.passwordHint) : null}
          </VStack>
          {registering ? (
            <SecretInput
              {...secret}
              htmlName="password2"
              autoComplete="new-password"
              label={text.password2}
              value={password2}
              onChange={edit(setPassword2)}
              status={fieldStatus("password2")}
            />
          ) : null}
        </VStack>

        {failure && !failure.field ? <Banner role="alert" status="error" title={failure.message} /> : null}

        <Button
          type="submit"
          variant="primary"
          size="lg"
          label={registering ? text.signUp : text.signIn}
          width="100%"
          isLoading={sending}
        />

        <HStack hAlign="center">
          <Text type="body" color="secondary">
            {registering ? text.haveAccount : text.noAccount}{" "}
            <Link as={AppLink} href={`${location.search}${registering ? "#login" : "#register"}`} type="body">
              {registering ? text.toLogin : text.toRegister}
            </Link>
          </Text>
        </HStack>
      </VStack>
    </form>
  );
}
