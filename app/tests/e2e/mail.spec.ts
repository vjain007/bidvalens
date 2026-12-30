import { expect, test } from "@playwright/test";
import { signIn } from "./sign-in";

test("US-37: a letter is emailed, and the reply comes back into the app", async ({ page }) => {
  await signIn(page, "officer", "http://localhost:4181/setup/");
  await page.getByRole("button", { name: "Confirm all criteria" }).click();
  await page.goto("http://localhost:4181/clarifications/?bid=B07");
  await page.getByLabel("Email it for real").fill("bidder@example.com");
  await page.getByRole("button", { name: "Send by email" }).click();
  await expect(page.getByText("Emailed to bidder@example.com")).toBeVisible();
  const look = page.getByRole("button", { name: "Look for the reply now" });
  await look.click();
  await expect(page.getByText("No reply yet")).toBeVisible();
  await look.click();
  await expect(page.getByText("The accounts for that year are attached.")).toBeVisible();
  await expect(page.getByText("accounts.pdf")).toBeVisible();
  await page.getByRole("link", { name: "C1", exact: true }).click();
  await expect(page.getByTestId("ai-status")).toContainText("Missing"); // words in an email are not evidence
  await expect(page.getByText("The accounts for that year are attached.")).toBeVisible();
  await page.goto("http://localhost:4181/records/");
  await expect(page.getByText("Received an email reply from bidder@example.com")).toBeVisible();
});

test("US-37: the public copy offers no real email", async ({ page }) => {
  await signIn(page, "officer", "/setup/");
  await page.getByRole("button", { name: "Confirm all criteria" }).click();
  await page.goto("/clarifications/?bid=B07");
  await expect(page.getByRole("button", { name: /^Send, with/ })).toBeVisible();
  await expect(page.getByLabel("Email it for real")).toHaveCount(0);
});
