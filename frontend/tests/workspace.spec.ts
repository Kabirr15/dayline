import { test, expect, type Page } from "@playwright/test";
const user = {
  id: 1,
  email: "kabir@example.com",
  nickname: "kabir",
  createdAt: "2026-12-01T10:00:00Z",
  updatedAt: "2026-12-01T10:00:00Z",
};
const token = `header.${Buffer.from(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 900 })).toString("base64url")}.signature`;
const taskList = /^http:\/\/localhost:3000\/tasks\?workspaceId=1$/;
async function mockApi(page: Page) {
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
    ownerId: 1,
    workspaceId: 1,
    priority: "medium",
    createdAt: "2026-12-08T08:00:00Z",
    updatedAt: "2026-12-08T08:00:00Z",
  }));
  await page.route("http://localhost:3000/**", async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    const method = request.method();
    const headers = {
      "access-control-allow-origin": "*",
      "access-control-allow-headers": "authorization,content-type",
      "access-control-allow-methods": "GET,POST,PATCH,DELETE",
    };
    const reply = (body: unknown, status = 200) =>
      route.fulfill({ status, headers, json: body });
    if (method === "OPTIONS") return reply({});
    if (path === "/auth/login") return reply({ accessToken: token });
    if (path === "/auth/register") return reply(user, 201);
    if (path === "/auth/me") return reply(user);
    if (path === "/workspaces")
      return reply([{ id: 1, name: "Personal", isDefault: true }]);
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
  await page.getByLabel("Search tasks").fill("lifecycle");
  await expect(page.locator(".task-row")).toHaveCount(1);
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
    page.getByRole("heading", { name: "Nothing by that name." }),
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
  // Reload discards the in-memory session by design.
  await page.reload();
  await expect(page).toHaveURL(/login/);
  await page.screenshot({ path: "test-results/login-390.png", fullPage: true });
  expect(errors).toEqual([]);
});
test("backend unavailable and invalid credentials are recoverable", async ({
  page,
}) => {
  await page.route("http://localhost:3000/**", (route) => route.abort());
  await page.goto("/login");
  await page.getByLabel("Email address").fill(user.email);
  await page
    .getByLabel("Password", { exact: true })
    .fill("correct horse battery staple");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("couldn’t reach Dayline");
  await page.route("http://localhost:3000/auth/login", (route) =>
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
  await page.route("http://localhost:3000/tasks/1", (route) =>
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
  await page.route("http://localhost:3000/tasks/1", (route) =>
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
