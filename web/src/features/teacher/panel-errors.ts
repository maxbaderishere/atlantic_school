// What to tell the admin or the teacher about a failed request of the panel, in the interface language.
import { PanelApiError } from "../../core/shared/panel-api.ts";
import { fillIn } from "../../core/shared/ui-text.ts";
import type { UiText } from "../../core/shared/ui-text.ts";

/**
 * @param err Whatever a request of the panel threw.
 * @param text Interface texts.
 * @returns One sentence; never the server's English message.
 */
export function describePanelError(err: unknown, text: UiText): string {
  if (!(err instanceof PanelApiError)) {
    return text.panelLoadFailed;
  }
  switch (err.code) {
    case "group_name_taken":
      return text.groupNameTaken;
    case "group_has_lessons":
      return text.groupHasLessons;
    case "person_not_found":
    case "group_not_found":
      return text.panelNotFound;
    case "wrong_role":
      return text.panelWrongRole;
    case "admin_role":
      return text.roleAdminLocked;
    case "forbidden":
      return text.panelForbidden;
    case "network":
      return text.networkError;
    default:
      return fillIn(text.serverError, { status: err.status });
  }
}

/**
 * The explanation of `role_in_use`: why the role stays, which groups hold it, how many lessons.
 * @param err The error of the request.
 * @param text Interface texts.
 * @param who The name (or nick) of the person.
 * @param making True when the person was being made a teacher, false when the role was taken.
 * @returns The sentences in order, or null when the error is something else.
 */
export function describeRoleInUse(err: unknown, text: UiText, who: string, making: boolean): string[] | null {
  if (!(err instanceof PanelApiError) || err.code !== "role_in_use") {
    return null;
  }
  const lines = [fillIn(making ? text.roleInUseMake : text.roleInUseUnmake, { who })];
  const groups = err.data?.groups ?? [];
  if (groups.length > 0) {
    lines.push(fillIn(text.roleInUseGroups, { groups: groups.join(", ") }));
  }
  const lessons = err.data?.lessons ?? 0;
  if (lessons > 0) {
    lines.push(fillIn(text.roleInUseLessons, { count: lessons }));
  }
  return lines;
}
