import { expect, test, type Page } from "@playwright/test";
import { signIn } from "./sign-in";

/** Someone new to tenders, who presses only what the guide says. */
const guide = (page: Page) => page.getByRole("region", { name: "Guide" });
const now = (page: Page) => page.getByTestId("guide-now");
const press = (page: Page, name: string | RegExp) => page.getByRole("button", { name }).first().click();

async function start(page: Page, tender: string) {
  await signIn(page, "officer", "/");
  await press(page, `Start: ${tender}`);
  await press(page, "Confirm all criteria");
  await guide(page).getByRole("link", { name: "Take me there" }).click();
  page.once("dialog", (d) => d.accept());
  await press(page, /^Accept \d+ high-confidence/);
}

async function chair(page: Page) {
  await guide(page)
    .getByRole("button", { name: /^Sign in as the committee chair/ })
    .click();
  await page
    .getByRole("button", { name: /^Sign in as / })
    .filter({ hasText: "Needed for the next step" })
    .click();
}

for (const answer of ["Meets", "Does not meet"])
  test(`US-08, US-39: the valve tender end to end with two decisions of my own (${answer})`, async ({ page }) => {
    await start(page, "Valves");
    await expect(now(page)).toContainText("Try it, 1 of 2. Ask B01");
    await guide(page).getByRole("link", { name: "Take me there" }).click();
    await press(page, /^Send/);
    await press(page, "Simulate the bidder's reply");
    await expect(now(page)).toContainText("Try it, 1 of 2. Decide on B01");
    await guide(page).getByRole("link", { name: "Take me there" }).click();
    await press(page, /^Accept: /);

    await expect(now(page)).toContainText("Try it, 2 of 2. Decide on B10");
    await guide(page).getByRole("link", { name: "Take me there" }).click();
    await page.getByLabel(answer, { exact: true }).check();
    await page.getByLabel("Reason (required)").selectOption({ index: answer === "Meets" ? 1 : 2 });
    await press(page, "Save decision");
    // The visitor is now at the bottom of the page, so the next step must be there too.
    await page.mouse.move(300, 400);
    await page.mouse.wheel(0, 2000);
    const bar = page.getByRole("complementary", { name: "Next step" });
    await expect(bar.getByRole("button", { name: /^Fill in the other 50/ })).toBeVisible();

    await expect(now(page)).toContainText("Fill in the other 50 checks");
    await expect(guide(page)).toContainText("In a real tender, an officer opens and decides each of these 50 checks");
    await press(page, /^Fill in the other 50/);
    await expect(page.getByTestId("samples")).toContainText("50 of 288 checks");
    await expect(page.getByTestId("qualified").locator("li")).toHaveCount(answer === "Meets" ? 21 : 20);
    await chair(page);
    await press(page, "Approve technical report");
    await press(page, /^Open \d+ price bids/);
    await expect(now(page)).toContainText("Finished");
    await expect(page.getByTestId("allocation")).toBeVisible();
    await expect(page.getByText("The ranking is not final")).toHaveCount(0);

    await page.goto("/records/");
    await expect(page.getByText("Sample step filled in by the demo").first()).toBeVisible();
  });

test("US-39: the shortcut also works at once, part way through a letter, and in the energy audit", async ({ page }) => {
  await start(page, "Valves");
  await page.goto("/clarifications/?bid=B08");
  await press(page, /^Send/);
  await press(page, /^Fill in the other 52/);
  await expect(page.getByTestId("qualified").locator("li")).toHaveCount(20);

  await page.goto("/");
  await start(page, "Energy audit");
  await press(page, /^Fill in the other 2/);
  await expect(now(page)).toHaveText("Give each proposal its quality marks");
  await press(page, "Confirm marks");
  await expect(now(page)).toHaveText("Approve the technical report");
});

test("US-39: the next step stays in sight when the guide is scrolled away", async ({ page }) => {
  await start(page, "Valves");
  const bar = page.getByRole("complementary", { name: "Next step" });
  await expect(bar).toHaveCount(0);
  await page.locator("footer").scrollIntoViewIfNeeded();
  await expect(bar).toContainText("Try it, 1 of 2");
});

test("US-01, US-39: every new visitor starts at step 1 as the evaluation officer", async ({ page, context }) => {
  await signIn(page, "officer", "/setup/");
  await press(page, "Confirm all criteria");
  await signIn(page, "chair");
  await page.reload();
  await expect(page.getByTestId("person")).toContainText("Committee chair"); // a refresh loses nothing

  const fresh = async (p: Page) => {
    await expect(p.getByRole("heading", { name: "How it works" })).toBeVisible();
    await p.getByRole("button", { name: "Start the demo", exact: true }).click();
    await press(p, "Continue with single sign-on");
    await p
      .getByRole("button", { name: /^Sign in as / })
      .filter({ hasText: "Start here" })
      .click();
    await expect(p.getByTestId("person")).toContainText("Evaluation officer");
    await expect(p.getByRole("button", { name: "Start: Valves" })).toBeVisible();
    await expect(p.getByText("0 of 288")).toBeVisible();
  };
  const second = await context.newPage();
  await second.goto("/");
  await fresh(second);

  await press(page, "Demo controls");
  await press(page, "Start over for a new visitor");
  await expect(page.getByRole("button", { name: "Start the demo from the beginning" })).toHaveCount(0);
  await fresh(page);

  await press(page, "Start: Valves");
  await press(page, "Confirm all criteria");
  await press(page, "How it works");
  await press(page, "Back to the demo");
  await expect(now(page)).toContainText("clear results together"); // reading it again loses nothing
  await press(page, "Sign out");
  await press(page, "Start the demo from the beginning");
  await page.goto("/");
  await fresh(page);
});
