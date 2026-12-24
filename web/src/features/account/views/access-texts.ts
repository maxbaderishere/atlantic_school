// The words of each row of "the data to sign in with" and of its form.
import type { UiText } from "../../../core/shared/ui-text.ts";
import type { AccessId } from "./contract.ts";

export interface AccessTexts {
  title: string;
  /** Names the button that opens the form, and the form. */
  action: string;
  next: string;
  rule: string;
  note: string;
  save: string;
  saved: string;
}

/** @param isEmpty There is nothing yet: the action adds it. */
export function accessTexts(id: AccessId, isEmpty: boolean, text: UiText): AccessTexts {
  switch (id) {
    case "email":
      return {
        title: text.email,
        action: isEmpty ? text.emailAdd : text.emailChange,
        next: text.emailNew,
        rule: text.emailRule,
        note: text.emailNote,
        save: text.emailSave,
        saved: text.emailSaved,
      };
    case "username":
      return {
        title: text.username,
        action: text.usernameChange,
        next: text.usernameNew,
        rule: text.usernameHint,
        note: text.usernameNote,
        save: text.usernameSave,
        saved: text.usernameSaved,
      };
    case "password":
      return {
        title: text.password,
        action: text.accountChangePassword,
        next: text.accountNewPassword,
        rule: text.passwordHint,
        note: text.passwordNote,
        save: text.accountSavePassword,
        saved: text.accountPasswordSaved,
      };
  }
}
