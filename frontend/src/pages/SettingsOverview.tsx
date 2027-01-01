import type { AuthUser } from '../api/AuthApi';
import { Item, ItemActions, ItemContent, ItemDescription, ItemMedia, ItemTitle } from '@/components/ui/item';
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
  return <div className="grid gap-3">
    <Item variant="outline" render={<button type="button" />} className="flex-nowrap text-left hover:bg-muted" onClick={onProfile}><ItemMedia><Avatar id={user.id} name={user.displayName} /></ItemMedia><ItemContent className="min-w-0"><ItemTitle className="wrap-anywhere">{user.displayName}</ItemTitle><ItemDescription>Xem hồ sơ cá nhân</ItemDescription></ItemContent><ItemActions className="text-muted-foreground"><Icon name="chevron" /></ItemActions></Item>
    {links.map(link => <Item variant="outline" render={<button type="button" />} className="flex-nowrap text-left hover:bg-muted" key={link.id} onClick={() => onSelect(link.id)}><ItemMedia variant="icon" className="size-11"><Icon name={link.icon} size={22} /></ItemMedia><ItemContent className="min-w-0"><ItemTitle>{link.title}</ItemTitle><ItemDescription>{link.description}</ItemDescription></ItemContent><ItemActions className="text-muted-foreground"><Icon name="chevron" /></ItemActions></Item>)}
  </div>;
}
