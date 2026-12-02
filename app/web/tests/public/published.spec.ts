import { expect, test } from "@playwright/test";

// Minimal end-to-end verification of the published v0.5 build with the real WASM engine:
// loads offline (zero external requests), runs ANOVA + Tukey comparison, and checks Tukey letters.

test.use({ locale: "pt-BR" });

test("a versão publicada abre, calcula e não usa rede externa", async ({ page, baseURL }) => {
  const external: string[] = [];
  const origin = new URL(baseURL ?? "https://vitormazziero.github.io").origin;
  page.on("request", (request) => {
    const url = request.url();
    if (!url.startsWith(origin) && !url.startsWith("data:") && !url.startsWith("blob:"))
      external.push(url);
  });
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));

  await page.goto("./");
  await expect(page).toHaveTitle("DesvTAG");
  await expect(page.getByTestId("experiments-home")).toBeVisible();

  // Open the ANOVA + Tukey starter example and verify results + Tukey letters
  await page.getByTestId("open-example-01").click();
  await expect(page.getByTestId("tukey-workflow")).toBeVisible();
  await page.getByTestId("tukey-tab-results").click();
  await expect(page.getByTestId("anova-table")).toBeVisible({ timeout: 30_000 });
  await expect(page.getByTestId("letters-0")).toBeVisible();
  await expect(page.getByTestId("tukey-means-chart")).toBeVisible();

  expect(external).toEqual([]);
  expect(errors).toEqual([]);
});
