import { expect, test, type Page } from "@playwright/test";
import { signIn } from "./sign-in";

/** Follow the guide: change person or screen if it says so, until its advice is on this screen. */
async function follow(page: Page) {
  const guide = page.getByRole("region", { name: "Guide" });
  const role = guide.getByRole("button", { name: /^Sign in as the/ });
  const go = guide.getByRole("link", { name: "Take me there" });
  await expect(guide).toBeVisible();
  if (await role.isVisible()) {
    await role.click();
    await page
      .getByRole("button", { name: /^Sign in as / })
      .filter({ hasText: "Needed for the next step" })
      .click();
    await expect(guide).toBeVisible();
  }
  if (await go.isVisible()) {
    await go.click();
    await expect(go).toHaveCount(0);
  }
}
const now = (page: Page) => page.getByTestId("guide-now");
const press = (page: Page, name: string | RegExp) => page.getByRole("button", { name }).click();

test("US-26 to US-30, US-32: the whole energy audit, doing only what the guide says", async ({ page }) => {
  const prices: string[] = [];
  const broken: string[] = [];
  page.on("response", (r) => r.status() >= 400 && !r.url().endsWith("/api/status") && broken.push(r.url()));
  page.on("pageerror", (e) => broken.push(e.message));
  page.on("request", (r) => r.url().includes("/prices/") && prices.push(r.url().match(/B\d\d/)![0]));

  await signIn(page, "officer", "/");
  await press(page, "Start: Energy audit");
  await expect(now(page)).toHaveText("Read the rules, then confirm them");
  await expect(page.getByText("A bid needs at least 70 marks")).toBeVisible();
  await press(page, "Confirm all criteria");

  await expect(now(page)).toContainText("clear results together");
  await follow(page);
  page.once("dialog", (d) => d.accept());
  await press(page, /^Accept \d+ high-confidence/);

  await expect(now(page)).toContainText("Ask B06");
  await follow(page);
  await press(page, /^Send, with/);
  await expect(now(page)).toContainText("Get the reply from B06");
  await press(page, "Simulate the bidder's reply");

  // How many are left depends on how sure the reader was, so follow the guide until it moves on.
  const decided: string[] = [];
  await expect(now(page)).toContainText("Decide on");
  for (
    let title = await now(page).textContent();
    title!.startsWith("Decide on");
    title = await now(page).textContent()
  ) {
    decided.push(title!.slice(10, 13));
    await follow(page);
    if (title!.includes("B04") && title!.includes("Bid validity"))
      await expect(page.getByText("Too short by 30 days")).toBeVisible();
    await expect(page.getByTestId("highlight").first()).toBeVisible();
    await press(page, /^Accept: /);
    await expect(now(page)).not.toHaveText(title!);
  }
  expect(decided).toEqual(expect.arrayContaining(["B04", "B06"]));

  await expect(now(page)).toHaveText("Give each proposal its quality marks");
  expect(prices).toEqual([]);
  await follow(page);
  await expect(page.locator("tbody tr")).toHaveCount(5);
  await expect(page.getByText("has 66 marks, 4 below the minimum")).toBeVisible();
  await page.getByLabel("B01 Key staff").fill("51");
  await expect(page.getByRole("button", { name: "Confirm marks" })).toBeDisabled();
  await page.getByLabel("B01 Key staff").fill("47");
  await press(page, "Confirm marks");

  await expect(now(page)).toHaveText("Approve the technical report");
  await follow(page);
  await expect(page.getByTestId("qualified").locator("li")).toHaveCount(4);
  await press(page, "Approve technical report");
  await press(page, "Open 4 price bids");

  await expect(now(page)).toContainText("Ask B02");
  await expect(page.getByText("35.4% below").first()).toBeVisible();
  await expect(page.getByText("Provisional", { exact: true })).toBeVisible();
  await press(page, "Send the request");
  await press(page, "Simulate the bidder's explanation");
  await expect(page.getByTestId("explanation")).toContainText("1,120 expert days");

  const ranking = page.getByTestId("ranking").locator("tbody tr");
  const order = async (...rows: [string, string][]) => {
    await expect(ranking).toHaveCount(rows.length);
    for (const [i, [bid, score]] of rows.entries()) {
      await expect(ranking.nth(i)).toContainText(bid);
      await expect(ranking.nth(i)).toContainText(score);
    }
  };
  await order(["B02", "90.22"], ["B01", "88.45"], ["B06", "83.01"], ["B05", "82.19"]);
  await press(page, "Save decision");
  await expect(page.getByText("Choose to accept or reject.")).toBeVisible();
  await page.getByLabel("Accept the price").check();
  await page.getByLabel("Reason (required)").selectOption({ index: 1 });
  await press(page, "Save decision");
  await expect(now(page)).toContainText("Finished");
  await expect(page.getByTestId("winner")).toContainText("B02");

  await press(page, "Change the decision");
  await page.getByLabel("Reject the bid").check();
  await page.getByLabel("Reason (required)").selectOption({ index: 2 });
  await press(page, "Save decision");
  await order(["B01", "93.57"], ["B05", "88.71"], ["B06", "88.50"]);
  await expect(page.getByTestId("winner")).toContainText("B01");
  await expect(page.getByText("Before the low price was rejected, B02")).toBeVisible();
  expect(new Set(prices)).toEqual(new Set(["B01", "B02", "B05", "B06"]));

  const download = page.waitForEvent("download");
  await press(page, "Download CSV");
  expect((await download).suggestedFilename()).toBe("T2-comparative-statement.csv");
  await page.getByRole("link", { name: "See the records and log" }).click();
  await expect(page.getByText("Rejected the low price")).toBeVisible();
  await expect(page.getByText("Accepted the low price")).toBeVisible();
  await page.goto("/records/?bid=B02");
  await expect(page.getByText("35.4% below")).toBeVisible();
  expect(broken).toEqual([]);
});

