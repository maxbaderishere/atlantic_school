// The frame of every page: the main header on top, the page of the route below it. A page that
// needs its own regions (the IDE) puts a nested Layout in the content.
import { Layout } from "@astryxdesign/core/Layout";
import type { JSX } from "react";
import { Outlet } from "react-router";

import { AppHeader } from "./AppHeader.tsx";

export function AppLayout(): JSX.Element {
  return (
    <Layout
      height="fill"
      padding={0}
      header={<AppHeader />}
      content={<Outlet />}
      // Layout paints nothing itself: without it the dark theme shows the browser's own black canvas
      style={{ backgroundColor: "var(--color-background-body)" }}
    />
  );
}
