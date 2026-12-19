import type { AvatarId } from "../core/account.ts";
import type { UiText } from "../core/shared/ui-text.ts";
import student from "./student.webp";
import freckles from "./avatars/freckles.webp";
import headphones from "./avatars/headphones.webp";
import ribbons from "./avatars/ribbons.webp";
import fox from "./avatars/fox.webp";
import panda from "./avatars/panda.webp";
import axolotl from "./avatars/axolotl.webp";
import robot from "./avatars/robot.webp";
import dragon from "./avatars/dragon.webp";
import bee from "./avatars/bee.webp";

// Keep the header and the avatar picker in sync with every icon the API accepts.
export const avatars = {
  student: { src: student, label: "avatarStudent" },
  freckles: { src: freckles, label: "avatarFreckles" },
  headphones: { src: headphones, label: "avatarHeadphones" },
  ribbons: { src: ribbons, label: "avatarRibbons" },
  fox: { src: fox, label: "avatarFox" },
  panda: { src: panda, label: "avatarPanda" },
  axolotl: { src: axolotl, label: "avatarAxolotl" },
  robot: { src: robot, label: "avatarRobot" },
  dragon: { src: dragon, label: "avatarDragon" },
  bee: { src: bee, label: "avatarBee" },
} as const satisfies Record<AvatarId, { src: string; label: keyof UiText }>;
