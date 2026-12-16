// Colours of teachers in the admin's calendar: a fixed set of the theme's own families, so they
// follow the light and the dark theme and keep the contrast the theme gives them (text on background).
// (Cyan is left out: in the light theme it has the very background of blue.)
// The same teacher always gets the same colour: it depends on the id alone.

export const TEACHER_PALETTES = [
  "blue",
  "green",
  "orange",
  "purple",
  "teal",
  "pink",
  "cyan",
  "yellow",
  "red",
] as const;

export type TeacherPalette = (typeof TEACHER_PALETTES)[number];

/** The colour of a teacher. Two teachers may share one when there are more than eight; the name is in the text. */
export function teacherPalette(teacherId: number): TeacherPalette {
  const count = TEACHER_PALETTES.length;
  return TEACHER_PALETTES[((teacherId % count) + count) % count]!;
}

/** CSS colours of a family: the background of a lesson, its text and its edge. */
export function paletteColors(palette: TeacherPalette): { background: string; text: string; border: string } {
  return {
    background: `var(--color-background-${palette})`,
    text: `var(--color-text-${palette})`,
    border: `var(--color-border-${palette})`,
  };
}
