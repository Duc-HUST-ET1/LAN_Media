import { useState, type FormEvent } from 'react';
import { AuthLayout, PasswordField } from '../LoginPage/AuthLayout';
import '../LoginPage/LoginPage.css';
export default function RegisterPage({ onRegister, onNavigate }: { onRegister: (input: { username: string; email: string; displayName: string; password: string }) => Promise<void>; onNavigate: (path: '/login') => void }) {
  const [values, setValues] = useState({ username: '', email: '', displayName: '', password: '', confirmation: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const update = (key: keyof typeof values, value: string) => { setValues(p => ({ ...p, [key]: value })); setError(''); };
  async function submit(event: FormEvent) {
    event.preventDefault(); if (busy) return;
    if (values.password !== values.confirmation) { setError('Mật khẩu xác nhận chưa khớp.'); document.getElementById('register-confirmation')?.focus(); return; }
    if (!values.displayName.trim()) { setError('Vui lòng nhập tên hiển thị.'); return; }
    setError(''); setBusy(true);
    try { await onRegister({ username: values.username.trim(), email: values.email.trim(), displayName: values.displayName.trim(), password: values.password }); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Không thể tạo tài khoản. Hãy thử lại.'); }
    finally { setBusy(false); }
  }
  return <AuthLayout register title="Bắt đầu kết nối" description="Tạo tài khoản trên máy chủ LAN Media của đội nhóm."><form className="auth-form" onSubmit={submit} aria-busy={busy}>
    <div className="auth-field-pair"><label htmlFor="register-display-name">Tên hiển thị<input id="register-display-name" name="displayName" value={values.displayName} onChange={e => update('displayName', e.target.value)} autoComplete="name" maxLength={80} placeholder="Tên của bạn" required disabled={busy} /></label><label htmlFor="register-username">Tên đăng nhập<input id="register-username" name="username" value={values.username} onChange={e => update('username', e.target.value)} autoComplete="username" autoCapitalize="none" spellCheck={false} minLength={3} maxLength={32} pattern="[A-Za-z0-9_.-]+" title="3–32 ký tự gồm chữ không dấu, số hoặc . _ -" placeholder="vd: minhanh" required disabled={busy} /></label></div>
    <label htmlFor="register-email">Địa chỉ email<input id="register-email" name="email" value={values.email} onChange={e => update('email', e.target.value)} autoComplete="email" type="email" placeholder="ban@example.com" required disabled={busy} /></label>
    <PasswordField id="register-password" name="password" label="Mật khẩu" autoComplete="new-password" minLength={12} hint="Ít nhất 12 ký tự. Bạn có thể dùng một cụm từ dễ nhớ." placeholder="Tạo mật khẩu của bạn" value={values.password} onChange={e => update('password', e.target.value)} required disabled={busy} />
    <PasswordField id="register-confirmation" name="confirmation" label="Xác nhận mật khẩu" autoComplete="new-password" aria-invalid={!!error && values.password !== values.confirmation} aria-describedby={error ? 'register-error' : undefined} placeholder="Nhập lại mật khẩu" value={values.confirmation} onChange={e => update('confirmation', e.target.value)} required disabled={busy} />
    {error && <p className="auth-alert" id="register-error" role="alert">{error}</p>}<button className="auth-submit" disabled={busy} type="submit">{busy && <span className="loading-spinner" />}{busy ? 'Đang tạo tài khoản…' : 'Tạo tài khoản'}</button>
    </form><p className="auth-switch">Đã có tài khoản? <button type="button" onClick={() => onNavigate('/login')} disabled={busy}>Đăng nhập</button></p></AuthLayout>;
}
