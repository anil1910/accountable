/** A failed API call, with the backend's message when it gave one. */
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const response = await fetch(`/api${path}`, {
    method,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!response.ok) throw new ApiError(response.status, await errorMessage(response));
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

async function errorMessage(response: Response): Promise<string> {
  try {
    const data = await response.json();
    if (typeof data.detail === "string") return data.detail;
    if (Array.isArray(data.detail)) {
      // Pydantic validation errors: name the field and say what is wrong.
      return data.detail
        .map((d: { loc?: (string | number)[]; msg: string }) => {
          const field = d.loc?.filter((p) => p !== "body").join(".");
          return field ? `${field.replace(/_/g, " ")}: ${d.msg}` : d.msg;
        })
        .join(". ");
    }
  } catch {
    // Not JSON: fall through to the status text.
  }
  return `The server said ${response.status} ${response.statusText}`.trim();
}

export const api = {
  get: <T>(path: string) => request<T>("GET", path),
  post: <T>(path: string, body: unknown) => request<T>("POST", path, body),
  put: <T>(path: string, body: unknown) => request<T>("PUT", path, body),
  delete: (path: string) => request<void>("DELETE", path),
};
