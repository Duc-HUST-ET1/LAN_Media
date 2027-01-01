import { useState, type FormEvent } from 'react';
import { configuredServerUrl, saveServerUrl, testServerUrl } from '../../api/ServerConfig';
import { AuthLayout, PasswordField } from './AuthLayout';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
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
      <Field><FieldLabel htmlFor="login-identifier">Tên đăng nhập hoặc email</FieldLabel><Input id="login-identifier" name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} value={identifier} onChange={e => setIdentifier(e.target.value)} required disabled={busy} /></Field>
      <PasswordField id="login-password" name="password" label="Mật khẩu" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} required disabled={busy} />
      {error && <Alert variant="destructive"><Icon name="warning" /><AlertDescription className="wrap-anywhere">{error}</AlertDescription></Alert>}
      <Button size="lg" disabled={busy} type="submit">{busy && <Spinner />}{busy ? 'Đang đăng nhập…' : 'Đăng nhập'}</Button>
    </form>
    <p className="auth-switch">Chưa có tài khoản? <Button variant="link" className="px-1" onClick={() => onNavigate('/register')} disabled={busy}>Tạo tài khoản</Button></p>
    <details className="auth-server"><summary><Icon name="server" />Kết nối tới máy chủ khác<Icon name="chevron" size={16} /></summary><div className="auth-server-content">
      <Field><FieldLabel htmlFor="server-url">Địa chỉ máy chủ</FieldLabel><Input id="server-url" type="url" value={server} onChange={e => setServer(e.target.value)} placeholder={location.origin} disabled={serverBusy} /><FieldDescription>Hỏi người quản lý mạng nếu bạn chưa có địa chỉ.</FieldDescription></Field>
      <div className="auth-server-actions"><Button variant="outline" onClick={() => void test()} disabled={serverBusy}>{serverBusy ? 'Đang kiểm tra…' : 'Kiểm tra'}</Button><Button variant="outline" onClick={() => void test(true)} disabled={serverBusy}>Kiểm tra & lưu</Button></div>
      {serverFeedback && <p role="status">{serverFeedback}</p>}
      {configuredServerUrl() && <Button variant="link" className="px-1" onClick={() => { saveServerUrl(''); location.reload(); }}>Dùng địa chỉ trang hiện tại</Button>}
    </div></details>
  </AuthLayout>;
}
