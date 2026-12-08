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
  const email = `dayline-e2e-${Date.now()}@example.com`;
  const otherEmail = email.replace("@", "-other@");
  const password = "dayline integration test password";
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  try {
    await page.goto("/register");
    await page.getByLabel("Email address").fill(email);
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Create your workspace" }).click();
    await expect(
      page.getByRole("heading", { name: `Hello, ${email.split("@")[0]}.` }),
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
    const tasks = await all.json();
    expect(tasks).toHaveLength(1);
    expect(tasks[0].completed).toBe(true);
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
    await page.getByRole("button", { name: "Log out" }).click();
    await expect(page).toHaveURL(/login/);
    await page.getByLabel("Email address").fill(email);
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(
      page.getByRole("heading", { name: "A fresh start awaits." }),
    ).toBeVisible();
    expect(pageErrors).toEqual([]);
  } finally {
    // Account deletion is intentionally not a product feature. Only remove this test's exact emails.
    const env = backendRequire("dotenv").parse(
      readFileSync(new URL("../../backend/.env", import.meta.url)),
    );
    const client = new (backendRequire("pg").Client)({
      connectionString: env.DATABASE_URL,
    });
    await client.connect();
    try {
      await client.query("DELETE FROM users WHERE email = ANY($1::text[])", [
        [email, otherEmail],
      ]);
    } finally {
      await client.end();
    }
  }
});
