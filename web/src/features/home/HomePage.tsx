// The home page of the app: a signed-in person's own, or the way into the studio for a guest.
import { LayoutContent } from "@astryxdesign/core/Layout";
import { useEffect } from "react";
import type { JSX } from "react";

import { useText } from "../../shared/i18n.tsx";
import { useSession } from "../auth/session.tsx";
import { GuestHome } from "./GuestHome.tsx";
import { StudentHome } from "./StudentHome.tsx";

export function HomePage(): JSX.Element {
  const text = useText();
  const { state } = useSession();
  useEffect(() => {
    document.title = text.titleHome;
  }, [text]);

  switch (state.status) {
    // Neither page until it is known whose it is: the wrong one would only flash
    case "loading":
      return <LayoutContent role="main">{null}</LayoutContent>;
    case "signedIn":
      return <StudentHome />;
    default:
      return <GuestHome />;
  }
}
