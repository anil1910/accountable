import { Link, Outlet, createBrowserRouter, useRouteError } from "react-router";
import { TopBar } from "./components/TopBar";
import { ContactPage } from "./pages/ContactPage";
import { Contacts } from "./pages/Contacts";
import { Dashboard } from "./pages/Dashboard";
import { DealPage } from "./pages/DealPage";
import { Deals } from "./pages/Deals";
import { OrganizationPage } from "./pages/OrganizationPage";
import { Organizations } from "./pages/Organizations";
import { Pipeline } from "./pages/Pipeline";

function Layout() {
  return (
    <>
      <TopBar />
      <Outlet />
    </>
  );
}

function NotFound() {
  return (
    <main className="page">
      <div className="panel empty">
        <h1>Page not found</h1>
        <p className="h1-sub">
          Go back to the <Link to="/">dashboard</Link>.
        </p>
      </div>
    </main>
  );
}

function Crash() {
  const error = useRouteError();
  return (
    <main className="page">
      <div className="panel">
        <h1>Something went wrong</h1>
        <p className="error-box" style={{ marginTop: 12 }}>
          {error instanceof Error ? error.message : String(error)}
        </p>
      </div>
    </main>
  );
}

export const router = createBrowserRouter([
  {
    element: <Layout />,
    errorElement: <Crash />,
    children: [
      { path: "/", element: <Dashboard /> },
      { path: "/organizations", element: <Organizations /> },
      { path: "/organizations/:id", element: <OrganizationPage /> },
      { path: "/contacts", element: <Contacts /> },
      { path: "/contacts/:id", element: <ContactPage /> },
      { path: "/deals", element: <Deals /> },
      { path: "/deals/:id", element: <DealPage /> },
      { path: "/pipeline", element: <Pipeline /> },
      { path: "*", element: <NotFound /> },
    ],
  },
]);
