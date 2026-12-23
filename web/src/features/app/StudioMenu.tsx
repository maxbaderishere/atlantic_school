// "Studio" in the main header: the way into both editors. In an editor it is named after it and also
// holds the pages whose links the header has no room for.
import { DropdownMenu, DropdownMenuDivider, DropdownMenuItem } from "@astryxdesign/core/DropdownMenu";
import { Icon } from "@astryxdesign/core/Icon";
import {
  AcademicCapIcon,
  CheckIcon,
  CodeBracketIcon,
  PhotoIcon,
  Squares2X2Icon,
} from "@heroicons/react/24/outline";
import type { JSX } from "react";
import { useLocation } from "react-router";

import { useText } from "../../shared/i18n.tsx";

const EDITORS = [
  { path: "/blocks", title: "McConstructor", short: "McConstructor", icon: Squares2X2Icon },
  { path: "/ide", title: "Python Minecraft", short: "Python MC", icon: CodeBracketIcon },
] as const;

/** Whether the address is one of the editors. */
export function isEditorPath(pathname: string): boolean {
  return EDITORS.some(({ path }) => path === pathname);
}

export interface StudioMenuProps {
  /** Show the gallery and the panel here: the header does not show their links. */
  hasPlaces: boolean;
  /** Teachers and admins have the panel. */
  isStaff: boolean;
}

export function StudioMenu({ hasPlaces, isStaff }: StudioMenuProps): JSX.Element {
  const text = useText();
  const { pathname, search } = useLocation();
  const current = EDITORS.find(({ path }) => path === pathname);

  return (
    <DropdownMenu
      button={{
        label: current?.short ?? text.studio,
        variant: "nav",
        size: "lg",
        icon: <Icon icon={current?.icon ?? CodeBracketIcon} size="md" />,
      }}
      menuWidth={240}
    >
      {EDITORS.map(({ path, title, icon }) => (
        <DropdownMenuItem
          key={path}
          label={title}
          icon={<Icon icon={icon} size="sm" />}
          // The open editor keeps its lesson: its own row leads to the same address
          href={path === pathname ? path + search : path}
          aria-current={path === pathname ? "page" : undefined}
          endContent={path === pathname ? <Icon icon={CheckIcon} size="sm" color="accent" /> : undefined}
        />
      ))}
      {hasPlaces ? (
        <>
          <DropdownMenuDivider />
          <DropdownMenuItem label={text.gallery} icon={<Icon icon={PhotoIcon} size="sm" />} href="/gallery" />
          {isStaff ? (
            <DropdownMenuItem
              label={text.teacherPanel}
              icon={<Icon icon={AcademicCapIcon} size="sm" />}
              href="/teacher"
            />
          ) : null}
        </>
      ) : null}
    </DropdownMenu>
  );
}
