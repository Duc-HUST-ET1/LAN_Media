import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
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
import '../styles/experience.css';

export type TabId = 'message' | 'users' | 'files' | 'calls' | 'settings' | 'profile';
type CallEntry = { id: string; peerId: string; name: string; type: 'voice' | 'video'; incoming: boolean; missed: boolean; duration: number; time: number };
const navigation: { id: TabId; icon: IconName; label: string }[] = [
  { id: 'message', icon: 'message', label: 'Tin nhắn' }, { id: 'users', icon: 'users', label: 'Danh bạ' },
  { id: 'calls', icon: 'call', label: 'Cuộc gọi' }, { id: 'files', icon: 'folder', label: 'Tệp' },
];
const sections: { id: SettingsSection; icon: IconName; label: string }[] = [
  { id: 'general', icon: 'settings', label: 'Tổng quan' }, { id: 'network', icon: 'wifi', label: 'Mạng & thiết bị' },
  { id: 'notifications', icon: 'bell', label: 'Thông báo' }, { id: 'security', icon: 'shield', label: 'Tài khoản & bảo mật' },
  { id: 'appearance', icon: 'grid', label: 'Giao diện' },
];
const palette = ['violet', 'blue', 'teal', 'rose', 'amber'];
const categories = [{ id: 'all', label: 'Tất cả tệp', icon: 'folder' }, { id: 'docs', label: 'Tài liệu', icon: 'file' }, { id: 'media', label: 'Ảnh & video', icon: 'image' }, { id: 'design', label: 'Thiết kế', icon: 'grid' }] as const;
function readStored<T>(key: string, fallback: T): T { try { return JSON.parse(localStorage.getItem(key) ?? 'null') ?? fallback; } catch { return fallback; } }
function initials(name: string) { return name.trim().split(/\s+/).slice(-2).map(p => p[0]).join('').toUpperCase() || 'LM'; }
function bytes(value: number) { if (value < 1024) return `${value} B`; const n = Math.min(3, Math.floor(Math.log(value) / Math.log(1024))); return `${(value / 1024 ** n).toFixed(1)} ${['B', 'KB', 'MB', 'GB'][n]}`; }
function category(name: string) { return /\.(fig|sketch|xd|psd|ai|svg)$/i.test(name) ? 'design' : /\.(png|jpe?g|gif|webp|mp4|mov|webm|mp3|wav)$/i.test(name) ? 'media' : 'docs'; }
function Empty({ icon, title, children }: { icon: IconName; title: string; children: ReactNode }) { return <div className="workspace-empty"><span className="empty-illustration"><Icon name={icon} size={32} /></span><h3>{title}</h3><p>{children}</p></div>; }
function Toggle({ label, description, value, onChange }: { label: string; description: string; value: boolean; onChange: () => void }) {
  return <div className="toggle-row"><div><strong>{label}</strong><span>{description}</span></div><button type="button" className={`toggle-switch ${value ? 'on' : ''}`} role="switch" aria-label={label} aria-checked={value} onClick={onChange}><span /></button></div>;
}
export default function DemoWorkspace({ user, call, initialTab = 'message', onNavigate, onLogout, websocketStatus }: {
  user: AuthUser; call: CallController; initialTab?: TabId; onNavigate: (tab: TabId) => void; onLogout: () => void; websocketStatus: 'connected' | 'connecting' | 'disconnected';
}) {
  const activeTab = initialTab;
  const [people, setPeople] = useState<AuthUser[]>([]);
  const [online, setOnline] = useState<Set<string>>(new Set());
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [files, setFiles] = useState<ConversationFile[]>([]);
  const [loading, setLoading] = useState(true);
  const [filesLoading, setFilesLoading] = useState(false);
  const [error, setError] = useState('');
  const [fileError, setFileError] = useState('');
  const [notice, setNotice] = useState('');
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
  const [dark, setDark] = useState(() => localStorage.getItem('lan-media.theme') === 'dark');
  const [compact, setCompact] = useState(() => readStored('lan-media.compact', false));
  const [accent, setAccent] = useState(() => readStored('lan-media.accent', '#187d75'));
  const [fontSize, setFontSize] = useState(() => readStored('lan-media.font-size', 'standard'));
  const [notifications, setNotifications] = useState(() => readStored('lan-media.notifications', { messages: true, files: true }));
  const historyKey = `lan-media.call-history.${user.id}`;
  const [history, setHistory] = useState<CallEntry[]>(() => { try { return JSON.parse(sessionStorage.getItem(historyKey) ?? '[]') as CallEntry[]; } catch { return []; } });
  const [callFilter, setCallFilter] = useState<'all' | 'missed'>('all');
  const lastCall = useRef<CallState | null>(null);
  const noticeTimer = useRef<number | undefined>(undefined);
  const fileInput = useRef<HTMLInputElement>(null);
  const showNotice = useCallback((text: string) => { window.clearTimeout(noticeTimer.current); setNotice(text); noticeTimer.current = window.setTimeout(() => setNotice(''), 6500); }, []);
  useEffect(() => () => window.clearTimeout(noticeTimer.current), []);
  useEffect(() => { localStorage.setItem('lan-media.theme', dark ? 'dark' : 'light'); }, [dark]);
  useEffect(() => { localStorage.setItem('lan-media.compact', JSON.stringify(compact)); }, [compact]);
  useEffect(() => { localStorage.setItem('lan-media.accent', JSON.stringify(accent)); }, [accent]);
  useEffect(() => { localStorage.setItem('lan-media.font-size', JSON.stringify(fontSize)); }, [fontSize]);
  useEffect(() => { localStorage.setItem('lan-media.notifications', JSON.stringify(notifications)); }, [notifications]);
  useEffect(() => { sessionStorage.setItem(historyKey, JSON.stringify(history)); }, [history, historyKey]);
  useEffect(() => {
    if (call.call) {
      lastCall.current = { ...call.call, incoming: lastCall.current?.callId === call.call.callId ? lastCall.current.incoming : call.call.incoming };
    } else if (lastCall.current) {
      const previous = lastCall.current;
      setHistory(current => [{ id: crypto.randomUUID(), peerId: previous.peerId, name: previous.peerName, type: previous.type, incoming: previous.incoming, missed: !previous.connectedAt, duration: previous.connectedAt ? Math.max(0, Math.floor((Date.now() - previous.connectedAt) / 1000)) : 0, time: Date.now() }, ...current].slice(0, 50));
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
      const message = event.payload?.message as { type?: string; senderId?: string; senderName?: string } | undefined;
      if (message?.type === 'FILE' && activeTab === 'files') void loadFiles();
      if (message && message.senderId !== user.id && activeTab !== 'message' && (message.type === 'FILE' ? notifications.files : notifications.messages)) showNotice(`${message.senderName ?? 'Thành viên'} ${message.type === 'FILE' ? 'đã chia sẻ một tệp' : 'đã gửi tin nhắn mới'}`);
    }
  }), [activeTab, loadFiles, notifications, showNotice, user.id]);
  const filteredContacts = useMemo(() => people.filter(p => `${p.displayName} ${p.username}`.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()) && (contactFilter === 'all' || online.has(p.id))), [people, query, contactFilter, online]);
  const filteredFiles = useMemo(() => files.filter(file => (fileFilter === 'all' || category(file.name) === fileFilter) && `${file.name} ${file.senderName}`.toLocaleLowerCase().includes(fileQuery.toLocaleLowerCase())), [files, fileFilter, fileQuery]);
  async function openChat(person: AuthUser) {
    setBusyContact(person.id);
    try { const conversation = await ChatApi.direct(person.id); setChatId(conversation.id); onNavigate('message'); }
    catch (cause) { showNotice(cause instanceof Error ? cause.message : 'Không thể mở trò chuyện.'); }
    finally { setBusyContact(null); }
  }
  async function startCall(person: { id: string; displayName: string }, type: 'voice' | 'video') {
    setBusyContact(person.id);
    try { await ChatApi.direct(person.id); await call.start(person.id, person.displayName, type); }
    catch (cause) { showNotice(cause instanceof Error ? cause.message : 'Không thể bắt đầu cuộc gọi.'); }
    finally { setBusyContact(null); }
  }
  async function uploadFile(file?: File) {
    if (!file || !uploadConversation) return;
    setUpload({ name: file.name, percent: 0 });
    try { await FileApi.upload(uploadConversation, file, progress => setUpload({ name: file.name, percent: progress.percent })); await loadFiles(); showNotice('Đã chia sẻ tệp vào cuộc trò chuyện.'); }
    catch (cause) { showNotice(cause instanceof Error ? cause.message : 'Không thể tải tệp lên.'); }
    finally { setUpload(null); }
  }
  async function download(file: ConversationFile) {
    setDownloading(file.id);
    try { await FileApi.download(file.id, file.name, () => undefined); }
    catch (cause) { if (!(cause instanceof DOMException && cause.name === 'AbortError')) showNotice(cause instanceof Error ? cause.message : 'Không thể tải tệp xuống.'); }
    finally { setDownloading(null); }
  }
  const disabledCall = !!call.call || websocketStatus !== 'connected';
  const personAvatar = (person: AuthUser, i: number) => <span className={`avatar avatar-${palette[i % palette.length]}`}>{initials(person.displayName)}<span className={`presence-dot${online.has(person.id) ? '' : ' offline'}`} /></span>;
  const callActions = (person: AuthUser) => <div className="contact-actions"><button className="icon-button" title={`Nhắn tin cho ${person.displayName}`} disabled={busyContact === person.id} onClick={() => void openChat(person)}><Icon name="message" size={18} /></button><button className="icon-button" title={`Gọi thoại cho ${person.displayName}`} disabled={disabledCall || busyContact === person.id} onClick={() => void startCall(person, 'voice')}><Icon name="call" size={18} /></button><button className="icon-button" title={`Gọi video cho ${person.displayName}`} disabled={disabledCall || busyContact === person.id} onClick={() => void startCall(person, 'video')}><Icon name="camera" size={18} /></button></div>;
  return <div className={`demo-app-shell${activeTab === 'message' ? ' demo-app-shell--chat app-shell--chat' : ''}${compact ? ' is-compact' : ''}${fontSize === 'large' ? ' is-large-text' : ''}`} data-theme={dark ? 'dark' : 'light'} style={{ '--accent': accent, '--accent-text': dark ? ({ '#6554d9': '#b3a5ff', '#3268cb': '#91b7ff', '#187d75': '#78d6c7', '#b34870': '#f1a2bf' }[accent as string] ?? '#b3a5ff') : accent } as CSSProperties}>
    <a className="skip-link" href="#workspace-content">Đến nội dung chính</a>
    {notice && <div className="toast" role="status"><Icon name="check" size={18} /><span>{notice}</span><button aria-label="Đóng thông báo" onClick={() => setNotice('')}>×</button></div>}
    <aside className="rail">
      <a className="app-logo rail-logo" href="/chat" aria-label="LAN Media · Tin nhắn" onClick={event => { event.preventDefault(); onNavigate('message'); }}><span className="rail-brand-mark"><Icon name="message" size={25} /></span><span className="rail-brand-copy">LAN<span>Media</span></span></a><p className="rail-caption">KHÔNG GIAN KẾT NỐI</p>
      <nav className="rail-nav" aria-label="Điều hướng chính">{navigation.map(item => <a href={{ message: '/chat', users: '/contacts', calls: '/calls', files: '/files', settings: '/settings', profile: '/profile' }[item.id]} key={item.id} className={`rail-button${activeTab === item.id ? ' active' : ''}`} aria-current={activeTab === item.id ? 'page' : undefined} onClick={event => { event.preventDefault(); onNavigate(item.id); }}><Icon name={item.icon} size={23} /><span>{item.label}</span></a>)}</nav>
      <div className="rail-network-note"><span className="rail-note-art"><Icon name="wifi" size={25} /></span><strong>Cùng một mạng.<br />Gần nhau hơn.</strong><p>Trò chuyện và chia sẻ<br />trong không gian của bạn.</p></div><div className="rail-bottom"><button className={`rail-button${activeTab === 'settings' ? ' active' : ''}`} aria-label="Cài đặt" onClick={() => onNavigate('settings')}><Icon name="settings" size={23} /><span>Cài đặt</span></button><button className={`rail-profile${activeTab === 'profile' ? ' active' : ''}`} title="Hồ sơ cá nhân" onClick={() => onNavigate('profile')}>{initials(user.displayName)}</button></div>
    </aside>
    <header className="workspace-topbar"><div className="workspace-context"><span className="workspace-context-icon"><Icon name={navigation.find(item => item.id === activeTab)?.icon ?? (activeTab === 'profile' ? 'user' : 'settings')} size={19} /></span><div><small>KHÔNG GIAN LÀM VIỆC</small><strong>{navigation.find(item => item.id === activeTab)?.label ?? (activeTab === 'profile' ? 'Hồ sơ cá nhân' : 'Cài đặt')}</strong></div></div><div className="workspace-topbar-right"><span className={`connection-badge is-${websocketStatus}`}><span />{websocketStatus === 'connected' ? 'Đã kết nối LAN' : websocketStatus === 'connecting' ? 'Đang kết nối…' : 'Mất kết nối'}</span><button className="topbar-profile" onClick={() => onNavigate('profile')} title="Hồ sơ cá nhân"><span>{initials(user.displayName)}</span><strong>{user.displayName}</strong><Icon name="chevron" size={15} /></button></div></header>
    <main id="workspace-content" className={activeTab === 'message' ? 'live-chat-area' : `workspace-content workspace-content--${activeTab}`}>
      {activeTab === 'message' ? <ChatPage userId={user.id} call={call} initialConversationId={chatId} websocketStatus={websocketStatus} /> : <>
        {activeTab !== 'profile' && <header className={`workspace-page-heading${activeTab === 'calls' ? ' calls-hero' : ''}`}><div><p className="eyebrow">{activeTab === 'calls' ? 'KẾT NỐI TRỰC TIẾP' : 'KHÔNG GIAN CỦA BẠN'}</p><h1>{activeTab === 'calls' ? <>Một cuộc gọi,<br />gần nhau hơn</> : { users: 'Kết nối với mọi người', calls: 'Một cuộc gọi, gần nhau hơn', files: 'Mọi tệp, một nơi', settings: 'Theo cách của bạn', profile: '', message: '' }[activeTab]}</h1><p>{{ users: 'Cùng một mạng. Luôn sẵn sàng chia sẻ.', calls: 'Trò chuyện trực tiếp bằng giọng nói hoặc video.', files: 'Tìm và chia sẻ tệp trong các cuộc trò chuyện.', settings: 'Quản lý kết nối, tài khoản và không gian làm việc.', profile: '', message: '' }[activeTab]}</p></div>{activeTab === 'calls' && <><button className="calls-hero-cta" onClick={() => document.querySelector<HTMLInputElement>('[aria-label="Tìm thành viên"]')?.focus()}><Icon name="plus" size={18} />Bắt đầu kết nối</button><div className="calls-hero-art" aria-hidden="true"><span className="hero-orbit orbit-one" /><span className="hero-orbit orbit-two" /><span className="hero-call-symbol"><Icon name="camera" size={38} /></span><span className="hero-art-caption">Một cuộc gọi. Nhiều điều sẻ chia.</span></div></>}{activeTab !== 'settings' && <button className="secondary-button" onClick={() => void load()} disabled={loading}><Icon name="wifi" size={16} />{loading ? 'Đang tải…' : 'Làm mới'}</button>}</header>}
        {error && <div className="workspace-alert" role="alert"><Icon name="wifi" size={20} /><div><strong>Không thể tải dữ liệu</strong><p>{error}</p></div><button className="secondary-button" onClick={() => void load()}>Thử lại</button></div>}
        {activeTab === 'profile' && <ProfilePage user={user} onLogout={onLogout} />}
        {(activeTab === 'users' || activeTab === 'calls') && <>
          <div className={`overview-cards${activeTab === 'calls' ? ' calls-overview' : ''}`}><div className="overview-card"><span className="metric-icon"><Icon name="users" /></span><div><strong>{people.length}</strong><span>Thành viên trong danh bạ</span></div></div><div className="overview-card"><span className="metric-icon teal"><Icon name="wifi" /></span><div><strong>{people.filter(p => online.has(p.id)).length}</strong><span>Đang trực tuyến</span></div></div><div className="overview-card overview-tip"><span className="metric-icon"><Icon name={activeTab === 'calls' ? 'camera' : 'message'} /></span><p>{activeTab === 'calls' ? 'Chọn một người để bắt đầu cuộc gọi thoại hoặc video.' : 'Nhắn tin và chia sẻ tệp trực tiếp với thành viên.'}</p></div></div>
          <div className={activeTab === 'calls' ? 'calls-columns' : 'contacts-content'}><section className="content-card people-card"><div className="section-toolbar"><div><h2>{activeTab === 'calls' ? 'Bắt đầu cuộc gọi' : 'Danh bạ'}</h2><p>{filteredContacts.length} thành viên{query ? ' phù hợp' : ''}</p></div><label className="search-box"><Icon name="search" size={18} /><input aria-label="Tìm thành viên" value={query} onChange={e => setQuery(e.target.value)} placeholder="Tìm tên hoặc tài khoản…" /></label></div>
            <div className="filter-row" aria-label="Lọc thành viên"><button className={`filter ${contactFilter === 'all' ? 'active' : ''}`} aria-pressed={contactFilter === 'all'} onClick={() => setContactFilter('all')}>Tất cả</button><button className={`filter ${contactFilter === 'online' ? 'active' : ''}`} aria-pressed={contactFilter === 'online'} onClick={() => setContactFilter('online')}>Trực tuyến</button></div>
            {loading ? <div className="workspace-loading" role="status"><span className="loading-spinner" />Đang tải danh bạ…</div> : error ? null : filteredContacts.length ? <div className={activeTab === 'calls' ? 'call-contacts-list' : 'contacts-grid'}>{filteredContacts.map((person, i) => <article className={activeTab === 'calls' ? 'call-contact-row' : 'contact-card'} key={person.id}>{personAvatar(person, i)}<div className="contact-copy"><h3>{person.displayName}</h3><p>@{person.username}</p><span className={`member-status ${online.has(person.id) ? 'online' : ''}`}>{online.has(person.id) ? 'Đang trực tuyến' : 'Ngoại tuyến'}</span></div>{callActions(person)}</article>)}</div> : <Empty icon="users" title={query || contactFilter === 'online' ? 'Không tìm thấy thành viên' : 'Không gian đang chờ mọi người'}>{query ? 'Thử tìm bằng tên hoặc tài khoản khác.' : contactFilter === 'online' ? 'Chuyển sang Tất cả để xem các thành viên ngoại tuyến.' : 'Thành viên đăng ký trên máy chủ này sẽ xuất hiện ở đây.'}</Empty>}
          </section>
          {activeTab === 'calls' && <section className="content-card call-history"><div className="section-toolbar"><div><h2>Cuộc gọi gần đây</h2><p>Lịch sử trong phiên trên thiết bị này</p></div><div className="filter-row"><button className={`filter ${callFilter === 'all' ? 'active' : ''}`} onClick={() => setCallFilter('all')}>Tất cả</button><button className={`filter ${callFilter === 'missed' ? 'active' : ''}`} onClick={() => setCallFilter('missed')}>Chưa kết nối</button></div></div>{history.filter(item => callFilter === 'all' || item.missed).length ? <div>{history.filter(item => callFilter === 'all' || item.missed).map(item => <div className="history-row" key={item.id}><span className={`history-icon ${item.missed ? 'missed' : ''}`}><Icon name={item.type === 'video' ? 'camera' : 'call'} /></span><div><strong>{item.name}</strong><p>{item.missed ? 'Chưa kết nối' : item.incoming ? 'Cuộc gọi đến' : 'Cuộc gọi đi'}{item.duration > 0 ? ` · ${Math.floor(item.duration / 60)}:${String(item.duration % 60).padStart(2, '0')}` : ''}</p></div><time>{new Intl.DateTimeFormat('vi-VN', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' }).format(item.time)}</time><button className="icon-button" title={`Gọi lại ${item.name}`} disabled={disabledCall} onClick={() => void startCall({ id: item.peerId, displayName: item.name }, item.type)}><Icon name="call" size={18} /></button></div>)}</div> : <Empty icon="call" title="Chưa có cuộc gọi">{callFilter === 'missed' ? 'Các cuộc gọi chưa kết nối sẽ xuất hiện ở đây.' : 'Bắt đầu kết nối với một người trong danh bạ.'}</Empty>}</section>}</div>
        </>}
        {activeTab === 'files' && <div className="files-workspace"><aside className={`files-sidebar content-card${uploadPanelOpen ? ' show-upload' : ''}`}><div className="files-library-label"><span className="metric-icon"><Icon name="cloud" size={24} /></span><h2>Thư viện LAN</h2><p>{files.length} tệp · {bytes(files.reduce((sum, f) => sum + f.size, 0))}</p></div><button className="mobile-upload-toggle" aria-expanded={uploadPanelOpen} onClick={() => setUploadPanelOpen(p => !p)}><Icon name="upload" size={17} />Chia sẻ tệp</button><nav aria-label="Loại tệp" className="files-nav">{categories.map(cat => <button key={cat.id} className={`files-nav-item ${fileFilter === cat.id ? 'active' : ''}`} onClick={() => setFileFilter(cat.id)} aria-pressed={fileFilter === cat.id}><Icon name={cat.icon} size={18} /><span>{cat.label}</span><small>{files.filter(f => cat.id === 'all' || category(f.name) === cat.id).length}</small></button>)}</nav><div className="file-upload-panel"><label htmlFor="upload-conversation">Chia sẻ vào cuộc trò chuyện</label><select id="upload-conversation" value={uploadConversation} onChange={e => setUploadConversation(e.target.value)}><option value="">Chọn cuộc trò chuyện</option>{conversations.map(c => <option key={c.id} value={c.id}>{c.type === 'GROUP' ? c.name : c.members.find(m => m.userId !== user.id)?.displayName ?? 'Trò chuyện'}</option>)}</select><button className="primary-button" disabled={!uploadConversation || !!upload} onClick={() => fileInput.current?.click()}><Icon name="upload" size={18} />{upload ? 'Đang chia sẻ…' : 'Tải tệp lên'}</button><input ref={fileInput} type="file" hidden onChange={e => { void uploadFile(e.currentTarget.files?.[0]); e.currentTarget.value = ''; }} /><p>Tệp sẽ được gửi đến các thành viên trong cuộc trò chuyện đã chọn.</p>{upload && <div role="status"><strong>{upload.name}</strong><progress max={100} value={upload.percent} /><span>{upload.percent === undefined ? 'Đang tải…' : `${upload.percent}%`}</span></div>}</div></aside>
          <section className="content-card file-results"><div className="section-toolbar"><div><h2>{categories.find(cat => cat.id === fileFilter)?.label}</h2><p>{filteredFiles.length} tệp</p></div><div className="file-tools"><label className="search-box"><Icon name="search" size={18} /><input aria-label="Tìm tệp" value={fileQuery} onChange={e => setFileQuery(e.target.value)} placeholder="Tìm tệp…" /></label><div className="view-switch"><button className={fileView === 'list' ? 'active' : ''} title="Dạng danh sách" aria-pressed={fileView === 'list'} onClick={() => setFileView('list')}><Icon name="list" size={18} /></button><button className={fileView === 'grid' ? 'active' : ''} title="Dạng lưới" aria-pressed={fileView === 'grid'} onClick={() => setFileView('grid')}><Icon name="grid" size={18} /></button></div></div></div>
          {fileError && <div className="workspace-alert" role="alert"><p>{fileError}</p><button className="secondary-button" onClick={() => void loadFiles()}>Thử lại</button></div>}
          {filesLoading ? <div className="workspace-loading" role="status"><span className="loading-spinner" />Đang tải tệp…</div> : fileError ? null : !filteredFiles.length ? <Empty icon="folder" title={fileQuery ? 'Không tìm thấy tệp' : 'Chưa có tệp nào'}>{fileQuery ? 'Thử một tên tệp hoặc người gửi khác.' : 'Tệp được chia sẻ trong cuộc trò chuyện sẽ xuất hiện tại đây.'}</Empty> : <div className={fileView === 'grid' ? 'files-grid-view' : 'files-list-view'}>{fileView === 'list' && <div className="files-list-header"><span>Tên tệp</span><span>Người chia sẻ</span><span>Ngày chia sẻ</span><span /></div>}{filteredFiles.map(file => <article key={file.id} className={fileView === 'grid' ? 'file-card' : 'files-list-row'}><div className="files-list-name"><span className={`file-icon ${category(file.name)}`}><Icon name={category(file.name) === 'media' ? 'image' : 'file'} size={23} /></span><div><strong title={file.name}>{file.name}</strong><small>{bytes(file.size)}</small></div></div><span className="files-meta-cell">{file.senderName}</span><time className="files-meta-cell">{new Date(file.createdAt).toLocaleDateString('vi-VN')}</time><button className="icon-button" title={`Tải xuống ${file.name}`} disabled={downloading === file.id} onClick={() => void download(file)}>{downloading === file.id ? <span className="loading-spinner" /> : <Icon name="download" size={18} />}</button></article>)}</div>}</section></div>}
        {activeTab === 'settings' && <div className="settings-layout"><aside className="content-card settings-sidebar"><button className="settings-profile-mini" onClick={() => onNavigate('profile')}><span className="avatar avatar-violet">{initials(user.displayName)}</span><span><strong>{user.displayName}</strong><small>Xem hồ sơ cá nhân</small></span><Icon name="chevron" size={16} /></button><nav aria-label="Danh mục cài đặt" className="settings-nav">{sections.map(section => <button key={section.id} className={`settings-nav-item ${settingsSection === section.id ? 'active' : ''}`} aria-current={settingsSection === section.id ? 'page' : undefined} onClick={() => setSettingsSection(section.id)}><Icon name={section.icon} size={19} /><span>{section.label}</span></button>)}</nav><div className="settings-sidebar-note"><Icon name="shield" size={17} /><span>Cài đặt giao diện được lưu trên trình duyệt của bạn.</span></div></aside><section className="content-card settings-main">
          {settingsSection === 'general' && <SettingsOverview onSelect={setSettingsSection} />}
          {settingsSection === 'network' && <NetworkManagement websocketStatus={websocketStatus} />}
          {settingsSection === 'notifications' && <div className="settings-section"><span className="section-icon"><Icon name="bell" size={24} /></span><h2>Thông báo</h2><p className="section-description">Chọn thông báo hiển thị trong ứng dụng khi bạn đang ở trang khác.</p><Toggle label="Tin nhắn mới" description="Hiển thị người gửi khi có tin nhắn mới." value={notifications.messages} onChange={() => setNotifications(p => ({ ...p, messages: !p.messages }))} /><Toggle label="Tệp được chia sẻ" description="Thông báo khi thành viên gửi một tệp." value={notifications.files} onChange={() => setNotifications(p => ({ ...p, files: !p.files }))} /><div className="settings-hint"><Icon name="check" size={18} />Các thay đổi được lưu tự động trên trình duyệt này.</div></div>}
          {settingsSection === 'security' && <div className="settings-section"><span className="section-icon"><Icon name="shield" size={24} /></span><h2>Tài khoản & bảo mật</h2><p className="section-description">Thông tin tài khoản và các thiết bị đăng nhập.</p><div className="security-account"><span className="avatar avatar-violet">{initials(user.displayName)}</span><div><strong>{user.displayName}</strong><p>{user.email}</p></div></div><button className="secondary-button" onClick={() => setSettingsSection('network')}><Icon name="users" size={18} />Quản lý thiết bị & phiên đăng nhập</button><div className="settings-hint"><Icon name="shield" size={18} />Phiên đăng nhập được quản lý bởi máy chủ LAN Media.</div><button className="danger-button" onClick={onLogout}>Đăng xuất tài khoản</button></div>}
          {settingsSection === 'appearance' && <div className="settings-section"><span className="section-icon"><Icon name="grid" size={24} /></span><h2>Giao diện</h2><p className="section-description">Tạo một không gian dễ chịu cho công việc mỗi ngày.</p><div className="theme-previews"><button className={`theme-preview ${!dark ? 'selected' : ''}`} aria-pressed={!dark} onClick={() => setDark(false)}><span className="theme-mini light"><i /><i /><i /></span><strong>Sáng</strong>{!dark && <Icon name="check" size={16} />}</button><button className={`theme-preview ${dark ? 'selected' : ''}`} aria-pressed={dark} onClick={() => setDark(true)}><span className="theme-mini dark"><i /><i /><i /></span><strong>Tối</strong>{dark && <Icon name="check" size={16} />}</button></div><Toggle label="Chế độ nhỏ gọn" description="Giảm khoảng cách trong danh sách để xem được nhiều hơn." value={compact} onChange={() => setCompact(p => !p)} /><h3 className="settings-subsection">Màu nhấn</h3><div className="accent-colors">{[{ value: '#6554d9', name: 'Tím' }, { value: '#3268cb', name: 'Xanh dương' }, { value: '#187d75', name: 'Xanh ngọc' }, { value: '#b34870', name: 'Hồng' }].map(color => <button key={color.value} className="accent-swatch" aria-label={color.name} aria-pressed={accent === color.value} style={{ background: color.value }} onClick={() => setAccent(color.value)}>{accent === color.value && <Icon name="check" size={20} />}</button>)}</div><h3 className="settings-subsection">Kích thước chữ</h3><div className="font-sizes"><button className={fontSize === 'standard' ? 'active' : ''} aria-pressed={fontSize === 'standard'} onClick={() => setFontSize('standard')}>Tiêu chuẩn</button><button className={fontSize === 'large' ? 'active' : ''} aria-pressed={fontSize === 'large'} onClick={() => setFontSize('large')}>Lớn</button></div><div className="settings-hint"><Icon name="check" size={18} />Đã lưu trên trình duyệt này.</div></div>}
        </section></div>}
      </>}
    </main>
  </div>;
}
