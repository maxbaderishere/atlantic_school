// What to tell the student about a failed project request.
import { fillIn } from "../core/shared/ui-text.ts";
import type { UiText } from "../core/shared/ui-text.ts";

/**
 * @param err Whatever a project request threw.
 * @param text Interface texts.
 * @returns A sentence for the student.
 */
export function describeProjectError(err: unknown, text: UiText): string {
  const e = err as { code?: unknown; status?: unknown; message?: unknown } | null;
  if (e?.code === "name_taken") return text.nameTaken;
  if (e?.code === "too_many_projects") return text.tooManyProjects;
  if (e?.code === "project_not_found") return text.projectNotFound;
  if (e?.code === "project_changed") return text.projectChanged;
  if (e?.code === "gallery_entry_changed") return text.galleryChanged;
  if (e?.code === "gallery_entry_not_found") return text.galleryNotFound;
  if (e?.code === "network") return text.networkError;
  if (e?.status) return fillIn(text.serverError, { status: e.status });
  return fillIn(text.projectBroken, { error: e?.message ?? err });
}
