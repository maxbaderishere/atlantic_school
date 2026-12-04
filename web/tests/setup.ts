// Matchers such as toBeInTheDocument() for every test. Testing Library unmounts what a test
// rendered by itself: vitest's `globals` gives it the afterEach it looks for.
import "@testing-library/jest-dom/vitest";
