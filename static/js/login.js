// Login page: a signed-in browser goes straight on; otherwise one of the two forms
// signs in or creates an account. "#register" in the address opens the second form.

import { inviteRequired, nextPage, refreshSession, register, signIn } from "./auth.js";

const loginForm = document.getElementById("login");
const registerForm = document.getElementById("register");
const inviteField = document.getElementById("invite");

const USERNAME = /^[a-z0-9_.-]{3,32}$/;
const NICK = /^[A-Za-z0-9_]{3,16}$/;
const MIN_PASSWORD = 6;
const MAX_PASSWORD = 128;

if (await refreshSession().catch(() => null)) {
  location.replace(nextPage());
}

/** Shows the form the address names and puts the cursor in its first field. */
function showForm() {
  const registering = location.hash === "#register";
  registerForm.hidden = !registering;
  loginForm.hidden = registering;
  document.title = registering ? "Регистрация — Atlantic School" : "Вход — Atlantic School";
  firstField(registering ? registerForm : loginForm).focus();
}

/**
 * The first input of a form that is not hidden.
 * @param {HTMLFormElement} form
 * @returns {HTMLElement}
 */
function firstField(form) {
  return [...form.elements].find((element) => !element.closest("[hidden]"));
}

/** Hides the invite code field when the server registers without one. */
async function showInviteField() {
  const needed = await inviteRequired();
  const wasFocused = inviteField.contains(document.activeElement);
  inviteField.hidden = !needed;
  if (wasFocused && !needed && !registerForm.hidden) {
    firstField(registerForm).focus();
  }
}

window.addEventListener("hashchange", showForm);
showForm();
showInviteField();

/**
 * Runs a form's submit: shows the error, or opens the next page on success.
 * @param {HTMLFormElement} form
 * @param {() => string | null} check Returns an error to show before sending, or null.
 * @param {() => Promise<{ ok: boolean, error?: string, field?: string }>} send
 */
function handleSubmit(form, check, send) {
  const errorLine = form.querySelector(".error");
  const submit = form.querySelector("button");

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const problem = check();
    if (problem) {
      errorLine.textContent = problem;
      return;
    }

    submit.disabled = true;
    errorLine.textContent = "";
    try {
      const result = await send();
      if (result.ok) {
        location.replace(nextPage());
        return;
      }
      errorLine.textContent = result.error;
      if (result.field === "invite_code") {
        inviteField.hidden = false;
      }
      form.elements[result.field ?? "password"]?.select();
    } catch {
      errorLine.textContent = "Сервер недоступен. Попробуй ещё раз.";
    } finally {
      submit.disabled = false;
    }
  });
}

handleSubmit(
  loginForm,
  () => (loginForm.elements.username.value.trim() && loginForm.elements.password.value
    ? null : "Введи логин и пароль."),
  () => signIn(loginForm.elements.username.value.trim(), loginForm.elements.password.value),
);

handleSubmit(
  registerForm,
  () => {
    const { username, mc_nick, password, password2 } = registerForm.elements;
    if (!USERNAME.test(username.value.trim().toLowerCase())) {
      return "Логин: 3–32 символа из латинских букв, цифр, _ . -";
    }
    if (!NICK.test(mc_nick.value.trim())) {
      return "Ник: 3–16 латинских букв, цифр или _, как в Minecraft.";
    }
    if (password.value.length < MIN_PASSWORD || password.value.length > MAX_PASSWORD) {
      return "Пароль: от 6 до 128 символов.";
    }
    if (password.value !== password2.value) {
      return "Пароли не совпадают.";
    }
    return null;
  },
  () => {
    const inviteCode = inviteField.hidden ? "" : registerForm.elements.invite_code.value.trim();
    return register({
      username: registerForm.elements.username.value.trim(),
      password: registerForm.elements.password.value,
      mc_nick: registerForm.elements.mc_nick.value.trim(),
      ...(inviteCode ? { invite_code: inviteCode } : {}),
    });
  },
);
