// A price as the admin types it, in reais, and as the server keeps it, in whole cents. The text is
// taken apart as text: money is never a float here.

const MIN_CENTS = 100;
const MAX_CENTS = 1_000_000;

/** Cents of "55", "55,5", "55,00" or "55.00"; null for anything else or out of R$ 1 to R$ 10 000. */
export function parsePrice(value: string): number | null {
  const match = /^(\d+)(?:[.,](\d{1,2}))?$/.exec(value.trim());
  if (!match) {
    return null;
  }
  const cents = Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
  return cents >= MIN_CENTS && cents <= MAX_CENTS ? cents : null;
}

/** "55,00", ready to be typed over. */
export function priceInput(cents: number): string {
  return `${Math.floor(cents / 100)},${String(cents % 100).padStart(2, "0")}`;
}
