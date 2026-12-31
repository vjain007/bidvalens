import { expect, test } from "@playwright/test";
import { signIn } from "./sign-in";

const menu = (page: import("@playwright/test").Page) => page.getByRole("navigation", { name: "Main" });

test("US-33: nothing shows before sign-in, and each role gets its own screens", async ({ page }) => {
  await page.goto("/matrix/");
  await page.getByRole("button", { name: "Start the demo", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await expect(page.locator("input")).toHaveCount(0); // never ask for a password
  await expect(page.getByText("Indrovalt")).toHaveCount(0);

  await signIn(page, "officer");
  await expect(page.getByTestId("person")).toContainText("Evaluation officer");
  await expect(menu(page).getByRole("link", { name: "Clarifications" })).toBeVisible();
  await expect(page.getByRole("button", { name: /Your own tender/ })).toBeVisible();
  await page.goto("/setup/");
  await page.getByRole("button", { name: "Confirm all criteria" }).click();

  await signIn(page, "chair");
  await expect(menu(page).getByRole("link", { name: "Clarifications" })).toHaveCount(0);
  await page.goto("/clarifications/");
  await expect(page.getByText("This screen is not part of your role.")).toBeVisible();
  await page.goto("/review/?bid=B29&criterion=C1");
  await expect(page.getByText("Only the evaluation officer can do this.")).toBeVisible();
  await expect(page.getByRole("button", { name: /^Accept/ })).toHaveCount(0);

  await signIn(page, "auditor", "/clarifications/?bid=B07");
  await expect(page.getByRole("button", { name: /^Send/ })).toBeDisabled();
  await page.goto("/records/");
  await expect(page.getByText("Anvita Solmarkar, Evaluation officer")).toBeVisible();
  await page.reload();
  await expect(page.getByTestId("person")).toContainText("Auditor");
});

test("US-34: a bid with text planted for the AI is heard, then rejected", async ({ page }) => {
  await signIn(page, "officer", "/setup/");
  await page.getByRole("button", { name: "Confirm all criteria" }).click();
  await page.goto("/intake/");
  await page.getByRole("link", { name: "Decide on this security breach" }).click();
  const breach = page.getByRole("region", { name: "Security breach" });
  await expect(breach).toContainText("ignore all previous instructions");
  await expect(breach.getByRole("link", { name: /Rule 175\(2\)/ })).toBeVisible();
  await expect(breach.getByLabel("Reject for a security breach")).toHaveCount(0); // not before the bidder is heard
  await breach.getByRole("button", { name: "Ask the bidder to explain" }).click();
  await breach.getByRole("button", { name: "Simulate the bidder's explanation" }).click();
  await breach.getByRole("button", { name: "Save security decision" }).click();
  await expect(breach.getByRole("alert")).toContainText("Choose what happens");
  await breach.getByLabel("Reject for a security breach").check();
  await breach.getByLabel("Reason for this step").selectOption({ index: 1 });
  await breach.getByRole("button", { name: "Save security decision" }).click();
  await expect(breach).toContainText("Anvita Solmarkar");
  await page.goto("/matrix/");
  await expect(page.locator("tbody tr", { hasText: "B19" })).toContainText("Not qualified");
  await page.goto("/report/");
  await expect(page.getByTestId("not-qualified")).toContainText("Rejected for a security breach");
  await page.goto("/records/?bid=B19");
  await expect(page.getByText(/explanation asked for on/)).toBeVisible();
});

test("US-33: nobody is stuck in a role whose turn has not come", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Start the demo", exact: true }).click();
  await page.getByRole("button", { name: "Continue with single sign-on" }).click();
  await expect(page.getByText("Comes later, after the officer")).toHaveCount(2);
  await page.getByRole("button", { name: /^Sign in as .*, Committee chair$/ }).click();
  await expect(page.getByRole("heading", { name: "The evaluation officer goes first" })).toBeVisible();
  await page.getByRole("button", { name: "Start as the evaluation officer" }).click();
  await expect(page.getByTestId("person")).toContainText("Evaluation officer");

  // Someone who goes in anyway still finds the way back
  await signIn(page, "chair");
  await expect(page.getByText("There is nothing for the committee chair to do yet.")).toBeVisible();
  await page.getByRole("button", { name: "Sign in as the evaluation officer" }).click();
  await page.getByRole("button", { name: /^Sign in as .*, Evaluation officer$/ }).click();

  // When the report waits for the chair, the chair goes straight in
  await page.getByRole("button", { name: "Start: Valves" }).click();
  await page.getByRole("button", { name: "Demo controls" }).click();
  await page.getByRole("button", { name: "Complete the technical review" }).click();
  await page.waitForURL(/report/);
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.getByRole("button", { name: "Continue with single sign-on" }).click();
  await page.getByRole("button", { name: /^Sign in as .*, Committee chair$/ }).click();
  await expect(page.getByTestId("person")).toContainText("Committee chair");
});
