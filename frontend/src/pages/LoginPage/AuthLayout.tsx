import { useId, useState, type InputHTMLAttributes, type ReactNode } from 'react';
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field';
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from '@/components/ui/input-group';
import Icon from '../../components/common/Icon';
import Logo from '../../components/common/Logo';

/** The eight wires of a LAN cable in T568B order, each ending at a person. */
const wires = [
  { color: '#f97316', striped: true, x: 40, y: 132, name: 'MA' }, { color: '#ea580c', striped: false, x: 112, y: 58, name: 'TĐ' },
  { color: '#17a05d', striped: true, x: 188, y: 118, name: 'PL' }, { color: '#2563eb', striped: false, x: 262, y: 40, name: 'HN' },
  { color: '#5b8def', striped: true, x: 338, y: 104, name: 'QV' }, { color: '#128a4e', striped: false, x: 412, y: 46, name: 'BT' },
  { color: '#a0683f', striped: true, x: 488, y: 122, name: 'KC' }, { color: '#84522e', striped: false, x: 560, y: 66, name: 'YN' },
];
function CableArt() {
  return <svg className="cable-art" viewBox="0 0 600 420" fill="none" aria-hidden="true">
    {wires.map((wire, i) => {
      const start = 265 + i * 10;
      const path = `M${start} 350 C ${start} 250, ${wire.x} 280, ${wire.x} ${wire.y + 24}`;
      return <g key={wire.name}>
        <path className="cable-wire" pathLength={1} d={path} stroke={wire.color} strokeWidth="7" />
        {wire.striped && <path className="cable-stripe" d={path} stroke="#fff" strokeWidth="7" strokeDasharray="12 12" />}
        <g className="cable-person"><rect x={wire.x - 25} y={wire.y - 25} width="50" height="50" rx="15" fill={wire.striped ? '#fff' : wire.color} /><text x={wire.x} y={wire.y + 6} textAnchor="middle" fill={wire.striped ? '#0f172a' : '#fff'}>{wire.name}</text></g>
      </g>;
    })}
    <path d="M252 346h96v26a10 10 0 0 1-10 10h-76a10 10 0 0 1-10-10z" fill="#fff" />
    <path d="M268 382h64v38h-64z" fill="#475a82" />
  </svg>;
}
export function AuthLayout({ title, description, children, register = false }: { title: string; description: string; children: ReactNode; register?: boolean }) {
  const titleId = useId();
  return <div className={`auth-app${register ? ' auth-app--register' : ''}`}>
    <aside className="auth-aside">
      <p className="auth-brand"><Logo size={44} />LAN Media</p>
      <CableArt />
      <div className="auth-pitch"><h2>Cùng mạng là<br />nói chuyện được.</h2><p>Nhắn tin, gọi thoại, gọi video và gửi tệp cho mọi người trong mạng nội bộ.</p></div>
    </aside>
    <main className="auth-main" aria-labelledby={titleId}><div className="auth-card"><h1 id={titleId}>{title}</h1><p className="auth-description">{description}</p>{children}</div></main>
  </div>;
}
export function ProblemText({ id, children }: { id: string; children?: string }) { return children ? <FieldError id={id} className="flex items-start gap-1.5 font-medium"><Icon name="warning" size={18} />{children}</FieldError> : null; }
export function PasswordField({ label, hint, error, ...props }: InputHTMLAttributes<HTMLInputElement> & { id: string; label: string; hint?: string; error?: string }) {
  const [visible, setVisible] = useState(false);
  const describedBy = [hint ? `${props.id}-hint` : '', error ? `${props.id}-error` : '', props['aria-describedby'] ?? ''].filter(Boolean).join(' ') || undefined;
  return <Field data-invalid={error ? true : undefined}><FieldLabel htmlFor={props.id}>{label}</FieldLabel>
    <InputGroup><InputGroupInput {...props} type={visible ? 'text' : 'password'} aria-describedby={describedBy} aria-invalid={error ? true : undefined} />
      <InputGroupAddon align="inline-end"><InputGroupButton size="icon-sm" onClick={() => setVisible(p => !p)} aria-label={`${visible ? 'Ẩn' : 'Hiện'} ${label.toLowerCase()}`} aria-pressed={visible}><Icon name={visible ? 'eye-off' : 'eye'} size={22} /></InputGroupButton></InputGroupAddon></InputGroup>
    {hint && <FieldDescription id={`${props.id}-hint`}>{hint}</FieldDescription>}<ProblemText id={`${props.id}-error`}>{error}</ProblemText></Field>;
}
