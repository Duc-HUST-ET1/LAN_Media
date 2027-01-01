import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Field, FieldContent, FieldDescription, FieldLabel } from '@/components/ui/field';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { Progress } from '@/components/ui/progress';
import { Switch } from '@/components/ui/switch';
import type { AuthUser } from '../api/AuthApi';
import { ChatApi, type Conversation, type ConversationFile } from '../api/ChatApi';
import { FileApi } from '../api/FileApi';
import { realtimeClient } from '../api/RealtimeClient';
import type { CallController, CallState } from '../hooks/useCall';
import ChatPage from './ChatPage/ChatPage';
import ProfilePage from './ProfilePage';
import SettingsOverview, { type SettingsSection } from './SettingsOverview';
import NetworkManagement from '../components/NetworkManagement';
import Icon, { type IconName } from '../components/common/Icon';
import Avatar from '../components/common/Avatar';
import FileIcon from '../components/common/FileIcon';
import Logo from '../components/common/Logo';
import IconButton from '../components/common/IconButton';
import SearchField from '../components/common/SearchField';
import Segmented from '../components/common/Segmented';
import { EmptyState, ListSkeleton, LoadError, UnreadBadge } from '../components/common/States';
import { accents, readAppearance, saveAppearance } from '../utils/appearance';
import { fileKind } from '../utils/files';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { randomId } from '../utils/randomId';

