import type { Page } from "@playwright/test";

const NAMES = { officer: "Evaluation officer", chair: "Committee chair", auditor: "Auditor" };

/** Sign in from any screen, signing out first if needed. Stays on the same address. */
export async function signIn(page: Page, role: keyof typeof NAMES, address?: string) {
  if (address) await page.goto(address);
  const out = page.getByRole("button", { name: "Sign out" });
  const start = page.getByRole("button", { name: "Continue with single sign-on" });
  const welcome = page.getByRole("button", { name: "Start the demo", exact: true });
  await out.or(start).or(welcome).waitFor();
  if (await welcome.isVisible()) await welcome.click();
  await out.or(start).waitFor();
  if (await out.isVisible()) await out.click();
  await start.click();
  await page.getByRole("button", { name: new RegExp(`^Sign in as .*, ${NAMES[role]}$`) }).click();
  await out.waitFor();
}
