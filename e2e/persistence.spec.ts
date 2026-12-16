import { expect, test } from "@playwright/test";

import { createShare } from "./helpers";

test("persists shares, expenses, and active share across full page reloads", async ({ page }) => {
  await createShare(page, {
    title: "Persisted Trip",
    organizer: "Alex",
    participants: ["Sam"],
  });

  await page.getByRole("button", { name: "Add Expense" }).click();
  await page.getByRole("textbox", { name: "e.g., Dinner, Gas, Hotel" }).fill("Train");
  await page.getByRole("textbox", { name: "0.00" }).fill("50.00");
  await page.getByRole("button", { name: "Save Expense" }).click();

  await expect(page.getByText("Persisted Trip", { exact: true })).toBeVisible();
  await expect(page.getByText("+25.00 EUR", { exact: true })).toBeVisible();

  // Reload the entire app from root URL to verify persistence and active-share hydration
  await page.goto("/");
  await expect(page.getByRole("tab", { name: /Home/ })).toBeVisible();
  await expect(page.getByText("Persisted Trip", { exact: true })).toBeVisible();
  await expect(page.getByText("+25.00 EUR", { exact: true })).toBeVisible();
  await expect(page.getByText("Train", { exact: true }).first()).toBeVisible();

  await page.getByRole("tab", { name: /Ledger/ }).click();
  await expect(page.getByText("Train", { exact: true }).last()).toBeVisible();
  await expect(page.getByText("50.00 EUR", { exact: true })).toBeVisible();

  await page.getByRole("tab", { name: /Settle Up/ }).click();
  await expect(page.getByText("25.00 EUR", { exact: true }).first()).toBeVisible();
});

test("keeps Settle Up in sync when an expense is deleted from Expense Details", async ({ page }) => {
  await createShare(page, {
    title: "Sync Check",
    organizer: "Alex",
    participants: ["Sam"],
  });

  await page.getByRole("button", { name: "Add Expense" }).click();
  await page.getByRole("textbox", { name: "e.g., Dinner, Gas, Hotel" }).fill("Snacks");
  await page.getByRole("textbox", { name: "0.00" }).fill("20.00");
  await page.getByRole("button", { name: "Save Expense" }).click();

  await page.getByRole("tab", { name: /Settle Up/ }).click();
  await expect(page.getByText("10.00 EUR", { exact: true }).first()).toBeVisible();

  // Open Ledger -> tap expense -> delete directly from Expense Details modal
  await page.getByRole("tab", { name: /Ledger/ }).click();
  await page.getByText("Snacks", { exact: true }).last().click();
  await expect(page.getByText("Expense Details", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Delete" }).click();
  await expect(page.getByText("Delete expense?", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Delete" }).last().click();
  await expect(page.getByText("No expenses yet", { exact: true }).last()).toBeVisible();

  // Return to Settle Up -> should immediately reflect No transfers needed
  await page.getByRole("tab", { name: /Settle Up/ }).click();
  await expect(page.getByText("No transfers needed", { exact: true }).first()).toBeVisible();
});
