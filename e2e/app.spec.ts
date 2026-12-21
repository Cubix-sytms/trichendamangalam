import { test, expect, Page } from '@playwright/test';

const USER1 = { username: 'user1', password: '123' };
const ADMIN = { username: 'admin', password: 'bbb' };

async function loginAs(page: Page, username: string, password: string) {
  await page.goto('/#/login');
  await page.locator('input[formcontrolname="username"]').fill(username);
  await page.locator('input[formcontrolname="password"]').fill(password);

  const [loginResp] = await Promise.all([
    page.waitForResponse(
      (res) => res.url().includes('GetLoginInfo') && res.status() === 200,
      { timeout: 25_000 }
    ),
    page.locator('button[type="submit"]').click(),
  ]);

  const raw = await loginResp.json();
  const info = Array.isArray(raw) ? raw[0] : raw;
  const alertMsg = String(info?.alertmsg ?? '').trim().toLowerCase();
  expect(alertMsg).toMatch(/login suc(c)?essfully/);
  await expect(page).toHaveURL(/#\/(Home|getReport|front|dashboard)/, { timeout: 20_000 });
  return info;
}

test.describe('Staff login (user1 / 123): Billing, Credit/Fee Collection, and Reports', () => {
  test('logs in as user1/123, blocks admin master routes, and verifies payment modes + Credit/Due UI + Vazhipad lookup', async ({ page }) => {
    const info = await loginAs(page, USER1.username, USER1.password);
    const role = String(info?.Role ?? '').trim().toLowerCase();
    expect(role).toBeTruthy();

    await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes('ViewMasters') &&
          (res.request().postData() || '').includes('Vazhipad') &&
          res.status() === 200,
        { timeout: 20_000 }
      ).catch(() => null),
      page.goto('/#/dashboard'),
    ]);
    await expect(page.locator('select[formcontrolname="Trnsmode"]')).toBeVisible({ timeout: 20_000 });

    // 1. Verify required payment modes (CS, UP, DE, CR, CH, ON) and NO Money Order (MO) or Credit Card
    const modeValues = await page
      .locator('select[formcontrolname="Trnsmode"] option')
      .evaluateAll((opts) => opts.map((o) => (o as HTMLOptionElement).value));
    expect(modeValues).toEqual(['CS', 'UP', 'DE', 'CR', 'CH', 'ON']);

    // 2. Verify mobile number validation + Credit/Due (CR) selection
    const mobileInput = page.locator('input[formcontrolname="Mobile"]');
    await mobileInput.fill('12345'); // < 10 digits
    await page.locator('select[formcontrolname="Trnsmode"]').selectOption('CR');
    await expect(mobileInput).toHaveClass(/ng-invalid/);

    await page.locator('select[formcontrolname="Trnsmode"]').selectOption('CS');
    await mobileInput.fill('');

    // 3. Verify Vazhipad autocomplete loads options cleanly from API
    const vazhipadInput = page.locator('#Vazhipad-0');
    await vazhipadInput.click();
    await vazhipadInput.fill('1');
    await expect(page.locator('mat-option').first()).toBeVisible({ timeout: 15_000 });
    await page.locator('mat-option').first().click();

    await expect(page.locator('#row-0 input[formcontrolname="Rate"]')).not.toHaveValue('');

    // 4. Verify role restriction for staff on master route
    if (role === 'staff') {
      page.once('dialog', (dialog) => dialog.accept());
      await page.goto('/#/vmaster');
      await expect(page).toHaveURL(/#\/dashboard/, { timeout: 10_000 });
    }
  });

  test('verifies token bill sequential numbering (1 -> 2, not 2 -> 4) and no Hello/Hey/Hoi in dot-matrix print receipt', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('Printer', 'dotMetrix');
      (window as any).__capturedPrints = [];
      const origOpen = window.open.bind(window);
      window.open = function (url?: string | URL, target?: string, features?: string) {
        if (!url || url === '') {
          let written = '';
          const fakeWin: any = {
            document: {
              open: () => {},
              write: (html: string) => {
                written += html;
              },
              close: () => {
                (window as any).__capturedPrints.push(written);
              },
            },
            focus: () => {},
            print: () => {},
            close: () => {},
          };
          return fakeWin;
        }
        return origOpen(url, target, features);
      };
    });

    await loginAs(page, USER1.username, USER1.password);
    await page.evaluate(() => localStorage.setItem('Printer', 'dotMetrix'));
    await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes('ViewMasters') &&
          (res.request().postData() || '').includes('Vazhipad') &&
          res.status() === 200,
        { timeout: 20_000 }
      ).catch(() => null),
      page.goto('/#/dashboard'),
    ]);
    await expect(page.locator('#Vazhipad-0')).toBeVisible({ timeout: 20_000 });

    // Simulate sequential backend TokenNo per saved bill (0 saved -> next 1; 1 saved -> next 2)
    const submittedPayloads: any[] = [];
    await page.route('**/api/KshetramAPI/VazhipadWiseReport', async (route) => {
      const body = route.request().postDataJSON();
      if (body?.Type === 'TokenNo') {
        const nextToken = submittedPayloads.length + 1;
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify([{ Token: nextToken, qty: nextToken - 1 }]),
        });
        return;
      }
      await route.continue();
    });

    await page.route('**/api/KshetramAPI/VazhipadBooking', async (route) => {
      const payload = route.request().postDataJSON();
      submittedPayloads.push(payload);
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          RespStatus: 'I',
          RespMsg: 'Saved test mock',
          BillNo: `${200 + submittedPayloads.length}/1226`,
        }),
      });
    });

    const submitOneBill = async (devoteeName: string) => {
      const vazInput = page.locator('#Vazhipad-0');
      await vazInput.click();
      await vazInput.fill('9');
      await expect(page.locator('mat-option').first()).toBeVisible({ timeout: 15_000 });

      await Promise.all([
        page.waitForResponse(
          (res) => res.url().includes('ViewMasters') && res.status() === 200,
          { timeout: 15_000 }
        ).catch(() => null),
        page.locator('mat-option').first().click(),
      ]);

      await page.locator('#Name-0').fill(devoteeName);

      // Wait for #Prethista-0 options to load and pick the first option if empty
      const prSelect = page.locator('#Prethista-0');
      if (await prSelect.isVisible().catch(() => false)) {
        await expect
          .poll(() => prSelect.locator('option').count(), { timeout: 10_000 })
          .toBeGreaterThan(0);
        const val = await prSelect.inputValue().catch(() => '');
        if (!val) {
          await prSelect.selectOption({ index: 0 });
        }
      }

      await page.locator('#paybutton').click();
      const okBtn = page.locator('mat-dialog-container button').filter({ hasText: /^Ok$/i }).first();
      await expect(okBtn).toBeVisible({ timeout: 10_000 });
      await okBtn.click();
    };

    await submitOneBill('Devotee One');
    await page.waitForFunction(() => ((window as any).__capturedPrints || []).length >= 1, null, { timeout: 15_000 });
    const okSwal = page.locator('.swal2-confirm');
    if (await okSwal.isVisible({ timeout: 3_000 }).catch(() => false)) {
      await okSwal.click();
    }

    await submitOneBill('Devotee Two');
    await page.waitForFunction(() => ((window as any).__capturedPrints || []).length >= 2, null, { timeout: 15_000 });

    const prints: string[] = await page.evaluate(() => (window as any).__capturedPrints || []);
    expect(prints.length).toBe(2);
    expect(submittedPayloads.length).toBe(2);

    // Ensure no leftover helo/hy/hoi/koi/hello/hey debug strings appear in any printed bill
    for (const html of prints) {
      expect(html).not.toMatch(/-\s*(helo|hy|hoi|koi|hello|hey)/i);
    }

    // Ensure sequential token numbering (1 on 1st bill, 2 on 2nd bill — NOT 2 then 4)
    const t1 = submittedPayloads[0]?.vazhipadinfo?.[0]?.TokenNo;
    const t2 = submittedPayloads[1]?.vazhipadinfo?.[0]?.TokenNo;
    expect(Number(t1)).toBe(1);
    expect(Number(t2)).toBe(2);
    expect(prints[0]).toContain('( 1)');
    expect(prints[1]).toContain('( 2)');
  });

  test('verifies Credit (CR) bill submission and display in Due/Credit, Credit Collection, and Daily Statement Detailed reports', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('Printer', 'dotMetrix');
      const origOpen = window.open.bind(window);
      window.open = function (url?: string | URL, target?: string, features?: string) {
        if (!url || url === '') {
          return {
            document: { open: () => {}, write: () => {}, close: () => {} },
            focus: () => {},
            print: () => {},
            close: () => {},
          } as any;
        }
        return origOpen(url, target, features);
      };
    });

    await loginAs(page, USER1.username, USER1.password);
    await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes('ViewMasters') &&
          (res.request().postData() || '').includes('Vazhipad') &&
          res.status() === 200,
        { timeout: 20_000 }
      ).catch(() => null),
      page.goto('/#/dashboard'),
    ]);
    await expect(page.locator('#Vazhipad-0')).toBeVisible({ timeout: 20_000 });

    const submittedCreditPayloads: any[] = [];
    await page.route('**/api/KshetramAPI/VazhipadBooking', async (route) => {
      const payload = route.request().postDataJSON();
      submittedCreditPayloads.push(payload);
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          RespStatus: 'I',
          RespMsg: 'Saved credit bill test',
          BillNo: '75/1226',
        }),
      });
    });

    // Enter registered mobile number (5556575859 exists on trichendamangalam with MID=5)
    const mobileInput = page.locator('input[formcontrolname="Mobile"]');
    await Promise.all([
      page.waitForResponse(
        (res) => res.url().includes('ViewMasters') && res.status() === 200,
        { timeout: 15_000 }
      ).catch(() => null),
      mobileInput.fill('5556575859'),
    ]);

    // Switch payment mode to Credit (CR) and wait for DevoteeNameStar validation
    await Promise.all([
      page.waitForResponse(
        (res) => res.url().includes('ViewMasters') && res.status() === 200,
        { timeout: 15_000 }
      ).catch(() => null),
      page.locator('select[formcontrolname="Trnsmode"]').selectOption('CR'),
    ]);
    await expect(mobileInput).not.toHaveClass(/notRegistered|ng-invalid/);

    // Fill Vazhipad row & submit
    const vazInput = page.locator('#Vazhipad-0');
    await vazInput.click();
    await vazInput.fill('1');
    await expect(page.locator('mat-option').first()).toBeVisible({ timeout: 15_000 });
    await Promise.all([
      page.waitForResponse(
        (res) => res.url().includes('ViewMasters') && res.status() === 200,
        { timeout: 15_000 }
      ).catch(() => null),
      page.locator('mat-option').first().click(),
    ]);
    await page.locator('#Name-0').fill('Navya Credit E2E');

    const prSelect = page.locator('#Prethista-0');
    if (await prSelect.isVisible().catch(() => false)) {
      await expect
        .poll(() => prSelect.locator('option').count(), { timeout: 10_000 })
        .toBeGreaterThan(0);
      const val = await prSelect.inputValue().catch(() => '');
      if (!val) {
        await prSelect.selectOption({ index: 0 });
      }
    }

    await page.locator('#paybutton').click();
    const digitalDialogOk = page
      .locator('mat-dialog-container', { hasText: /digital payment/i })
      .locator('button')
      .filter({ hasText: /^Ok$/i })
      .first();
    await expect(digitalDialogOk).toBeVisible({ timeout: 10_000 });
    await digitalDialogOk.click();

    // Non-CS modes (CR) open a 2nd confirmation dialog for printing after digital/credit confirmation
    const printDialogOk = page
      .locator('mat-dialog-container', { hasText: /printing/i })
      .locator('button')
      .filter({ hasText: /^Ok$/i })
      .first();
    await expect(printDialogOk).toBeVisible({ timeout: 10_000 });
    await printDialogOk.click();

    await expect.poll(() => submittedCreditPayloads.length, { timeout: 15_000 }).toBe(1);
    expect(submittedCreditPayloads[0]?.Trnsmode).toBe('CR');
    expect(submittedCreditPayloads[0]?.PaidStatus).toBe('N');
    expect(Number(submittedCreditPayloads[0]?.Memberid)).toBeGreaterThan(0);

    const okSwal = page.locator('.swal2-confirm');
    if (await okSwal.isVisible({ timeout: 5_000 }).catch(() => false)) {
      await okSwal.click();
    }

    // Mock backend GetReport where DevoteeDueRpt returns [] while CreditPending has the CR bill
    const mockPendingRow = [
      {
        Vazhipad: 'Pushpanjali',
        Name: 'Navya Credit E2E',
        Star: 'Bharani',
        Qty: 1,
        Rate: 100,
        Amount: 100,
        BillDate: '18.12.2026',
        VazhiDate: '18.12.2026',
        BillNo: '75/1226',
        TrnsMode: 'CR',
        InstBank: '',
        InstDate: '2026-12-18T00:00:00',
        InstNo: '',
        CounterId: 12,
        MobileNo: '5556575859',
      },
    ];
    const mockCollectedRow = [
      {
        Vazhipad: '',
        Name: 'Maya Collected E2E',
        Star: '',
        Qty: '0',
        Rate: 250,
        Amount: 250,
        BillDate: '18.12.2026',
        VazhiDate: '18.12.2026',
        BillNo: 'CR9/1226',
        TrnMode: 'CS',
        CounterId: 12,
        MobileNo: '5556575859',
        UName: 'user1',
        Remarks: '',
      },
    ];
    await page.route('**/api/KshetramAPI/GetReport', async (route) => {
      const body = route.request().postDataJSON();
      if (body?.Type === 'DevoteeDueRpt' || body?.Type === 'DailyStmt') {
        await route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
        return;
      }
      if (body?.Type === 'DevotteCreditCollect') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(mockCollectedRow),
        });
        return;
      }
      if (body?.Type === 'CreditPending') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(mockPendingRow),
        });
        return;
      }
      await route.continue();
    });

    // 1. Due/Credit report must show the pending CR bill even when DevoteeDueRpt returns []
    await page.goto('/#/report-credit?type=credit&fromDate=2026-12-18&toDate=2026-12-18');
    await expect(page.locator('#print-section')).toContainText('Navya Credit E2E', { timeout: 15_000 });
    await expect(page.locator('#print-section')).toContainText('75/1226');
    await expect(page.locator('#print-section')).not.toContainText('CR9/1226');

    // 2. Credit Collection report must show only collected credit receipts (distinct from Due/Credit)
    await page.goto('/#/report-devotee-creditcollection?type=devotee-creditcollection&fromDate=2026-12-18&toDate=2026-12-18');
    await expect(page.locator('#print-section')).toContainText('CR9/1226', { timeout: 15_000 });
    await expect(page.locator('#print-section')).toContainText('Maya Collected E2E');
    await expect(page.locator('#print-section')).not.toContainText('75/1226');

    // 3. Daily Statement summary (/report-transaction) must show CreditPending section even if DailyStmt is []
    await page.goto('/#/report-transaction?type=DailyStmt&fromDate=2026-12-18&toDate=2026-12-18');
    await expect(page.locator('.creditCollection')).toContainText('Pushpanjali', { timeout: 15_000 });
  });

  test('verifies Credit Collection & Fee Collection tabs under user1/123', async ({ page }) => {
    await loginAs(page, USER1.username, USER1.password);
    await page.goto('/#/mattinagal');

    const tabs = page.locator('[role="tab"]');
    await expect(tabs).toHaveCount(3, { timeout: 20_000 });
    await tabs.nth(1).click();
    await expect(page.locator('#cc-mobile')).toBeVisible({ timeout: 15_000 });

    const ccSearch = page.locator('input[formcontrolname="searchBillNo"]');
    await ccSearch.fill('9999999999');
    await ccSearch.press('Enter');
    await expect(page.locator('.cc-table')).toBeVisible();

    await tabs.nth(2).click();
    await expect(page.locator('#fc-mobile')).toBeVisible({ timeout: 15_000 });
    const itemCount = await page.locator('#fc-item option').count();
    expect(itemCount).toBeGreaterThan(1);
  });

  test('verifies Report Dashboard accordion, Credit Collection report visibility, single-tab launch, Time Slot (no Thuka), and pagination on reports', async ({ page }) => {
    await loginAs(page, USER1.username, USER1.password);
    await page.goto('/#/getReport');

    const cards = page.locator('.report-card');
    await expect(cards).toHaveCount(4, { timeout: 20_000 });
    await expect(page.locator('.report-card .card-content')).toHaveCount(0);

    await cards.nth(0).locator('.card-header').click();
    await expect(page.locator('.report-card .card-content')).toHaveCount(1);
    await expect(cards.nth(0).locator('.card-content')).toBeVisible();

    await cards.nth(1).locator('.card-header').click();
    await expect(page.locator('.report-card .card-content')).toHaveCount(1);
    await expect(cards.nth(1).locator('.card-content')).toBeVisible();

    const creditCollectionRadio = page.locator('input[formcontrolname="vazhipadOption"][value="devotee-creditcollection"]');
    await expect(creditCollectionRadio).toBeVisible();

    await cards.nth(2).locator('.card-header').click();
    await expect(page.locator('input[formcontrolname="vazhipadOption"][value="moneyorder"]')).toHaveCount(0);

    await cards.nth(1).locator('.card-header').click();
    await page.locator('input[formcontrolname="vazhipadOption"][value="timeslot"]').check({ force: true });

    const openedPages: Page[] = [];
    page.on('popup', (popup) => openedPages.push(popup));
    await page.locator('button.btn-generate-report').click();
    await page.waitForTimeout(1500);
    expect(openedPages.length).toBe(1);

    const timeSlotPage = openedPages[0];
    await timeSlotPage.waitForLoadState('domcontentloaded');
    await expect(timeSlotPage).toHaveURL(/#\/report-timeslot/);

    await timeSlotPage.waitForTimeout(1500);
    const tfootCount = await timeSlotPage.locator('table.transactionTable tfoot').count();
    expect(tfootCount).toBe(0);
    await timeSlotPage.close();

    const reportRoutes = [
      '/#/report-credit?type=credit&fromDate=2026-12-01&toDate=2026-12-18',
      '/#/report-devotee-creditcollection?type=devotee-creditcollection&fromDate=2026-12-01&toDate=2026-12-18',
      '/#/report-feecollection?type=feecollection&fromDate=2026-12-01&toDate=2026-12-18',
      '/#/report-transaction?type=DailyStmt&fromDate=2026-12-01&toDate=2026-12-18',
      '/#/report-dailystmnt?type=DailyStmtDetaild&fromDate=2026-12-01&toDate=2026-12-18',
      '/#/report-AdvanceBook?type=AdvanceBook&fromDate=2026-12-01&toDate=2026-12-18',
      '/#/report-viewer?type=Poornam&fromDate=2026-12-01&toDate=2026-12-18',
      '/#/report-debit?type=debit&fromDate=2026-12-01&toDate=2026-12-18',
      '/#/report-upi?type=upi&fromDate=2026-12-01&toDate=2026-12-18',
      '/#/report-online?type=online&fromDate=2026-12-01&toDate=2026-12-18',
      '/#/report-cheque?type=cheque&fromDate=2026-12-01&toDate=2026-12-18',
      '/#/report-address?type=address&fromDate=2026-12-01&toDate=2026-12-18',
    ];

    for (const url of reportRoutes) {
      await page.goto(url);
      await page.waitForSelector('.preview-header-bar, .report-container, .header-print, mat-paginator, app-report-pagination', { timeout: 15_000 });
      await page.waitForTimeout(600);
      const selectCount = await page.locator('select.page-size-select').count();
      if (selectCount > 0) {
        const optTexts = await page
          .locator('select.page-size-select')
          .first()
          .locator('option')
          .allTextContents();
        expect(optTexts.map((t) => t.trim())).toEqual(expect.arrayContaining(['25', '50']));
      } else if ((await page.locator('mat-paginator').count()) > 0) {
        await page.locator('mat-paginator mat-select').click();
        const matOptTexts = await page.locator('mat-option').allTextContents();
        expect(matOptTexts.map((t) => t.trim())).toEqual(expect.arrayContaining(['25', '50']));
        await page.keyboard.press('Escape');
      }
    }
  });
});