export type TabId = 'message' | 'users' | 'files' | 'calls' | 'settings' | 'profile';
type CallEntry = { id: string; peerId: string; name: string; type: 'voice' | 'video'; incoming: boolean; missed: boolean; duration: number; time: number };
const navigation: { id: TabId; path: string; icon: IconName; label: string }[] = [
  { id: 'message', path: '/chat', icon: 'message', label: 'Tin nhắn' }, { id: 'users', path: '/contacts', icon: 'contacts', label: 'Danh bạ' },
  { id: 'calls', path: '/calls', icon: 'call', label: 'Cuộc gọi' }, { id: 'files', path: '/files', icon: 'folder', label: 'Tệp' },
];
const sections: { id: SettingsSection; icon: IconName; label: string }[] = [
  { id: 'general', icon: 'settings', label: 'Tổng quan' }, { id: 'network', icon: 'wifi', label: 'Mạng & thiết bị' },
  { id: 'notifications', icon: 'bell', label: 'Thông báo' }, { id: 'security', icon: 'shield', label: 'Tài khoản & bảo mật' },
  { id: 'appearance', icon: 'paint', label: 'Giao diện' },
];
const categories = [{ id: 'all', label: 'Tất cả', icon: 'folder' }, { id: 'docs', label: 'Tài liệu', icon: 'file-text' }, { id: 'media', label: 'Ảnh & video', icon: 'image' }, { id: 'design', label: 'Thiết kế', icon: 'file-design' }] as const;
function readStored<T>(key: string, fallback: T): T { try { return JSON.parse(localStorage.getItem(key) ?? 'null') ?? fallback; } catch { return fallback; } }
function bytes(value: number) { if (value < 1024) return `${value} B`; const n = Math.min(3, Math.floor(Math.log(value) / Math.log(1024))); return `${(value / 1024 ** n).toFixed(1)} ${['B', 'KB', 'MB', 'GB'][n]}`; }
function SettingSwitch({ label, description, value, onChange }: { label: string; description: string; value: boolean; onChange: () => void }) {
  const id = useId();
  return <Field orientation="horizontal" className="justify-between gap-6 border-b py-4"><FieldContent><FieldLabel htmlFor={id} className="text-[0.9375rem] font-semibold">{label}</FieldLabel><FieldDescription id={`${id}-hint`}>{description}</FieldDescription></FieldContent><Switch id={id} aria-label={label} aria-describedby={`${id}-hint`} checked={value} onCheckedChange={onChange} /></Field>;
}
export default function DemoWorkspace({ user, call, initialTab = 'message', onNavigate, onLogout, websocketStatus }: {
  user: AuthUser; call: CallController; initialTab?: TabId; onNavigate: (tab: TabId) => void; onLogout: () => void; websocketStatus: 'connected' | 'connecting' | 'disconnected';
}) {
  const activeTab = initialTab;
  const narrow = useMediaQuery('(max-width: 760px)');
  const [people, setPeople] = useState<AuthUser[]>([]);
  const [online, setOnline] = useState<Set<string>>(new Set());
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [files, setFiles] = useState<ConversationFile[]>([]);
  const [loading, setLoading] = useState(true);
  const [filesLoading, setFilesLoading] = useState(false);
  const [error, setError] = useState('');
  const [fileError, setFileError] = useState('');
  const [query, setQuery] = useState('');
  const [fileQuery, setFileQuery] = useState('');
  const [contactFilter, setContactFilter] = useState<'all' | 'online'>('all');
  const [fileFilter, setFileFilter] = useState('all');
  const [fileView, setFileView] = useState<'list' | 'grid'>('list');
  const [uploadConversation, setUploadConversation] = useState('');
  const [uploadPanelOpen, setUploadPanelOpen] = useState(false);
  const [upload, setUpload] = useState<{ name: string; percent?: number } | null>(null);
  const [downloading, setDownloading] = useState<string | null>(null);
  const [chatId, setChatId] = useState<string | null>(null);
  const [busyContact, setBusyContact] = useState<string | null>(null);
  const [settingsSection, setSettingsSection] = useState<SettingsSection>('general');
  const [dark, setDark] = useState(() => readAppearance().dark);
  const [compact, setCompact] = useState(() => readStored('lan-media.compact', false));
  const [accent, setAccent] = useState(() => readAppearance().accent);
  const [fontSize, setFontSize] = useState(() => readAppearance().fontSize);
  const [notifications, setNotifications] = useState(() => readStored('lan-media.notifications', { messages: true, files: true }));
  const historyKey = `lan-media.call-history.${user.id}`;
  const [history, setHistory] = useState<CallEntry[]>(() => { try { return JSON.parse(sessionStorage.getItem(historyKey) ?? '[]') as CallEntry[]; } catch { return []; } });
  const [callFilter, setCallFilter] = useState<'all' | 'missed'>('all');
  const lastCall = useRef<CallState | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  // Counts messages that arrive while their conversation is not on screen. Kept for this session only.
  const [unread, setUnread] = useState<Record<string, number>>({});
  const viewed = useRef<string | null>(null);
  const onView = useCallback((id: string | null) => {
    viewed.current = id;
    if (id && !document.hidden) setUnread(current => { if (!current[id]) return current; const next = { ...current }; delete next[id]; return next; });
  }, []);
  useEffect(() => { const change = () => { if (!document.hidden) onView(viewed.current); }; document.addEventListener('visibilitychange', change); return () => document.removeEventListener('visibilitychange', change); }, [onView]);
  const unreadTotal = Object.values(unread).reduce((sum, count) => sum + count, 0);
  const content = useRef<HTMLElement>(null);
  const shownTab = useRef(activeTab);
  useEffect(() => { if (shownTab.current === activeTab) return; shownTab.current = activeTab; content.current?.scrollTo(0, 0); content.current?.focus({ preventScroll: true }); }, [activeTab]);
  useEffect(() => { saveAppearance({ dark, accent, fontSize }); }, [dark, accent, fontSize]);
  useEffect(() => { localStorage.setItem('lan-media.compact', JSON.stringify(compact)); }, [compact]);
  useEffect(() => { localStorage.setItem('lan-media.notifications', JSON.stringify(notifications)); }, [notifications]);
  useEffect(() => { sessionStorage.setItem(historyKey, JSON.stringify(history)); }, [history, historyKey]);
  useEffect(() => {
    if (call.call) {
      lastCall.current = { ...call.call, incoming: lastCall.current?.callId === call.call.callId ? lastCall.current.incoming : call.call.incoming };
    } else if (lastCall.current) {
      const previous = lastCall.current;
      setHistory(current => [{ id: randomId(), peerId: previous.peerId, name: previous.peerName, type: previous.type, incoming: previous.incoming, missed: !previous.connectedAt, duration: previous.connectedAt ? Math.max(0, Math.floor((Date.now() - previous.connectedAt) / 1000)) : 0, time: Date.now() }, ...current].slice(0, 50));
      lastCall.current = null;
    }
  }, [call.call]);
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [users, onlineUsers, chats] = await Promise.all([ChatApi.contacts(), ChatApi.online(), ChatApi.conversations()]);
      setPeople(users.filter(person => person.id !== user.id)); setOnline(new Set(onlineUsers.map(p => p.id))); setConversations(chats); setError('');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Không thể tải dữ liệu.'); }
    finally { setLoading(false); }
  }, [user.id]);
  const loadFiles = useCallback(async () => {
    setFilesLoading(true);
    try {
      const results = await Promise.all(conversations.map(c => ChatApi.files(c.id)));
      setFiles([...new Map(results.flat().map(file => [file.id, file])).values()]); setFileError('');
    } catch (cause) { setFileError(cause instanceof Error ? cause.message : 'Không thể tải danh sách tệp.'); }
    finally { setFilesLoading(false); }
  }, [conversations]);
  useEffect(() => { void load(); }, [load, activeTab]);
  useEffect(() => { if (activeTab === 'files' && !loading) void loadFiles(); }, [activeTab, loading, loadFiles]);
  useEffect(() => realtimeClient.subscribe(event => {
    if ((event.type === 'presence.online' || event.type === 'presence.offline') && typeof event.payload?.userId === 'string') {
      const id = event.payload.userId; setOnline(current => { const next = new Set(current); if (event.type === 'presence.online') next.add(id); else next.delete(id); return next; });
    }
    if (event.type === 'chat.message') {
      const message = event.payload?.message as { type?: string; senderId?: string; senderName?: string; conversationId?: string } | undefined;
      const conversationId = message?.conversationId;
      if (message && conversationId && message.senderId !== user.id && (viewed.current !== conversationId || document.hidden)) setUnread(current => ({ ...current, [conversationId]: (current[conversationId] ?? 0) + 1 }));
      if (message?.type === 'FILE' && activeTab === 'files') void loadFiles();
      if (message && message.senderId !== user.id && activeTab !== 'message' && (message.type === 'FILE' ? notifications.files : notifications.messages)) toast.info(`${message.senderName ?? 'Thành viên'} ${message.type === 'FILE' ? 'đã chia sẻ một tệp' : 'đã gửi tin nhắn mới'}`);
    }
  }), [activeTab, loadFiles, notifications, user.id]);
  const filteredContacts = useMemo(() => people.filter(p => `${p.displayName} ${p.username}`.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()) && (contactFilter === 'all' || online.has(p.id))), [people, query, contactFilter, online]);
  const filteredFiles = useMemo(() => files.filter(file => (fileFilter === 'all' || fileKind(file.name).category === fileFilter) && `${file.name} ${file.senderName}`.toLocaleLowerCase().includes(fileQuery.toLocaleLowerCase())), [files, fileFilter, fileQuery]);
  async function openChat(person: AuthUser) {
    setBusyContact(person.id);
    try { const conversation = await ChatApi.direct(person.id); setChatId(conversation.id); onNavigate('message'); }
    catch (cause) { toast.error(cause instanceof Error ? cause.message : 'Không thể mở trò chuyện.'); }
    finally { setBusyContact(null); }
  }
  async function startCall(person: { id: string; displayName: string }, type: 'voice' | 'video') {
    setBusyContact(person.id);
    try { await ChatApi.direct(person.id); await call.start(person.id, person.displayName, type); }
    catch (cause) { toast.error(cause instanceof Error ? cause.message : 'Không thể bắt đầu cuộc gọi.'); }
    finally { setBusyContact(null); }
  }
  async function uploadFile(file?: File) {
    if (!file || !uploadConversation) return;
    setUpload({ name: file.name, percent: 0 });
    try { await FileApi.upload(uploadConversation, file, progress => setUpload({ name: file.name, percent: progress.percent })); await loadFiles(); toast.success('Đã chia sẻ tệp vào cuộc trò chuyện.'); }
    catch (cause) { toast.error(cause instanceof Error ? cause.message : 'Không thể tải tệp lên.'); }
    finally { setUpload(null); }
  }
  async function download(file: ConversationFile) {
    setDownloading(file.id);
    try { await FileApi.download(file.id, file.name, () => undefined); }
    catch (cause) { if (!(cause instanceof DOMException && cause.name === 'AbortError')) toast.error(cause instanceof Error ? cause.message : 'Không thể tải tệp xuống.'); }
    finally { setDownloading(null); }
  }
  const disabledCall = !!call.call || websocketStatus !== 'connected';
  const shownHistory = history.filter(item => callFilter === 'all' || item.missed);
  const statusText = { connected: 'Đã kết nối LAN', connecting: 'Đang kết nối…', disconnected: 'Mất kết nối' }[websocketStatus];
  const conversationLabel = (c: Conversation) => c.type === 'GROUP' ? c.name ?? 'Nhóm' : c.members.find(m => m.userId !== user.id)?.displayName ?? 'Trò chuyện';

  const personRow = (person: AuthUser) => <article className="contact-card" key={person.id}>
    <Avatar id={person.id} name={person.displayName} online={online.has(person.id)} />
    <div className="contact-copy"><h3 title={person.displayName}>{person.displayName}</h3><p title={`@${person.username}`}>@{person.username}</p></div>
    <div className="contact-actions">
      <IconButton variant="secondary" icon="message" label={`Nhắn tin cho ${person.displayName}`} hint="Nhắn tin" disabled={busyContact === person.id} onClick={() => void openChat(person)} />
      <IconButton variant="secondary" icon="call" label={`Gọi thoại cho ${person.displayName}`} hint="Gọi thoại" disabled={disabledCall || busyContact === person.id} onClick={() => void startCall(person, 'voice')} />
      <IconButton variant="secondary" icon="camera" label={`Gọi video cho ${person.displayName}`} hint="Gọi video" disabled={disabledCall || busyContact === person.id} onClick={() => void startCall(person, 'video')} />
    </div>
  </article>;
  const peopleGroups = [
    { title: 'Đang trực tuyến', people: filteredContacts.filter(p => online.has(p.id)) },
    { title: 'Ngoại tuyến', people: filteredContacts.filter(p => !online.has(p.id)) },
  ].filter(group => group.people.length);
  const peopleList = <>
    <div className="people-tools">
      <SearchField label="Tìm thành viên" value={query} onChange={setQuery} placeholder="Tìm tên hoặc tài khoản" />
      <Segmented label="Lọc thành viên" value={contactFilter} onChange={setContactFilter} options={[{ value: 'all', label: 'Tất cả' }, { value: 'online', label: 'Trực tuyến' }]} />
    </div>
    {loading && !people.length ? <ListSkeleton rows={6} label="Đang tải danh bạ" /> : error ? null : peopleGroups.length
      ? peopleGroups.map(group => <section className="people-group" key={group.title}><h2>{group.title} <span>{group.people.length}</span></h2><div className="people-rows">{group.people.map(personRow)}</div></section>)
      : <EmptyState icon="users" title={query || contactFilter === 'online' ? 'Không tìm thấy thành viên' : 'Chưa có thành viên nào khác'}>{query ? 'Thử tìm bằng tên hoặc tài khoản khác.' : contactFilter === 'online' ? 'Chọn Tất cả để xem cả các thành viên ngoại tuyến.' : 'Người đăng ký trên máy chủ này sẽ xuất hiện ở đây.'}</EmptyState>}
  </>;
  const refreshButton = <Button variant="outline" onClick={() => void load()} disabled={loading}><Icon name="refresh" />{loading ? 'Đang tải…' : 'Làm mới'}</Button>;

  return <div className={`demo-app-shell${activeTab === 'message' ? ' app-shell--chat' : ''}${compact ? ' is-compact' : ''}`} data-theme={dark ? 'dark' : 'light'}>
    <a className="skip-link" href="#workspace-content">Đến nội dung chính</a>

    <aside className="rail">
      <a className="rail-logo" href="/chat" aria-label="LAN Media, về trang Tin nhắn" onClick={event => { event.preventDefault(); setChatId(null); onNavigate('message'); }}><Logo size={40} /><span>LAN Media</span></a>
      <nav className="rail-nav" aria-label="Điều hướng chính">{navigation.map(item => <a href={item.path} key={item.id} className={`rail-button${activeTab === item.id ? ' active' : ''}`} aria-current={activeTab === item.id ? 'page' : undefined} onClick={event => { event.preventDefault(); setChatId(null); onNavigate(item.id); }}><Icon name={item.icon} size={24} weight={activeTab === item.id ? 'fill' : 'regular'} /><span>{item.label}</span>{item.id === 'message' && unreadTotal > 0 && <UnreadBadge count={unreadTotal} />}</a>)}</nav>
      <div className="rail-foot">
        <span className={`link-status is-${websocketStatus}`} role="status"><i aria-hidden="true" /><span>{statusText}</span></span>
        <button className={`rail-button${activeTab === 'settings' ? ' active' : ''}`} aria-label="Cài đặt" aria-current={activeTab === 'settings' ? 'page' : undefined} onClick={() => onNavigate('settings')}><Icon name="settings" size={24} weight={activeTab === 'settings' ? 'fill' : 'regular'} /><span>Cài đặt</span></button>
        <DropdownMenu>
          <DropdownMenuTrigger className={`rail-profile${activeTab === 'profile' ? ' active' : ''}`} aria-label={`Tài khoản ${user.displayName}`}><Avatar id={user.id} name={user.displayName} /></DropdownMenuTrigger>
          <DropdownMenuContent side={narrow ? 'bottom' : 'right'} align="end" sideOffset={10}>
            <DropdownMenuGroup>
              <DropdownMenuLabel className="grid max-w-64 text-foreground"><span className="truncate text-[0.9375rem] font-semibold">{user.displayName}</span><span className="truncate font-normal text-muted-foreground">@{user.username}</span></DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => onNavigate('profile')}><Icon name="user" />Hồ sơ cá nhân</DropdownMenuItem>
              <DropdownMenuItem onClick={() => { setSettingsSection('appearance'); onNavigate('settings'); }}><Icon name="paint" />Tùy chỉnh giao diện</DropdownMenuItem>
              <DropdownMenuItem onClick={() => setDark(value => !value)}><Icon name={dark ? 'sun' : 'moon'} />{dark ? 'Chuyển sang nền sáng' : 'Chuyển sang nền tối'}</DropdownMenuItem>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onClick={onLogout}><Icon name="logout" />Đăng xuất</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </aside>

    <main id="workspace-content" ref={content} tabIndex={-1} className={activeTab === 'message' ? 'live-chat-area' : `workspace-content workspace-content--${activeTab}`}>
      {activeTab === 'message' ? <ChatPage userId={user.id} call={call} initialConversationId={chatId} websocketStatus={websocketStatus} unread={unread} onView={onView} /> : <>
        {error && <LoadError title="Không thể tải dữ liệu" message={error} onRetry={() => void load()} />}
        {activeTab === 'profile' && <ProfilePage user={user} onLogout={onLogout} />}

        {activeTab === 'users' && <>
          <header className="page-heading"><h1>Danh bạ</h1>{refreshButton}</header>
          {peopleList}
        </>}

        {activeTab === 'calls' && <>
          <header className="page-heading"><h1>Cuộc gọi</h1><div className="page-heading-actions">{refreshButton}<Button onClick={() => document.querySelector<HTMLInputElement>('[aria-label="Tìm thành viên"]')?.focus()}><Icon name="plus" weight="bold" />Cuộc gọi mới</Button></div></header>
          <div className="calls-columns">
            <section className="calls-people" aria-label="Gọi cho thành viên">{peopleList}</section>
            <section className="call-history" aria-labelledby="call-history-title">
              <div className="call-history-heading"><div><h2 id="call-history-title">Gần đây</h2><p>Các cuộc gọi trong phiên này, trên thiết bị này</p></div>
                <Segmented label="Lọc cuộc gọi" value={callFilter} onChange={setCallFilter} options={[{ value: 'all', label: 'Mọi cuộc gọi' }, { value: 'missed', label: 'Chưa kết nối' }]} /></div>
              {shownHistory.length ? shownHistory.map(item => <div className={`history-row${item.missed ? ' missed' : ''}`} key={item.id}>
                <Avatar id={item.peerId} name={item.name} />
                <div className="contact-copy"><h3>{item.name}</h3><p><Icon name={item.missed ? 'phone-missed' : item.incoming ? 'phone-in' : 'phone-out'} size={16} />{item.missed ? 'Chưa kết nối' : item.incoming ? 'Gọi đến' : 'Gọi đi'}{item.duration > 0 && <span className="numeric">{Math.floor(item.duration / 60)}:{String(item.duration % 60).padStart(2, '0')}</span>}</p></div>
                <time dateTime={new Date(item.time).toISOString()}>{new Intl.DateTimeFormat('vi-VN', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' }).format(item.time)}</time>
                <IconButton className="text-primary-text" icon={item.type === 'video' ? 'camera' : 'call'} label={`Gọi lại ${item.name}`} hint="Gọi lại" disabled={disabledCall} onClick={() => void startCall({ id: item.peerId, displayName: item.name }, item.type)} />
              </div>) : <EmptyState icon="call" title="Chưa có cuộc gọi">{callFilter === 'missed' ? 'Các cuộc gọi chưa kết nối sẽ xuất hiện ở đây.' : 'Chọn một người trong danh sách để gọi.'}</EmptyState>}
            </section>
          </div>
        </>}

        {activeTab === 'files' && <>
          <header className="page-heading"><h1>Tệp</h1><div className="page-heading-actions">{refreshButton}<Button className="hidden max-[760px]:inline-flex" aria-expanded={uploadPanelOpen} onClick={() => setUploadPanelOpen(p => !p)}><Icon name="upload" />Chia sẻ tệp</Button></div></header>
          <div className={`files-workspace${uploadPanelOpen ? ' show-upload' : ''}`}>
            <aside className="files-sidebar">
              <nav aria-label="Loại tệp" className="files-nav">{categories.map(cat => <button key={cat.id} className={`side-item${fileFilter === cat.id ? ' active' : ''}`} onClick={() => setFileFilter(cat.id)} aria-pressed={fileFilter === cat.id}><Icon name={cat.icon} size={22} weight={fileFilter === cat.id ? 'fill' : 'regular'} /><span>{cat.label}</span><small>{files.filter(f => cat.id === 'all' || fileKind(f.name).category === cat.id).length}</small></button>)}</nav>
              <div className="file-upload-panel">
                <Field><FieldLabel htmlFor="upload-conversation">Chia sẻ vào cuộc trò chuyện</FieldLabel><NativeSelect id="upload-conversation" value={uploadConversation} onChange={e => setUploadConversation(e.target.value)}><NativeSelectOption value="">Chọn cuộc trò chuyện</NativeSelectOption>{conversations.map(c => <NativeSelectOption key={c.id} value={c.id}>{conversationLabel(c)}</NativeSelectOption>)}</NativeSelect></Field>
                <Button disabled={!uploadConversation || !!upload} onClick={() => fileInput.current?.click()}><Icon name="upload" />{upload ? 'Đang chia sẻ…' : 'Tải tệp lên'}</Button>
                <input ref={fileInput} type="file" hidden onChange={e => { void uploadFile(e.currentTarget.files?.[0]); e.currentTarget.value = ''; }} />
                {upload ? <div className="upload-progress" role="status"><strong title={upload.name}>{upload.name}</strong><Progress value={upload.percent ?? null} aria-label={`Đang tải lên ${upload.name}`} /><span className="numeric">{upload.percent === undefined ? 'Đang tải…' : `${upload.percent}%`}</span></div> : <p>Mọi người trong cuộc trò chuyện đã chọn sẽ nhận được tệp.</p>}
              </div>
            </aside>
            <section className="file-results">
              <div className="file-tools">
                <SearchField label="Tìm tệp" value={fileQuery} onChange={setFileQuery} placeholder="Tìm tên tệp hoặc người gửi" />
                <Segmented label="Kiểu hiển thị" value={fileView} onChange={setFileView} options={[{ value: 'list', label: 'Dạng danh sách', icon: 'list' }, { value: 'grid', label: 'Dạng lưới', icon: 'grid' }]} />
              </div>
              <p className="file-summary numeric">{filteredFiles.length} tệp, tổng {bytes(filteredFiles.reduce((sum, f) => sum + f.size, 0))}</p>
              {fileError && <LoadError title="Không thể tải tệp" message={fileError} onRetry={() => void loadFiles()} />}
              {filesLoading && !files.length ? <ListSkeleton rows={5} label="Đang tải tệp" /> : fileError ? null : !filteredFiles.length ? <EmptyState icon="folder" title={fileQuery ? 'Không tìm thấy tệp' : 'Chưa có tệp nào'}>{fileQuery ? 'Thử một tên tệp hoặc người gửi khác.' : 'Tệp gửi trong các cuộc trò chuyện sẽ xuất hiện ở đây.'}</EmptyState>
                : <div className={fileView === 'grid' ? 'files-grid-view' : 'files-list-view'}>
                  {fileView === 'list' && <div className="files-list-header" aria-hidden="true"><span>Tên tệp</span><span>Người gửi</span><span>Ngày gửi</span><span /></div>}
                  {filteredFiles.map(file => <article key={file.id} className={fileView === 'grid' ? 'file-card' : 'files-list-row'}>
                    <div className="files-list-name"><FileIcon name={file.name} size={fileView === 'grid' ? 40 : 28} /><div><strong title={file.name}>{file.name}</strong><small className="numeric">{bytes(file.size)}</small></div></div>
                    <span className="files-meta-cell" title={file.senderName}>{file.senderName}</span><time className="files-meta-cell" dateTime={file.createdAt}>{new Date(file.createdAt).toLocaleDateString('vi-VN')}</time>
                    <IconButton className="file-download" icon="download" label={`Tải xuống ${file.name}`} hint="Tải xuống" loading={downloading === file.id} disabled={downloading === file.id} onClick={() => void download(file)} />
                  </article>)}
                </div>}
            </section>
          </div>
        </>}

        {activeTab === 'settings' && <>
          <header className="page-heading"><h1>Cài đặt</h1></header>
          <div className="settings-layout">
            <nav aria-label="Danh mục cài đặt" className="settings-nav">{sections.map(section => <button key={section.id} className={`side-item${settingsSection === section.id ? ' active' : ''}`} aria-current={settingsSection === section.id ? 'page' : undefined} onClick={() => setSettingsSection(section.id)}><Icon name={section.icon} size={22} weight={settingsSection === section.id ? 'fill' : 'regular'} /><span>{section.label}</span></button>)}</nav>
            <section className="settings-main">
              {settingsSection === 'general' && <SettingsOverview user={user} onSelect={setSettingsSection} onProfile={() => onNavigate('profile')} />}
              {settingsSection === 'network' && <NetworkManagement websocketStatus={websocketStatus} />}
              {settingsSection === 'notifications' && <div className="settings-section"><h2>Thông báo</h2><p className="section-description">Hiện trong ứng dụng khi bạn đang ở trang khác. Thay đổi được lưu ngay trên trình duyệt này.</p>
                <SettingSwitch label="Tin nhắn mới" description="Hiện tên người gửi khi có tin nhắn mới." value={notifications.messages} onChange={() => setNotifications(p => ({ ...p, messages: !p.messages }))} />
                <SettingSwitch label="Tệp được chia sẻ" description="Báo khi có thành viên gửi tệp." value={notifications.files} onChange={() => setNotifications(p => ({ ...p, files: !p.files }))} /></div>}
              {settingsSection === 'security' && <div className="settings-section"><h2>Tài khoản & bảo mật</h2><p className="section-description">Phiên đăng nhập do máy chủ LAN Media quản lý.</p>
                <div className="account-line"><Avatar id={user.id} name={user.displayName} /><div className="contact-copy"><h3>{user.displayName}</h3><p>{user.email}</p></div></div>
                <div className="settings-actions"><Button variant="outline" onClick={() => setSettingsSection('network')}><Icon name="devices" />Quản lý thiết bị & phiên đăng nhập</Button><Button variant="destructive" onClick={onLogout}><Icon name="logout" />Đăng xuất tài khoản</Button></div></div>}
              {settingsSection === 'appearance' && <div className="settings-section"><h2>Giao diện</h2><p className="section-description">Các lựa chọn được lưu ngay trên trình duyệt này.</p>
                <h3>Nền</h3>
                <div className="theme-previews"><button className="theme-preview" aria-label="Sáng" aria-pressed={!dark} onClick={() => setDark(false)}><span className="theme-mini light" aria-hidden="true"><i /><i /><i /></span><strong>Sáng</strong></button><button className="theme-preview" aria-label="Tối" aria-pressed={dark} onClick={() => setDark(true)}><span className="theme-mini dark" aria-hidden="true"><i /><i /><i /></span><strong>Tối</strong></button></div>
                <h3>Màu nhấn</h3>
                <div className="accent-colors">{accents.map(color => <button key={color.value} className="accent-swatch" title={color.name} aria-label={color.name} aria-pressed={accent === color.value} style={{ background: color.value }} onClick={() => setAccent(color.value)}>{accent === color.value && <Icon name="check" weight="bold" />}</button>)}</div>
                <h3>Kích thước chữ</h3>
                <Segmented label="Kích thước chữ" value={fontSize} onChange={setFontSize} options={[{ value: 'standard', label: 'Tiêu chuẩn' }, { value: 'large', label: 'Lớn' }]} />
                <SettingSwitch label="Chế độ nhỏ gọn" description="Thu hẹp khoảng cách để danh sách hiện được nhiều hơn." value={compact} onChange={() => setCompact(p => !p)} /></div>}
            </section>
          </div>
        </>}
      </>}
    </main>
  </div>;
}
