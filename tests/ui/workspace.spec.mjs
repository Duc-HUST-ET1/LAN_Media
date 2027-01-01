import { test, expect } from '@playwright/test';
import { mockApp, noOverflow, people } from './fixtures.mjs';

for (const viewport of [{ width: 1440, height: 960 }, { width: 390, height: 844 }]) {
  const device = viewport.width > 600 ? 'desktop' : 'mobile';
  test.describe(device, () => {
    test.use({ viewport });
    test('each workspace page, settings, dark theme and browser history', async ({ page }) => {
      const app = await mockApp(page);
      const screens = [{ path: '/contacts', heading: 'Danh bạ', name: 'contacts' }, { path: '/calls', heading: 'Cuộc gọi', name: 'calls' }, { path: '/files', heading: 'Tệp', name: 'files' }, { path: '/profile', heading: 'Hồ sơ cá nhân', name: 'profile' }, { path: '/settings', heading: 'Cài đặt', name: 'settings' }];
      for (const screen of screens) {
        await page.goto(screen.path);
        await expect(page.getByRole('heading', { name: screen.heading, exact: true })).toBeVisible();
        await expect(page.getByText('Đã kết nối LAN', { exact: true })).toBeVisible();
        if (screen.path === '/contacts') await expect(page.locator('.contact-card')).toHaveCount(4);
        if (screen.path === '/files') await expect(page.locator('.files-list-row')).toHaveCount(3);
        await noOverflow(page);
        await page.screenshot({ path: '.ui-review/screenshots/' + device + '-' + screen.name + '.png' });
      }
      for (const label of ['Mạng & thiết bị', 'Thông báo', 'Tài khoản & bảo mật', 'Giao diện']) {
        await page.getByRole('navigation', { name: 'Danh mục cài đặt' }).getByRole('button', { name: label, exact: true }).click();
        await expect(page.locator('.settings-main').getByRole('heading', { name: label, exact: true })).toBeVisible();
        await noOverflow(page);
        await page.screenshot({ path: '.ui-review/screenshots/' + device + '-settings-' + label.replaceAll(' ', '_').replaceAll('&', 'and') + '.png' });
      }
      await page.getByRole('button', { name: 'Tối', exact: true }).click();
      await expect(page.locator('.demo-app-shell')).toHaveAttribute('data-theme', 'dark');
      await page.getByRole('switch', { name: 'Chế độ nhỏ gọn' }).click();
      await page.getByRole('button', { name: 'Xanh ngọc', exact: true }).click();
      await page.getByRole('button', { name: 'Lớn', exact: true }).click();
      await page.reload();
      await expect(page.locator('.demo-app-shell')).toHaveAttribute('data-theme', 'dark');
      await expect(page.locator('.demo-app-shell')).toHaveClass(/is-compact/);
      await page.getByRole('navigation', { name: 'Điều hướng chính' }).getByRole('link', { name: 'Tin nhắn' }).click();
      await expect(page).toHaveURL(/\/chat$/);
      await page.screenshot({ path: '.ui-review/screenshots/' + device + '-chat-dark.png' });
      await page.goBack();
      await expect(page).toHaveURL(/\/settings$/);
      expect(app.errors).toEqual([]);
    });
    test('contact search, online filter and real direct chat action', async ({ page }) => {
      await mockApp(page);
      await page.goto('/contacts');
      await expect(page.locator('.contact-card')).toHaveCount(4);
      await page.getByRole('button', { name: 'Trực tuyến', exact: true }).click();
      await expect(page.locator('.contact-card')).toHaveCount(2);
      await page.getByRole('button', { name: 'Tất cả', exact: true }).click();
      await page.getByRole('textbox', { name: 'Tìm thành viên' }).fill('tuananh');
      await expect(page.locator('.contact-card')).toHaveCount(1);
      await page.getByRole('textbox', { name: 'Tìm thành viên' }).fill('không tồn tại');
      await expect(page.getByRole('heading', { name: 'Không tìm thấy thành viên' })).toBeVisible();
      await page.getByRole('textbox', { name: 'Tìm thành viên' }).fill('minhanh');
      await page.getByRole('button', { name: 'Nhắn tin cho Nguyễn Minh Anh' }).click();
      await expect(page).toHaveURL(/\/chat$/);
      await expect(page.getByRole('textbox', { name: 'Tin nhắn', exact: true })).toBeVisible();
    });
    test('file filters, view mode and explicit upload destination', async ({ page }) => {
      await mockApp(page);
      await page.goto('/files');
      await expect(page.locator('.files-list-row')).toHaveCount(3);
      if (device === 'mobile') await page.getByRole('button', { name: 'Chia sẻ tệp', exact: true }).click();
      await expect(page.getByRole('button', { name: 'Tải tệp lên', exact: true })).toBeDisabled();
      await page.getByRole('navigation', { name: 'Loại tệp' }).getByRole('button', { name: /Ảnh & video/ }).click();
      await expect(page.locator('.files-list-row')).toHaveCount(1);
      await page.getByRole('button', { name: 'Dạng lưới' }).click();
      await expect(page.locator('.file-card')).toHaveCount(1);
      await page.getByRole('textbox', { name: 'Tìm tệp' }).fill('missing');
      await expect(page.getByRole('heading', { name: 'Không tìm thấy tệp' })).toBeVisible();
      await page.getByLabel('Chia sẻ vào cuộc trò chuyện').selectOption('ui-direct');
      await expect(page.getByRole('button', { name: 'Tải tệp lên', exact: true })).toBeEnabled();
      await page.locator('input[type="file"]').setInputFiles({ name: 'ui-upload.txt', mimeType: 'text/plain', buffer: Buffer.from('UI regression file') });
      await expect(page.locator('[data-sonner-toast]')).toContainText('Đã chia sẻ tệp');
      await noOverflow(page);
    });
    test('chat, send, responsive navigation, group filtering and focus trap', async ({ page }) => {
      const app = await mockApp(page);
      await page.goto('/chat');
      await expect(page.locator('.conversation-list .conversation')).toHaveCount(2);
      if (device === 'mobile') {
        await expect(page.getByRole('textbox', { name: 'Tin nhắn', exact: true })).not.toBeVisible();
        await page.locator('.conversation').first().click();
      }
      const input = page.getByRole('textbox', { name: 'Tin nhắn', exact: true });
      await expect(input).toBeVisible();
      await input.fill('Tin nhắn kiểm tra giao diện');
      await page.getByRole('button', { name: 'Gửi tin nhắn', exact: true }).click();
      await expect(page.getByText('Tin nhắn kiểm tra giao diện', { exact: true })).toBeVisible();
      await expect(input).toHaveValue('');
      await noOverflow(page);
      await page.screenshot({ path: '.ui-review/screenshots/' + device + '-chat.png' });
      if (device === 'mobile') await page.getByRole('button', { name: 'Quay lại danh sách trò chuyện' }).click();
      await page.getByRole('button', { name: 'Nhóm', exact: true }).click();
      await expect(page.locator('.conversation-list .conversation')).toHaveCount(1);
      await page.getByRole('button', { name: 'Tạo nhóm mới' }).click();
      const modal = page.getByRole('dialog');
      await expect(modal).toBeVisible();
      await page.getByRole('textbox', { name: 'Tên nhóm', exact: true }).fill('Nhóm giao diện');
      await modal.getByRole('button', { name: /Nguyễn Minh Anh/ }).click();
      await expect(modal.getByRole('button', { name: 'Tạo nhóm', exact: true })).toBeEnabled();
      for (let i = 0; i < 12; i++) await page.keyboard.press('Tab');
      expect(await modal.evaluate(el => el.contains(document.activeElement))).toBe(true);
      await page.screenshot({ path: '.ui-review/screenshots/' + device + '-create-group.png' });
      await page.keyboard.press('Escape');
      await expect(modal).not.toBeVisible();
      await expect(page.getByRole('button', { name: 'Tạo nhóm mới' })).toBeFocused();
      expect(app.errors).toEqual([]);
    });
    test('voice/video incoming, reject, accept, camera and error states', async ({ page, context }) => {
      test.setTimeout(60000);
      await context.grantPermissions(['camera', 'microphone']);
      const app = await mockApp(page);
      await page.goto('/calls');
      await expect(page.getByText('Đã kết nối LAN', { exact: true })).toBeVisible();
      for (const type of ['voice', 'video']) {
        app.emit({ type: 'incoming_call', payload: { callId: 'ui-call', callerId: people[0].id, callerName: people[0].displayName, callType: type } });
        const modal = page.getByRole('dialog');
        await expect(modal).toBeVisible();
        await expect(modal.getByText(type === 'video' ? 'Cuộc gọi video đến' : 'Cuộc gọi thoại đến', { exact: true })).toBeVisible();
        await page.screenshot({ path: '.ui-review/screenshots/' + device + '-incoming-' + type + '.png' });
        if (type === 'voice') { await modal.getByRole('button', { name: 'Từ chối', exact: true }).click(); await expect(modal).not.toBeVisible(); continue; }
        await modal.getByRole('button', { name: 'Trả lời', exact: true }).click();
        await expect(modal.getByRole('button', { name: 'Tắt mic', exact: true })).toBeEnabled({ timeout: 30000 });
        await modal.getByRole('button', { name: 'Tắt mic', exact: true }).click();
        await expect(modal.getByRole('button', { name: 'Bật mic', exact: true })).toHaveAttribute('aria-pressed', 'true');
        await modal.getByRole('button', { name: 'Tắt camera', exact: true }).click();
        await expect(modal.getByText('Camera đã tắt', { exact: true })).toBeVisible();
        if (device === 'mobile') {
          await page.setViewportSize({ width: 320, height: 640 });
          const bounds = await modal.locator('.call-controls').boundingBox();
          expect(bounds.x).toBeGreaterThanOrEqual(0);
          expect(bounds.x + bounds.width).toBeLessThanOrEqual(320);
          expect(await modal.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
          await page.setViewportSize(viewport);
        }
        await page.screenshot({ path: '.ui-review/screenshots/' + device + '-active-video.png' });
        await page.keyboard.press('Escape');
        await expect(page.getByRole('alertdialog').getByRole('heading', { name: 'Kết thúc cuộc gọi?' })).toBeVisible();
        await page.getByRole('alertdialog').getByRole('button', { name: 'Quay lại', exact: true }).click();
        await modal.getByRole('button', { name: 'Kết thúc', exact: true }).click();
        await expect(modal).not.toBeVisible();
      }
      await page.getByRole('button', { name: 'Gọi thoại cho Nguyễn Minh Anh' }).click();
      await expect(page.getByRole('dialog')).toBeVisible();
      app.emit({ type: 'call_error', error: { code: 'BUSY', message: 'Thành viên đang bận. Hãy thử lại sau.' } });
      await expect(page.getByRole('dialog')).not.toBeVisible();
      await expect(page.locator('[data-sonner-toast]')).toContainText('Thành viên đang bận');
      await expect(page.getByRole('button', { name: 'Gọi thoại cho Nguyễn Minh Anh' })).toBeFocused();
      expect(app.errors).toEqual([]);
    });
    test('empty and failed loading states on every main page', async ({ page }) => {
      const app = await mockApp(page, { empty: true });
      for (const path of ['/chat', '/contacts', '/calls', '/files']) {
        await page.goto(path);
        await expect(page.getByText('Đã kết nối LAN', { exact: true })).toBeVisible();
        await noOverflow(page);
        if (path === '/contacts') await expect(page.getByRole('heading', { name: 'Chưa có thành viên nào khác' })).toBeVisible();
        if (path === '/files') await expect(page.getByRole('heading', { name: 'Chưa có tệp nào' })).toBeVisible();
        await page.screenshot({ path: '.ui-review/screenshots/' + device + '-empty-' + path.slice(1) + '.png' });
      }
      expect(app.errors).toEqual([]);
    });
    test('authentication, password visibility, validation and server errors', async ({ page }) => {
      const app = await mockApp(page, { guest: true });
      await page.goto('/login');
      await expect(page.getByRole('heading', { name: 'Đăng nhập', exact: true })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await page.screenshot({ path: '.ui-review/screenshots/' + device + '-login.png', fullPage: true });
      await page.getByLabel('Tên đăng nhập hoặc email', { exact: true }).fill('duc');
      await page.getByLabel('Mật khẩu', { exact: true }).fill('wrong');
      await page.getByRole('button', { name: 'Hiện mật khẩu', exact: true }).click();
      await expect(page.getByLabel('Mật khẩu', { exact: true })).toHaveAttribute('type', 'text');
      await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
      await expect(page.getByRole('alert')).toContainText('mật khẩu chưa đúng');
      await page.getByRole('button', { name: 'Tạo tài khoản', exact: true }).click();
      await expect(page).toHaveURL(/\/register$/);
      await page.screenshot({ path: '.ui-review/screenshots/' + device + '-register.png', fullPage: true });
      await page.getByLabel('Tên hiển thị', { exact: true }).fill('UI Review');
      await page.getByLabel('Tên đăng nhập', { exact: true }).fill('ui-review');
      await page.getByLabel('Địa chỉ email', { exact: true }).fill('ui@example.test');
      await page.getByLabel('Mật khẩu', { exact: true }).fill('a-test-password');
      await page.getByLabel('Xác nhận mật khẩu', { exact: true }).fill('other-password');
      await page.getByRole('button', { name: 'Tạo tài khoản', exact: true }).click();
      await expect(page.getByRole('alert')).toContainText('chưa khớp');
      expect(app.errors).toEqual([]);
    });
    test('device dialogs, notification persistence and logout', async ({ page }) => {
      const app = await mockApp(page);
      await page.goto('/settings');
      const navigation = page.getByRole('navigation', { name: 'Danh mục cài đặt' });
      await navigation.getByRole('button', { name: 'Mạng & thiết bị', exact: true }).click();
      const rename = page.getByRole('button', { name: 'Đổi tên', exact: true });
      await rename.click();
      await page.getByRole('textbox', { name: 'Tên thiết bị', exact: true }).fill('Máy tính cá nhân');
      const request = page.waitForRequest(req => req.url().includes('/api/devices/') && req.method() === 'PATCH');
      await page.getByRole('button', { name: 'Lưu tên', exact: true }).click();
      expect((await request).postDataJSON()).toEqual({ name: 'Máy tính cá nhân' });
      await expect(page.getByRole('dialog')).not.toBeVisible();
      await page.getByRole('button', { name: 'Thu hồi phiên', exact: true }).click();
      await expect(page.getByRole('heading', { name: 'Thu hồi phiên đăng nhập?' })).toBeVisible();
      await page.getByRole('button', { name: 'Hủy', exact: true }).click();
      await expect(page.getByRole('dialog')).not.toBeVisible();
      await navigation.getByRole('button', { name: 'Thông báo', exact: true }).click();
      await page.getByRole('switch', { name: 'Tin nhắn mới', exact: true }).click();
      await page.reload();
      await navigation.getByRole('button', { name: 'Thông báo', exact: true }).click();
      await expect(page.getByRole('switch', { name: 'Tin nhắn mới', exact: true })).toHaveAttribute('aria-checked', 'false');
      await page.goto('/profile');
      await page.getByRole('button', { name: 'Đăng xuất tài khoản', exact: true }).click();
      await expect(page).toHaveURL(/\/login$/);
      await expect(page.getByRole('heading', { name: 'Đăng nhập', exact: true })).toBeVisible();
      expect(app.errors).toEqual([]);
    });
  });
}
test('data failure has retry feedback and no false empty state', async ({ page }) => {
  const app = await mockApp(page, { failure: true });
  await page.goto('/contacts');
  await expect(page.getByRole('alert')).toContainText('Không thể tải dữ liệu');
  await expect(page.getByRole('button', { name: 'Thử lại', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Chưa có thành viên nào khác' })).not.toBeVisible();
  app.setFailure(false);
  await page.getByRole('button', { name: 'Thử lại', exact: true }).click();
  await expect(page.locator('.contact-card')).toHaveCount(4);
  await expect(page.getByRole('alert')).not.toBeVisible();
});

test('connection loss prevents calling and reports its actual state', async ({ page }) => {
  const app = await mockApp(page);
  await page.goto('/calls');
  await expect(page.getByText('Đã kết nối LAN', { exact: true })).toBeVisible();
  await page.routeWebSocket('**/ws', ws => ws.close());
  app.disconnect();
  await expect(page.getByText('Mất kết nối', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Gọi thoại cho Nguyễn Minh Anh' })).toBeDisabled();
});

test('320px, tablet and laptop widths keep every page within its viewport', async ({ page }) => {
  await mockApp(page);
  for (const width of [320, 768, 1024]) {
    await page.setViewportSize({ width, height: 900 });
    for (const path of ['/contacts', '/calls', '/files', '/settings', '/profile', '/chat']) {
      await page.goto(path);
      await expect(page.getByText('Đã kết nối LAN', { exact: true })).toBeVisible();
      await noOverflow(page);
    }
  }
});
