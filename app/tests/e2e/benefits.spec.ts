import { expect, test } from "@playwright/test";
import { signIn } from "./sign-in";

test("US-19: savings for each sample tender, without the software cost, and editable assumptions", async ({ page }) => {
  await signIn(page, "auditor", "/benefits/");
  const total = page.getByTestId("total");
  await expect(page.getByRole("row", { name: /^Valves/ })).toContainText("₹1,76,880");
  await expect(page.getByRole("row", { name: /^Energy audit/ })).toContainText("24");
  await expect(page.getByText("across 2 tenders")).toBeVisible();
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/r1.png`, fullPage: true });
  const before = await total.textContent();
  await page.getByLabel("Cost of one officer's hour").fill("2400");
  await expect(page.getByRole("row", { name: /^Valves/ })).toContainText("₹3,53,760");
  await page.getByLabel("Officers who check every bid").fill("");
  await expect(page.getByRole("alert").filter({ hasText: "Type a number" })).toContainText(
    "officers who check every bid",
  );
  await page.getByRole("button", { name: "Restore the assumptions" }).click();
  await expect(total).toHaveText(before!);
});

test("Time saved opens from the first screen, keeps its assumptions and leads back to a tender", async ({ page }) => {
  await signIn(page, "officer", "/");
  await page.getByRole("link", { name: "See the time saved" }).click();
  await expect(page.getByRole("heading", { name: "Time and effort saved" })).toBeVisible();
  await page.getByLabel("Officers who check every bid").fill("2");
  await page.reload();
  await expect(page.getByLabel("Officers who check every bid")).toHaveValue("2");
  await page.getByRole("button", { name: /^Valves/ }).click();
  await expect(page).toHaveURL(/setup/);
});
