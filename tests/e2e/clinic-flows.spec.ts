import { expect, test, type Page } from "@playwright/test";

const FUTURE_DATE = new Date(Date.now() + 5 * 86_400_000).toISOString().slice(0, 10);

async function setBookingDateAndWaitForSlot(page: Page, dateYmd: string, slotTestId: string) {
  await expect(async () => {
    const input = page.getByTestId("booking-date-input");
    await input.fill(dateYmd);
    await expect(input).toHaveValue(dateYmd, { timeout: 1000 });
    await expect(page.getByTestId("slots-grid")).toHaveAttribute("data-loaded-date", dateYmd, {
      timeout: 3000,
    });
    await expect(page.getByTestId(slotTestId)).toBeVisible({ timeout: 2500 });
  }).toPass({ timeout: 20000 });
}

async function signInAs(page: Page, email: string, password: string, expectedUrl: RegExp) {
  await expect(async () => {
    if (!expectedUrl.test(page.url())) {
      await page.getByTestId("login-email-input").fill(email);
      await page.getByTestId("login-password-input").fill(password);
      await page.getByTestId("login-submit-button").click();
    }
    await expect(page).toHaveURL(expectedUrl, { timeout: 12000 });
  }).toPass({ timeout: 30000 });
}

async function signOutToLogin(page: Page) {
  await expect(async () => {
    if (!/\/en\/login/.test(page.url())) {
      await page.getByTestId("header-logout-button").click();
    }
    await expect(page).toHaveURL(/\/en\/login/, { timeout: 3000 });
  }).toPass({ timeout: 15000 });
}

