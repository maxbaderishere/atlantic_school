// The profile of the account: the avatar, the language of the pages and the password.
import { useState } from "react";
import type { JSX } from "react";

import { LOCALE_NAMES, LOCALES } from "../../core/shared/locale.ts";
import { useLocale } from "../../shared/i18n.tsx";
import { useSession } from "../auth/session.tsx";
import { useAccount } from "./account-context.ts";
import { AvatarPicker } from "./AvatarPicker.tsx";
import { usePasswordForm } from "./ChangePasswordForm.tsx";
import { loadable } from "./loadable.ts";
import type { SettingsViewProps } from "./views/contract.ts";
import { SettingsView } from "./views/SettingsView.tsx";

const locales = LOCALES.map((id) => ({ id, name: LOCALE_NAMES[id] }));

export function SettingsPage(): JSX.Element {
  const language = useLocale();
  const { session, api, profile } = useAccount();
  const { updateAvatar } = useSession();
  const password = usePasswordForm(api.changePassword);
  const [choosing, setChoosing] = useState(false);
  const current =
    (profile.state.status === "ready" ? profile.state.data.avatar : null) ?? session.user.avatar ?? "student";

  const loaded = loadable(profile);
  const shown: SettingsViewProps["profile"] =
    loaded.status === "ready"
      ? {
          status: "ready",
          data: {
            name: loaded.data.name ?? null,
            nick: loaded.data.mc_nick,
            username: loaded.data.username,
            avatar: current,
          },
        }
      : loaded;

  return (
    <>
      <SettingsView
        profile={shown}
        changeAvatar={() => setChoosing(true)}
        locales={locales}
        locale={language.locale}
        chooseLocale={(chosen) => language.changeLocale(chosen)}
        password={password}
      />
      {choosing && (
        <AvatarPicker
          current={current}
          close={() => setChoosing(false)}
          save={async (choice) => {
            const saved = await api.saveAvatar(choice);
            profile.update((user) => ({ ...user, avatar: saved }));
            updateAvatar(session, saved);
          }}
        />
      )}
    </>
  );
}
