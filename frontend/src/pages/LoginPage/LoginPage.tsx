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
  return <AuthLayout title="Chào mừng trở lại" description="Đăng nhập để tiếp tục cuộc trò chuyện cùng mọi người.">
    <form className="auth-form" onSubmit={submit} aria-busy={busy}><label htmlFor="login-identifier">Tên đăng nhập hoặc email<input id="login-identifier" name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} placeholder="Nhập tên đăng nhập hoặc email" value={identifier} onChange={e => setIdentifier(e.target.value)} required disabled={busy} /></label>
      <PasswordField id="login-password" name="password" label="Mật khẩu" placeholder="Nhập mật khẩu của bạn" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} required disabled={busy} />
      {error && <p className="auth-alert" role="alert">{error}</p>}<button className="auth-submit" disabled={busy} type="submit">{busy && <span className="loading-spinner" />}{busy ? 'Đang đăng nhập…' : 'Đăng nhập'}</button>
    </form><p className="auth-switch">Chưa có tài khoản? <button type="button" onClick={() => onNavigate('/register')} disabled={busy}>Tạo tài khoản</button></p>
    <details className="auth-server-settings"><summary><span><Icon name="wifi" size={16} />Kết nối máy chủ</span><Icon name="chevron" size={15} /></summary><div className="auth-server-content"><p>Sử dụng địa chỉ máy chủ do người quản lý mạng cung cấp.</p><label htmlFor="server-url">Địa chỉ máy chủ<input id="server-url" type="url" value={server} onChange={e => setServer(e.target.value)} placeholder={location.origin} disabled={serverBusy} /></label><div className="auth-server-actions"><button type="button" className="secondary-button" onClick={() => void test()} disabled={serverBusy}>{serverBusy ? 'Đang kiểm tra…' : 'Kiểm tra'}</button><button type="button" className="secondary-button" onClick={() => void test(true)} disabled={serverBusy}>Kiểm tra & lưu</button></div>{serverFeedback && <p role="status">{serverFeedback}</p>}{configuredServerUrl() && <button className="auth-reset-server" onClick={() => { saveServerUrl(''); location.reload(); }}>Dùng địa chỉ trang hiện tại</button>}</div></details>
  </AuthLayout>;
}
