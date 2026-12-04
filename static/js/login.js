// Login page: a signed-in browser goes straight on; otherwise the form signs in.

import { nextPage, refreshSession, signIn } from "./auth.js";

const form = document.getElementById("login");
const errorLine = document.getElementById("error");
const submit = form.querySelector("button");

if (await refreshSession().catch(() => null)) {
  location.replace(nextPage());
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const username = form.elements.username.value.trim();
  const password = form.elements.password.value;
  if (!username || !password) {
    errorLine.textContent = "Введи логин и пароль.";
    return;
  }

  submit.disabled = true;
  errorLine.textContent = "";
  try {
    const result = await signIn(username, password);
    if (result.ok) {
      location.replace(nextPage());
      return;
    }
    errorLine.textContent = result.error;
    form.elements.password.select();
  } catch {
    errorLine.textContent = "Сервер недоступен. Попробуй ещё раз.";
  } finally {
    submit.disabled = false;
  }
});
