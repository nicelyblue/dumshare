import { expect, test } from "@playwright/test";

import { createShare } from "./helpers";

test("adds an equal-split expense and shows it in the ledger", async ({ page }) => {
  await createShare(page);

  await page.getByRole("button", { name: "Add Expense" }).click();
  await page.getByRole("textbox", { name: "e.g., Dinner, Gas, Hotel" }).fill("Dinner");
  await page.getByRole("textbox", { name: "0.00" }).fill("42.50");
  await page.getByRole("button", { name: "Save Expense" }).click();

  await expect(page.getByText("Dinner", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("+21.25 EUR", { exact: true })).toBeVisible();
  await expect(page.getByText("-21.25 EUR", { exact: true })).toBeVisible();

  await page.getByRole("tab", { name: /Ledger/ }).click();
  await expect(page.getByText("Dinner", { exact: true }).last()).toBeVisible();
  await expect(page.getByText("42.50 EUR", { exact: true })).toBeVisible();
  await expect(page.getByText("Paid by", { exact: true })).toBeVisible();
  await expect(page.getByText("2 participants", { exact: true })).toBeVisible();
});

test("saves an exact split instead of replacing it with equal amounts", async ({ page }) => {
  await createShare(page);

  await page.getByRole("button", { name: "Add Expense" }).click();
  await page.getByRole("textbox", { name: "e.g., Dinner, Gas, Hotel" }).fill("Hotel");
  await page.getByRole("textbox", { name: "0.00" }).fill("100.00");
  await page.getByRole("button", { name: /Split Equally/ }).click();
  await page.getByRole("textbox", { name: "Alex exact amount" }).fill("70.00");
  await page.getByRole("textbox", { name: "Sam exact amount" }).fill("30.00");
  await expect(page.getByRole("button", { name: "Confirm Split" })).toBeEnabled();
  await page.getByRole("button", { name: "Confirm Split" }).click();
  await page.getByRole("button", { name: "Save Expense" }).click();

  await expect(page.getByText("+30.00 EUR", { exact: true })).toBeVisible();
  await expect(page.getByText("-30.00 EUR", { exact: true })).toBeVisible();
});

test("auto-balances unspecified participants for exact amounts and percentages", async ({ page }) => {
  await createShare(page, { participants: ["Sam", "Maya"] });

  await page.getByRole("button", { name: "Add Expense" }).click();
  await page.getByRole("textbox", { name: "e.g., Dinner, Gas, Hotel" }).fill("Cabins");
  await page.getByRole("textbox", { name: "0.00" }).fill("100.00");
  await page.getByRole("button", { name: /Split Equally/ }).click();

  // Exact mode: editing Alex auto-balances Sam and Maya to 30.00 each
  await page.getByRole("textbox", { name: "Alex exact amount" }).fill("40");
  await expect(page.getByRole("textbox", { name: "Sam exact amount" })).toHaveValue("30.00");
  await expect(page.getByRole("textbox", { name: "Maya exact amount" })).toHaveValue("30.00");
  await expect(page.getByRole("button", { name: "Confirm Split" })).toBeEnabled();

  // Editing Sam too auto-balances Maya to 50.00
  await page.getByRole("textbox", { name: "Sam exact amount" }).fill("10");
  await expect(page.getByRole("textbox", { name: "Maya exact amount" })).toHaveValue("50.00");

  // Percentage mode: editing Alex auto-balances Sam and Maya to 25 each
  await page.getByText("Percentage", { exact: true }).click();
  await page.getByRole("textbox", { name: "Alex percentage" }).fill("50");
  await expect(page.getByRole("textbox", { name: "Sam percentage" })).toHaveValue("25");
  await expect(page.getByRole("textbox", { name: "Maya percentage" })).toHaveValue("25");
  await expect(page.getByRole("button", { name: "Confirm Split" })).toBeEnabled();

  await page.getByRole("button", { name: "Confirm Split" }).click();
  await page.getByRole("button", { name: "Save Expense" }).click();

  await expect(page.getByText("+50.00 EUR", { exact: true })).toBeVisible();
  await expect(page.getByText("-25.00 EUR", { exact: true }).first()).toBeVisible();
});
