// Colours of teachers in the admin's calendar: a fixed set of the theme's own families, so they
// follow the light and the dark theme and keep the contrast the theme gives them (text on background).
// Cyan is left out: in the light theme it has the very background of blue.
// Colours go by the position in the sorted list of teachers, so the teachers of one list never share
// a colour until there are more of them than colours.

export const TEACHER_PALETTES = [
  "blue",
  "green",
  "orange",
  "purple",
  "teal",
  "pink",
  "yellow",
  "red",
] as const;

export type TeacherPalette = (typeof TEACHER_PALETTES)[number];

/**
 * @param teacherIds Every teacher of the list the page works with, in any order.
 * @returns The colour of a teacher: by the position of the id among the sorted ones, the same on every
 *   call for the same list. A teacher the list lacks gets one by the id.
 */
export function paletteAssigner(teacherIds: readonly number[]): (teacherId: number) => TeacherPalette {
  const count = TEACHER_PALETTES.length;
  const position = new Map([...new Set(teacherIds)].sort((a, b) => a - b).map((id, index) => [id, index]));
  return (teacherId) =>
    TEACHER_PALETTES[(position.get(teacherId) ?? ((teacherId % count) + count) % count) % count]!;
}

/** CSS colours of a family: the background of a lesson, its text and its edge. */
export function paletteColors(palette: TeacherPalette): { background: string; text: string; border: string } {
  return {
    background: `var(--color-background-${palette})`,
    text: `var(--color-text-${palette})`,
    border: `var(--color-border-${palette})`,
  };
}
