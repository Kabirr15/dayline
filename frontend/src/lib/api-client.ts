let authenticated = false;
let generation = 0;
let onUnauthorized = () => {};
export const session = {
  set: (value: boolean) => {
    authenticated = value;
    generation++;
  },
  listen: (callback: () => void) => {
    onUnauthorized = callback;
  },
};
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export async function request<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const startedAuthenticated = authenticated;
  const requestGeneration = generation;
  const browserWrite = !["GET", "HEAD", "OPTIONS"].includes(
    (options.method ?? "GET").toUpperCase(),
  );
  let response: Response;
  try {
    response = await fetch(
      `${(import.meta.env.VITE_API_BASE_URL || "/api").replace(/\/$/, "")}${path}`,
      {
        cache: "no-store",
        ...options,
        credentials: "include",
        signal: options.signal
          ? AbortSignal.any([options.signal, AbortSignal.timeout(15000)])
          : AbortSignal.timeout(15000),
        headers: {
          ...(options.body ? { "Content-Type": "application/json" } : {}),
          ...(browserWrite ? { "X-Dayline-Request": "1" } : {}),
          ...options.headers,
        },
      },
    );
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError")
      throw error;
    throw new ApiError(
      0,
      "We couldnâ€™t reach Dayline. Check your connection and that the API is running, then try again.",
    );
  }
  if (!response.ok) {
    if (response.status === 401 && startedAuthenticated && requestGeneration === generation && path !== "/auth/session")
      onUnauthorized();
    const messages: Record<number, string> = {
      400: "Please check your entries and try again.",
      401: path === "/auth/session"
        ? "The email or password is incorrect."
        : "Your session has expired. Please sign in again.",
      403: "You donâ€™t have permission to do that.",
      404: "This task is no longer available. Refresh your list.",
      409: "This email is already registered. Sign in instead.",
      429: "Too many requests. Please wait a moment.",
    };
    throw new ApiError(
      response.status,
      messages[response.status] ??
        "Something went wrong on the server. Please try again.",
    );
  }
  const data = (response.status === 204 ? undefined : await response.json()) as T;
  if (requestGeneration !== generation)
    throw new ApiError(401, "The account session changed. Please try again.");
  return data;
}
