import type { AuthUser } from '../api/AuthApi';
import Avatar from '../components/common/Avatar';
import Icon, { type IconName } from '../components/common/Icon';
export type SettingsSection = 'general' | 'network' | 'notifications' | 'security' | 'appearance';
const links: { id: SettingsSection; title: string; description: string; icon: IconName }[] = [
  { id: 'network', title: 'Mạng & thiết bị', description: 'Kiểm tra máy chủ, đổi tên thiết bị, thu hồi phiên đăng nhập', icon: 'wifi' },
  { id: 'notifications', title: 'Thông báo', description: 'Chọn khi nào ứng dụng báo tin nhắn và tệp mới', icon: 'bell' },
  { id: 'security', title: 'Tài khoản & bảo mật', description: 'Xem tài khoản và đăng xuất', icon: 'shield' },
  { id: 'appearance', title: 'Giao diện', description: 'Nền sáng hoặc tối, màu nhấn, cỡ chữ', icon: 'paint' },
];
export default function SettingsOverview({ user, onSelect, onProfile }: { user: AuthUser; onSelect: (section: SettingsSection) => void; onProfile: () => void }) {
  return <div className="settings-section settings-links">
    <button className="settings-link" onClick={onProfile}><Avatar id={user.id} name={user.displayName} /><span><strong>{user.displayName}</strong><small>Xem hồ sơ cá nhân</small></span><Icon name="chevron" /></button>
    {links.map(link => <button className="settings-link" key={link.id} onClick={() => onSelect(link.id)}><span className="settings-link-icon"><Icon name={link.icon} size={24} /></span><span><strong>{link.title}</strong><small>{link.description}</small></span><Icon name="chevron" /></button>)}
  </div>;
}
