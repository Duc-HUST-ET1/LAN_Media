import { useCallback, useEffect, useState } from 'react';
import { apiUrl, configuredServerUrl, saveServerUrl, testServerUrl } from '../api/ServerConfig';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Field, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Item, ItemActions, ItemContent, ItemDescription, ItemMedia, ItemTitle } from '@/components/ui/item';
import ConfirmDialog from './common/ConfirmDialog';
import FormDialog from './common/FormDialog';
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
  const health = [
    { label: 'Máy chủ', value: status ? 'Đang hoạt động' : checking ? 'Đang kiểm tra…' : 'Không kết nối', ok: !!status },
    { label: 'Cơ sở dữ liệu', value: status?.database === 'connected' ? 'Đã kết nối' : status ? 'Mất kết nối' : 'Chưa rõ', ok: status?.database === 'connected' },
    { label: 'Tin nhắn thời gian thực', value: states[websocketStatus], ok: websocketStatus === 'connected' },
    { label: 'Thời gian phản hồi', value: latency === null ? 'Chưa rõ' : `${latency} ms` },
    { label: 'Cổng máy chủ', value: status?.port ?? 'Chưa rõ' },
    { label: 'Kiểm tra gần nhất', value: status?.timestamp ? new Date(status.timestamp).toLocaleTimeString('vi-VN') : 'Chưa rõ' },
  ];
  return <div className="settings-section">
    <div className="settings-title-row"><h2>Mạng & thiết bị</h2><Button variant="outline" disabled={checking} onClick={() => void refresh()}><Icon name="refresh" />{checking ? 'Đang kiểm tra…' : 'Làm mới trạng thái'}</Button></div>
    {error && <p role="alert" className="form-error">{error}</p>}
    <dl className="data-list health-list">{health.map(item => <div key={item.label}><dt>{item.label}</dt><dd className="numeric">{item.ok === undefined ? item.value : <Badge variant="outline" className="h-7 gap-2 px-2.5 text-[.8125rem]"><i className={item.ok ? 'ok' : ''} aria-hidden="true" />{item.value}</Badge>}</dd></div>)}</dl>
    <h3>Địa chỉ máy chủ</h3>
    <form className="network-server-form" onSubmit={event => { event.preventDefault(); void test(true); }}>
      <Field><FieldLabel htmlFor="network-server-url">Địa chỉ máy chủ LAN Media</FieldLabel><Input id="network-server-url" type="url" value={server} onChange={event => setServer(event.target.value)} placeholder="http://192.168.1.20:3000" required disabled={busy} /></Field>
      <Button variant="outline" disabled={busy} onClick={() => void test(false)}>{busy ? 'Đang kiểm tra…' : 'Kiểm tra kết nối'}</Button>
      <Button type="submit" disabled={busy}>Kiểm tra & lưu</Button>
    </form>
    {message && <p className="settings-message" role="status">{message}</p>}
    <h3>Thiết bị & phiên đăng nhập</h3>
    {!devices.length && <p className="section-description">{checking ? 'Đang tải thiết bị…' : 'Chưa ghi nhận thiết bị nào.'}</p>}
    <div className="grid gap-3">{devices.map(device => <Item variant="outline" key={device.id}>
      <ItemMedia variant="icon" className="size-11"><Icon name="devices" size={22} /></ItemMedia>
      <ItemContent className="min-w-48"><ItemTitle className="wrap-anywhere">{device.name}</ItemTitle><ItemDescription>{device.online ? 'Đang trực tuyến' : 'Ngoại tuyến'}, {device.type === 'browser' ? 'trình duyệt' : device.type}{device.lastSeenAt ? `, hoạt động ${new Date(device.lastSeenAt).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' })}` : ''}</ItemDescription></ItemContent>
      <ItemActions className="device-actions"><Button variant="outline" onClick={() => { setDialog({ type: 'rename', device }); setDeviceName(device.name); setDialogError(''); }}>Đổi tên</Button><Button variant="destructive" onClick={() => { setDialog({ type: 'revoke', device }); setDialogError(''); }} disabled={device.sessionStatus !== 'active'}>Thu hồi phiên</Button></ItemActions>
    </Item>)}</div>
    {dialog?.type === 'rename' && <FormDialog title="Đổi tên thiết bị" description="Đặt tên để bạn dễ nhận ra thiết bị này." submitLabel="Lưu tên" busyLabel="Đang lưu…" busy={busy} disabled={!deviceName.trim()} error={dialogError} onSubmit={() => void updateDevice()} onClose={() => setDialog(null)}>
      <Field><FieldLabel htmlFor="device-name">Tên thiết bị</FieldLabel><Input id="device-name" value={deviceName} onChange={event => setDeviceName(event.target.value)} maxLength={120} required disabled={busy} /></Field>
    </FormDialog>}
    {dialog?.type === 'revoke' && <ConfirmDialog title="Thu hồi phiên đăng nhập?" description={`Mọi phiên đang mở trên “${dialog.device.name}” sẽ bị đăng xuất.`} confirmLabel="Thu hồi phiên" busyLabel="Đang thu hồi…" busy={busy} error={dialogError} onConfirm={() => void updateDevice()} onClose={() => setDialog(null)} />}
  </div>;
}
