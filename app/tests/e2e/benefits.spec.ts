import { expect, test } from "@playwright/test";
import { signIn } from "./sign-in";

test("US-19: examples load, every input moves the result, and mistakes are named", async ({ page }) => {
  await signIn(page, "auditor", "/benefits/");
  const verdict = page.getByTestId("verdict");
  await expect(verdict).toContainText("saves ₹2.57 crore a year");
  await expect(page.getByText("For each tender: ₹2.14 lakh")).toBeVisible();
  await expect(page.getByText("illustrative assumption")).toBeVisible();
  await expect(page.getByRole("figure")).toHaveCount(4);
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/r1.png`, fullPage: true });
  await page.getByRole("button", { name: "State department" }).click();
  await expect(verdict).toContainText("costs ₹6.08 lakh a year more than it saves");
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/r2.png`, fullPage: true });
  await page.getByRole("button", { name: "Conservative" }).click();
  await expect(verdict).toContainText("pays for itself and no more");
  await page.getByLabel("Tenders per year, your tenders").fill("120");
  await expect(page.getByText("You have changed the example.")).toBeVisible();
  await page.getByLabel("Hours per bid, per officer, checking by hand").fill("4");
  await expect(verdict).toContainText("saves ₹96 lakh a year");
  await page.getByLabel("Tenders per year, your tenders").fill("");
  await expect(page.getByText(/Type a number of 0 or more.*Tenders per year/)).toBeVisible();
});
