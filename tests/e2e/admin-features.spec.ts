import { expect, test, type Page } from "@playwright/test";

async function signInAsAdmin(page: Page) {
  await page.goto("/en/login");
  await page.locator('input[type="email"]').fill("admin@royalcare-demo.example");
  await page.locator('input[type="password"]').fill("Password123!");
  await page.locator('button[type="submit"]').click();
  await page.waitForURL("**/en/admin", { timeout: 30_000 });
}

test.describe("Admin management & staff specialty filtering", () => {
  test("admin can view trends, edit a doctor profile, manage schedules, and configure opening hours", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await signInAsAdmin(page);
    await expect(page.getByText("Recent Appointment Trends")).toBeVisible();

    await page.goto("/en/admin/doctors");
    await page.getByRole("button", { name: "Edit" }).first().click();
    await expect(page.getByText("Edit Doctor Profile")).toBeVisible();
    await page.getByRole("button", { name: "Save Changes" }).click();
    await expect(page.getByText("Doctor profile updated successfully.").first()).toBeVisible();

    await page.goto("/en/admin/schedules");
    const docSelect = page.locator("#admin-schedule-doctor-select");
    await expect(docSelect).toBeVisible();
    await docSelect.selectOption("22222222-2222-4222-8222-222222222202");
    await page.getByRole("button", { name: "Save Day" }).first().click();
    await expect(page.getByText("Schedule saved successfully.").first()).toBeVisible();

    await page.goto("/en/admin/settings");
    await expect(page.getByText("Clinic Opening Hours")).toBeVisible();
    await page.getByRole("button", { name: "Save Changes" }).click();
    await expect(page.getByText("Clinic settings updated.").first()).toBeVisible();
  });

  test("admin reports trends and staff calendar specialty filter work cleanly", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await signInAsAdmin(page);

    await page.goto("/en/admin/reports");
    await expect(page.getByText("Recent Appointment Trends")).toBeVisible();
    await expect(page.getByText("Appointments by Specialty")).toBeVisible();

    await page.goto("/en/staff");
    await expect(page.getByRole("heading", { name: "Reception & Staff Desk" })).toBeVisible();

    await page.goto("/en/staff/appointments");
    const specialtySelect = page.locator('select[aria-label="Filter by Specialty"]');
    await expect(specialtySelect).toBeVisible();
    await page.getByTestId("calendar-view-grid-btn").click();
    await expect(page.getByTestId("weekly-calendar-grid")).toBeVisible();
  });
});
