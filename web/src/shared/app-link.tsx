// A link of this app for Astryx's `as`: Astryx links render through the router, not a plain <a>.
import type { ComponentProps, JSX } from "react";
import { Link as RouterLink } from "react-router";

type AppLinkProps = Omit<ComponentProps<typeof RouterLink>, "to"> & { href: string };

/** A link of this app for Astryx's `as`: href is a path of the router (below /next/). */
export function AppLink({ href, ...props }: AppLinkProps): JSX.Element {
  return <RouterLink to={href} {...props} />;
}
