
import { test, expect } from '@playwright/test';
import { mockApp, noOverflow } from './fixtures.mjs';

for (const width of [320, 390, 768, 1440]) {
  test('redesigned navigation, online shortcuts and chat details at ' + width + 'px', async ({ page }) => {
    await page.setViewportSize({ width, height: width < 641 ? 844 : 960 });
    const app = await mockApp(page);
    await page.goto('/calls');
    const refresh = page.getByRole('button', { name: 'Làm mới', exact: true });
    await expect(refresh).toBeVisible();
    expect(await refresh.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
    await page.getByRole('button', { name: 'Bắt đầu kết nối', exact: true }).click();
    await expect(page.getByRole('textbox', { name: 'Tìm thành viên', exact: true })).toBeFocused();
    await noOverflow(page);
    await page.goto('/chat');
    const online = page.getByRole('region', { name: 'Thành viên đang trực tuyến' });
    await expect(online.getByRole('button')).toHaveCount(2);
    await page.screenshot({ path: '.ui-review/screenshots/layout-' + width + '-chat-list.png' });
    await online.getByRole('button', { name: 'Trò chuyện với Nguyễn Minh Anh', exact: true }).click();
    await expect(page.getByRole('textbox', { name: 'Tin nhắn', exact: true })).toBeVisible();
    await noOverflow(page);
    await expect.poll(() => page.locator('.messages').evaluate(element => element.scrollTop + element.clientHeight >= element.scrollHeight - 1)).toBe(true);
    await page.screenshot({ path: '.ui-review/screenshots/layout-' + width + '-chat-open.png' });
    const details = page.getByRole('button', { name: 'Chi tiết cuộc trò chuyện', exact: true });
    if (width < 1380) {
      await details.click();
      const close = page.getByRole('button', { name: 'Đóng chi tiết', exact: true });
      await expect(close).toBeFocused();
      await noOverflow(page);
      await page.screenshot({ path: '.ui-review/screenshots/layout-' + width + '-chat-details.png' });
      await page.keyboard.press('Escape');
      await expect(close).not.toBeVisible();
      await expect(details).toBeFocused();
    }
    expect(app.errors).toEqual([]);
  });
}