test.describe('Admin login (admin / bbb): Master updates and Reports', () => {
  test('logs in as admin/bbb and verifies Vazhipad Master, Devotee Master, Settings, and Reports', async ({ page }) => {
    const info = await loginAs(page, ADMIN.username, ADMIN.password);
    const role = String(info?.Role ?? '').trim().toLowerCase();
    expect(role).toMatch(/admin|super/);

    await page.goto('/#/vmaster');
    await expect(page.locator('#vm-code')).toBeVisible({ timeout: 20_000 });
    await expect(page.locator('#vm-name')).toBeVisible();
    await expect(page.locator('#vm-rname')).toBeVisible();

    const langOpts = await page
      .locator('.name-language-select option')
      .evaluateAll((opts) => opts.map((o) => (o as HTMLOptionElement).value));
    expect(langOpts).toEqual(['ml', 'hi', 'en']);

    const firstRow = page.locator('.vm-table tbody tr').first();
    await expect(firstRow).toBeVisible({ timeout: 20_000 });

    const [deityResp] = await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes('ViewMasters') &&
          (res.request().postData() || '').includes('VazhipadDiety') &&
          res.status() === 200,
        { timeout: 15_000 }
      ),
      firstRow.locator('button[title="Edit"]').click(),
    ]);
    const deitiesForRow = await deityResp.json();

    await expect(page.locator('#vm-code')).not.toHaveValue('');
    await expect(page.locator('#vm-name')).not.toHaveValue('');

    if (Array.isArray(deitiesForRow) && deitiesForRow.length > 0 && deitiesForRow[0]?.PM_ID) {
      await expect(page.locator('.vm-tags .vm-tag').first()).toBeVisible({ timeout: 10_000 });
    }

    await page.goto('/#/member-master');
    await expect(page.locator('input[formcontrolname="Gothram"]')).toBeVisible({ timeout: 20_000 });
    const gothramLabel = await page.locator('label', { hasText: 'Gothram' }).textContent();
    expect(gothramLabel || '').not.toContain('*');

    await page.goto('/#/settings');
    await expect(page.locator('form')).toBeVisible({ timeout: 20_000 });

    await page.goto('/#/getReport');
    const cards = page.locator('.report-card');
    await expect(cards).toHaveCount(4, { timeout: 20_000 });
    await cards.nth(1).locator('.card-header').click();
    await expect(page.locator('input[formcontrolname="vazhipadOption"][value="devotee-creditcollection"]')).toBeVisible();
  });
});