test("US-26.3: one button switches tenders, and each keeps its own work", async ({ page }) => {
  await signIn(page, "officer", "/setup/");
  await expect(page.getByText("The lowest price wins")).toBeVisible();
  await press(page, "Confirm all criteria");
  const tenders = page.getByRole("group", { name: "Choose a tender" });
  await tenders.getByRole("button", { name: /Energy audit/ }).click();
  await expect(page.getByText("Quality 70%")).toBeVisible();
  await expect(now(page)).toHaveText("Read the rules, then confirm them");
  await expect(page.getByTestId("clock")).toHaveText("21 Dec 2026");
  await page.reload();
  await expect(page.getByText("Quality 70%")).toBeVisible();
  await tenders.getByRole("button", { name: /Valves/ }).click();
  await expect(page.getByText("Criteria confirmed")).toBeVisible();
  await expect(page.getByRole("link", { name: "Quality marks" })).toHaveCount(0);
});

test("US-32: the guide explains every screen and can do the checking", async ({ page }) => {
  await signIn(page, "officer", "/");
  for (const path of ["setup", "intake", "matrix", "review", "clarifications", "report", "records"]) {
    await page.goto(`/${path}/`);
    await expect(now(page)).toBeVisible();
    await expect(page.getByText("This screen:")).toBeVisible();
  }
  await page.goto("/setup/");
  await press(page, "Show me where");
  await expect(page.getByRole("button", { name: "Confirm all criteria" })).toHaveClass(/guide-flash/);
  await press(page, "Confirm all criteria");
  await expect(page.getByText("52 checks need your own decision")).toBeVisible();
  await press(page, "Demo controls");
  await press(page, "Complete the technical review");
  await expect(now(page)).toHaveText("Approve the technical report");
  await page
    .getByRole("group", { name: "Choose a tender" })
    .getByRole("button", { name: /Energy audit/ })
    .click();
  await press(page, "Demo controls");
  await press(page, "Complete the technical review");
  await expect(page.getByTestId("qualified").locator("li")).toHaveCount(4);
});
