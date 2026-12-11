import type { ReactNode } from "react";
import { Link } from "react-router";
import { ApiError } from "../api/client";

/** What a page shows while its data loads or when it can't. */
export function QueryState({
  error,
  backTo,
  backLabel,
}: {
  error: unknown;
  backTo?: string;
  backLabel?: string;
}) {
  if (!error)
    return (
      <main className="page">
        <div className="loading">Loading...</div>
      </main>
    );
  const notFound = error instanceof ApiError && error.status === 404;
  return (
    <main className="page">
      <div className="panel">
        <h1>{notFound ? "Not found" : "Could not load this page"}</h1>
        <p className="h1-sub">
          {notFound ? "It may have been deleted." : error instanceof Error ? error.message : String(error)}
        </p>
        {backTo && (
          <p style={{ marginTop: 12 }}>
            <Link className="btn btn-secondary" to={backTo}>
              Back to {backLabel}
            </Link>
          </p>
        )}
      </div>
    </main>
  );
}

export function EmptyState({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="empty">
      <div>{children}</div>
      {action}
    </div>
  );
}
