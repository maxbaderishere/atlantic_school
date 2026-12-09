// Links of this app for Astryx: `as={AppLink}` for one link, AppLinks (LinkProvider) for all of them.
import { LinkProvider } from "@astryxdesign/core/Link";
import type { ComponentProps, JSX, ReactNode } from "react";
import { Link as RouterLink } from "react-router";

type AppLinkProps = Omit<ComponentProps<typeof RouterLink>, "to"> & { href: string };

/** A link of this app for Astryx's `as`: href is a path of the router (below /next/). */
export function AppLink({ href, ...props }: AppLinkProps): JSX.Element {
  return <RouterLink to={href} {...props} />;
}

/** A path of the router: one leading "/", not "//" (that one is a URL without a scheme). */
function isAppPath(href: string): boolean {
  return href.startsWith("/") && !href.startsWith("//");
}

type LinkAdapterProps = Omit<ComponentProps<"a">, "href"> & { href?: string; to?: string };

/** The link component of LinkProvider: paths of the router go through it, everything else is a plain <a>. */
export function LinkAdapter({ href, to, ...props }: LinkAdapterProps): JSX.Element {
  const target = to ?? href;
  if (target !== undefined && isAppPath(target)) {
    return <RouterLink to={target} {...props} />;
  }
  return <a href={target} {...props} />;
}

/** Inside the router: every Astryx link with href goes through LinkAdapter. */
export function AppLinks({ children }: { children: ReactNode }): JSX.Element {
  return <LinkProvider component={LinkAdapter}>{children}</LinkProvider>;
}

/**
 * The full URL of a page of the server (the same site, outside /next/). Until phase 7 the old
 * pages (/ide) are still served by the server: a path alone would be taken for a path of the router.
 */
export function serverPage(path: string): string {
  return new URL(path, location.origin).href;
}
