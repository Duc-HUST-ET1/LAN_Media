import { expect, test } from '@playwright/test';
import { mockApp, people } from './fixtures.mjs';

const phone = { viewport: { width: 390, height: 844 }, hasTouch: true };
const groupMessage = id => ({ type: 'chat.message', payload: { message: { id, conversationId: 'ui-group', senderId: people[1].id, senderName: people[1].displayName, type: 'TEXT', content: 'Tin mới', createdAt: new Date().toISOString() } } });
const relative = (a, b) => { const l = c => { const [r, g, bl] = c.map(v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * bl; }; const [x, y] = [l(a), l(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };

test('unread messages are counted and cleared when the conversation opens', async ({ page }) => {
  const app = await mockApp(page);
  await page.goto('/chat');
  await expect(page.getByText('Đã kết nối LAN', { exact: true })).toBeVisible();
  await expect(page.locator('.bubble').first()).toBeVisible();
  app.emit(groupMessage('a')); app.emit(groupMessage('b'));
  const nav = page.getByRole('navigation', { name: 'Điều hướng chính' });
  await expect(nav.getByRole('link', { name: /2 tin nhắn chưa đọc/ })).toBeVisible();
  await page.locator('.conversation.unread').click();
  await expect(page.locator('.badge')).toHaveCount(0);
  await nav.getByRole('link', { name: 'Danh bạ' }).click();
  await expect(page.locator('#workspace-content')).toBeFocused();
  app.emit(groupMessage('c'));
  await expect(nav.getByRole('link', { name: /1 tin nhắn chưa đọc/ })).toBeVisible();
  expect(app.errors).toEqual([]);
});

test('typing on while a message is being sent keeps the new text, and a failed message comes back', async ({ page }) => {
  await mockApp(page);
  let release, fail = false;
  await page.route('**/api/conversations/*/messages', async route => {
    if (route.request().method() !== 'POST') return route.fallback();
    if (fail) return route.fulfill({ status: 503, json: { error: { message: 'Máy chủ đang tạm ngừng.' } } });
    await new Promise(resolve => { release = resolve; });
    return route.fallback();
  });
  await page.goto('/chat');
  const composer = page.locator('.composer textarea');
  await composer.fill('Câu một'); await composer.press('Enter');
  await expect(composer).toHaveValue('');
  await composer.fill('Câu hai'); release();
  await expect(page.locator('.bubble').filter({ hasText: 'Câu một' })).toBeVisible();
  await expect(composer).toHaveValue('Câu hai');
  await expect(page.locator('.send-button')).toBeEnabled();
  fail = true; await composer.press('Enter');
  await expect(page.locator('.chat-error')).toContainText('Máy chủ đang tạm ngừng.');
  await expect(composer).toHaveValue('Câu hai');
});

test.describe('on a phone', () => {
  test.use(phone);
  test('Back returns from a conversation to the list, and reload keeps it open', async ({ page }) => {
    const app = await mockApp(page);
    await page.goto('/contacts');
    await page.getByRole('navigation', { name: 'Điều hướng chính' }).getByRole('link', { name: 'Tin nhắn' }).click();
    const composer = page.getByLabel('Tin nhắn', { exact: true }).and(page.locator('textarea'));
    await page.locator('.conversation').nth(1).click();
    await expect(composer).toBeVisible();
    await page.reload();
    await expect(page.locator('.chat-header h2')).toHaveText('Nhóm dự án LAN Media');
    await expect(composer).toBeVisible();
    await page.goBack();
    await expect(composer).toBeHidden();
    await expect(page.locator('.conversation').first()).toBeVisible();
    await page.locator('.conversation').first().click();
    await page.getByRole('button', { name: 'Quay lại danh sách trò chuyện' }).click();
    await expect(composer).toBeHidden();
    await page.goBack();
    await expect(page).toHaveURL(/\/contacts$/);
    expect(app.errors).toEqual([]);
  });

  test('text at 200% and a phone on its side keep every control on screen', async ({ page }) => {
    await mockApp(page);
    const cut = () => page.evaluate(() => [...document.querySelectorAll('.rail a, .rail button, .workspace-content button, .workspace-content input, .chat-page button')].filter(el => {
      const r = el.getBoundingClientRect(), nav = el.closest('.rail');
      return r.width && getComputedStyle(el).visibility === 'visible' && !el.closest('nav:not(.rail-nav), .online-people') && (r.left < -1 || r.right > innerWidth + 1 || (nav && (r.top < -1 || r.bottom > innerHeight + 1)));
    }).map(el => el.getAttribute('aria-label') || el.textContent));
    for (const path of ['/chat', '/contacts', '/calls', '/files', '/profile']) {
      await page.goto(path); await page.addStyleTag({ content: ':root { font-size: 200% !important; }' }); await expect(page.locator('h1').first()).toBeVisible(); await page.waitForTimeout(250);
      expect(await cut(), path).toEqual([]);
    }
    await page.setViewportSize({ width: 844, height: 390 });
    await page.goto('/contacts'); await expect(page.locator('.contact-card').first()).toBeVisible();
    expect(await cut()).toEqual([]);
  });

  test('the group sheet follows the pull, springs back, and closes when thrown down', async ({ page }) => {
    await mockApp(page);
    await page.goto('/chat');
    await page.getByRole('button', { name: 'Tạo nhóm mới' }).click();
    const sheet = page.getByRole('dialog'), grab = page.locator('[data-slot="drawer-swipe-handle"]');
    await page.waitForTimeout(350);
    const start = await grab.boundingBox(), x = start.x + start.width / 2, y = start.y + 14;
    await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x, y + 60, { steps: 6 });
    // The drawer needs about 10px of movement before it counts as a pull.
    await expect.poll(async () => Math.abs((await grab.boundingBox()).y - start.y - 55)).toBeLessThanOrEqual(6);
    await page.waitForTimeout(80); await page.mouse.move(x, y + 61); await page.mouse.up();
    await expect.poll(async () => Math.round((await grab.boundingBox()).y - start.y)).toBe(0);
    await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x, y + 420, { steps: 8 }); await page.mouse.up();
    await expect(sheet).toHaveCount(0);
  });

  test('the self view moves to the next corner by tap and by keyboard', async ({ page, context }) => {
    await context.grantPermissions(['camera', 'microphone']);
    const app = await mockApp(page);
    await page.goto('/calls');
    await expect(page.getByText('Đã kết nối LAN', { exact: true })).toBeVisible();
    app.emit({ type: 'incoming_call', payload: { callId: 'ui-call', callerId: people[0].id, callerName: people[0].displayName, callType: 'video' } });
    await page.getByRole('button', { name: 'Trả lời' }).click();
    const view = page.getByRole('button', { name: /Khung hình của bạn/ });
    const corner = async () => { const b = await view.boundingBox(); return `${b.x > 195 ? 'right' : 'left'} ${b.y + b.height / 2 > 422 ? 'bottom' : 'top'}`; };
    await expect.poll(corner).toBe('right bottom');
    await view.click(); await expect.poll(corner).not.toBe('right bottom');
    const second = await corner(); await page.waitForTimeout(700);
    await view.press('Enter'); await expect.poll(corner).not.toBe(second);
  });
});

test('registration shows each problem under its own field and focuses the first', async ({ page }) => {
  await mockApp(page, { guest: true });
  await page.goto('/register');
  await page.getByRole('button', { name: 'Tạo tài khoản', exact: true }).click();
  await expect(page.locator('#register-display-name')).toBeFocused();
  await expect(page.locator('[data-slot="field-error"]')).toHaveCount(5);
  await expect(page.locator('#register-email')).toHaveAttribute('aria-describedby', 'register-email-error');
  await page.locator('#register-email').fill('ban@example.com');
  await expect(page.locator('#register-email-error')).toHaveCount(0);
  await page.locator('#register-password').fill('ngan'); await page.locator('#register-password').blur();
  await expect(page.locator('#register-password-error')).toContainText('hiện có 4');
});

for (const dark of [false, true]) test(`text contrast is at least 4.5:1 in the ${dark ? 'dark' : 'light'} theme`, async ({ page }) => {
  await mockApp(page);
  await page.goto('/settings');
  await page.getByRole('button', { name: 'Giao diện', exact: true }).click();
  await page.getByRole('button', { name: dark ? 'Tối' : 'Sáng', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', dark ? 'dark' : 'light');
  const low = [];
  const measure = async place => {
    const pairs = await page.evaluate(() => {
      const canvas = document.createElement('canvas'); canvas.width = canvas.height = 1; const ctx = canvas.getContext('2d', { willReadFrequently: true });
      const paint = colors => { ctx.clearRect(0, 0, 1, 1); for (const c of colors) { ctx.fillStyle = c; ctx.fillRect(0, 0, 1, 1); } return [...ctx.getImageData(0, 0, 1, 1).data].slice(0, 3); };
      const found = [];
      for (const el of document.querySelectorAll('.demo-app-shell *')) {
        const text = [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.data.trim()).join('');
        if (!text || !el.getClientRects().length || el.closest(':disabled, .sr-only, .avatar')) continue;
        const layers = []; for (let n = el; n; n = n.parentElement) layers.unshift(getComputedStyle(n).backgroundColor);
        const style = getComputedStyle(el);
        found.push({ text: text.slice(0, 30), fg: paint([...layers, style.color]), bg: paint(layers) });
      }
      return found;
    });
    expect(pairs.length).toBeGreaterThan(5);
    for (const p of pairs) if (relative(p.fg, p.bg) < 4.5) low.push(`${place} "${p.text}" ${relative(p.fg, p.bg).toFixed(2)}`);
  };
  for (const path of ['/chat', '/contacts', '/calls', '/files', '/profile', '/settings']) {
    await page.goto(path); await expect(page.locator('h1').first()).toBeVisible(); await page.waitForTimeout(400);
    await measure(path);
  }
  await page.getByRole('button', { name: 'Giao diện', exact: true }).click();
  for (const accent of ['Tím', 'Xanh ngọc', 'Hồng', 'Cam']) { await page.getByRole('button', { name: accent, exact: true }).click(); await page.waitForTimeout(300); await measure(accent); }
  expect(low).toEqual([]);
});

test('the account menu switches the theme, and removing a member asks first', async ({ page }) => {
  const app = await mockApp(page);
  await page.goto('/chat');
  await page.getByRole('button', { name: /^Tài khoản / }).click();
  await page.getByRole('menuitem', { name: 'Chuyển sang nền tối' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByRole('button', { name: /^Tài khoản / }).click();
  await page.getByRole('menuitem', { name: 'Hồ sơ cá nhân' }).click();
  await expect(page).toHaveURL(/\/profile$/);
  await page.goto('/chat');
  await page.locator('.conversation').nth(1).click();
  const removed = [];
  await page.route('**/members/*', route => { removed.push(route.request().method()); return route.fulfill({ status: 204 }); });
  await page.getByRole('button', { name: 'Xóa Nguyễn Minh Anh', exact: true }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Hủy' }).click();
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
  expect(removed).toEqual([]);
  await page.getByRole('button', { name: 'Xóa Nguyễn Minh Anh', exact: true }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Xóa khỏi nhóm' }).click();
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
  expect(removed).toEqual(['DELETE']);
  expect(app.errors).toEqual([]);
});
