import { RouterProvider, createBrowserRouter } from "react-router";

import { routes } from "./routes.tsx";

// BASE_URL is Vite's `base` ("/next/"); the router's paths are below it
const router = createBrowserRouter(routes, { basename: import.meta.env.BASE_URL.replace(/\/$/, "") });

export function App() {
  return <RouterProvider router={router} />;
}
