import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { signIn } from "./sign-in";

const SHOTS = process.env.SHOTS;

test("US-21 to US-25: upload bids, confirm criteria, check evidence, give points, open the right prices", async ({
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
  await page.getByRole("button", { name: "Read 2 files" }).click();
  await expect(page.getByText("Expected cost about")).toBeVisible();
  await shot("u1");
  await page.getByRole("button", { name: "Suggest the criteria" }).click();

  await expect(page.getByRole("button", { name: "Confirm 4 criteria" })).toBeVisible();
  await expect(page.getByText("suggested nothing for 1 numbered part")).toBeVisible();
  await page.getByRole("button", { name: /State your annual sales/ }).click();
  await expect(page.getByTestId("highlight")).toBeInViewport();
  await shot("u2");
  await page.getByRole("button", { name: "Confirm 4 criteria" }).click();
  await page.getByRole("button", { name: "Check 2 bids" }).click();

  const invented = page.getByRole("button", { name: "Birch Works, State your annual sales: Check" });
  await expect(invented).toBeVisible();
  await shot("u3");
  await invented.click();
  await expect(page.getByText("The AI gave no quote that is printed in the bid")).toBeVisible();
  await expect(page.getByRole("button", { name: "Gap", exact: true })).toBeDisabled();
  await page.getByLabel(/^Reason/).fill("No figure is printed");
  await page.getByRole("button", { name: "Gap", exact: true }).click();
  await expect(page.getByText("Decided:")).toBeVisible();
  await page.getByRole("button", { name: "All results" }).click();
  await page.getByRole("button", { name: "Alder Works, Number of years in business: Answered" }).click();
  await expect(page.getByTestId("highlight")).toBeInViewport();
  await shot("u4");

  await page.getByRole("button", { name: "4. Points" }).click();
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
  await expect(page.getByRole("radio", { name: "Qualifies", exact: true }).nth(1)).toBeDisabled();
  await page.getByRole("radio", { name: "Qualifies", exact: true }).first().check();
  await page.getByRole("radio", { name: "Does not qualify" }).nth(1).check();
  await page.getByLabel("Reason Birch Works does not qualify").fill("35 points; 80 are needed");
  await shot("u5");
  await page.getByRole("button", { name: "Finish the technical check" }).click();
  await expect(page.getByRole("link", { name: "Schedule B Pricing.pdf" })).toHaveCount(1);

  // US-19.4: the uploaded tender joins the savings
  await page.getByRole("button", { name: /Your own tender/ }).click();
  await page.getByRole("link", { name: "Time saved" }).click();
  await expect(page.getByRole("row", { name: /^Test tender/ })).toContainText("Your own tender");
  await expect(page.getByText("across 3 tenders")).toBeVisible();
  await shot("u6");
});

test("the public copy explains that uploading needs your own computer", async ({ page }) => {
  await signIn(page, "officer", "/");
  await page.getByRole("link", { name: "Test your own tender" }).click();
  await expect(page.getByText("Uploading works only when BidVaLens runs on your own computer")).toBeVisible();
});
