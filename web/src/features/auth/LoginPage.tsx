// Login & registration page: branded studio entry card with clear field icons, inline validation,
// and seamless switching between #login and #register while preserving `next`.
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Center } from "@astryxdesign/core/Center";
import { Divider } from "@astryxdesign/core/Divider";
import { Icon } from "@astryxdesign/core/Icon";
import { HStack, VStack } from "@astryxdesign/core/Layout";
import { Link } from "@astryxdesign/core/Link";
import { Heading, Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { Token } from "@astryxdesign/core/Token";
import { CubeIcon, KeyIcon, LockClosedIcon, UserIcon } from "@heroicons/react/24/outline";
import { useEffect, useRef, useState } from "react";
import type { FormEvent, JSX } from "react";
import { Navigate, useLocation } from "react-router";

import {
  inviteRequired as coreInviteRequired,
  nextPage,
  register as coreRegister,
  signIn as coreSignIn,
} from "../../core/auth.ts";
import type { UiText } from "../../core/shared/ui-text.ts";
import { AppLink } from "../../shared/app-link.tsx";
import { useText } from "../../shared/i18n.tsx";
import { useSession } from "./session.tsx";

const USERNAME = /^[a-z0-9_.-]{3,32}$/;
const NICK = /^[A-Za-z0-9_]{3,16}$/;
const MIN_PASSWORD = 6;
const MAX_PASSWORD = 128;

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
    const first = formRef.current?.elements[0];
    if (first instanceof HTMLElement) {
      first.focus();
    }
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
    if (!USERNAME.test(username.trim().toLowerCase())) {
      return text.badUsername;
    }
    if (!NICK.test(nick.trim())) {
      return text.badNick;
    }
    if (password.length < MIN_PASSWORD || password.length > MAX_PASSWORD) {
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

  const title = registering ? text.registerTitle : text.loginTitle;

  return (
    <Center
      role="main"
      axis="both"
      padding={6}
      style={{ minHeight: "100%", backgroundColor: "var(--color-background-body)" }}
    >
      <VStack gap={5} hAlign="center" width="100%" maxWidth={440}>
        <VStack gap={2} hAlign="center">
          <Token label="Atlantic School" color="green" size="md" icon={<Icon icon={CubeIcon} size="xsm" />} />
          <Text type="supporting" color="secondary" justify="center" textWrap="balance">
            {registering ? text.registerSubtitle : text.loginSubtitle}
          </Text>
        </VStack>

        <Card padding={8} width="100%" elevation="med">
          <form ref={formRef} aria-label={title} noValidate onSubmit={(event) => void handleSubmit(event)}>
            <VStack gap={4} hAlign="stretch">
              <VStack gap={1} hAlign="center">
                <Heading level={2} accessibilityLevel={1}>
                  {title}
                </Heading>
              </VStack>

              <VStack gap={3}>
                {registering && needsInvite ? (
                  <TextInput
                    htmlName="invite_code"
                    autoComplete="off"
                    label={text.inviteCode}
                    description={text.inviteCodeHint}
                    startIcon={<Icon icon={KeyIcon} size="sm" color="secondary" />}
                    value={inviteCode}
                    onChange={edit(setInviteCode)}
                    status={fieldStatus("invite_code")}
                  />
                ) : null}
                <TextInput
                  htmlName="username"
                  autoComplete="username"
                  label={text.username}
                  description={registering ? text.usernameHint : undefined}
                  startIcon={<Icon icon={UserIcon} size="sm" color="secondary" />}
                  hasAutoFocus={!registering}
                  value={username}
                  onChange={edit(setUsername)}
                  status={fieldStatus("username")}
                />
                {registering ? (
                  <TextInput
                    htmlName="mc_nick"
                    autoComplete="nickname"
                    label={text.mcNick}
                    description={text.mcNickHint}
                    startIcon={<Icon icon={CubeIcon} size="sm" color="secondary" />}
                    value={nick}
                    onChange={edit(setNick)}
                    status={fieldStatus("mc_nick")}
                  />
                ) : null}
                <TextInput
                  htmlName="password"
                  type="password"
                  autoComplete={registering ? "new-password" : "current-password"}
                  label={text.password}
                  description={registering ? text.passwordHint : undefined}
                  startIcon={<Icon icon={LockClosedIcon} size="sm" color="secondary" />}
                  value={password}
                  onChange={edit(setPassword)}
                  status={fieldStatus("password")}
                />
                {registering ? (
                  <TextInput
                    htmlName="password2"
                    type="password"
                    autoComplete="new-password"
                    label={text.password2}
                    startIcon={<Icon icon={LockClosedIcon} size="sm" color="secondary" />}
                    value={password2}
                    onChange={edit(setPassword2)}
                    status={fieldStatus("password2")}
                  />
                ) : null}
              </VStack>

              {failure && !failure.field ? (
                <Banner role="alert" status="error" title={failure.message} />
              ) : null}

              <Button
                type="submit"
                variant="primary"
                label={registering ? text.signUp : text.signIn}
                width="100%"
                isLoading={sending}
              />

              <Divider variant="subtle" />

              <HStack hAlign="center">
                <Text type="supporting" color="secondary">
                  {registering ? text.haveAccount : text.noAccount}{" "}
                  <Link
                    as={AppLink}
                    href={`${location.search}${registering ? "#login" : "#register"}`}
                    type="supporting"
                  >
                    {registering ? text.toLogin : text.toRegister}
                  </Link>
                </Text>
              </HStack>
            </VStack>
          </form>
        </Card>
      </VStack>
    </Center>
  );
}
