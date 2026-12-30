import { useCallback, useEffect, useState } from 'react';
import { apiUrl, configuredServerUrl, saveServerUrl, testServerUrl } from '../api/ServerConfig';
import Modal from './common/Modal/Modal';
import Icon from './common/Icon';
interface Device { id: string; name: string; type: string; online: boolean; lastSeenAt: string | null; sessionStatus: string }
interface Status { database: 'connected' | 'disconnected'; port: number; addresses: string[]; timestamp: string; uptimeSeconds: number }
async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(apiUrl(path), { ...init, credentials: 'include', headers: { 'Content-Type': 'application/json', ...init?.headers } });
  const body = await response.json() as T & { error?: { message?: string } };
  if (!response.ok) throw new Error(body.error?.message ?? `Không thể hoàn thành yêu cầu (${response.status}).`);
  return body;
}
export default function NetworkManagement({ websocketStatus }: { websocketStatus: 'connected' | 'connecting' | 'disconnected' }) {
  const [server, setServer] = useState(configuredServerUrl() || location.origin);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(true);
  const [latency, setLatency] = useState<number | null>(null);
  const [status, setStatus] = useState<Status | null>(null);
  const [devices, setDevices] = useState<Device[]>([]);
  const [error, setError] = useState('');
  const [dialog, setDialog] = useState<{ type: 'rename' | 'revoke'; device: Device } | null>(null);
  const [deviceName, setDeviceName] = useState('');
  const [dialogError, setDialogError] = useState('');
  const refresh = useCallback(async () => {
    setChecking(true);
    try { const start = performance.now(); const result = await api<Status>('/api/network/status'); setLatency(Math.round(performance.now() - start)); setStatus(result); const list = await api<{ devices: Device[] }>('/api/devices'); setDevices(list.devices); setError(''); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Máy chủ chưa sẵn sàng.'); setStatus(null); setLatency(null); }
    finally { setChecking(false); }
  }, []);
  useEffect(() => { void refresh(); const timer = window.setInterval(() => void refresh(), 30000); return () => window.clearInterval(timer); }, [refresh]);
  async function test(save: boolean) {
    setBusy(true); setMessage('');
    try { const result = await testServerUrl(server); if (save) { saveServerUrl(result.url === location.origin ? '' : result.url); location.reload(); } else setMessage(`Kết nối thành công trong ${result.elapsedMs} ms.`); }
    catch (cause) { setMessage(cause instanceof Error ? cause.message : 'Không thể kết nối.'); }
    finally { setBusy(false); }
  }
  async function updateDevice() {
    if (!dialog || busy) return;
    setBusy(true); setDialogError('');
    try {
      if (dialog.type === 'rename') { await api(`/api/devices/${encodeURIComponent(dialog.device.id)}`, { method: 'PATCH', body: JSON.stringify({ name: deviceName.trim() }) }); setMessage('Đã cập nhật tên thiết bị.'); }
      else { const result = await api<{ revoked: number }>(`/api/devices/${encodeURIComponent(dialog.device.id)}/session`, { method: 'DELETE' }); setMessage(`Đã thu hồi ${result.revoked} phiên đăng nhập.`); }
      setDialog(null); await refresh();
    } catch (cause) { setDialogError(cause instanceof Error ? cause.message : 'Không thể cập nhật thiết bị.'); }
    finally { setBusy(false); }
  }
  const states = { connected: 'Đã kết nối', connecting: 'Đang kết nối…', disconnected: 'Mất kết nối' };
  return <div className="settings-section"><span className="section-icon"><Icon name="wifi" size={24} /></span><h2>Mạng & thiết bị</h2><p className="section-description">Kiểm tra kết nối đến máy chủ và quản lý các thiết bị đăng nhập.</p>
    <form className="network-server-form" onSubmit={event => { event.preventDefault(); void test(true); }}><label htmlFor="network-server-url">Địa chỉ máy chủ LAN Media<input id="network-server-url" type="url" value={server} onChange={event => setServer(event.target.value)} placeholder="http://192.168.1.20:3000" required disabled={busy} /></label><button type="button" className="secondary-button" disabled={busy} onClick={() => void test(false)}>{busy ? 'Đang kiểm tra…' : 'Kiểm tra kết nối'}</button><button type="submit" className="primary-button" disabled={busy}>Kiểm tra & lưu</button></form>
    {message && <div className="settings-hint" role="status"><Icon name="wifi" size={18} />{message}</div>}{error && <p role="alert" className="form-error">{error}</p>}
    <div className="settings-info-grid">{[{ label: 'Máy chủ', value: status ? 'Đang hoạt động' : checking ? 'Đang kiểm tra…' : 'Không kết nối' }, { label: 'Thời gian phản hồi', value: latency === null ? '—' : `${latency} ms` }, { label: 'Cơ sở dữ liệu', value: status?.database === 'connected' ? 'Đã kết nối' : status ? 'Mất kết nối' : '—' }, { label: 'Tin nhắn thời gian thực', value: states[websocketStatus] }, { label: 'Cổng máy chủ', value: status?.port ?? '—' }, { label: 'Kiểm tra gần nhất', value: status?.timestamp ? new Date(status.timestamp).toLocaleTimeString('vi-VN') : '—' }].map(item => <div className="info-block" key={item.label}><span>{item.label}</span><strong>{item.value}</strong></div>)}</div>
    <h3 className="settings-subsection">Thiết bị & phiên đăng nhập</h3>{!devices.length && <p className="section-description">{checking ? 'Đang tải thiết bị…' : 'Chưa có thiết bị đăng nhập được ghi nhận.'}</p>}<div className="devices-list">{devices.map(device => <div className="device-row" key={device.id}><div><strong>{device.name}</strong><span>{device.online ? 'Trực tuyến' : 'Ngoại tuyến'} · {device.type}{device.lastSeenAt ? ` · Hoạt động ${new Date(device.lastSeenAt).toLocaleString('vi-VN')}` : ''}</span></div><button onClick={() => { setDialog({ type: 'rename', device }); setDeviceName(device.name); setDialogError(''); }}>Đổi tên</button><button onClick={() => { setDialog({ type: 'revoke', device }); setDialogError(''); }} disabled={device.sessionStatus !== 'active'}>Thu hồi phiên</button></div>)}</div>
    <button className="secondary-button" disabled={checking} onClick={() => void refresh()}>{checking ? 'Đang kiểm tra…' : 'Làm mới trạng thái'}</button>
    {dialog && <Modal labelledBy="device-dialog-title" onClose={() => setDialog(null)} busy={busy}><form className="device-dialog" onSubmit={event => { event.preventDefault(); void updateDevice(); }}><span className="section-icon"><Icon name={dialog.type === 'rename' ? 'users' : 'shield'} size={25} /></span><h2 id="device-dialog-title">{dialog.type === 'rename' ? 'Đổi tên thiết bị' : 'Thu hồi phiên đăng nhập?'}</h2><p>{dialog.type === 'rename' ? 'Chọn tên dễ nhận biết cho thiết bị này.' : `Các phiên đang hoạt động trên “${dialog.device.name}” sẽ được đăng xuất.`}</p>{dialog.type === 'rename' && <label htmlFor="device-name">Tên thiết bị<input id="device-name" className="device-name-input" value={deviceName} onChange={event => setDeviceName(event.target.value)} maxLength={120} required autoFocus disabled={busy} /></label>}{dialogError && <p role="alert" className="form-error">{dialogError}</p>}<div className="device-dialog-actions"><button className="secondary-button" type="button" onClick={() => setDialog(null)} disabled={busy}>Hủy</button><button className="primary-button" type="submit" disabled={busy || (dialog.type === 'rename' && !deviceName.trim())}>{busy ? 'Đang lưu…' : dialog.type === 'rename' ? 'Lưu tên' : 'Thu hồi phiên'}</button></div></form></Modal>}
  </div>;
}
