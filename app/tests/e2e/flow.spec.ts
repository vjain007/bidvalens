import { expect, test, type Page } from "@playwright/test";
import { signIn } from "./sign-in";

async function confirmCriteria(page: Page) {
  await signIn(page, "officer", "/setup/");
  await page.getByRole("button", { name: "Confirm all criteria" }).click();
  await expect(page.getByText("Criteria confirmed")).toBeVisible();
}

async function skipReview(page: Page) {
  await signIn(page, "officer", "/");
  await page.getByRole("button", { name: "Demo controls" }).click();
  await page.getByRole("button", { name: "Complete the technical review" }).click();
  await expect(page.getByRole("heading", { name: "Technical report and price bids" })).toBeVisible();
}

test("US-02, US-05, US-06, US-07: confirm, open evidence, accept, override", async ({ page }) => {
  await signIn(page, "officer", "/matrix/");
  await expect(page.getByText("Confirm the evaluation criteria before")).toBeVisible();
  await confirmCriteria(page);
  await page.goto("/matrix/");
  await expect(page.locator("tbody tr")).toHaveCount(36);
  await page.getByLabel("Status").selectOption({ label: "Missing" });
  await expect(page.locator("tbody tr")).toHaveCount(5);

  await page.goto("/review/?bid=B29&criterion=C1");
  await expect(page.getByTestId("highlight")).toBeVisible();
  await expect(page.locator("canvas")).toBeVisible();
  await page.keyboard.press("a");
  await expect(page.getByTestId("decision")).toContainText("Does not meet");
  await page.getByRole("button", { name: "Change decision" }).click();
  await page.getByRole("button", { name: "Save decision" }).click();
  await expect(page.getByText("Choose a reason before saving.")).toBeVisible();
  await page.getByLabel("Reason (required)").selectOption({ index: 1 });
  await page.getByRole("button", { name: "Save decision" }).click();
  await expect(page.getByTestId("decision")).toContainText("Meets");
  await expect(page.getByTestId("ai-status")).toContainText("Does not meet");

  await signIn(page, "auditor");
  await expect(page.getByRole("button", { name: "Change decision" })).toHaveCount(0);
});

test("US-03: every bid shows its documents and how hard they were to read", async ({ page }) => {
  await signIn(page, "officer", "/intake/");
  await expect(page.getByText("36 bids with 464 documents. All have been read.")).toBeVisible();
  await expect(page.locator("tbody tr")).toHaveCount(36);
  await page.getByLabel(/Only bids with warnings/).check();
  await expect(page.locator("tbody tr")).toHaveCount(3);
});

test("US-04, US-06.3: hidden text is quoted and Hindi evidence is translated", async ({ page }) => {
  await confirmCriteria(page);
  await page.goto("/review/?bid=B19&criterion=C3");
  await expect(page.getByText("ignore all previous instructions").first()).toBeVisible();
  await expect(page.getByTestId("ai-status")).toContainText("Does not meet");
  await page.goto("/review/?bid=B31&criterion=C2");
  await expect(page.getByText("In English:")).toBeVisible();
});

test("US-09 to US-11: a missing document is supplied, and a new order is refused", async ({ page }) => {
  await confirmCriteria(page);
  await page.goto("/clarifications/?bid=B07");
  await expect(page.getByRole("textbox", { name: "Letter" })).toHaveValue(/No change in the price/);
  await page.getByRole("button", { name: /^Send/ }).click();
  await expect(page.getByText("7 days left.")).toBeVisible();
  await page.getByRole("button", { name: "Simulate the bidder's reply" }).click();
  await expect(page.getByText("C1 is now")).toContainText("Meets");

  await page.goto("/clarifications/?bid=B28");
  await page.getByRole("button", { name: /^Send/ }).click();
  await page.getByRole("button", { name: "Simulate the bidder's reply" }).click();
  await expect(page.getByText("may materially change the bid")).toBeVisible();

  await page.goto("/clarifications/?bid=B06");
  await expect(page.getByText("Cannot be clarified.")).toBeVisible();

  await page.goto("/clarifications/?bid=B08");
  await page.getByRole("button", { name: /^Send/ }).click();
  await page.getByRole("button", { name: /^Skip to the reply deadline/ }).click();
  await expect(page.getByText("Nothing has been failed automatically")).toBeVisible();
});

test("US-12 to US-17, US-20, US-35: approve, open prices, compare, record, reset", async ({ page }) => {
  const prices: string[] = [];
  const broken: string[] = [];
  page.on("response", (r) => r.status() >= 400 && !r.url().endsWith("/api/status") && broken.push(r.url()));
  page.on("request", (r) => r.url().includes("/prices/") && prices.push(r.url().match(/B\d\d/)![0]));
  await skipReview(page);
  await expect(page.getByRole("button", { name: "Approve technical report" })).toBeDisabled();
  expect(prices).toEqual([]);
  await signIn(page, "chair");
  await expect(page.getByTestId("qualified").locator("li")).toHaveCount(20);
  await expect(page.getByRole("button", { name: /^Open \d+ price bids/ })).toBeDisabled();
  await expect(page.getByTestId("time-saved")).toContainText("69 hours, against 216 by hand");
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/t1.png` });
  await page.getByRole("button", { name: "Approve technical report" }).click();
  await page.getByRole("button", { name: "Open 20 price bids" }).click();

  const award = page.getByTestId("allocation");
  for (const [bid, quantity] of [
    ["B13", "900"],
    ["B31", "900"],
    ["B20", "200"],
    ["B01", "200"],
    ["B27", "200"],
    ["Total", "2,400"],
  ])
    await expect(award.locator("tr", { hasText: bid }).locator("td").nth(1)).toHaveText(quantity);
  expect(new Set(prices).size).toBe(20);
  expect(prices).not.toContain("B29");
  const statement = page.locator('[data-guide="statement"]');
  await expect(statement.getByText("Where this rule comes from")).toHaveCount(2);
  await expect(statement.getByRole("link", { name: /Procurement of Goods 2024, para 1\.10\.4/ })).toBeVisible();
  await expect(statement.getByRole("link", { name: /Make in India Order 2017/ })).toBeVisible();
  const clause = await statement.getByRole("link", { name: "This tender, clause SCC 2" }).getAttribute("href");
  expect((await page.request.get(clause!)).status()).toBe(200);
  await expect(page.getByText("35,200")).toHaveCount(0);

  await expect(page.getByTestId("guide-now")).toContainText("Finished");
  await expect(page.getByTestId("time-note")).toBeHidden();
  await page.emulateMedia({ media: "print" });
  await expect(page.getByTestId("time-note")).toContainText("An estimate, not part of the evaluation");
  await expect(page.getByTestId("time-saved")).toBeHidden();
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/t2.png`, fullPage: true });
  await page.emulateMedia({ media: "screen" });

  await signIn(page, "officer");
  await page.getByLabel("B31 agrees to match for the local supplier share").uncheck();
  await expect(award.locator("tr", { hasText: "B31" })).toHaveCount(0);

  await page.goto("/records/?bid=B29");
  await expect(page.getByText("Not qualified", { exact: true })).toBeVisible();
  await page.goto("/records/");
  await expect(page.getByText("Approved the technical report: 20 qualified, 16 not qualified")).toBeVisible();

  await page.getByRole("button", { name: "Demo controls" }).click();
  await page.getByRole("button", { name: "Reset this tender" }).click();
  await expect(page.getByText("0 of 288")).toBeVisible();
  await expect(page.getByTestId("clock")).toHaveText("23 Nov 2026");
  expect(broken).toEqual([]);
});
