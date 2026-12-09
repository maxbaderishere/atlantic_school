import { Outlet, RouterProvider, createBrowserRouter } from "react-router";

import { AppLinks } from "./shared/app-link.tsx";

import { LocaleProvider } from "./shared/i18n.tsx";
import { routes } from "./routes.tsx";

// BASE_URL is Vite's `base` ("/next/"); the router's paths are below it
const router = createBrowserRouter(
  [
    {
      element: (
        <AppLinks>
          <Outlet />
        </AppLinks>
      ),
      children: routes,
    },
  ],
  { basename: import.meta.env.BASE_URL.replace(/\/$/, "") },
);

export function App() {
  return (
    <LocaleProvider>
      <RouterProvider router={router} />
    </LocaleProvider>
  );
}
