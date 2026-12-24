// The profile: the avatar, what the family tells about the student and the data to sign in with, on one
// page. One form is open at a time.
import { useState } from "react";
import type { JSX } from "react";

import { avatars } from "../../components/avatars.ts";
import type { AvatarId, Profile } from "../../core/account.ts";
import { useLocale } from "../../shared/i18n.tsx";
import { useSession } from "../auth/session.tsx";
import { useRemote } from "../teacher/use-remote.ts";
import { AboutForm } from "./AboutForm.tsx";
import { AccessForm } from "./AccessForm.tsx";
import { useAccount } from "./account-context.ts";
import { loadable } from "./loadable.ts";
import { birthDateText } from "./profile-text.ts";
import type { AccessId, ProfileViewProps } from "./views/contract.ts";
import { ProfileView } from "./views/ProfileView.tsx";
import { RemoteBlock } from "./views/RemoteBlock.tsx";

const choices = Object.keys(avatars) as AvatarId[];

export function ProfilePage(): JSX.Element {
  const { locale, text } = useLocale();
  const { session, api } = useAccount();
  const { updateUser } = useSession();
  const profile = useRemote(api.profile);
  const [open, setOpen] = useState<"about" | AccessId | null>(null);
  const [saved, setSaved] = useState<"about" | AccessId | null>(null);
  // The avatar on its way to the server: it is shown as chosen at once
  const [choice, setChoice] = useState<AvatarId | null>(null);
  const [hasAvatarFailed, setAvatarFailed] = useState(false);

  const show = (form: "about" | AccessId | null): void => {
    setOpen(form);
    setSaved(null);
  };
  const finish = (form: "about" | AccessId): void => {
    setOpen(null);
    setSaved(form);
  };

  const chooseAvatar = async (avatar: AvatarId): Promise<void> => {
    if (choice) {
      return;
    }
    setChoice(avatar);
    setAvatarFailed(false);
    try {
      const now = await api.saveAvatar(avatar);
      profile.update((user) => ({ ...user, avatar: now }));
      updateUser(session, { avatar: now });
    } catch {
      setAvatarFailed(true);
    }
    setChoice(null);
  };

  const access = {
    email: async (current: string, next: string) => {
      const refusal = await api.changeEmail(current, next, text);
      if (!refusal) {
        profile.update((user) => ({ ...user, email: next }));
      }
      return refusal;
    },
    username: async (current: string, next: string) => {
      const refusal = await api.changeUsername(current, next, text);
      if (!refusal) {
        profile.update((user) => ({ ...user, username: next }));
        updateUser(session, { username: next });
      }
      return refusal;
    },
    password: (current: string, next: string) => api.changePassword(current, next, text),
  };

  const views = (user: Profile): ProfileViewProps => {
    const genders = { boy: text.genderBoy, girl: text.genderGirl };
    const isStudent = user.role === "student";
    const birth = user.birth_date ? birthDateText(user.birth_date, new Date(), locale, text) : null;
    const accessId = open === "about" ? null : open;
    return {
      card: {
        name: user.name ?? user.mc_nick,
        role: user.role,
        nick: user.mc_nick,
        choices,
        avatar: choice ?? user.avatar ?? "student",
        chooseAvatar: (avatar) => void chooseAvatar(avatar),
        hasFailed: hasAvatarFailed,
      },
      about: {
        facts: [
          { label: text.aboutName, value: user.name, empty: text.notGivenName },
          ...(isStudent
            ? [
                { label: text.aboutBirth, value: birth, empty: text.notGivenBirth },
                {
                  label: text.aboutGender,
                  value: user.gender ? genders[user.gender] : null,
                  empty: text.notGivenGender,
                },
              ]
            : []),
        ],
        isFilled: isStudent ? Boolean(user.birth_date ?? user.gender) : user.name !== null,
        isSaved: saved === "about",
        open: () => show("about"),
        form:
          open === "about" ? (
            <AboutForm
              profile={user}
              save={async (changes) => {
                const now = await api.saveProfile(changes);
                profile.update(() => now);
                finish("about");
              }}
              cancel={() => show(null)}
            />
          ) : null,
      },
      access: {
        values: { email: user.email, username: user.username },
        saved: saved === "about" ? null : saved,
        open: show,
        openId: accessId,
        form: accessId ? (
          <AccessForm
            key={accessId}
            id={accessId}
            isFirst={accessId === "email" && user.email === null}
            save={async (current, next) => {
              const refusal = await access[accessId](current, next);
              if (!refusal) {
                finish(accessId);
              }
              return refusal;
            }}
            cancel={() => show(null)}
          />
        ) : null,
      },
    };
  };

  return <RemoteBlock data={loadable(profile)}>{(user) => <ProfileView {...views(user)} />}</RemoteBlock>;
}
