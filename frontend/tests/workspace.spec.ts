import type { FocusCheckpoint, FocusCheckpointInput } from "../src/features/tasks/api";
import { test, expect, type Page } from "@playwright/test";
const user = {
  id: 1,
  email: "kabir@example.com",
  nickname: "kabir",
  createdAt: "2026-12-01T10:00:00Z",
  updatedAt: "2026-12-01T10:00:00Z",
};
const taskList = (url: URL) =>
  url.pathname === "/api/tasks" && url.searchParams.get("workspaceId") === "1";
async function mockApi(page: Page) {
  let signedIn = false;
  let tasks = [
    "Review the API integration",
    "Prepare the project walkthrough",
    "Read a chapter on React",
    "Take a proper lunch break",
    "Write the frontend learning guide",
  ].map((title, index) => ({
    id: index + 1,
    title,
    completed: index > 2,
    nextStep: null,
    focusRemainingMs: null,
    ownerId: 1,
    workspaceId: 1,
    priority: "medium",
    createdAt: "2026-12-08T08:00:00Z",
    updatedAt: "2026-12-08T08:00:00Z",
  }));
  const checkpoints = new Map<number, FocusCheckpoint[]>();
  let checkpointId = 0;
  await page.route("/api/**", async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname.slice(4);
    const method = request.method();
    const headers = {
      "access-control-allow-origin": "*",
      "access-control-allow-headers": "authorization,content-type",
      "access-control-allow-methods": "GET,POST,PATCH,DELETE",
    };
    const reply = (body: unknown, status = 200) =>
      route.fulfill({ status, headers, json: body });
    if (method === "OPTIONS") return reply({});
    if (path === "/auth/session") {
      signedIn = method === "POST";
      return reply(signedIn ? user : {});
    }
    if (path === "/auth/register") return reply(user, 201);
    if (path === "/auth/me") return signedIn ? reply(user) : reply({}, 401);
    if (path === "/workspaces")
      return reply([{ id: 1, name: "Personal", isDefault: true }]);
    if (path === "/tasks/resume") {
      const eligible = tasks.filter((task) =>
        !task.completed && (task.nextStep || task.focusRemainingMs),
      );
      const task = eligible.sort((a, b) =>
        (checkpoints.get(b.id)?.[0].id ?? 0) - (checkpoints.get(a.id)?.[0].id ?? 0),
      )[0];
      return reply({ task: task ?? null });
    }
    if (path === "/tasks" && method === "GET") return reply(tasks);
    if (path === "/tasks" && method === "POST") {
      const task = {
        ...tasks[0],
        id: 99,
        completed: false,
        priority: "medium",
        ...request.postDataJSON(),
      };
      tasks.push(task);
      return reply(task, 201);
    }
    const focusPath = /^\/tasks\/(\d+)\/focus-checkpoints$/.exec(path);
    if (focusPath) {
      const id = Number(focusPath[1]);
      const task = tasks.find((item) => item.id === id);
      if (!task) return reply({}, 404);
      const history = checkpoints.get(id) ?? [];
      if (method === "GET") return reply(history);
      const input = request.postDataJSON() as FocusCheckpointInput;
      history.unshift({
        ...input, id: ++checkpointId, note: input.note ?? null,
        createdAt: new Date().toISOString(),
      });
      checkpoints.set(id, history);
      Object.assign(task, {
        nextStep: input.note ?? task.nextStep,
        completed: input.completed,
        focusRemainingMs: input.completed ? null : input.remainingMs || null,
      });
      return reply(task, 201);
    }
    const id = Number(path.split("/").pop());
    const task = tasks.find((t) => t.id === id);
    if (!task) return reply({}, 404);
    if (method === "PATCH") Object.assign(task, request.postDataJSON());
    if (method === "DELETE") tasks = tasks.filter((t) => t.id !== id);
    return reply(task);
  });
}
async function login(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Email address").fill(user.email);
  await page
    .getByLabel("Password", { exact: true })
    .fill("correct horse battery staple");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Hello, kabir." }),
  ).toBeVisible();
}
test("loads resume data alongside workspaces and uses the task list in Zen", async ({
  page,
}) => {
  await mockApi(page);
  let releaseWorkspaces!: () => void;
  const workspacesPending = new Promise<void>((resolve) => {
    releaseWorkspaces = resolve;
  });
  await page.route("**/api/workspaces", async (route) => {
    await workspacesPending;
    await route.fallback();
  });

  try {
    await page.goto("/login");
    await page.getByLabel("Email address").fill(user.email);
    await page.getByLabel("Password", { exact: true }).fill("correct horse battery staple");
    const resumeRequest = page.waitForRequest("**/api/tasks/resume");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await resumeRequest;
    await expect(page.getByRole("heading", { name: "Hello, kabir." })).toHaveCount(0);
  } finally {
    releaseWorkspaces();
  }

  await expect(page.getByRole("heading", { name: "Hello, kabir." })).toBeVisible();
  const lockIn = page.getByRole("link", { name: "Lock in: Review the API integration" });
  await expect(lockIn).toBeVisible();
  const taskEndpoints = new Set<string>();
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (request.method() === "GET" && url.pathname.startsWith("/api/tasks")) {
      taskEndpoints.add(url.pathname + url.search);
    }
  });
  await lockIn.click();
  await expect(page.getByRole("button", { name: "Enter Zen", exact: true })).toBeVisible();
  expect([...taskEndpoints]).toEqual(["/api/tasks?workspaceId=1"]);
});

