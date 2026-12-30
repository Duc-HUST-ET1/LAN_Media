import { expect } from '@playwright/test';
export const user = { id: 'ui-me', username: 'duc', displayName: 'Trần Anh Đức', email: 'duc@example.test', avatar: null, role: 'USER', createdAt: '2026-10-12T09:00:00Z', updatedAt: '2026-12-15T09:00:00Z' };
export const people = [
  { ...user, id: 'ui-anh', username: 'minhanh', displayName: 'Nguyễn Minh Anh', email: 'anh@example.test' },
  { ...user, id: 'ui-tuan', username: 'tuananh', displayName: 'Lê Tuấn Anh', email: 'tuan@example.test' },
  { ...user, id: 'ui-linh', username: 'linh', displayName: 'Hoàng Phương Linh', email: 'linh@example.test' },
  { ...user, id: 'ui-long', username: 'long', displayName: 'Phạm Hải Long', email: 'long@example.test' },
];
const member = (person, role = 'MEMBER') => ({ userId: person.id, displayName: person.displayName, username: person.username, role });
export const conversations = [
  { id: 'ui-direct', type: 'DIRECT', name: null, createdBy: user.id, updatedAt: '2026-12-15T09:42:00Z', members: [member(user), member(people[0])] },
  { id: 'ui-group', type: 'GROUP', name: 'Nhóm dự án LAN Media', createdBy: user.id, updatedAt: '2026-12-15T09:30:00Z', members: [member(user, 'ADMIN'), ...people.slice(0, 2).map(p => member(p))] },
];
export const files = [
  { id: 'ui-file1', name: 'Kế hoạch dự án tháng 12.pdf', size: 2450000, mimeType: 'application/pdf', downloadUrl: '/api/files/ui-file1/download', senderName: people[0].displayName, createdAt: '2026-12-14T10:00:00Z' },
  { id: 'ui-file2', name: 'Thiết kế giao diện.fig', size: 8400000, mimeType: 'application/octet-stream', downloadUrl: '/api/files/ui-file2/download', senderName: people[1].displayName, createdAt: '2026-12-15T09:00:00Z' },
  { id: 'ui-file3', name: 'Ảnh hoạt động nhóm.webp', size: 3200000, mimeType: 'image/webp', downloadUrl: '/api/files/ui-file3/download', senderName: people[2].displayName, createdAt: '2026-12-15T09:00:00Z' },
];
export async function mockApp(page, options = {}) {
  const { guest = false, empty = false, failure = false } = options;
  let authenticated = !guest;
  let fail = failure;
  let socket;
  let messages = [
    { id: 'ui-message1', conversationId: 'ui-direct', senderId: people[0].id, senderName: people[0].displayName, type: 'TEXT', content: 'Chào Đức! Mình đã hoàn thành bản thiết kế mới cho dự án rồi nhé 👋', createdAt: '2026-12-15T09:35:00Z' },
    { id: 'ui-message2', conversationId: 'ui-direct', senderId: user.id, senderName: user.displayName, type: 'TEXT', content: 'Tuyệt quá! Mình đang xem đây. Phần gọi video nhìn rất ổn.', createdAt: '2026-12-15T09:36:00Z' },
    { id: 'ui-message3', conversationId: 'ui-direct', senderId: people[0].id, senderName: people[0].displayName, type: 'FILE', content: '', file: files[0], createdAt: '2026-12-15T09:38:00Z' },
    { id: 'ui-message4', conversationId: 'ui-direct', senderId: people[0].id, senderName: people[0].displayName, type: 'TEXT', content: 'Mình gửi thêm kế hoạch dự án. Chiều nay cùng trao đổi nhé!', createdAt: '2026-12-15T09:40:00Z' },
    { id: 'ui-message5', conversationId: 'ui-direct', senderId: user.id, senderName: user.displayName, type: 'TEXT', content: 'Hẹn bạn lúc 3 giờ. Cảm ơn Minh Anh! ✨', createdAt: '2026-12-15T09:42:00Z' },
  ];
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route(url => url.pathname.startsWith('/api/'), async route => {
    const request = route.request(), path = new URL(request.url()).pathname, method = request.method();
    const json = data => route.fulfill({ json: data });
    if (path === '/api/auth/me') return authenticated ? json({ user }) : route.fulfill({ status: 401, json: { error: { message: 'Unauthorized' } } });
    if (path === '/api/auth/login') {
      if (request.postDataJSON().password === 'wrong') return route.fulfill({ status: 401, json: { error: { message: 'Tên đăng nhập hoặc mật khẩu chưa đúng.' } } });
      authenticated = true; return json({ user });
    }
    if (path === '/api/auth/register') { authenticated = true; return json({ user }); }
    if (path === '/api/auth/logout') { authenticated = false; return route.fulfill({ status: 204 }); }
    if (fail && ['/api/users', '/api/conversations'].includes(path)) return route.fulfill({ status: 503, json: { error: { message: 'Máy chủ đang tạm ngừng. Vui lòng thử lại.' } } });
    if (path === '/api/users/online') return json({ users: empty ? [] : [user, people[0], people[2]] });
    if (path === '/api/users') return json({ users: empty ? [] : people });
    if (path === '/api/conversations') return json({ conversations: empty ? [] : conversations });
    if (path.endsWith('/direct')) return json({ conversation: conversations[0] });
    if (path.endsWith('/group')) return json({ conversation: { ...conversations[1], id: 'ui-new-group', name: request.postDataJSON().name } });
    if (path.endsWith('/messages')) {
      if (method === 'POST') { const message = { id: 'ui-sent', conversationId: 'ui-direct', senderId: user.id, senderName: user.displayName, type: 'TEXT', content: request.postDataJSON().content, createdAt: new Date().toISOString() }; messages = [...messages, message]; return json({ message }); }
      return json({ messages: empty ? [] : messages });
    }
    if (path.endsWith('/files')) return json({ files: empty ? [] : path.includes('ui-group') ? [] : files });
    if (path.endsWith('/download')) return route.fulfill({ body: 'UI fixture file', contentType: 'application/octet-stream', headers: { 'content-disposition': 'attachment; filename="ui-fixture.txt"' } });
    if (path === '/api/files/upload') return json({ message: { id: 'ui-upload', type: 'FILE', file: files[0], conversationId: request.headers()['x-conversation-id'], senderId: user.id, senderName: user.displayName, content: '', createdAt: new Date().toISOString() } });
    if (path === '/api/network/status') return json({ database: 'connected', port: 3000, addresses: ['192.168.1.20'], timestamp: new Date().toISOString(), uptimeSeconds: 1800 });
    if (path === '/api/devices') return json({ devices: [{ id: 'ui-device', name: 'Chrome trên Windows', type: 'Desktop', online: true, lastSeenAt: '2026-12-15T09:00:00Z', sessionStatus: 'active' }] });
    if (path.startsWith('/api/devices/')) return json({ revoked: 1 });
    if (path === '/api/health') return json({ service: 'LAN-Media Backend', status: 'ok', database: 'connected' });
    return route.fulfill({ status: 404, json: { error: { message: 'Fixture route missing: ' + path } } });
  });
  await page.routeWebSocket('**/ws', ws => {
    socket = ws;
    ws.onMessage(raw => {
      const event = JSON.parse(String(raw));
      if (event.type === 'call_user') ws.send(JSON.stringify({ type: 'call_ringing', payload: { callId: 'ui-call' } }));
      if (event.type === 'end_call' || event.type === 'call_reject') ws.send(JSON.stringify({ type: 'call_ended', payload: { callId: 'ui-call' } }));
    });
  });
  return { emit: event => socket.send(JSON.stringify(event)), disconnect: () => socket.close(), setFailure: value => { fail = value; }, errors };
}
export async function noOverflow(page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  expect(await page.locator('.demo-app-shell').evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
}
