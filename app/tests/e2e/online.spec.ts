import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { signIn } from "./sign-in";

test("US-41: an invited visitor reads the limits, uploads bids and gets them checked", async ({ page, browser }) => {
  const shot = async (name: string) => {
    if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, `${name}.png`), fullPage: true });
  };
  await signIn(page, "officer", "http://localhost:4182/");
  await page.getByRole("button", { name: /Your own tender/ }).click();
  await expect(page.getByText("100 scanned pages")).toBeVisible();
  await expect(page.getByText("Use sample documents only.")).toBeVisible();
  await expect(page.getByText("After you enter the code, you can download a sample tender")).toBeVisible();
  await shot("o1");
  await page.getByLabel("Invite code").fill("wrong code");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("This code is not right")).toBeVisible();
  await page.getByLabel("Invite code").fill("browser-test-code");
  await page.getByRole("button", { name: "Continue" }).click();
  for (const [name, file] of [
    ["Download the floating solar plant files", "sample-tender.zip"],
    ["Download the hostel bookshelves files", "sample-bookshelves.zip"],
  ]) {
    const download = page.waitForEvent("download");
    await page.getByRole("link", { name }).click();
    expect((await download).suggestedFilename()).toBe(file);
  }
  await page.getByLabel("Tender name").fill("Online test");
  await shot("o2");
  await page.getByLabel("Bids").setInputFiles(join(process.env.UPLOAD_TEST_FOLDER!, "bids.zip"));
  await page.getByRole("button", { name: "Create and add files" }).click();
  await expect(page.getByRole("button", { name: "Read 2 files" })).toBeVisible();
  await expect(page.getByRole("radio", { name: /OpenAI \(closed source\)/ })).toBeChecked();
  await expect(page.getByRole("radio", { name: /on this computer/ })).toBeDisabled();
  await expect(page.getByText("Works only when BidVaLens runs on your own computer, not on a website.")).toBeVisible();
  await shot("o3");
  await page.getByRole("button", { name: "Read 2 files" }).click();
  await page.getByRole("button", { name: "Suggest the criteria" }).click();
  await page.getByRole("button", { name: "Confirm 4 criteria" }).click();
  await page.getByRole("button", { name: "Check 2 bids" }).click();
  await expect(page.getByTestId("guide-now")).toHaveText(/Decide \d+ results/);
  await shot("o4");
  // Reset keeps the files that were read, so the AI step is next
  page.on("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Reset this tender" }).click();
  await expect(page.getByTestId("guide-now")).toHaveText("Let the AI list the criteria");
  await expect(page.getByRole("button", { name: "Suggest the criteria" })).toBeEnabled();
  await expect(page.getByRole("button", { name: "Reset this tender" })).toHaveCount(0);
  await shot("o5");
  // Another person with the same code finds nothing of this
  const other = await browser.newPage();
  await signIn(other, "officer", "http://localhost:4182/upload/");
  await other.getByLabel("Invite code").fill("browser-test-code");
  await other.getByRole("button", { name: "Continue" }).click();
  await expect(other.getByRole("button", { name: "Create and add files" })).toBeVisible();
  await expect(other.getByText("Online test")).toHaveCount(0);
});
