import { afterEach, describe, expect, it, vi } from "vitest";
import { credentialsSchema } from "../features/auth/api";
import { selectTasks, titleSchema, type Task } from "../features/tasks/api";
import { request, session } from "./api-client";
afterEach(() => {
  vi.unstubAllGlobals();
  session.set(false);
  session.listen(() => {});
});
describe("API contract validation", () => {
  it("rejects whitespace titles and overlong titles", () => {
    expect(titleSchema.safeParse("   ").success).toBe(false);
    expect(titleSchema.safeParse("a".repeat(121)).success).toBe(false);
    expect(titleSchema.parse(" Read a chapter ")).toBe("Read a chapter");
  });
  it("matches backend password boundaries", () => {
    for (const password of ["short", " ".repeat(12), "a".repeat(129)])
      expect(
        credentialsSchema.safeParse({ email: "person@example.com", password })
          .success,
      ).toBe(false);
    expect(
      credentialsSchema.safeParse({
        email: "person@example.com",
        password: "a".repeat(12),
      }).success,
    ).toBe(true);
  });
  it("combines status and case-insensitive search without mutating the cache", () => {
    const tasks = [
      { id: 1, title: "Read", completed: false },
      { id: 2, title: "READ more", completed: true },
      { id: 3, title: "Write", nextStep: "Draft an outline", completed: false },
    ] as Task[];
    expect(
      selectTasks(tasks, "active", "READ", "newest").map((t) => t.id),
    ).toEqual([1]);
    expect(
      selectTasks(tasks, "active", "  OUTLINE  ", "newest").map((t) => t.id),
    ).toEqual([3]);
    expect(selectTasks(tasks, "completed", "outline", "newest")).toEqual([]);
    expect(selectTasks(tasks, "all", "", "newest").map((t) => t.id)).toEqual([
      3, 2, 1,
    ]);
    expect(tasks.map((t) => t.id)).toEqual([1, 2, 3]);
  });
});
describe("central API client", () => {
  it("discards successful responses from a previous account", async () => {
    session.set(true);
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        session.set(true);
        return new Response('{"private":"old account"}');
      }),
    );
    await expect(request("/tasks")).rejects.toThrow("session changed");
  });
  it("sends browser credentials and expires an unauthorized session", async () => {
    const expired = vi.fn();
    session.set(true);
    session.listen(expired);
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response("{}", { status: 401 }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(request("/tasks")).rejects.toThrow("session has expired");
    expect(expired).toHaveBeenCalledOnce();
    expect(fetchMock.mock.calls[0][1]).toMatchObject({ credentials: "include" });
  });
  it("does not expire a new session when an old request returns 401", async () => {
    const expired = vi.fn();
    session.set(true);
    session.listen(expired);
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        session.set(true);
        return new Response("{}", { status: 401 });
      }),
    );
    await expect(request("/tasks")).rejects.toThrow();
    expect(expired).not.toHaveBeenCalled();
  });
  it("never exposes a server stack trace", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          new Response("secret internal stack", { status: 500 }),
        ),
    );
    await expect(request("/tasks")).rejects.toThrow(
      "Something went wrong on the server",
    );
  });
  it("reports unreachable backend clearly", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValue(new TypeError("Failed to fetch")),
    );
    await expect(request("/tasks")).rejects.toThrow("couldnâ€™t reach Dayline");
  });
});
