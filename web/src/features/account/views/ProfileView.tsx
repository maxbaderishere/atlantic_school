// The profile: who it is, "about me" and the data to sign in with, one under another.
import { VStack } from "@astryxdesign/core/Layout";
import type { JSX } from "react";

import { AboutView } from "./AboutView.tsx";
import { AccessView } from "./AccessView.tsx";
import type { ProfileViewProps } from "./contract.ts";
import { ProfileCardView } from "./ProfileCardView.tsx";

export function ProfileView({ card, about, access }: ProfileViewProps): JSX.Element {
  return (
    <VStack gap={4}>
      <ProfileCardView {...card} />
      <AboutView {...about} />
      <AccessView {...access} />
    </VStack>
  );
}
