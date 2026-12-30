import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { signIn } from "./sign-in";

test("US-39: the first screen offers a video that plays and a picture guide", async ({ page }) => {
  await page.goto("/");
  const video = await page.getByRole("link", { name: /Watch it first/ }).getAttribute("href");
  const guide = await page.getByRole("link", { name: /picture guide/ }).getAttribute("href");
  expect((await page.request.get(guide!)).headers()["content-type"]).toBe("application/pdf");
  const length = await page.evaluate(async (src) => {
    const v = document.createElement("video");
    v.src = src;
    await new Promise((done, fail) => ((v.onloadedmetadata = done), (v.onerror = fail)));
    return v.duration;
  }, video!);
  expect(length).toBeGreaterThan(90);
});

test("US-18: the accuracy page shows the first run, its mistakes and the documents behind them", async ({ page }) => {
  const q = JSON.parse(readFileSync("../data/results/quality.json", "utf8"));
  await signIn(page, "auditor", "/");
  await page.getByRole("link", { name: "See the accuracy" }).click();
  await expect(page.getByTestId("tile")).toHaveText(["98.3%", "0", "7.3%", "100%"]);
  await expect(page.getByText(`${q.ai.right} of ${q.ai.decided} checks`)).toBeVisible();
  await expect(page.getByText("does not predict accuracy on real bids")).toBeVisible();
  await expect(page.getByTestId("mistake")).toHaveCount(q.mistakes.length);
  await expect(page.getByRole("region", { name: "Where does it struggle?" }).locator("tbody tr").first()).toContainText(
    "Poor scans",
  );
  const first = page.getByTestId("mistake").first();
  await expect(first).toContainText(q.mistakes[0].read);
  const file = await first.getByRole("link", { name: "See this document" }).getAttribute("href");
  expect((await page.request.get(file!)).headers()["content-type"]).toBe("application/pdf");
});

test("US-40: how it was built links every stage to its document, and the documents exist", async ({ page }) => {
  await signIn(page, "officer", "/about/");
  const links = page.locator('main a[href*="/blob/main/docs/"]');
  await expect(links).toHaveCount(12);
  for (const href of await links.evaluateAll((all) => all.map((a) => (a as HTMLAnchorElement).href)))
    expect(readFileSync(`../docs/${href.split("/docs/")[1]}`, "utf8").length).toBeGreaterThan(200);
});
