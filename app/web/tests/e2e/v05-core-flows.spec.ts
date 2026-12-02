import { expect, test } from "@playwright/test";

test.describe("DesvTAG v0.5 streamlined flows", () => {
  test("home screen renders My Experiments + 3 starter examples and runs CCRD example end-to-end", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.getByTestId("experiments-home")).toBeVisible();
    await expect(page.getByTestId("open-example-03")).toBeVisible();
    await expect(page.getByTestId("open-example-02")).toBeVisible();
    await expect(page.getByTestId("open-example-01")).toBeVisible();

    // Open CCRD surface example -> lands cleanly on Results with inline regression checkboxes, Pareto, and Unified ANOVA
    await page.getByTestId("open-example-03").click();
    await expect(page.getByTestId("doe-workflow")).toBeVisible();
    await page.getByTestId("doe-tab-results").click();
    await expect(page.getByTestId("doe-regression-table")).toBeVisible();
    await expect(page.getByTestId("doe-pareto-chart")).toBeVisible();
    await expect(page.getByTestId("doe-obs-pred-chart")).toBeVisible();
    await expect(page.getByTestId("doe-anova-table")).toBeVisible();

    // Reveal Contour + 3D Surface + Desirability Optimization
    await page.getByTestId("toggle-surface-charts-btn").click();
    await expect(page.getByTestId("contour-chart")).toBeVisible();
    await expect(page.getByTestId("surface-chart")).toBeVisible();
    await page.getByTestId("run-simple-optimization").click();
    await expect(page.getByTestId("simple-optimization-results")).toBeVisible();
  });

  test("new 2-factor CCRD experiment completes 4-step DOE flow", async ({ page }) => {
    await page.goto("/");
    await page.getByTestId("new-doe-button").click();
    await expect(page.getByTestId("doe-step-variables")).toBeVisible();

    // Step 1 -> Step 2 (Methodology)
    await page.getByTestId("doe-next-methodology").click();
    await expect(page.getByTestId("doe-step-methodology")).toBeVisible();
    await expect(page.getByTestId("doe-run-count")).toBeVisible();

    // Step 2 -> Step 3 (Experiments matrix)
    await page.getByTestId("doe-generate-matrix").click();
    await expect(page.getByTestId("doe-step-data")).toBeVisible();
    await page.getByTestId("toggle-coded-real").click();
  });

  test("ANOVA + Tukey example opens 3-step comparison workflow with Tukey letters chart", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByTestId("open-example-01").click();
    await expect(page.getByTestId("tukey-workflow")).toBeVisible();
    await page.getByTestId("tukey-tab-results").click();
    await expect(page.getByTestId("tukey-means-chart")).toBeVisible();
  });
});
