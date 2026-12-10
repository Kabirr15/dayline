let token: string | null = null;
let onUnauthorized = () => {};
export const session = {
  set: (value: string | null) => {
    token = value;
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
  const credential = token;
  let response: Response;
  try {
    response = await fetch(
      `${(import.meta.env.VITE_API_BASE_URL || "http://localhost:3000").replace(/\/$/, "")}${path}`,
      {
        cache: "no-store",
        ...options,
        signal: options.signal
          ? AbortSignal.any([options.signal, AbortSignal.timeout(15000)])
          : AbortSignal.timeout(15000),
        headers: {
          ...(options.body ? { "Content-Type": "application/json" } : {}),
          ...(credential ? { Authorization: `Bearer ${credential}` } : {}),
          ...options.headers,
        },
      },
    );
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError")
      throw error;
    throw new ApiError(
      0,
      "We couldn’t reach Dayline. Check your connection and that the API is running, then try again.",
    );
  }
  if (!response.ok) {
    if (response.status === 401 && credential && credential === token)
      onUnauthorized();
    const messages: Record<number, string> = {
      400: "Please check your entries and try again.",
      401: credential
        ? "Your session has expired. Please sign in again."
        : "The email or password is incorrect.",
      403: "You don’t have permission to do that.",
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
  const data = (await response.json()) as T;
  if (credential && credential !== token)
    throw new ApiError(401, "The account session changed. Please try again.");
  return data;
}