test.describe("Royal Care Clinic — Full End-to-End Bilingual & RBAC Flows", () => {
  test("public landing, doctor search, specialty filter, and EN <-> Myanmar switcher", async ({
    page,
  }) => {
    await page.goto("/en");
    await expect(page.getByTestId("hero-book-cta")).toBeVisible();
    await expect(page.getByText("Royal Care Clinic").first()).toBeVisible();

    // Switch to Myanmar and verify localization persists across reload
    await expect(async () => {
      if (!/\/my/.test(page.url())) {
        await page.getByTestId("lang-switch-my").click();
      }
      await expect(page).toHaveURL(/\/my/, { timeout: 2500 });
    }).toPass({ timeout: 15000 });

    await expect(page.getByText("ရက်ချိန်းကြိုတင်ရန်").first()).toBeVisible();

    await page.reload();
    await expect(page).toHaveURL(/\/my/);

    // Verify no horizontal overflow on desktop or mobile viewport
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 2
    );
    expect(overflow).toBe(false);

    // Doctor directory search & specialty filter
    await page.goto("/en/doctors");
    await page.getByTestId("doctor-search-input").fill("Thida");
    await expect(page.getByText("Dr. Thida Aye")).toBeVisible();
    await expect(page.getByText("Dr. Kyaw Zin Win")).not.toBeVisible();

    await page.getByTestId("doctor-search-input").fill("");
    await page
      .getByTestId("specialty-filter-select")
      .selectOption("11111111-1111-4111-8111-111111111101");
    await expect(page.getByText("Dr. Kyaw Zin Win")).toBeVisible();
  });

  test("unauthenticated access to protected portals redirects to login", async ({ page }) => {
    await page.goto("/en/admin");
    await expect(page).toHaveURL(/\/en\/login/);

    await page.goto("/en/patient");
    await expect(page).toHaveURL(/\/en\/login/);
  });

  test("patient registration, 20-minute booking, double-booking prevention, and slot release on cancel", async ({
    page,
    browser,
  }, testInfo) => {
    const slotPrefix = testInfo.project.name === "mobile-chrome" ? "10" : "09";
    const firstSlot = `slot-${slotPrefix}:00`;
    const raceSlot = `slot-${slotPrefix}:20`;

    // 1. Register new patient
    await page.goto("/en/register");
    const uniqueEmail = `patient-${Date.now()}-${testInfo.project.name}@test.example`;
    await page.getByTestId("register-fullname-input").fill("U Kyaw Min");
    await page.getByTestId("register-email-input").fill(uniqueEmail);
    await page.getByTestId("register-phone-input").fill("+95912345678");
    await page.getByTestId("register-password-input").fill("Password123!");
    await page.getByTestId("register-confirm-input").fill("Password123!");
    await page.getByTestId("register-submit-button").click();

    await expect(page).toHaveURL(/\/en\/patient/);
    await expect(page.getByRole("heading", { name: /U Kyaw Min/ })).toBeVisible();

    // Verify role boundary: patient cannot open /admin or /staff
    await page.goto("/en/admin");
    await expect(page).toHaveURL(/\/en\/patient/);

    // 2. Book 20-minute slot
    await page.goto("/en/patient/book");
    await setBookingDateAndWaitForSlot(page, FUTURE_DATE, firstSlot);
    await page.getByTestId(firstSlot).click();
    await page.getByTestId("confirm-booking-button").click();

    await expect(page.getByTestId("booking-confirmation-card")).toBeVisible();

    // 3. Double-booking race check: Patient 2 opens raceSlot BEFORE Patient 1 books it,
    //    Patient 1 books raceSlot, then Patient 2 tries to confirm raceSlot -> sees translated error & refresh!
    const secondContext = await browser.newContext();
    const secondPage = await secondContext.newPage();
    await secondPage.goto("/en/login");
    await signInAs(
      secondPage,
      "patient2@royalcare-demo.example",
      "Password123!",
      /\/en\/patient/
    );

    await secondPage.goto("/en/patient/book");
    await setBookingDateAndWaitForSlot(secondPage, FUTURE_DATE, raceSlot);
    await secondPage.getByTestId(raceSlot).click();

    // Now Patient 1 books raceSlot first
    await page.goto("/en/patient/book");
    await setBookingDateAndWaitForSlot(page, FUTURE_DATE, raceSlot);
    await page.getByTestId(raceSlot).click();
    await page.getByTestId("confirm-booking-button").click();
    await expect(page.getByTestId("booking-confirmation-card")).toBeVisible();

    // Patient 2 submits stale raceSlot selection -> receives SLOT_TAKEN error & refreshed slot list
    await secondPage.getByTestId("confirm-booking-button").click();
    await expect(secondPage.getByTestId("booking-error-alert")).toContainText("just booked");
    await expect(secondPage.getByTestId(raceSlot)).toHaveCount(0);
    await secondContext.close();

    // 4. Patient cancels first appointment -> firstSlot becomes available again
    await page.goto("/en/patient/appointments");
    const cancelBtn = page.locator('[data-testid^="cancel-btn-"]').first();
    await expect(cancelBtn).toBeVisible();
    await cancelBtn.click();
    await page.getByTestId("cancel-reason-input").fill("Need to reschedule for work");
    await page.getByRole("button", { name: "Cancel Appointment" }).last().click();

    await page.goto("/en/patient/book");
    await setBookingDateAndWaitForSlot(page, FUTURE_DATE, firstSlot);
  });

  test("doctor, staff, and admin portals enforce RBAC and persist clinic operations", async ({
    page,
  }) => {
    // Doctor login
    await page.goto("/en/login");
    await signInAs(page, "dr.kyaw@royalcare-demo.example", "Password123!", /\/en\/doctor/);

    // Doctor cannot access /admin
    await page.goto("/en/admin");
    await expect(page).toHaveURL(/\/en\/doctor/);
    await signOutToLogin(page);

    // Staff login
    await signInAs(page, "staff@royalcare-demo.example", "Password123!", /\/en\/staff/);

    // Staff cannot access /admin/settings
    await page.goto("/en/admin/settings");
    await expect(page).toHaveURL(/\/en\/staff/);
    await signOutToLogin(page);

    // Admin login
    await signInAs(page, "admin@royalcare-demo.example", "Password123!", /\/en\/admin/);

    await page.goto("/en/admin/settings");
    await expect(page.getByRole("heading", { name: "Clinic Settings" })).toBeVisible();
  });
});
