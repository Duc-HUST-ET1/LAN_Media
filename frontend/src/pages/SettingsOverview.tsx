import Icon, { type IconName } from '../components/common/Icon';
export type SettingsSection = 'general' | 'network' | 'notifications' | 'security' | 'appearance';
const cards: { id: SettingsSection; title: string; description: string; icon: IconName }[] = [
  { id: 'network', title: 'Mạng & thiết bị', description: 'Kiểm tra kết nối và quản lý thiết bị đăng nhập.', icon: 'wifi' },
  { id: 'notifications', title: 'Thông báo', description: 'Theo dõi tin nhắn và tệp mới theo cách của bạn.', icon: 'bell' },
  { id: 'security', title: 'Tài khoản & bảo mật', description: 'Xem thông tin và quản lý phiên đăng nhập.', icon: 'shield' },
  { id: 'appearance', title: 'Giao diện', description: 'Chọn màu sắc, chế độ sáng tối và cách hiển thị.', icon: 'grid' },
];
export default function SettingsOverview({ onSelect }: { onSelect: (section: SettingsSection) => void }) {
  return <div className="settings-section"><span className="section-icon"><Icon name="settings" size={24} /></span><h2>Cài đặt chung</h2><p className="section-description">Những điều chỉnh nhỏ, một không gian phù hợp với bạn.</p><div className="settings-general-grid">{cards.map(card => <button className="settings-general-card" key={card.id} onClick={() => onSelect(card.id)}><span className="metric-icon"><Icon name={card.icon} /></span><span><strong>{card.title}</strong><small>{card.description}</small></span></button>)}</div></div>;
}
