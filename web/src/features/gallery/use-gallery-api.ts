// The gallery's API for the signed-in user.
import { useMemo } from "react";

import { authorizedFetch } from "../../core/auth.ts";
import { createGalleryApi } from "../../core/shared/gallery-api.ts";
import type { GalleryApi } from "../../core/shared/gallery-api.ts";
import { useSignedIn } from "../auth/session.tsx";

export function useGalleryApi(): GalleryApi {
  const session = useSignedIn();
  return useMemo(() => createGalleryApi(authorizedFetch(session)), [session]);
}
