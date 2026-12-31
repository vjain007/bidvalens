import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { signIn } from "./sign-in";

const SHOTS = process.env.SHOTS;

test("US-21 to US-25, US-36, US-42: upload bids, confirm criteria, check evidence, give points, open the right prices", async ({
  page,
}) => {
  const shot = async (name: string) => {
    if (SHOTS) await page.screenshot({ path: join(SHOTS, `${name}.png`) });
  };
  page.on("dialog", (d) => d.accept());
  await signIn(page, "officer", "http://localhost:4181/");
  await page.getByRole("button", { name: /Your own tender/ }).click();
  await shot("u0");
  await page.getByLabel("Tender name").fill("Test tender");
  await page.getByLabel("Bids").setInputFiles(join(process.env.UPLOAD_TEST_FOLDER!, "bids.zip"));
  await page.getByRole("button", { name: "Create and add files" }).click();
  await expect(page.getByTestId("guide-now")).toHaveText("Read the files");
  await expect(page.getByRole("heading", { name: "Alder Works" })).toBeVisible();
  await expect(page.getByLabel("Use of Medical letter.pdf")).toHaveValue("skip");
  await expect(page.getByRole("group", { name: "Which AI reads this tender?" })).toBeVisible(); // before reading
  await page.getByRole("button", { name: "Read 2 files" }).click();
  // US-38: choose the AI
  await expect(page.getByRole("radio", { name: /OpenAI \(closed source\)/ })).toBeChecked();
  await expect(page.getByText(/to OpenAI\. Expected cost at most/)).toBeVisible();
  await expect(page.getByRole("radio", { name: /on this computer/ })).toBeDisabled();
  await expect(page.getByText(/Not set up\. Install Ollama/)).toBeVisible();
  await page.getByRole("radio", { name: /at a hosting company/ }).click();
  await expect(page.getByText(/to the hosting company you set up\. Expected cost at most/)).toBeVisible();
  await shot("u1");
  await page.getByRole("button", { name: "Suggest the criteria" }).click();

  await expect(page.getByRole("button", { name: "Confirm 4 criteria" })).toBeVisible();
  await expect(page.getByText("suggested nothing for 1 numbered part")).toBeVisible();
  await page.getByRole("button", { name: /State your annual sales/ }).click();
  await expect(page.getByTestId("highlight")).toBeInViewport();
  await shot("u2");
  await page.getByRole("button", { name: "Confirm 4 criteria" }).click();
  await expect(page.getByLabel("When bids were due")).toHaveValue("1 March 2026, 3 pm");
  await expect(page.getByRole("link", { name: "Change which AI reads" })).toBeVisible();
  await page.getByRole("button", { name: "Check 2 bids" }).click();

  // The same menu, table and evidence screen as the sample tenders
  const menu = page.getByRole("navigation", { name: "Main" });
  await expect(menu.getByRole("link")).toHaveText([
    "Your tenders",
    "Add files",
    "Criteria",
    "Evaluation",
    "Clarifications",
    "Quality marks",
    "Report and prices",
    "Records and log",
  ]);
  const invented = page.getByRole("link", { name: "Birch Works, State your annual sales: Needs review" });
  await expect(invented).toBeVisible();
  await shot("u3");
  await invented.click();
  await expect(page.getByText("The AI gave no quote that is printed in the bid")).toBeVisible();
  await expect(page.getByRole("button", { name: /^Accept/ })).toHaveCount(0); // an unsure result has nothing to accept
  await page.getByRole("link", { name: "Ask the bidder to clarify" }).click();
  await expect(page.getByLabel("Letter", { exact: true })).toHaveValue(/State your annual sales/);
  await shot("u3b");
  await page.getByRole("button", { name: "Record the letter as sent" }).click();
  await page.getByLabel("Record the bidder's reply").fill("Our sales were 5 crore");
  await page.getByRole("button", { name: "Save the reply" }).click();
  await page
    .getByRole("region", { name: "Letter and reply" })
    .getByRole("link", { name: "State your annual sales" })
    .click();
  await expect(page.getByText("Our sales were 5 crore")).toBeVisible();
  const decision = page.getByRole("region", { name: "Decision" });
  await decision.getByLabel("Does not meet").check();
  await decision.getByLabel("Reason (required)").selectOption({ index: 2 });
  await decision.getByRole("button", { name: "Save decision" }).click();
  await expect(page.getByTestId("decision")).toContainText("Anvita Solmarkar");

  await menu.getByRole("link", { name: "Report and prices" }).click();
  await expect(page.getByText(/results are still undecided/)).toBeVisible();
  await menu.getByRole("link", { name: "Evaluation" }).click();
  await page.getByRole("link", { name: "Alder Works, Number of years in business: Meets" }).click();
  await expect(page.getByTestId("highlight")).toBeInViewport();
  await shot("u4");
  await page.getByRole("link", { name: "All bidders" }).click();
  await page.getByRole("button", { name: /^Accept \d+ clear results$/ }).click();
  await expect(page.getByRole("button", { name: /clear results$/ })).toHaveCount(0);
  // What is left has to be decided one by one
  while (!(await page.getByTestId("guide-now").textContent())!.includes("quality marks")) {
    const left = page
      .locator("tbody a")
      .filter({ hasText: /Missing|Needs review|Answered/ })
      .first();
    await left.click();
    await expect(decision).toBeVisible();
    const accept = decision.getByRole("button", { name: /^Accept/ });
    if (await accept.isVisible()) await accept.click();
    else {
      await decision.getByLabel("Does not meet").check();
      await decision.getByLabel("Reason (required)").selectOption({ index: 2 });
      await decision.getByRole("button", { name: "Save decision" }).click();
    }
    await expect(page.getByTestId("decision")).toBeVisible();
    await page.getByRole("link", { name: "All bidders" }).click();
  }

  await menu.getByRole("link", { name: "Quality marks" }).click();
  for (const [name, value] of [
    ["Alder Works, points for Company", "55"],
    ["Alder Works, points for Plan", "35"],
    ["Birch Works, points for Company", "30"],
    ["Birch Works, points for Plan", "5"],
  ]) {
    await page.getByLabel(name).fill(value);
    await page.getByLabel(name).blur();
    await expect(page.getByLabel(name)).toBeEnabled();
  }
  await expect(page.getByRole("cell", { name: "90 Reaches 80" })).toBeVisible();

  await page.getByRole("link", { name: "Take me there" }).click();
  await expect(page.getByLabel("Birch Works qualifies")).toBeDisabled(); // below the marks needed
  await expect(page.getByLabel("Reason Birch Works does not qualify")).toHaveValue(/35, below the 80 needed/);
  await page.getByLabel("Alder Works qualifies").check();
  await shot("u5");
  await page.getByRole("button", { name: "Send to the chair" }).click();
  await expect(page.getByText("With the chair for approval")).toBeVisible();
  await expect(page.getByRole("button", { name: /^Open the prices/ })).toBeDisabled();

  // The chair can return the report, then approves it and opens the prices
  await page.getByRole("button", { name: "Sign in as the committee chair" }).click();
  await page.getByRole("button", { name: /^Sign in as .*, Committee chair$/ }).click();
  await page.getByLabel(/^Or return it/).fill("Check the plan again");
  await page.getByRole("button", { name: "Return the report" }).click();
  await signIn(page, "officer");
  await expect(page.getByText("Check the plan again")).toBeVisible();
  await page.getByLabel("Alder Works qualifies").check();
  await page.getByRole("button", { name: "Send to the chair" }).click();
  await signIn(page, "chair");
  await page.getByRole("button", { name: "Approve technical report" }).click();
  await page.getByRole("button", { name: "Open the prices of 1 bidders" }).click();
  await expect(page.getByRole("link", { name: "Schedule B Pricing.pdf" })).toHaveCount(1);
  // US-42: one settled price for each bidder, then the result
  await expect(page.getByText("Settle every price first.")).toBeVisible();
  await page.getByLabel("Type the amount from the price file").check();
  await page.getByLabel("Amount", { exact: true }).fill("12.5");
  await expect(page.getByRole("button", { name: "Use this price" })).toBeDisabled(); // needs a reason
  await page.getByLabel("Reason for this price").selectOption("Read from the price file by the chair");
  await page.getByRole("button", { name: "Use this price" }).click();
  await expect(page.getByTestId("ranking")).toContainText("12.50 crore");
  await expect(page.getByRole("button", { name: "Record the result" })).toBeDisabled(); // marks count here too
  await page.getByLabel("Recommend for award").selectOption("Alder Works");
  await page.getByLabel("Reason (required)").fill("Best on quality and price");
  await page.getByRole("button", { name: "Record the result" }).click();
  await expect(page.getByTestId("result")).toHaveText("Recommended for award: Alder Works");
  await expect(page.getByTestId("guide-now")).toHaveText("This tender is finished");
  await shot("u5b");
  await menu.getByRole("link", { name: "Records and log" }).click();
  await expect(page.getByRole("row", { name: /Devrath Kunthal.*Opened the prices of Alder Works/ })).toBeVisible();
  await expect(page.getByRole("row", { name: /AI reading.*checked 2 bids.*open-one/ })).toBeVisible();
  await shot("u5c");
  await menu.getByRole("link", { name: "Report and prices" }).click();

  // US-19.4: the uploaded tender joins the savings
  await page.getByTestId("time-saved").getByRole("link", { name: "How this is estimated" }).click();
  await expect(page.getByRole("row", { name: /^Test tender/ })).toContainText("Your own tender");
  await expect(page.getByText("across 3 tenders")).toBeVisible();
  await shot("u6");
});

test("the public copy links to the website that takes uploads", async ({ page }) => {
  await signIn(page, "officer", "/");
  await page.getByRole("link", { name: "Test your own tender" }).click();
  await expect(page.getByRole("link", { name: "Open the upload website" })).toHaveAttribute(
    "href",
    /^https:.*\/upload\/$/,
  );
});
