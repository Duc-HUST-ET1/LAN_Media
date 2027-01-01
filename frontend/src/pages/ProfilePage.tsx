import type { AuthUser } from '../api/AuthApi';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import Avatar from '../components/common/Avatar';
import Icon from '../components/common/Icon';
export default function ProfilePage({ user, onLogout }: { user: AuthUser; onLogout: () => void }) {
  const fields = [
    { label: 'Tên hiển thị', value: user.displayName }, { label: 'Tên đăng nhập', value: user.username }, { label: 'Địa chỉ email', value: user.email },
    { label: 'Ngày tham gia', value: new Date(user.createdAt).toLocaleDateString('vi-VN', { dateStyle: 'long' }) },
  ];
  return <section className="profile-page">
    <header className="page-heading"><h1>Hồ sơ cá nhân</h1></header>
    <Card className="w-full [--card-spacing:--spacing(6)]"><CardContent className="grid gap-6"><div className="profile-identity"><Avatar id={user.id} name={user.displayName} size="xl" /><div><h2>{user.displayName}</h2><p>@{user.username}</p><Badge variant="secondary" className="mt-2">{user.role === 'ADMIN' ? 'Quản trị viên' : 'Thành viên'}</Badge></div></div>
    <dl className="data-list">{fields.map(field => <div key={field.label}><dt>{field.label}</dt><dd>{field.value}</dd></div>)}</dl></CardContent></Card>
    <p className="section-description">Thông tin này lấy từ tài khoản của bạn trên máy chủ LAN Media.</p>
    <Button variant="destructive" onClick={onLogout}><Icon name="logout" />Đăng xuất tài khoản</Button>
  </section>;
}
