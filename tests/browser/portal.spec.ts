import { expect, test, type Page } from '@playwright/test';
import { localDate, shiftDay } from '../../shared/time.js';

// Edge uses the Chromium engine, so either one can run the long workflow and width checks.
const chromiumEngines = ['chromium', 'edge'];

async function login(page: Page, role: 'Student' | 'Lecturer') {
  await page.goto('/');
  await page.getByRole('button', { name: `${role} demo` }).click();
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: 'Welcome', exact: false })).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}

async function capture(page: Page, name: string) {
  await page.screenshot({ path: `test-results/screenshots/${name}.png`, fullPage: true });
}

test('UI-01 signs in as both roles, opens role navigation, and signs out', async ({ page }, info) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  if (info.project.name === 'chromium') await page.setViewportSize({ width: 1440, height: 925 });
  await login(page, 'Student');
  if (info.project.name === 'chromium') await capture(page, 'student-dashboard');
  await page.getByRole('link', { name: 'Lecturer directory' }).click();
  await expect(page.getByRole('heading', { name: 'Dr Mira Iskandar' })).toBeVisible();
  await page.getByRole('article').filter({ hasText: 'Dr Mira Iskandar' }).getByRole('link', { name: 'View availability' }).click();
  await expect(page.getByRole('heading', { name: 'Available times' })).toBeVisible();
  await expect(page.getByRole('combobox', { name: 'Lecturer', exact: true })).toHaveValue('3');
  await page.getByRole('button', { name: 'Calendar', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Next period' })).toBeVisible();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
  if (info.project.name === 'chromium') await capture(page, 'login');
  await login(page, 'Lecturer');
  if (info.project.name === 'chromium') await capture(page, 'lecturer-dashboard');
  await page.getByRole('link', { name: 'Manage slots' }).click();
  await page.getByRole('button', { name: 'Week', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Next period' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('UI-02 exercises the full lecturer and student booking workflows', async ({ browser }, info) => {
  test.skip(!chromiumEngines.includes(info.project.name), 'Full workflow runs in Chromium. UI-01 covers login and navigation across engines.');
  const lecturer = await browser.newPage();
  const student = await browser.newPage();
  const errors: string[] = [];
  for (const page of [lecturer, student]) page.on('pageerror', (error) => errors.push(error.message));
  const date = shiftDay(localDate(), 20);
  try {
    await login(lecturer, 'Lecturer');
    await lecturer.getByRole('link', { name: 'Create a slot' }).click();
    const form = lecturer.getByRole('dialog');
    await expect(form).toBeVisible();
    await form.getByLabel('Date', { exact: true }).fill(date);
    await form.getByLabel('Start time').fill('14:00');
    await form.getByLabel('End time').fill('14:30');
    await form.getByLabel('Consultation type').selectOption('Online');
    await expect(form.getByLabel('Consultation venue')).toHaveCount(0);
    await form.getByLabel('Meeting URL').fill('https://example.com/browser-evidence');
    await capture(lecturer, 'lecturer-create-slot');
    await form.getByRole('button', { name: 'Publish slot' }).click();
    await expect(lecturer.getByRole('status').filter({ hasText: 'Consultation slot published' })).toBeVisible();

    await login(student, 'Student');
    await student.getByRole('link', { name: 'Find a slot' }).last().click();
    await expect(student.getByRole('heading', { name: 'Available times' })).toBeVisible();
    await expect(student.getByRole('button', { name: 'Request slot' }).first()).toBeVisible();
    await capture(student, 'student-find-slots');
    await student.getByLabel('Date', { exact: true }).fill(date);
    await student.getByLabel('Consultation type').selectOption('Online');
    await expect(student.getByRole('button', { name: 'Request slot' })).toHaveCount(1);

    async function book(topic: string) {
      await student.getByRole('button', { name: 'Request slot' }).click();
      const form = student.getByRole('dialog');
      await form.getByLabel('Consultation topic').fill(topic);
      await form.getByLabel('Preparation notes').fill('Review the project proposal draft.');
      await form.getByRole('button', { name: 'Send request' }).click();
      await expect(student.getByRole('dialog').getByText('Request submitted', { exact: true })).toBeVisible();
      await expect(student.getByRole('dialog').getByRole('link', { name: 'Open meeting link' })).toHaveCount(0);
    }

    async function findRequest(page: Page, base: string, title: string) {
      await page.goto(base);
      await expect(page.getByRole('heading', { name: title, exact: true })).toBeVisible();
      await page.getByRole('article').filter({ has: page.getByRole('heading', { name: title, exact: true }) })
        .getByRole('button', { name: 'View details' }).click();
      return page.getByRole('dialog');
    }

    await book('Browser booking and cancellation');
    let review = await findRequest(lecturer, '/requests', 'Browser booking and cancellation');
    await review.getByRole('button', { name: 'Approve request', exact: true }).click();
    await review.getByRole('button', { name: 'Confirm approve request' }).click();
    await expect(lecturer.getByRole('status').filter({ hasText: 'Consultation approved' })).toBeVisible();

    const approved = await findRequest(student, '/consultations?view=upcoming', 'Browser booking and cancellation');
    await expect(approved.getByRole('link', { name: 'Open meeting link' })).toHaveAttribute('href', 'https://example.com/browser-evidence');
    await capture(student, 'student-approved-consultation');
    await approved.getByRole('button', { name: 'Cancel request', exact: true }).click();
    await approved.getByRole('button', { name: 'Confirm cancel request' }).click();
    await expect(student.getByRole('status').filter({ hasText: 'Consultation cancelled' })).toBeVisible();

    await student.goto(`/find?date=${date}&mode=Online`);
    await book('Browser booking and rejection');
    review = await findRequest(lecturer, '/requests', 'Browser booking and rejection');
    await review.getByRole('button', { name: 'Reject request', exact: true }).click();
    await review.getByLabel('Rejection reason').fill('Please add the assignment number.');
    await review.getByRole('button', { name: 'Confirm reject request' }).click();
    await expect(lecturer.getByRole('status').filter({ hasText: 'Consultation rejected' })).toBeVisible();
    const rejected = await findRequest(student, '/consultations?view=history', 'Browser booking and rejection');
    await expect(rejected.getByText('Please add the assignment number.')).toBeVisible();

    review = await findRequest(lecturer, '/requests', 'Interface prototype feedback');
    await review.getByRole('button', { name: 'Mark completed', exact: true }).click();
    await review.getByRole('button', { name: 'Confirm mark completed' }).click();
    await expect(lecturer.getByRole('status').filter({ hasText: 'Consultation completed' })).toBeVisible();
    await student.goto('/notifications');
    await expect(student.getByRole('link', { name: 'Consultation rejected', exact: true })).toBeVisible();
    await student.getByRole('button', { name: 'Mark all as read' }).click();
    await expect(student.getByRole('button', { name: 'Mark all as read' })).toBeDisabled();
    expect(errors).toEqual([]);
  } finally {
    await lecturer.close();
    await student.close();
  }
});

test('UI-04 decides a request from the list and shows the status guide', async ({ browser }, info) => {
  test.skip(!chromiumEngines.includes(info.project.name), 'List actions run in a Chromium engine.');
  const student = await browser.newPage();
  const lecturer = await browser.newPage();
  try {
    await login(student, 'Student');
    await student.goto('/find?lecturer=3');
    await student.getByRole('button', { name: 'Request slot' }).first().click();
    await student.getByLabel('Consultation topic').fill('Quick decision check');
    await student.getByRole('button', { name: 'Send request' }).click();
    await expect(student.getByRole('dialog').getByText('Request submitted', { exact: true })).toBeVisible();

    await login(lecturer, 'Lecturer');
    await lecturer.goto('/requests?view=pending');
    await expect(lecturer.getByRole('complementary', { name: 'Status guide' })).toBeVisible();
    await lecturer.getByRole('button', { name: 'Reject: Quick decision check' }).click();
    await lecturer.getByLabel('Rejection reason').fill('Please choose a later time.');
    await lecturer.getByRole('button', { name: 'Confirm reject request' }).click();
    await expect(lecturer.getByRole('status').filter({ hasText: 'Consultation rejected' })).toBeVisible();
    await expect(lecturer.getByRole('button', { name: 'Reject: Quick decision check' })).toHaveCount(0);

    await student.goto('/consultations?view=history');
    const row = student.getByRole('article').filter({ hasText: 'Quick decision check' });
    await expect(row.getByText('Rejected', { exact: true })).toBeVisible();
    await expect(row.getByRole('button', { name: /^Cancel/ })).toHaveCount(0);
  } finally {
    await student.close();
    await lecturer.close();
  }
});

test('UI-03 covers all eight requested widths, keyboard and mobile navigation', async ({ page }, info) => {
  test.skip(!chromiumEngines.includes(info.project.name), 'Width coverage runs once in Chromium.');
  await login(page, 'Student');
  for (const width of [360, 390, 768, 820, 1024, 1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: width < 1000 ? 900 : 1000 });
    for (const path of ['/', '/find', '/consultations', '/lecturers', '/notifications', '/profile']) {
      await page.goto(path);
      await expect(page.locator('#main')).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth), `student ${path} at ${width}`).toBeLessThanOrEqual(width);
    }
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Welcome', exact: false })).toBeVisible();
  await capture(page, 'student-mobile-390');
  const menu = page.getByRole('button', { name: 'Open navigation' });
  await menu.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('navigation', { name: 'Main navigation' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('navigation', { name: 'Main navigation' })).toBeHidden();
  await expect(menu).toBeFocused();
  await menu.click();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await login(page, 'Lecturer');
  for (const width of [360, 390, 768, 820, 1024, 1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    for (const path of ['/', '/availability', '/requests', '/notifications', '/profile']) {
      await page.goto(path);
      await expect(page.locator('#main')).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth), `lecturer ${path} at ${width}`).toBeLessThanOrEqual(width);
    }
  }
  await page.setViewportSize({ width: 820, height: 1024 });
  await page.goto('/availability');
  await expect(page.getByRole('heading', { name: 'Manage slots' })).toBeVisible();
  await capture(page, 'lecturer-tablet-820');
});

test('UI-05 an open window shows the latest status when the student cancels first', async ({ browser }, info) => {
  test.skip(!chromiumEngines.includes(info.project.name), 'Status conflict runs in a Chromium engine.');
  const student = await browser.newPage();
  const lecturer = await browser.newPage();
  try {
    await login(student, 'Student');
    await student.goto('/find?lecturer=3');
    await student.getByRole('button', { name: 'Request slot' }).first().click();
    await student.getByLabel('Consultation topic').fill('Old screen check');
    await student.getByRole('button', { name: 'Send request' }).click();
    await expect(student.getByRole('dialog').getByText('Request submitted', { exact: true })).toBeVisible();

    await login(lecturer, 'Lecturer');
    await lecturer.goto('/requests?view=pending');
    await lecturer.getByRole('button', { name: 'Approve: Old screen check' }).click();
    await expect(lecturer.getByRole('button', { name: 'Confirm approve request' })).toBeVisible();

    await student.goto('/consultations');
    await student.getByRole('button', { name: 'Cancel: Old screen check' }).click();
    await student.getByRole('button', { name: 'Confirm cancel request' }).click();
    await expect(student.getByRole('status').filter({ hasText: 'Consultation cancelled' })).toBeVisible();

    await lecturer.getByRole('button', { name: 'Confirm approve request' }).click();
    const dialog = lecturer.getByRole('dialog');
    await expect(dialog.getByText('This request was already cancelled by the student. The latest status is shown above.')).toBeVisible();
    await expect(dialog.getByText('Cancelled', { exact: true })).toBeVisible();
    await expect(dialog.getByRole('button', { name: /^Confirm/ })).toHaveCount(0);
    await capture(lecturer, 'status-conflict-after');
  } finally {
    await student.close();
    await lecturer.close();
  }
});

test('UI-06 Find a slot warns about a time that clashes with the student own consultation', async ({ browser }, info) => {
  test.skip(!chromiumEngines.includes(info.project.name), 'Clash warning runs in a Chromium engine.');
  const lecturer = await browser.newPage();
  const student = await browser.newPage();
  const date = shiftDay(localDate(), 4);
  try {
    await login(lecturer, 'Lecturer');
    await lecturer.getByRole('link', { name: 'Create a slot' }).click();
    const form = lecturer.getByRole('dialog');
    await form.getByLabel('Date', { exact: true }).fill(date);
    await form.getByLabel('Start time').fill('14:00');
    await form.getByLabel('End time').fill('14:30');
    await form.getByLabel('Consultation type').selectOption('Online');
    await form.getByLabel('Meeting URL').fill('https://example.com/clash-check');
    await form.getByRole('button', { name: 'Publish slot' }).click();
    await expect(lecturer.getByRole('status').filter({ hasText: 'Consultation slot published' })).toBeVisible();

    await login(student, 'Student');
    await student.goto(`/find?lecturer=3&date=${date}`);
    const clashRow = student.getByRole('article').filter({ hasText: '2:00 pm' });
    await expect(clashRow.getByText('Clashes with your consultation: Database schema review')).toBeVisible();
    await expect(clashRow.getByRole('button', { name: 'Request slot' })).toHaveCount(0);
    await expect(student.getByRole('article').filter({ hasText: '10:00 am' }).getByRole('button', { name: 'Request slot' })).toBeVisible();
    await capture(student, 'student-clash-warning');
  } finally {
    await lecturer.close();
    await student.close();
  }
});

test('UI-07 the slot form keeps typed details when switching type and shows errors beside each field', async ({ page }, info) => {
  test.skip(!chromiumEngines.includes(info.project.name), 'Form checks run in a Chromium engine.');
  await login(page, 'Lecturer');
  await page.getByRole('link', { name: 'Create a slot' }).click();
  const form = page.getByRole('dialog');
  await form.getByLabel('Date', { exact: true }).fill(shiftDay(localDate(), 9));
  await form.getByLabel('Consultation venue').fill('Demo Block C, Room 3');
  await form.getByLabel('Consultation type').selectOption('Online');
  await form.getByLabel('Meeting URL').fill('not-a-link');
  await form.getByLabel('Consultation type').selectOption('Face-to-Face');
  await expect(form.getByLabel('Consultation venue')).toHaveValue('Demo Block C, Room 3');
  await form.getByLabel('Consultation type').selectOption('Online');
  await expect(form.getByLabel('Meeting URL')).toHaveValue('not-a-link');
  await form.getByLabel('Start time').fill('11:00');
  await form.getByLabel('End time').fill('10:00');
  await form.getByRole('button', { name: 'Publish slot' }).click();
  await expect(form.getByLabel('Meeting URL')).toHaveAttribute('aria-invalid', 'true');
  await expect(form.getByText('Enter a valid meeting URL.')).toBeVisible();
  await expect(form.getByText('End time must be after start time.')).toBeVisible();
  await capture(page, 'slot-form-field-errors');
  await form.getByLabel('Meeting URL').fill('https://example.com/type-check');
  await form.getByLabel('End time').fill('11:30');
  await form.getByRole('button', { name: 'Publish slot' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Consultation slot published' })).toBeVisible();
});

test('UI-08 Find a slot searches a date range and marks the earliest available slot', async ({ page }, info) => {
  test.skip(!chromiumEngines.includes(info.project.name), 'Search checks run in a Chromium engine.');
  await login(page, 'Student');
  await page.goto('/find');
  await page.getByLabel('Date', { exact: true }).fill(shiftDay(localDate(), 1));
  await page.getByLabel('Until').fill(shiftDay(localDate(), 2));
  const rows = page.getByRole('article');
  await expect(rows).toHaveCount(3);
  await expect(page.getByText('Earliest available')).toHaveCount(1);
  await expect(rows.first().getByText('Earliest available')).toBeVisible();
  await capture(page, 'search-date-range');
  await page.getByLabel('Until').fill(localDate());
  await expect(page.getByText('Until must be the same as or later than the start date.')).toBeVisible();
});
