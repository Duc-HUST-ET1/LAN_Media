import type { AuthUser } from '../api/AuthApi';
import Icon from '../components/common/Icon';
export default function ProfilePage({ user, onLogout }: { user: AuthUser; onLogout: () => void }) {
  const initials = user.displayName.trim().split(/\s+/).slice(-2).map(part => part[0]).join('').toUpperCase();
  return <section className="profile-page"><header className="profile-page-header"><p className="eyebrow">TÀI KHOẢN CỦA BẠN</p><h1>Hồ sơ cá nhân</h1><span>Một chút về bạn trong không gian làm việc.</span></header>
    <div className="profile-page-content"><div className="profile-cover" /><div className="profile-identity"><span className="profile-avatar">{initials}</span><div><h2>{user.displayName}</h2><p>@{user.username}</p></div></div>
    <dl className="profile-fields">{[{ label: 'Tên hiển thị', value: user.displayName }, { label: 'Tên đăng nhập', value: user.username }, { label: 'Địa chỉ email', value: user.email }, { label: 'Vai trò', value: user.role === 'ADMIN' ? 'Quản trị viên' : 'Thành viên' }, { label: 'Ngày tham gia', value: new Date(user.createdAt).toLocaleDateString('vi-VN', { dateStyle: 'long' }) }].map(field => <div className="profile-field" key={field.label}><dt>{field.label}</dt><dd>{field.value}</dd></div>)}</dl>
    <p className="profile-note"><Icon name="shield" size={18} />Thông tin hồ sơ được quản lý bởi tài khoản trên máy chủ LAN Media.</p></div><button className="danger-button" onClick={onLogout}>Đăng xuất tài khoản</button>
  </section>;
}
