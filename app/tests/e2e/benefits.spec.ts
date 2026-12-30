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

test("Time saved can be found from the first screen, a narrow window and the upload tab", async ({ page }) => {
  await page.setViewportSize({ width: 700, height: 900 });
  await signIn(page, "officer", "/");
  const item = page.getByRole("banner").getByRole("link", { name: "Time saved" });
  await expect(item).toBeInViewport({ ratio: 1 });
  await page.getByRole("link", { name: "See the time saved" }).click();
  await expect(page.getByRole("heading", { name: "Time and effort saved" })).toBeVisible();
  await page.goto("/upload/");
  await item.click();
  await expect(page.getByRole("heading", { name: "Time and effort saved" })).toBeVisible();
  // A tender button leads back into that tender, even the one open before
  await page.getByRole("button", { name: /^Valves/ }).click();
  await expect(page).toHaveURL(/setup/);
});