test("protected routes, registration, CRUD, filters, theme and logout", async ({
  page,
}) => {
  await mockApi(page);
  await page.goto("/tasks");
  await expect(page).toHaveURL(/login/);
  await page.getByRole("link", { name: "Create an account" }).click();
  await page.getByLabel("Email address").fill(user.email);
  await page
    .getByLabel("Password", { exact: true })
    .fill("correct horse battery staple");
  await page.getByRole("button", { name: "Create your workspace" }).click();
  await expect(
    page.getByRole("heading", { name: "Hello, kabir." }),
  ).toBeVisible();
  await page.getByRole("button", { name: "New task", exact: true }).click();
  await page.getByLabel("Task title").fill("Explain TypeORM");
  await page.getByRole("button", { name: "Create task", exact: true }).click();
  await page
    .getByRole("button", { name: "Edit: Explain TypeORM", exact: true })
    .click();
  await page.getByLabel("Task title").fill("Explain the request lifecycle");
  await page.getByRole("button", { name: "Save changes" }).click();
  await page
    .getByRole("button", {
      name: "Complete: Explain the request lifecycle",
      exact: true,
    })
    .click();
  await expect(
    page.getByRole("button", {
      name: "Mark active: Explain the request lifecycle",
    }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Mark active: Explain the request lifecycle" })
    .click();
  await expect(
    page.getByRole("button", {
      name: "Complete: Explain the request lifecycle",
      exact: true,
    }),
  ).toBeVisible();
  const taskSearch = page.getByLabel("Search tasks");
  await taskSearch.fill("  lifecycle  ");
  await expect(page.locator(".task-row")).toHaveCount(1);
  await taskSearch.press("Escape");
  await expect(taskSearch).toHaveValue("");
  await taskSearch.fill("unmatched task");
  await expect(page.getByRole("heading", { name: "No matching tasks." })).toBeVisible();
  await page.getByRole("button", { name: "Clear search" }).last().click();
  await expect(taskSearch).toBeFocused();
  await expect(taskSearch).toHaveValue("");
  await taskSearch.fill("lifecycle");
  await page
    .getByRole("button", { name: "Delete: Explain the request lifecycle" })
    .click();
  await page.getByRole("button", { name: "Keep task" }).click();
  await expect(page.locator(".task-row")).toHaveCount(1);
  await page
    .getByRole("button", { name: "Delete: Explain the request lifecycle" })
    .click();
  await page.getByRole("button", { name: "Delete task", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "No matching tasks." }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Settings" }).click();
  await page.getByRole("button", { name: "Dark", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.getByRole("button", { name: "Log out" }).last().click();
  await expect(page).toHaveURL(/login/);
  await page.goto("/");
  await expect(page).toHaveURL(/login/);
});
test("errors, session expiry, keyboard dialog and responsive layouts", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await mockApi(page);
  await login(page);
  for (const width of [1440, 1024, 768, 390]) {
    await page.setViewportSize({ width, height: 1000 });
    await expect(
      page.getByRole("button", { name: "New task", exact: true }),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    expect(
      (await page.locator(".task-row").first().boundingBox())!.y,
    ).toBeLessThan(width <= 390 ? 640 : 580);
    const sortBox = (await page.getByRole("combobox", { name: "Sort tasks" }).boundingBox())!;
    const chevronBox = (await page.locator(".task-sort-picker > svg").boundingBox())!;
    expect(Math.abs(sortBox.y + sortBox.height / 2 - chevronBox.y - chevronBox.height / 2)).toBeLessThan(1);
    expect(sortBox.x + sortBox.width - chevronBox.x - chevronBox.width).toBeGreaterThan(10);
    await page.screenshot({
      path: `test-results/overview-${width}.png`,
      fullPage: true,
    });
  }
  await page.getByRole("button", { name: "New task", exact: true }).click();
  await expect(page.getByLabel("Task title")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).not.toBeVisible();
  await expect(
    page.getByRole("button", { name: "New task", exact: true }),
  ).toBeFocused();
  await page.getByRole("link", { name: "Settings" }).click();
  await page.getByRole("button", { name: "Dark", exact: true }).click();
  await page.getByRole("link", { name: "Tasks" }).click();
  await page.screenshot({
    path: "test-results/overview-dark-390.png",
    fullPage: true,
  });
  await page.route(taskList, (route) => route.abort());
  await page.getByRole("link", { name: "Settings" }).click();
  await page.waitForTimeout(100);
  await page.getByRole("link", { name: "Tasks" }).click();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Hello, kabir." })).toBeVisible();
  await page.route("/api/auth/me", (route) =>
    route.fulfill({ status: 401, json: {} }),
  );
  await page.reload();
  await expect(page).toHaveURL(/login/);
  await page.screenshot({ path: "test-results/login-390.png", fullPage: true });
  expect(errors).toEqual([]);
});
test("backend unavailable and invalid credentials are recoverable", async ({
  page,
}) => {
  await page.route("/api/**", (route) => route.abort());
  await page.goto("/login");
  await page.getByLabel("Email address").fill(user.email);
  await page
    .getByLabel("Password", { exact: true })
    .fill("correct horse battery staple");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("couldnâ€™t reach Dayline");
  await page.route("/api/auth/session", (route) =>
    route.fulfill({ status: 401, json: {} }),
  );
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText(
    "email or password is incorrect",
  );
});

test("task loading failure retries, failed writes preserve data, and 401 signs out", async ({
  page,
}) => {
  await mockApi(page);
  await page.route(taskList, (route) =>
    route.fulfill({ status: 500, json: {} }),
  );
  await login(page);
  await expect(page.getByRole("alert")).toContainText(
    "Something went wrong on the server",
  );
  await expect(page.locator(".task-row")).toHaveCount(0);
  await page.unroute(taskList);
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.locator(".task-row")).toHaveCount(5);
  await page.route("/api/tasks/1", (route) =>
    route.fulfill({ status: 500, json: {} }),
  );
  await page
    .getByRole("button", {
      name: "Complete: Review the API integration",
      exact: true,
    })
    .click();
  await expect(page.getByRole("alert")).toContainText(
    "Something went wrong on the server",
  );
  await expect(
    page.getByRole("button", {
      name: "Complete: Review the API integration",
      exact: true,
    }),
  ).toHaveAttribute("aria-pressed", "false");
  await page.route("/api/tasks/1", (route) =>
    route.fulfill({ status: 401, json: {} }),
  );
  await page
    .getByRole("button", {
      name: "Complete: Review the API integration",
      exact: true,
    })
    .click();
  await expect(page).toHaveURL(/login/);
  await expect(page.getByRole("status")).toContainText("session has expired");
});

test("Zen runs a custom fullscreen countdown and returns to the workspace", async ({ page }) => {
  await mockApi(page);
  await login(page);
  await page.getByRole("link", { name: "Zen" }).click();
  await expect.poll(() => page.locator(".zen-entry video").evaluate(v => (v as HTMLVideoElement).currentTime)).toBeGreaterThan(0);
  const duration = page.getByLabel("Focus duration in minutes");
  await duration.fill("0");
  await page.getByRole("button", { name: "Enter Zen" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await duration.fill("1");
  await page.clock.install();
  await page.getByRole("button", { name: "Enter Zen" }).click();
  await expect(page.getByRole("timer")).toHaveAccessibleName("01:00");
  await expect.poll(() => page.evaluate(() => !!document.fullscreenElement)).toBe(true);
  await expect.poll(() => page.locator("video").evaluate(v => (v as HTMLVideoElement).currentTime)).toBeGreaterThan(0);
  await page.screenshot({ path: "test-results/zen-pond.png" });
  await page.getByRole("button", { name: "Pause timer" }).click();
  const paused = await page.getByRole("timer").getAttribute("aria-label");
  await page.clock.fastForward(60000);
  await expect(page.getByRole("timer")).toHaveAccessibleName(paused!);
  expect(await page.locator("video").evaluate(v => (v as HTMLVideoElement).paused)).toBe(false);
  await page.getByRole("button", { name: "Resume timer" }).click();
  await page.clock.fastForward(60000);
  await expect(page.getByRole("timer")).toHaveAccessibleName("00:00");
  await expect(page.getByRole("status")).toHaveText("Session complete");
  await page.getByRole("button", { name: "Leave Zen" }).click();
  await expect(page.getByRole("button", { name: "Enter Zen" })).toBeFocused();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => Object.defineProperty(Element.prototype, "requestFullscreen", { value: undefined }));
  await page.getByRole("button", { name: "Enter Zen" }).click();
  await expect(page.getByRole("dialog").getByRole("button", { name: "Play pond animation" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("task-linked Zen offers a next step when the timer ends", async ({ page }) => {
  await mockApi(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await login(page);
  await page.getByRole("link", { name: "Zen", exact: true }).click();
  await page.getByRole("combobox", { name: "Task", exact: true }).selectOption("1");
  await page.getByLabel("Focus duration in minutes").fill("1");
  await page.clock.install();
  await page.getByRole("button", { name: "Enter Zen" }).click();
  await page.clock.fastForward(60000);
  const nextStep = page.getByLabel("Next step", { exact: true });
  await nextStep.fill("  ");
  await expect(page.getByRole("button", { name: "Save checkpoint" })).toBeEnabled();
  await nextStep.fill("Check the API response");
  await page.screenshot({ path: "test-results/resume-in-zen.png" });
  await page.getByRole("button", { name: "Save checkpoint" }).click();
  await page.getByRole("link", { name: "Lock in: Review the API integration" }).click();
  await expect(page.getByText("Check the API response", { exact: false })).toBeVisible();
  await page.getByRole("button", { name: "Start new timer" }).click();
  await page.getByRole("button", { name: "Leave Zen" }).click();
  await page.getByRole("button", { name: "Mark task done" }).click();
  await expect(page.getByRole("button", { name: "Mark active: Review the API integration" })).toBeVisible();
});

test("Zen keeps the leftover time and both notes across checkpoints", async ({ page }) => {
  await mockApi(page);
  await page.emulateMedia({ reducedMotion: "reduce", colorScheme: "dark" });
  await login(page);
  const resumeCard = page.getByRole("region", { name: "Pick up where you left off" });
  await expect(resumeCard).toHaveCount(0);
  await page.clock.install();
  await page.getByRole("link", { name: "Lock in: Review the API integration" }).click();
  await page.getByLabel("Focus duration in minutes").fill("25");
  await page.getByRole("button", { name: "Enter Zen" }).click();
  await page.clock.fastForward(60000);
  await page.getByRole("button", { name: "Pause timer" }).click();
  await page.clock.fastForward(5 * 60000);
  await page.getByRole("button", { name: "Leave Zen" }).click();
  await page.getByLabel("Next step", { exact: true }).fill("Learn modules");
  await page.getByRole("button", { name: "Save checkpoint" }).click();

  await expect(resumeCard).toContainText("Learn modules");
  const search = page.getByRole("textbox", { name: "Search tasks" });
  await search.fill("modules");
  await expect(page.locator(".task-row")).toHaveCount(1);
  await expect(page.locator(".task-row")).toContainText("Review the API integration");
  await search.press("Escape");
  await expect(resumeCard).toContainText(/^.*2[34]:\d{2} left.*$/);
  await page.screenshot({ path: "test-results/resume-card-desktop.png" });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(resumeCard.getByRole("link", { name: "Resume in Zen" })).toBeInViewport();
  await page.screenshot({ path: "test-results/resume-card-mobile.png" });
  await page.setViewportSize({ width: 1280, height: 720 });
  await resumeCard.getByRole("link", { name: "Resume in Zen" }).click();
  await expect(page.getByText(/^2[34]:\d{2} remaining$/)).toBeVisible();
  await page.getByRole("button", { name: "Reset timer" }).click();
  await expect(page.getByLabel("Focus duration in minutes")).toBeVisible();
  await page.getByRole("button", { name: "Keep saved timer" }).click();
  await page.getByRole("button", { name: "Resume in Zen", exact: true }).click();
  await expect(page.getByRole("timer")).toHaveAccessibleName(/^2[34]:\d{2}$/);
  await page.getByRole("button", { name: "Leave Zen" }).click();
  await page.getByLabel("Next step", { exact: true }).fill("Explore the frontend workflow");
  await page.getByRole("button", { name: "Save checkpoint" }).click();

  await page.getByRole("link", { name: "Zen", exact: true }).click();
  await page.getByRole("combobox", { name: "Task", exact: true }).selectOption("1");
  await expect(page.getByText(/^2[34]:\d{2} remaining$/)).toBeVisible();
  await page.getByRole("button", { name: "Resume in Zen", exact: true }).click();
  await expect(page.getByRole("timer")).toHaveAccessibleName(/^2[34]:\d{2}$/);
  await page.getByRole("button", { name: "Leave Zen" }).click();
  await page.getByRole("button", { name: "Leave without saving" }).click();
  await page.getByRole("link", { name: "Tasks", exact: true }).click();

  const task = page.locator(".task-row").filter({ hasText: "Review the API integration" });
  const openCheckpoints = task.getByRole("button", { name: "Checkpoints" });
  const rowHeight = (await task.boundingBox())?.height;
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await openCheckpoints.click();
  const dialog = page.getByRole("dialog", { name: "Checkpoints" });
  const summary = dialog.getByText("Saved checkpoints", { exact: true });
  await expect(summary).toBeVisible();
  await expect(dialog).toContainText("Time left in Zen");
  await expect(dialog).toContainText("Explore the frontend workflow");
  await page.screenshot({ path: "test-results/checkpoints-summary.png" });
  const flip = dialog.locator(".checkpoint-card").getByRole("button", { name: "View history" });
  expect(await dialog.evaluate((element) => element.scrollHeight - element.clientHeight)).toBeLessThanOrEqual(1);
  await flip.focus();
  await page.keyboard.press("Enter");
  const entries = dialog.getByRole("list", { name: "Checkpoint history" }).getByRole("listitem");
  await expect(entries).toHaveCount(2);
  await expect(entries.first()).toContainText("Learn modules");
  await expect(entries.last()).toContainText("Explore the frontend workflow");
  expect((await task.boundingBox())?.height).toBe(rowHeight);
  await page.screenshot({ path: "test-results/checkpoints-desktop.png" });

  await page.setViewportSize({ width: 390, height: 740 });
  const mobileDialog = (await dialog.boundingBox())!;
  expect(mobileDialog.x).toBeGreaterThan(0);
  expect(mobileDialog.x + mobileDialog.width).toBeLessThan(390);
  await page.screenshot({ animations: "disabled", path: "test-results/checkpoints-mobile.png" });
  const backToSummary = dialog.getByRole("button", { name: "View summary" });
  await expect(backToSummary).toBeFocused();
  await backToSummary.click();
  await expect(summary).toBeVisible();
  await expect(entries).toHaveCount(0);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(dialog.locator(".checkpoint-rotor")).toHaveCSS("transition-duration", "0s");
  await page.keyboard.press("Escape");
  await expect(dialog).not.toBeVisible();
  await expect(openCheckpoints).toBeFocused();
});

test("long checkpoint history scrolls inside the card", async ({ page }) => {
  await mockApi(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.route("**/api/tasks/1/focus-checkpoints", (route) =>
    route.fulfill({
      json: Array.from({ length: 20 }, (_, index) => ({
        id: 20 - index,
        note: `Checkpoint ${20 - index}`,
        remainingMs: 60000,
        completed: false,
        createdAt: "2026-12-11T12:00:00Z",
      })),
    }),
  );
  await login(page);
  await page.setViewportSize({ width: 390, height: 640 });
  await page.locator(".task-row").filter({ hasText: "Review the API integration" })
    .getByRole("button", { name: "Checkpoints" }).click();
  const dialog = page.getByRole("dialog", { name: "Checkpoints" });
  const card = dialog.locator(".checkpoint-card");
  await card.getByRole("button", { name: "View history" }).click();
  const history = card.getByRole("list", { name: "Checkpoint history" });
  await expect(history.getByRole("listitem")).toHaveCount(20);
  expect(await history.evaluate((element) => element.scrollHeight - element.clientHeight)).toBeGreaterThan(100);
  expect(await dialog.evaluate((element) => element.scrollHeight - element.clientHeight)).toBeLessThanOrEqual(1);
  await history.focus();
  await page.keyboard.press("End");
  await expect.poll(() => history.evaluate((element) => element.scrollTop)).toBeGreaterThan(100);
  await expect(card.getByRole("button", { name: "View summary" })).toBeInViewport();
});
