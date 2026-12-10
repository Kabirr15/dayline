import { test, expect } from "@playwright/test";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
const backendRequire = createRequire(
  new URL("../../backend/package.json", import.meta.url),
);
test("real NestJS registration, CRUD, ownership, duplicate email and logout", async ({
  page,
  request,
}) => {
  test.skip(
    process.env.RUN_LIVE !== "1",
    "Opt in with RUN_LIVE=1 against your local backend. Creates and cleans up only uniquely named test accounts.",
  );
  test.setTimeout(90000);
  const email = `dayline-e2e-${Date.now()}@example.com`;
  const otherEmail = email.replace("@", "-other@");
  const password = "dayline integration test password";
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  const env = backendRequire("dotenv").parse(
    readFileSync(new URL("../../backend/.env", import.meta.url)),
  );
  const client = new (backendRequire("pg").Client)({
    connectionString: env.DATABASE_URL,
  });
  await client.connect();
  async function signInFromForm() {
    await page.getByLabel("Email address").fill(email);
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
  }
  try {
    await page.goto("/register");
    await page.getByLabel("Email address").fill(email);
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Create your workspace" }).click();
    await expect(
      page.getByRole("heading", { name: "Hello there." }),
    ).toBeVisible();
    await page.getByRole("link", { name: "Settings" }).click();
    await page.getByRole("textbox", { name: "Nickname" }).fill("Kabir Test");
    await page.getByRole("button", { name: "Save nickname" }).click();
    await expect(page.getByRole("status")).toHaveText("Nickname saved.");
    await page.getByRole("link", { name: "Overview" }).click();
    await expect(
      page.getByRole("heading", { name: "Hello, Kabir Test." }),
    ).toBeVisible();
    await page.getByRole("button", { name: "New task", exact: true }).click();
    await page.getByLabel("Task title").fill("Trace React to PostgreSQL");
    await page
      .getByRole("button", { name: "Create task", exact: true })
      .click();
    await expect(
      page.getByRole("button", {
        name: "Trace React to PostgreSQL",
        exact: true,
      }),
    ).toBeVisible();
    await page
      .getByRole("button", {
        name: "Edit: Trace React to PostgreSQL",
        exact: true,
      })
      .click();
    await page.getByLabel("Task title").fill("Explain real persistence");
    await page.getByRole("button", { name: "Save changes" }).click();
    await page
      .getByRole("button", {
        name: "Complete: Explain real persistence",
        exact: true,
      })
      .click();
    await expect(
      page.getByRole("button", {
        name: "Mark active: Explain real persistence",
      }),
    ).toBeVisible();
    const login = await request.post("http://localhost:3000/auth/login", {
      data: { email, password },
    });
    expect(login.status()).toBe(200);
    const { accessToken } = await login.json();
    const headers = { Authorization: `Bearer ${accessToken}` };
    const all = await request.get("http://localhost:3000/tasks", { headers });
    expect(all.headers()["cache-control"]).toBe("no-store");
    const tasks = await all.json();
    expect(tasks).toHaveLength(1);
    expect(tasks[0].completed).toBe(true);
    const stored = await client.query(
      "SELECT title, completed FROM tasks WHERE id = $1",
      [tasks[0].id],
    );
    expect(stored.rows).toEqual([
      { title: "Explain real persistence", completed: true },
    ]);
    const workspacePicker = page.getByRole("combobox", { name: "Workspace" });
    const personalId = await workspacePicker.inputValue();
    expect(String(tasks[0].workspaceId)).toBe(personalId);
    await page.getByRole("button", { name: "New workspace" }).click();
    await page.getByLabel("Workspace name").fill("Study");
    await page.getByRole("button", { name: "Create workspace" }).click();
    await expect(workspacePicker.locator("option:checked")).toHaveText("Study");
    const studyId = await workspacePicker.inputValue();
    await expect(
      page.getByRole("heading", { name: "A fresh start awaits." }),
    ).toBeVisible();
    await page.getByRole("button", { name: "New task", exact: true }).click();
    await page.getByLabel("Task title").fill("Study-only task");
    await page.getByRole("radio", { name: "High" }).check();
    await page
      .getByRole("button", { name: "Create task", exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: "Study-only task", exact: true }),
    ).toBeVisible();
    await workspacePicker.selectOption(personalId);
    await expect(
      page.getByRole("button", { name: "Study-only task", exact: true }),
    ).toHaveCount(0);
    await page.getByRole("button", { name: "Log out" }).click();
    await expect(page).toHaveURL(/login/);
    await signInFromForm();
    await expect(
      page.getByRole("heading", { name: "Hello, Kabir Test." }),
    ).toBeVisible();
    await workspacePicker.selectOption(studyId);
    await expect(
      page.getByRole("button", { name: "Study-only task", exact: true }),
    ).toBeVisible();
    await workspacePicker.selectOption(personalId);
    await page.getByRole("link", { name: "Completed", exact: true }).click();
    const completedControl = page.getByRole("button", {
      name: "Mark active: Explain real persistence",
    });
    await expect(completedControl).toBeVisible();
    const outer = (await completedControl.boundingBox())!;
    const inner = (await completedControl.locator("svg").boundingBox())!;
    expect(
      Math.abs(outer.x + outer.width / 2 - inner.x - inner.width / 2),
    ).toBeLessThan(1);
    expect(
      Math.abs(outer.y + outer.height / 2 - inner.y - inner.height / 2),
    ).toBeLessThan(1);
    await page.getByRole("link", { name: "Overview", exact: true }).click();
    const profile = await request.get("http://localhost:3000/auth/me", {
      headers,
    });
    expect(profile.headers()["cache-control"]).toBe("no-store");
    expect(await profile.json()).toMatchObject({ nickname: "Kabir Test" });
    expect(await profile.json()).not.toHaveProperty("passwordHash");
    expect(
      (
        await request.patch(`http://localhost:3000/tasks/${tasks[0].id}`, {
          headers,
          data: { priority: "urgent" },
        })
      ).status(),
    ).toBe(400);
    expect(
      (
        await request.patch("http://localhost:3000/auth/me", {
          data: { nickname: "Test" },
        })
      ).status(),
    ).toBe(401);
    expect(
      (
        await request.patch("http://localhost:3000/auth/me", {
          headers,
          data: { nickname: "x".repeat(41) },
        })
      ).status(),
    ).toBe(400);
    expect(
      (
        await request.post("http://localhost:3000/auth/register", {
          data: { email, password },
        })
      ).status(),
    ).toBe(409);
    expect(
      (
        await request.post("http://localhost:3000/auth/register", {
          data: { email: otherEmail, password },
        })
      ).status(),
    ).toBe(201);
    const otherLogin = await request.post("http://localhost:3000/auth/login", {
      data: { email: otherEmail, password },
    });
    const otherHeaders = {
      Authorization: `Bearer ${(await otherLogin.json()).accessToken}`,
    };
    const foreignWorkspaceTasks = `http://localhost:3000/tasks?workspaceId=${studyId}`;
    const studyWorkspaceUrl = `http://localhost:3000/workspaces/${studyId}`;
    expect(
      (
        await request.delete(studyWorkspaceUrl, { headers: otherHeaders })
      ).status(),
    ).toBe(404);
    expect(
      (
        await request.delete(`http://localhost:3000/workspaces/${personalId}`, {
          headers,
        })
      ).status(),
    ).toBe(409);
    expect(
      (
        await request.get(foreignWorkspaceTasks, { headers: otherHeaders })
      ).status(),
    ).toBe(404);
    expect(
      (
        await request.post(foreignWorkspaceTasks, {
          headers: otherHeaders,
          data: { title: "Other account task" },
        })
      ).status(),
    ).toBe(404);
    expect(
      (
        await request.post("http://localhost:3000/workspaces", {
          headers,
          data: { name: "study" },
        })
      ).status(),
    ).toBe(409);
    for (const method of ["get", "patch", "delete"] as const)
      expect(
        (
          await request[method](`http://localhost:3000/tasks/${tasks[0].id}`, {
            headers: otherHeaders,
            ...(method === "patch" ? { data: { completed: false } } : {}),
          })
        ).status(),
      ).toBe(404);
    expect(
      await (
        await request.get("http://localhost:3000/tasks", {
          headers: otherHeaders,
        })
      ).json(),
    ).toEqual([]);
    expect(
      await (
        await request.get("http://localhost:3000/auth/me", {
          headers: otherHeaders,
        })
      ).json(),
    ).toMatchObject({ nickname: null });
    await page
      .getByRole("button", { name: "Mark active: Explain real persistence" })
      .click();
    await expect(
      page.getByRole("button", {
        name: "Complete: Explain real persistence",
        exact: true,
      }),
    ).toBeVisible();
    await page
      .getByRole("button", { name: "Delete: Explain real persistence" })
      .click();
    await page
      .getByRole("button", { name: "Delete task", exact: true })
      .click();
    await expect(
      page.getByRole("heading", { name: "A fresh start awaits." }),
    ).toBeVisible();
    expect(
      (await client.query("SELECT id FROM tasks WHERE id = $1", [tasks[0].id]))
        .rowCount,
    ).toBe(0);
    await page.getByRole("button", { name: "Log out" }).click();
    await expect(page).toHaveURL(/login/);
    await signInFromForm();
    await expect(
      page.getByRole("heading", { name: "A fresh start awaits." }),
    ).toBeVisible();
    await page.getByRole("link", { name: "Settings" }).click();
    await page.getByRole("textbox", { name: "Nickname" }).clear();
    await page.getByRole("button", { name: "Save nickname" }).click();
    await expect(page.getByRole("status")).toHaveText("Nickname saved.");
    expect(
      await (
        await request.get("http://localhost:3000/auth/me", { headers })
      ).json(),
    ).toMatchObject({ nickname: null });
    await page.getByRole("link", { name: "Overview", exact: true }).click();
    await workspacePicker.selectOption(studyId);
    const high = page
      .locator(".task-row")
      .filter({ hasText: "Study-only task" });
    await expect(high.locator(".task-priority")).toHaveText("High");
    await page.getByRole("button", { name: "New task", exact: true }).click();
    await page.getByLabel("Task title").fill("Later study task");
    await page.getByRole("radio", { name: "Low" }).check();
    await page
      .getByRole("button", { name: "Create task", exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: "Later study task", exact: true }),
    ).toBeVisible();
    await expect(page.locator(".task-row").first()).toContainText(
      "Study-only task",
    );
    await page.getByRole("button", { name: "Edit: Later study task" }).click();
    await page.getByRole("radio", { name: "High" }).check();
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.locator(".task-row").first()).toContainText(
      "Later study task",
    );
    await page
      .getByRole("button", { name: "Delete workspace", exact: true })
      .click();
    await page.getByRole("button", { name: "Keep workspace" }).click();
    await expect(workspacePicker.locator("option:checked")).toHaveText("Study");
    await page
      .getByRole("button", { name: "Delete workspace", exact: true })
      .click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Delete workspace", exact: true })
      .click();
    await expect(workspacePicker.locator("option:checked")).toHaveText(
      "Personal",
    );
    await expect(
      workspacePicker.locator("option", { hasText: "Study" }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Study-only task", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Later study task", exact: true }),
    ).toBeVisible();
    const moved = await request.get(
      `http://localhost:3000/tasks?workspaceId=${personalId}`,
      { headers },
    );
    expect(await moved.json()).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ title: "Study-only task", priority: "high" }),
        expect.objectContaining({
          title: "Later study task",
          priority: "high",
        }),
      ]),
    );
    expect(pageErrors).toEqual([]);
  } finally {
    // Account deletion is intentionally not a product feature. Only remove this test's exact emails.
    try {
      await client.query("DELETE FROM users WHERE email = ANY($1::text[])", [
        [email, otherEmail],
      ]);
    } finally {
      await client.end();
    }
  }
});
