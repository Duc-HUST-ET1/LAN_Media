import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { cleanupLiveAccounts } from './cleanup.mjs';
import { test, expect } from '@playwright/test';

test('@live two real accounts: registration, chat, files, video and voice calls', async ({ browser, baseURL }) => {
  test.skip(process.env.LAN_MEDIA_LIVE_UI !== '1', 'Set LAN_MEDIA_LIVE_UI=1 with the local backend running.');
  test.setTimeout(180000);
  const suffix = randomUUID().replaceAll('-', '').slice(0, 8);
  const names = ['ui_a_' + suffix, 'ui_b_' + suffix];
  const ids = [];
  const contexts = [];
  const errors = [];
  const labels = ['Kiểm tra A · ' + suffix, 'Kiểm tra B · ' + suffix];
  try {
    for (let i = 0; i < 2; i++) {
      const context = await browser.newContext({ baseURL, ignoreHTTPSErrors: true, viewport: { width: i ? 390 : 1440, height: i ? 844 : 960 }, permissions: ['microphone', 'camera'] });
      contexts.push(context);
      const page = await context.newPage();
      page.on('pageerror', e => errors.push(e.message));
      await page.goto('/register');
      await page.getByLabel('Tên hiển thị', { exact: true }).fill(labels[i]);
      await page.getByLabel('Tên đăng nhập', { exact: true }).fill(names[i]);
      await page.getByLabel('Địa chỉ email', { exact: true }).fill(names[i] + '@example.test');
      await page.getByLabel('Mật khẩu', { exact: true }).fill('UI-review-password-123!');
      await page.getByLabel('Xác nhận mật khẩu', { exact: true }).fill('UI-review-password-123!');
      await page.getByRole('button', { name: 'Tạo tài khoản', exact: true }).click();
      await expect(page).toHaveURL(/\/chat$/);
      const response = await context.request.get('/api/auth/me');
      expect(response.ok()).toBe(true);
      ids.push((await response.json()).user.id);
      console.log('Registered temporary UI account ' + (i + 1));
      await expect(page.getByText('Đã kết nối LAN', { exact: true })).toBeVisible();
    }
    const a = contexts[0].pages()[0], b = contexts[1].pages()[0];
    await a.getByRole('navigation', { name: 'Điều hướng chính' }).getByRole('link', { name: 'Danh bạ' }).click();
    await a.getByRole('textbox', { name: 'Tìm thành viên' }).fill(names[1]);
    await a.getByRole('button', { name: 'Nhắn tin cho ' + labels[1], exact: true }).click();
    const message = 'Tin nhắn kiểm tra thật · ' + suffix;
    await a.getByRole('textbox', { name: 'Tin nhắn', exact: true }).fill(message);
    await a.getByRole('button', { name: 'Gửi tin nhắn', exact: true }).click();
    await expect(a.getByText(message, { exact: true })).toBeVisible();
    await b.locator('.conversation-list .conversation').filter({ hasText: labels[0] }).click();
    await expect(b.getByText(message, { exact: true })).toBeVisible();
    await a.locator('.chat-file-picker').setInputFiles({ name: 'ui-review-' + suffix + '.txt', mimeType: 'text/plain', buffer: Buffer.from('Live UI file transfer ' + suffix) });
    await a.getByRole('button', { name: 'Gửi tin nhắn', exact: true }).click();
    await expect(b.locator('.chat-file-card')).toContainText('ui-review-' + suffix + '.txt');
    // Use the Blob download path for deterministic automation instead of the OS save dialog.
    await b.evaluate(() => { window.showSaveFilePicker = undefined; });
    const download = b.waitForEvent('download');
    await b.getByRole('button', { name: 'Tải xuống ui-review-' + suffix + '.txt', exact: true }).click();
    const downloaded = await download;
    expect(downloaded.suggestedFilename()).toBe('ui-review-' + suffix + '.txt');
    expect(await readFile(await downloaded.path(), 'utf8')).toBe('Live UI file transfer ' + suffix);
    await expect(b.getByText('Đã tải xong', { exact: true })).toBeVisible();
    console.log('Live registration, real WebSocket message and file transfer passed.');
    for (const type of ['video', 'voice']) {
      await a.getByRole('button', { name: type === 'video' ? 'Gọi video' : 'Gọi thoại', exact: true }).click();
      const ca = a.getByRole('dialog'), cb = b.getByRole('dialog');
      await expect(ca).toBeVisible();
      await expect(cb.getByText(type === 'video' ? 'Cuộc gọi video đến' : 'Cuộc gọi thoại đến', { exact: true })).toBeVisible();
      await cb.getByRole('button', { name: 'Trả lời', exact: true }).click();
      await expect(ca.getByText('Đã kết nối', { exact: true })).toBeVisible({ timeout: 45000 });
      await expect(cb.getByText('Đã kết nối', { exact: true })).toBeVisible({ timeout: 45000 });
      await expect(ca.getByRole('button', { name: 'Tắt mic', exact: true })).toBeEnabled();
      await ca.getByRole('button', { name: 'Tắt mic', exact: true }).click();
      await expect(ca.getByRole('button', { name: 'Bật mic', exact: true })).toHaveAttribute('aria-pressed', 'true');
      // The other person is told about a switched-off microphone and camera.
      await expect(cb.getByText('đang tắt mic')).toBeAttached();
      if (type === 'video') {
        await expect.poll(() => a.locator('.call-main-video').evaluate(v => v.videoWidth)).toBeGreaterThan(0);
        await expect.poll(() => b.locator('.call-main-video').evaluate(v => v.videoWidth)).toBeGreaterThan(0);
        await ca.getByRole('button', { name: 'Tắt camera', exact: true }).click();
        await expect(ca.getByText('Camera đã tắt', { exact: true })).toBeVisible();
        await expect(cb.getByText('Camera đang tắt', { exact: true })).toBeVisible();
        await b.screenshot({ path: '.ui-review/screenshots/live-camera-off-mobile.png' });
        await ca.getByRole('button', { name: 'Bật camera', exact: true }).click();
        await a.keyboard.press('Escape');
        await a.getByRole('alertdialog').getByRole('button', { name: 'Quay lại', exact: true }).click();
        await expect.poll(() => a.locator('.call-main-video').evaluate(v => v.videoWidth)).toBeGreaterThan(0);
      }
      await expect(ca.getByText(/ ms$/)).toBeVisible();
      await a.screenshot({ path: '.ui-review/screenshots/live-connected-' + type + '-desktop.png' });
      await b.screenshot({ path: '.ui-review/screenshots/live-connected-' + type + '-mobile.png' });
      await ca.getByRole('button', { name: 'Kết thúc', exact: true }).click();
      await expect(ca).not.toBeVisible();
      await expect(cb).not.toBeVisible();
      await expect(a.locator('.call-window')).toHaveCount(0);
      console.log('Live ' + type + ' call connected in both browser contexts, controls and hangup passed.');
    }
    expect(errors).toEqual([]);
  } finally {
    test.info().setTimeout(test.info().timeout + 30000);
    for (const context of contexts) await context.close().catch(() => {});
    await cleanupLiveAccounts(names);
    console.log('Temporary UI accounts, conversations and uploaded test files cleaned up.');
  }
});
