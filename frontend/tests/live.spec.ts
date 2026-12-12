import { createHash } from "node:crypto";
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
    await page.getByRole("link", { name: "Tasks" }).click();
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
    await page.getByRole("link", { name: "Lock in: Explain real persistence" }).click();
    await page.getByRole("button", { name: "Enter Zen" }).click();
    await page.clock.install();
    await page.clock.fastForward(60000);
    await page.getByRole("button", { name: "Leave Zen" }).click();
    await page.getByLabel("Next step", { exact: true }).fill("Trace the save call");
    await page.getByRole("button", { name: "Save checkpoint" }).click();
    await expect(page.getByRole("link", { name: "Resume in Zen: Explain real persistence" })).toBeVisible();
    const browserSession = (await page.context().cookies()).find((cookie) => cookie.name === "dayline-session");
    expect(browserSession?.httpOnly).toBe(true);
    const cookieHeader = { Cookie: `${browserSession!.name}=${browserSession!.value}` };
    const csrfAttempt = await request.patch("http://localhost:3000/auth/me", {
      headers: { ...cookieHeader, Origin: "http://localhost:5173" },
      data: { nickname: "Untrusted write" },
    });
    expect(csrfAttempt.status()).toBe(403);
    const wrongOrigin = await request.patch("http://localhost:3000/auth/me", {
      headers: { ...cookieHeader, Origin: "https://untrusted.example", "X-Dayline-Request": "1" },
      data: { nickname: "Untrusted write" },
    });
    expect(wrongOrigin.status()).toBe(403);
    await page.reload();
    await expect(page.getByRole("link", { name: "Resume in Zen: Explain real persistence" })).toBeVisible();
    await page.getByRole("button", { name: "Log out" }).click();
    await expect(page).toHaveURL(/login/);
    expect((await request.get("http://localhost:3000/auth/me", { headers: cookieHeader })).status()).toBe(401);
    await page.reload();
    await expect(page.getByRole("button", { name: "Sign in", exact: true })).toBeVisible();
    await signInFromForm();
    const resumeCard = page.getByRole("region", { name: "Pick up where you left off" });
    await expect(resumeCard).toContainText("Trace the save call");
    await page.getByRole("link", { name: "Zen", exact: true }).click();
    const savedTaskOption = page.getByRole("option", { name: /^Explain real persistence/ });
    const savedTaskId = await savedTaskOption.getAttribute("value");
    await page.getByRole("combobox", { name: "Task", exact: true }).selectOption(savedTaskId!);
    await expect(page.getByText(/^2[34]:\d{2} remaining$/)).toBeVisible();
    await page.getByRole("button", { name: "Resume in Zen", exact: true }).click();
    await expect(page.getByRole("timer")).toHaveAccessibleName(/^2[34]:\d{2}$/);
    await page.getByRole("button", { name: "Leave Zen" }).click();
    await page.getByRole("button", { name: "Leave without saving" }).click();
    await page.getByRole("link", { name: "Tasks", exact: true }).click();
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
    const resumeUrl = "http://localhost:3000/tasks/resume";
    await expect(page.getByRole("region", { name: "Pick up where you left off" })).toHaveCount(0);
    expect(await (await request.get(resumeUrl, { headers })).json()).toEqual({ task: null });
    const all = await request.get("http://localhost:3000/tasks", { headers });
    expect(all.headers()["cache-control"]).toBe("no-store");
    const tasks = await all.json();
    expect(tasks).toHaveLength(1);
    expect(tasks[0].completed).toBe(true);
    expect(tasks[0].focusRemainingMs).toBeNull();
    const checkpointUrl = `http://localhost:3000/tasks/${tasks[0].id}/focus-checkpoints`;
    const history = await request.get(checkpointUrl, { headers });
    expect(history.status()).toBe(200);
    const checkpoints = await history.json();
    expect(checkpoints).toHaveLength(1);
    expect(checkpoints[0]).toMatchObject({ note: "Trace the save call", completed: false });
    expect(checkpoints[0].remainingMs).toBeGreaterThan(0);
    const repeat = await request.post(checkpointUrl, {
      headers,
      data: {
        attemptId: checkpoints[0].attemptId,
        note: "Trace the save call",
        completed: false,
        remainingMs: checkpoints[0].remainingMs,
      },
    });
    expect(repeat.status()).toBe(201);
    expect(await (await request.get(checkpointUrl, { headers })).json()).toHaveLength(1);

    const stored = await client.query(
      'SELECT title, completed, "nextStep" FROM tasks WHERE id = $1',
      [tasks[0].id],
    );
    expect(stored.rows).toEqual([
      { title: "Explain real persistence", completed: true, nextStep: "Trace the save call" },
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
    await page.getByRole("link", { name: "Lock in: Study-only task" }).click();
    await page.getByRole("button", { name: "Enter Zen" }).click();
    await page.getByRole("button", { name: "Leave Zen" }).click();
    await page.getByLabel("Next step", { exact: true }).fill("Review the study notes");
    await page.getByRole("button", { name: "Save checkpoint" }).click();
    await workspacePicker.selectOption(personalId);
    await expect(
      page.getByRole("button", { name: "Study-only task", exact: true }),
    ).toHaveCount(0);
    await expect(resumeCard).toContainText("Review the study notes");
    await expect(resumeCard).toContainText("Study");
    await resumeCard.getByRole("link", { name: "Resume in Zen" }).click();
    await expect(workspacePicker.locator("option:checked")).toHaveText("Study");
    await expect(page.getByRole("button", { name: "Resume in Zen", exact: true })).toBeVisible();
    await page.reload();
    await expect(page.getByRole("button", { name: "Resume in Zen", exact: true })).toBeVisible();
    await page.getByRole("link", { name: "Tasks", exact: true }).click();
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
    await page.getByRole("button", { name: "Completed", exact: true }).click();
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
    await page.getByRole("button", { name: "All tasks", exact: true }).click();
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
    expect((await request.get(checkpointUrl, { headers: otherHeaders })).status()).toBe(404);
    expect((await request.post(checkpointUrl, {
      headers: otherHeaders,
      data: { attemptId: checkpoints[0].attemptId, remainingMs: 0, completed: false },
    })).status()).toBe(404);
    expect(await (await request.get(resumeUrl, { headers: otherHeaders })).json()).toEqual({ task: null });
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
    expect(
      (await request.patch(`http://localhost:3000/tasks/${tasks[0].id}`, {
        headers: otherHeaders,
        data: { nextStep: "Cross-account write" },
      })).status(),
    ).toBe(404);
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
    await page.getByRole("link", { name: "Tasks", exact: true }).click();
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
    const lastSession = (await page.context().cookies()).find((cookie) => cookie.name === "dayline-session");
    const hash = createHash("sha256").update(lastSession!.value).digest("hex");
    const expired = await client.query(
      'UPDATE browser_sessions SET "expiresAt" = now() WHERE "tokenHash" = $1',
      [hash],
    );
    expect(expired.rowCount).toBe(1);
    await page.reload();
    await expect(page).toHaveURL(/login/);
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
