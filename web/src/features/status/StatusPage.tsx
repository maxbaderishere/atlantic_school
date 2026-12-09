// A placeholder until the real pages move over (phases 4–6): shows that the new front end is served
// and cross-origin isolated, which the Python worker needs for Stop and wait().

export interface StatusPageProps {
  /** Whether the page is cross-origin isolated; the browser's own flag by default. */
  isolated?: boolean;
}

export function StatusPage({ isolated = globalThis.crossOriginIsolated }: StatusPageProps) {
  return (
    <main>
      <h1>Atlantic School</h1>
      <p>Новый фронт на React: страницы переезжают сюда.</p>
      <p data-testid="isolation">
        crossOriginIsolated: <strong>{isolated ? "да" : "нет"}</strong>
      </p>
    </main>
  );
}
