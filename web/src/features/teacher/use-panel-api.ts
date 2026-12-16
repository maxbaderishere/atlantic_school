// The API of the panel for the signed-in user.
import { useMemo } from "react";

import { authorizedFetch } from "../../core/auth.ts";
import { createPanelApi } from "../../core/shared/panel-api.ts";
import type { PanelApi } from "../../core/shared/panel-api.ts";
import { useSignedIn } from "../auth/session.tsx";

export function usePanelApi(): PanelApi {
  const session = useSignedIn();
  return useMemo(() => createPanelApi(authorizedFetch(session)), [session]);
}
