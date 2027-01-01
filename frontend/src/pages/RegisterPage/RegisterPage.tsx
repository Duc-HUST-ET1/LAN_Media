import { useState, type FormEvent, type InputHTMLAttributes } from 'react';
import { AuthLayout, FieldError, PasswordField } from '../LoginPage/AuthLayout';
import Icon from '../../components/common/Icon';
import '../LoginPage/LoginPage.css';
type Values = { username: string; email: string; displayName: string; password: string; confirmation: string };
type Key = keyof Values;
const order: { key: Key; id: string }[] = [{ key: 'displayName', id: 'register-display-name' }, { key: 'username', id: 'register-username' }, { key: 'email', id: 'register-email' }, { key: 'password', id: 'register-password' }, { key: 'confirmation', id: 'register-confirmation' }];
function problem(key: Key, values: Values): string | undefined {
  const value = values[key];
  if (key === 'displayName') return value.trim() ? undefined : 'Nhập tên hiển thị của bạn.';
  if (key === 'username') return /^[A-Za-z0-9_.-]{3,32}$/.test(value.trim()) ? undefined : 'Dùng 3 đến 32 ký tự, gồm chữ không dấu, số, dấu chấm hoặc gạch.';
  if (key === 'email') return /^\S+@\S+\.\S+$/.test(value.trim()) ? undefined : 'Nhập email đầy đủ, ví dụ ban@example.com.';
  if (key === 'password') return value.length >= 12 ? undefined : `Mật khẩu cần ít nhất 12 ký tự${value ? `, hiện có ${value.length}` : ''}.`;
  return value && value === values.password ? undefined : value ? 'Mật khẩu xác nhận chưa khớp.' : 'Nhập lại mật khẩu.';
}
export default function RegisterPage({ onRegister, onNavigate }: { onRegister: (input: { username: string; email: string; displayName: string; password: string }) => Promise<void>; onNavigate: (path: '/login') => void }) {
  const [values, setValues] = useState<Values>({ username: '', email: '', displayName: '', password: '', confirmation: '' });
  const [errors, setErrors] = useState<Partial<Record<Key, string>>>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const field = (key: Key): InputHTMLAttributes<HTMLInputElement> => ({
    name: key, value: values[key], required: true, disabled: busy,
    onChange: event => { const next = { ...values, [key]: event.target.value }; setValues(next); setError(''); if (errors[key]) setErrors(current => ({ ...current, [key]: problem(key, next) })); },
    // Checked when leaving a field that has content; empty fields wait for submit.
    onBlur: () => { if (values[key]) setErrors(current => ({ ...current, [key]: problem(key, values) })); },
  });
  const described = (key: Key, id: string) => ({ 'aria-invalid': errors[key] ? true : undefined, 'aria-describedby': errors[key] ? `${id}-error` : undefined });
  async function submit(event: FormEvent) {
    event.preventDefault(); if (busy) return;
    const found = Object.fromEntries(order.map(({ key }) => [key, problem(key, values)])) as Partial<Record<Key, string>>;
    setErrors(found);
    const first = order.find(({ key }) => found[key]);
    if (first) { document.getElementById(first.id)?.focus(); return; }
    setError(''); setBusy(true);
    try { await onRegister({ username: values.username.trim(), email: values.email.trim(), displayName: values.displayName.trim(), password: values.password }); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Không thể tạo tài khoản. Hãy thử lại.'); }
    finally { setBusy(false); }
  }
  return <AuthLayout register title="Tạo tài khoản" description="Tài khoản được lưu trên máy chủ LAN Media của nhóm bạn."><form className="auth-form" onSubmit={submit} aria-busy={busy} noValidate>
    <div className="field"><label htmlFor="register-display-name">Tên hiển thị</label><input id="register-display-name" {...field('displayName')} {...described('displayName', 'register-display-name')} autoComplete="name" maxLength={80} placeholder="Nguyễn Minh Anh" /><FieldError id="register-display-name-error">{errors.displayName}</FieldError></div>
    <div className="field"><label htmlFor="register-username">Tên đăng nhập</label><input id="register-username" {...field('username')} {...described('username', 'register-username')} autoComplete="username" autoCapitalize="none" spellCheck={false} maxLength={32} placeholder="minhanh" /><FieldError id="register-username-error">{errors.username}</FieldError></div>
    <div className="field"><label htmlFor="register-email">Địa chỉ email</label><input id="register-email" {...field('email')} {...described('email', 'register-email')} autoComplete="email" type="email" placeholder="ban@example.com" /><FieldError id="register-email-error">{errors.email}</FieldError></div>
    <PasswordField id="register-password" {...field('password')} label="Mật khẩu" autoComplete="new-password" error={errors.password} hint="Ít nhất 12 ký tự. Bạn có thể dùng một cụm từ dễ nhớ." />
    <PasswordField id="register-confirmation" {...field('confirmation')} label="Xác nhận mật khẩu" autoComplete="new-password" error={errors.confirmation} />
    {error && <p className="auth-alert" role="alert"><Icon name="warning" />{error}</p>}
    <button className="primary-button auth-submit" disabled={busy} type="submit">{busy && <span className="loading-spinner" />}{busy ? 'Đang tạo tài khoản…' : 'Tạo tài khoản'}</button>
  </form><p className="auth-switch">Đã có tài khoản? <button type="button" onClick={() => onNavigate('/login')} disabled={busy}>Đăng nhập</button></p></AuthLayout>;
}
