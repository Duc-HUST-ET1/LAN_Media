import { useState, type FormEvent } from 'react';
import { configuredServerUrl, saveServerUrl, testServerUrl } from '../../api/ServerConfig';
import { AuthLayout, PasswordField } from './AuthLayout';
import Icon from '../../components/common/Icon';
import './LoginPage.css';
export default function LoginPage({ onLogin, onNavigate }: { onLogin: (identifier: string, password: string) => Promise<void>; onNavigate: (path: '/register') => void }) {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [server, setServer] = useState(configuredServerUrl);
  const [serverFeedback, setServerFeedback] = useState('');
  const [serverBusy, setServerBusy] = useState(false);
  async function submit(event: FormEvent) { event.preventDefault(); if (busy) return; setError(''); setBusy(true); try { await onLogin(identifier.trim(), password); } catch (cause) { setError(cause instanceof Error ? cause.message : 'Không thể đăng nhập. Hãy thử lại.'); } finally { setBusy(false); } }
  async function test(save = false) { setServerBusy(true); setServerFeedback(''); try { const result = await testServerUrl(server.trim() || location.origin); if (save) { saveServerUrl(result.url === location.origin ? '' : result.url); location.reload(); } else setServerFeedback(`Kết nối thành công trong ${result.elapsedMs} ms.`); } catch (cause) { setServerFeedback(cause instanceof Error ? cause.message : 'Không thể kết nối máy chủ.'); } finally { setServerBusy(false); } }
  return <AuthLayout title="Đăng nhập" description="Dùng tài khoản trên máy chủ LAN Media của nhóm bạn.">
    <form className="auth-form" onSubmit={submit} aria-busy={busy}>
      <label className="field" htmlFor="login-identifier">Tên đăng nhập hoặc email<input id="login-identifier" name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} value={identifier} onChange={e => setIdentifier(e.target.value)} required disabled={busy} /></label>
      <PasswordField id="login-password" name="password" label="Mật khẩu" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} required disabled={busy} />
      {error && <p className="auth-alert" role="alert"><Icon name="warning" />{error}</p>}
      <button className="primary-button auth-submit" disabled={busy} type="submit">{busy && <span className="loading-spinner" />}{busy ? 'Đang đăng nhập…' : 'Đăng nhập'}</button>
    </form>
    <p className="auth-switch">Chưa có tài khoản? <button type="button" onClick={() => onNavigate('/register')} disabled={busy}>Tạo tài khoản</button></p>
    <details className="auth-server"><summary><Icon name="server" />Kết nối tới máy chủ khác<Icon name="chevron" size={16} /></summary><div className="auth-server-content">
      <label className="field" htmlFor="server-url">Địa chỉ máy chủ<input id="server-url" type="url" value={server} onChange={e => setServer(e.target.value)} placeholder={location.origin} disabled={serverBusy} /><small>Hỏi người quản lý mạng nếu bạn chưa có địa chỉ.</small></label>
      <div className="auth-server-actions"><button type="button" className="secondary-button" onClick={() => void test()} disabled={serverBusy}>{serverBusy ? 'Đang kiểm tra…' : 'Kiểm tra'}</button><button type="button" className="secondary-button" onClick={() => void test(true)} disabled={serverBusy}>Kiểm tra & lưu</button></div>
      {serverFeedback && <p role="status">{serverFeedback}</p>}
      {configuredServerUrl() && <button type="button" className="auth-reset-server" onClick={() => { saveServerUrl(''); location.reload(); }}>Dùng địa chỉ trang hiện tại</button>}
    </div></details>
  </AuthLayout>;
}
