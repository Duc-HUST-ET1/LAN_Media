import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChatApi, type ChatMessage, type Conversation } from '../../api/ChatApi';
import { FileApi, type TransferProgress } from '../../api/FileApi';
import { FileMessage, formatFileSize, type DownloadState } from '../../components/chat/FileMessage';
import { realtimeClient, type RealtimeEvent } from '../../api/RealtimeClient';
import './ChatPage.css';
import type { CallController } from '../../hooks/useCall';
import Icon from '../../components/common/Icon';
import Modal from '../../components/common/Modal/Modal';
const avatarPalette = ['blue', 'violet', 'amber', 'rose', 'teal'] as const;
function paletteColor(value: string) {
  let hash = 0;
  for (const character of value) hash = (hash * 31 + character.charCodeAt(0)) | 0;
  return avatarPalette[Math.abs(hash) % avatarPalette.length];
}
export default function ChatPage({ userId, call, initialConversationId = null, websocketStatus = 'disconnected' }: { userId: string; call: CallController; initialConversationId?: string | null; websocketStatus?: 'connected' | 'connecting' | 'disconnected' }) {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [contacts, setContacts] = useState<Awaited<ReturnType<typeof ChatApi.contacts>>>([]);
  const [online, setOnline] = useState<Set<string>>(new Set());
  const [activeId, setActiveId] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [conversationFilter, setConversationFilter] = useState<'all' | 'groups'>('all');
  const [mobileChatOpen, setMobileChatOpen] = useState(!!initialConversationId);
  const [infoOpen, setInfoOpen] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [messageVersion, setMessageVersion] = useState(0);
  const connectionStatus = websocketStatus;
  const initialId = useRef(initialConversationId);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [sharedFiles, setSharedFiles] = useState<Awaited<ReturnType<typeof ChatApi.files>>>([]);
  const [rightTab, setRightTab] = useState<'details' | 'files'>('details');
  const [draft, setDraft] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [typing, setTyping] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [uploadState, setUploadState] = useState<{ conversationId: string; name: string; status: 'uploading' | 'complete' | 'failed'; loaded: number; total?: number; percent?: number; error?: string } | null>(null);
  const [sending, setSending] = useState(false);
  const [downloads, setDownloads] = useState<Record<string, DownloadState>>({});
  const [groupModalOpen, setGroupModalOpen] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [groupQuery, setGroupQuery] = useState('');
  const [groupMemberIds, setGroupMemberIds] = useState<string[]>([]);
  const [groupCreateError, setGroupCreateError] = useState('');
  const [addMembersModalOpen, setAddMembersModalOpen] = useState(false);
  const [addMembersQuery, setAddMembersQuery] = useState('');
  const [addMemberIds, setAddMemberIds] = useState<string[]>([]);
  const [addMembersError, setAddMembersError] = useState('');
  const fileInput = useRef<HTMLInputElement>(null);
  const composerInput = useRef<HTMLTextAreaElement>(null);
  const infoClose = useRef<HTMLButtonElement>(null);
  const onlineContacts = useMemo(() => contacts.filter(person => person.id !== userId && online.has(person.id)), [contacts, online, userId]);
  useEffect(() => {
    if (!infoOpen) return;
    const previous = document.activeElement as HTMLElement | null;
    const frame = requestAnimationFrame(() => infoClose.current?.focus({ preventScroll: true }));
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') { event.preventDefault(); setInfoOpen(false); } };
    window.addEventListener('keydown', onKey);
    return () => { cancelAnimationFrame(frame); window.removeEventListener('keydown', onKey); if (previous?.isConnected) previous.focus({ preventScroll: true }); };
  }, [infoOpen]);
  const activeIdRef = useRef(activeId);
  activeIdRef.current = activeId;
  const scrollRef = useRef<HTMLDivElement>(null);
  const active = useMemo(() => conversations.find(item => item.id === activeId) ?? null, [conversations, activeId]);
  const visibleConversations = useMemo(() => conversations.filter(item => {
    const peer = item.members.find(member => member.userId !== userId);
    const label = item.type === 'GROUP' ? item.name ?? 'Nhóm' : peer?.displayName ?? 'Trò chuyện';
    const searchText = query.trim().toLocaleLowerCase();
    return (conversationFilter === 'all' || item.type === 'GROUP') && (label.toLocaleLowerCase().includes(searchText) || (peer?.username.toLocaleLowerCase().includes(searchText) ?? false));
  }), [conversations, query, userId, conversationFilter]);
  const matchingContacts = useMemo(() => {
    const searchText = query.trim().toLocaleLowerCase();
    if (conversationFilter === 'groups' || (!searchText && conversations.length)) return [];
    const existingDirectMembers = new Set(conversations
      .filter(conversation => conversation.type === 'DIRECT')
      .flatMap(conversation => conversation.members.map(member => member.userId)));
    return contacts.filter(person => !existingDirectMembers.has(person.id)
      && (person.displayName.toLocaleLowerCase().includes(searchText) || person.username.toLocaleLowerCase().includes(searchText)));
  }, [contacts, conversations, query, conversationFilter]);
  const activePeer = active?.members.find(member => member.userId !== userId);
  const activeTitle = active?.type === 'GROUP' ? active.name ?? 'Group conversation' : activePeer?.displayName ?? 'Direct conversation';
  const refresh = useCallback(async () => {
    try {
      const [cs, people, onlinePeople] = await Promise.all([ChatApi.conversations(), ChatApi.contacts(), ChatApi.online()]);
      setConversations(cs); setContacts(people); setOnline(new Set(onlinePeople.map(person => person.id)));
      setActiveId(current => current && cs.some(item => item.id === current) ? current
        : initialId.current && cs.some(item => item.id === initialId.current) ? initialId.current : cs[0]?.id ?? null); setError('');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Không thể tải cuộc trò chuyện.'); }
    finally { setInitialLoading(false); }
  }, []);
  useEffect(() => { void refresh(); }, [refresh]);
  useEffect(() => { if (initialConversationId) { initialId.current = initialConversationId; setActiveId(initialConversationId); setMobileChatOpen(true); } }, [initialConversationId]);
  useEffect(() => {
    setSelectedFile(null); setUploadState(null); setSharedFiles([]); setMessages([]); setInfoOpen(false);
    if (!activeId) { setMessages([]); return; }
    let current = true;
    setMessagesLoading(true);
    ChatApi.messages(activeId).then(items => { if (current) setMessages(items); }).catch(cause => { if (current) setError(cause instanceof Error ? cause.message : 'Không thể tải tin nhắn.'); }).finally(() => { if (current) setMessagesLoading(false); });
    ChatApi.files(activeId).then(items => { if (current) setSharedFiles(items); }).catch(cause => { if (current) setError(cause instanceof Error ? cause.message : 'Could not load shared files.'); });
    return () => { current = false; };
  }, [activeId, messageVersion]);
  useEffect(() => { setDraft(''); }, [activeId]);
  useEffect(() => { const input = composerInput.current; if (input) { input.style.height = 'auto'; input.style.height = `${Math.min(input.scrollHeight, 140)}px`; } }, [draft, activeId]);
  useEffect(() => {
    if (uploadState?.status !== 'complete') return;
    const completed = uploadState;
    const timer = window.setTimeout(() => setUploadState(current => current === completed ? null : current), 4000);
    return () => window.clearTimeout(timer);
  }, [uploadState]);
  useEffect(() => {
    const unsubscribe = realtimeClient.subscribe((event: RealtimeEvent) => {
      if (event.type === 'chat.message') {
        const message = event.payload?.message as ChatMessage | undefined;
        if (message) {
          if (message.conversationId === activeId) {
            setMessages(old => old.some(item => item.id === message.id) ? old : [...old, message]);
            if (message.type === 'FILE') void ChatApi.files(activeId).then(setSharedFiles).catch(() => undefined);
          }
          void refresh();
        }
      }
      if (event.type === 'presence.online' || event.type === 'presence.offline') {
        const id = event.payload?.userId;
        if (typeof id === 'string') setOnline(old => { const next = new Set(old); if (event.type === 'presence.online') next.add(id); else next.delete(id); return next; });
      }
      if (event.type === 'chat.typing.start' || event.type === 'chat.typing.stop') setTyping(event.type === 'chat.typing.start' && event.payload?.conversationId === activeId);
      if (event.type === 'error') setError(event.error?.message ?? 'Realtime request failed.');
    });
    return unsubscribe;
  }, [activeId, refresh]);
  useEffect(() => {
    const frame = requestAnimationFrame(() => { const element = scrollRef.current; element?.scrollTo({ top: element.scrollHeight, behavior: 'auto' }); });
    return () => cancelAnimationFrame(frame);
  }, [messages, mobileChatOpen]);
  async function openDirect(id: string) { setBusy(true); try { const conversation = await ChatApi.direct(id); await refresh(); setActiveId(conversation.id); setMobileChatOpen(true); } catch (e) { setError(e instanceof Error ? e.message : 'Không thể mở trò chuyện.'); } finally { setBusy(false); } }
  function closeGroupModal() {
    if (busy) return;
    setGroupModalOpen(false);
    setGroupCreateError('');
  }
  function closeAddMembersModal() {
    if (busy) return;
    setAddMembersModalOpen(false);
    setAddMembersError('');
  }
  async function createGroup() {
    const name = groupName.trim();
    if (!name) { setGroupCreateError('Vui lòng nhập tên nhóm.'); return; }
    if (!groupMemberIds.length) { setGroupCreateError('Chọn ít nhất một thành viên để tạo nhóm.'); return; }
    setBusy(true); setGroupCreateError('');
    try {
      const conversation = await ChatApi.group(name, groupMemberIds);
      await refresh();
      setActiveId(conversation.id);
      setMobileChatOpen(true);
      setGroupModalOpen(false);
      setGroupName('');
      setGroupQuery('');
      setGroupMemberIds([]);
    } catch (e) { setGroupCreateError(e instanceof Error ? e.message : 'Không thể tạo nhóm.'); }
    finally { setBusy(false); }
  }
  async function sendMessage() {
    const content = draft.trim();
    if (!content && !selectedFile) { setError('Write a message or attach a file before sending.'); return; }
    if (!active) { setError('Select a conversation first.'); return; }
    const conversationId = active.id;
    setError(''); setSending(true);
    try {
      if (selectedFile) {
        const file = selectedFile;
        setUploadState({ conversationId, name: file.name, status: 'uploading', loaded: 0, total: file.size, percent: 0 });
        try {
          const message = await FileApi.upload(conversationId, file, (progress: TransferProgress) => setUploadState({ conversationId, name: file.name, status: 'uploading', ...progress }));
          if (activeIdRef.current === conversationId) {
            setMessages(old => old.some(item => item.id === message.id) ? old : [...old, message]);
            setSharedFiles(await ChatApi.files(conversationId));
          }
          setSelectedFile(current => current === file ? null : current);
          setUploadState({ conversationId, name: file.name, status: 'complete', loaded: file.size, total: file.size, percent: 100 });
        } catch (cause) {
          const reason = cause instanceof Error ? cause.message : 'Upload failed.';
          setUploadState({ conversationId, name: file.name, status: 'failed', loaded: 0, total: file.size, error: reason });
          if (activeId === conversationId) setError(reason);
          return;
        }
      }
      if (content) {
        const message = await ChatApi.sendMessage(conversationId, content);
        if (activeIdRef.current === conversationId) setMessages(old => old.some(item => item.id === message.id) ? old : [...old, message]);
        setDraft('');
        realtimeClient.send({ type: 'chat.typing.stop', payload: { conversationId } });
      }
    } catch (cause) {
      if (activeIdRef.current === conversationId) setError(cause instanceof Error ? cause.message : 'Could not send message.');
    } finally { setSending(false); }
  }
  async function downloadFile(fileId: string, suggestedName?: string) {
    setDownloads(old => ({ ...old, [fileId]: { status: 'downloading', loaded: 0, percent: 0 } }));
    try {
      const file = messages.find(message => message.file?.id === fileId)?.file;
      await FileApi.download(fileId, suggestedName ?? file?.name ?? 'download', progress => setDownloads(old => ({ ...old, [fileId]: { status: 'downloading', ...progress } })));
      setDownloads(old => ({ ...old, [fileId]: { ...old[fileId], status: 'complete', percent: 100 } }));
    } catch (cause) {
      if (cause instanceof DOMException && cause.name === 'AbortError') { setDownloads(old => { const next = { ...old }; delete next[fileId]; return next; }); return; }
      setDownloads(old => ({ ...old, [fileId]: { ...old[fileId], status: 'failed', error: cause instanceof Error ? cause.message : 'Download failed.' } }));
    }
  }
  async function addPeople() {
    if (!active || active.type !== 'GROUP') return;
    setAddMembersQuery('');
    setAddMemberIds([]);
    setAddMembersError('');
    setAddMembersModalOpen(true);
  }
  async function addSelectedMembers() {
    if (!active || active.type !== 'GROUP') return;
    const memberIds = addMemberIds.filter(id => !active.members.some(member => member.userId === id));
    if (!memberIds.length) { setAddMembersError('Chọn ít nhất một thành viên mới.'); return; }
    setBusy(true); setAddMembersError('');
    try {
      const updated = await ChatApi.addMembers(active.id, memberIds);
      setConversations(old => old.map(item => item.id === updated.id ? updated : item));
      setAddMembersModalOpen(false);
      setAddMembersQuery('');
      setAddMemberIds([]);
    } catch (e) { setAddMembersError(e instanceof Error ? e.message : 'Không thể thêm thành viên.'); }
    finally { setBusy(false); }
  }
  async function removePerson(id: string, name: string) {
    if (!active || !window.confirm(`Remove ${name} from this group?`)) return;
    try { await ChatApi.removeMember(active.id, id); await refresh(); } catch (e) { setError(e instanceof Error ? e.message : 'Could not remove member.'); }
  }
  return <div className={`chat-page${mobileChatOpen ? ' mobile-chat-open' : ''}${infoOpen ? ' info-open' : ''}`}>
    {error && <div className="chat-error" role="alert"><span>{error}</span><button onClick={() => { setError(''); setMessageVersion(p => p + 1); void refresh(); }}>Thử lại</button><button aria-label="Đóng lỗi" onClick={() => setError('')}><Icon name="x" size={16} /></button></div>}
    <div className="chat-layout">
      <aside className="conversation-panel chat-list">
        <header className="panel-heading">
          <div><p className="eyebrow">CÙNG NHAU MỖI NGÀY</p><h1>Tin nhắn</h1></div>
          <button className="square-button primary" title="Tạo nhóm mới" onClick={() => { setGroupCreateError(''); setGroupModalOpen(true); }} disabled={busy || !contacts.length}><Icon name="plus" size={20} /></button>
        </header>
        <label className="search-box"><Icon name="search" size={18} /><input aria-label="Tìm người hoặc nhóm" value={query} onChange={event => setQuery(event.target.value)} placeholder="Tìm người hoặc nhóm…"/></label>
        {!query.trim() && onlineContacts.length > 0 && <section className="online-people" aria-label="Thành viên đang trực tuyến"><div className="online-people-heading"><strong>Đang ở đây</strong><span>{onlineContacts.length} trực tuyến</span></div><div className="online-people-list">{onlineContacts.slice(0, 8).map(person => <button key={person.id} aria-label={`Trò chuyện với ${person.displayName}`} onClick={() => void openDirect(person.id)} disabled={busy}><span className={`avatar avatar-${paletteColor(person.id)}`}>{person.displayName.trim().split(/\s+/).slice(-2).map(part => part[0]).join('')}<span className="presence-dot" /></span><small>{person.displayName.trim().split(/\s+/).at(-1)}</small></button>)}</div></section>}
        <div className="filter-row"><button className={`filter ${conversationFilter === 'all' ? 'active' : ''}`} aria-pressed={conversationFilter === 'all'} onClick={() => setConversationFilter('all')}>Tất cả <span>{conversations.length}</span></button><button className={`filter ${conversationFilter === 'groups' ? 'active' : ''}`} aria-pressed={conversationFilter === 'groups'} onClick={() => setConversationFilter('groups')}>Nhóm</button></div>
        <p className="conversation-section-label">CUỘC TRÒ CHUYỆN</p><div className="conversation-list">
          {visibleConversations.map(conversation => {
            const peer = conversation.members.find(member => member.userId !== userId);
            const label = conversation.type === 'GROUP' ? conversation.name ?? 'Nhóm' : peer?.displayName ?? 'Trò chuyện';
            const lastUpdated = new Intl.DateTimeFormat('vi-VN', { hour: '2-digit', minute: '2-digit' }).format(new Date(conversation.updatedAt));
            return <button key={conversation.id} onClick={() => { setActiveId(conversation.id); setMobileChatOpen(true); }} className={`conversation${activeId === conversation.id ? ' active' : ''}`}>
              <span className={`avatar avatar-${paletteColor(conversation.id)}`}>{label.slice(0, 2).toUpperCase()}{conversation.type === 'DIRECT' && peer && online.has(peer.userId) && <span className="presence-dot"/>}</span>
              <span className="conversation-copy"><span className="conversation-top"><strong>{label}</strong><time>{lastUpdated}</time></span><span className="conversation-preview">{conversation.type === 'GROUP' ? `${conversation.members.length} thành viên` : `@${peer?.username ?? ''}`}</span></span>
            </button>;
          })}
          {matchingContacts.map(person => <button key={person.id} className="conversation" onClick={() => void openDirect(person.id)} disabled={busy}>
            <span className={`avatar avatar-${paletteColor(person.id)}`}>{person.displayName.slice(0, 1).toUpperCase()}{online.has(person.id) && <span className="presence-dot"/>}</span>
            <span className="conversation-copy"><span className="conversation-top"><strong>{person.displayName}</strong></span><span className="conversation-preview">@{person.username}</span></span>
          </button>)}
          {initialLoading && <div className="chat-list-loading" role="status"><span className="loading-spinner" />Đang tải trò chuyện…</div>}
          {!initialLoading && !error && !visibleConversations.length && !matchingContacts.length && <p className="empty-state">{query.trim() ? 'Không tìm thấy người hoặc cuộc trò chuyện.' : conversationFilter === 'groups' ? 'Chưa có cuộc trò chuyện nhóm. Chọn nút + để tạo nhóm.' : 'Chưa có cuộc trò chuyện. Tìm người để bắt đầu nhắn tin.'}</p>}
        </div>
        <div className="network-card"><span className="network-pulse"><Icon name="wifi" size={18}/></span><div><strong>{connectionStatus === 'connected' ? 'Kết nối trong mạng LAN' : connectionStatus === 'connecting' ? 'Đang kết nối…' : 'Kết nối bị gián đoạn'}</strong><small>{online.size} thành viên đang trực tuyến</small></div></div>
      </aside>

      <section className="chat-panel" aria-label="Conversation">{active ? <>
        <header className="chat-header"><button className="icon-button chat-back" aria-label="Quay lại danh sách trò chuyện" onClick={() => setMobileChatOpen(false)}><Icon name="chevron" size={22} /></button><div className="profile"><span className={`avatar avatar-${paletteColor(active.id)}`}>{activeTitle.slice(0, 1).toUpperCase()}<span className={activePeer && online.has(activePeer.userId) ? 'presence-dot' : 'presence-dot offline'}/></span><div><strong>{activeTitle}</strong><span>{active.type === 'GROUP' ? `${active.members.length} thành viên` : activePeer && online.has(activePeer.userId) ? 'Đang hoạt động trong LAN' : 'Ngoại tuyến'}</span></div></div>
          <div className="header-actions">{active.type === 'DIRECT' && <><button className="icon-button" title="Gọi thoại" disabled={!activePeer || !!call.call || connectionStatus !== 'connected'} onClick={() => activePeer && void call.start(activePeer.userId, activeTitle, 'voice')}><Icon name="call" size={20} /></button><button className="icon-button" title="Gọi video" disabled={!activePeer || !!call.call || connectionStatus !== 'connected'} onClick={() => activePeer && void call.start(activePeer.userId, activeTitle, 'video')}><Icon name="camera" size={20} /></button></>}{active.type === 'GROUP' && active.members.some(member => member.role === 'ADMIN' && member.userId === userId) && <button className="icon-button" title="Thêm thành viên" onClick={() => void addPeople()}><Icon name="plus" size={20} /></button>}<button className="icon-button chat-details-button" aria-label="Chi tiết cuộc trò chuyện" aria-expanded={infoOpen} onClick={() => setInfoOpen(p => !p)}><Icon name="dots" size={21} /></button></div>
        </header>
        <div className="messages" ref={scrollRef}>
          <div className="security-note"><Icon name="wifi" size={14} />Không gian trò chuyện trong mạng nội bộ của bạn</div>
          <div className="day-divider"><span>Cuộc trò chuyện</span></div>
          {messagesLoading && <div className="chat-list-loading" role="status"><span className="loading-spinner" />Đang tải tin nhắn…</div>}
          {!messagesLoading && !messages.length && <div className="chat-empty"><span className="empty-illustration"><Icon name="message" size={30} /></span><strong>Một lời chào, một kết nối mới</strong><p>Gửi tin nhắn đầu tiên để bắt đầu trò chuyện.</p></div>}
          {messages.map(message => <div key={message.id} className={`message-row ${message.senderId === userId ? 'outgoing' : 'incoming'}`}>
            {message.senderId !== userId && <span className={`avatar small avatar-${paletteColor(message.senderId)}`}>{message.senderName.slice(0, 1).toUpperCase()}</span>}
            <div><div className="message-meta"><strong>{message.senderName}</strong><time>{new Intl.DateTimeFormat('vi-VN', { hour: '2-digit', minute: '2-digit' }).format(new Date(message.createdAt))}</time></div>{message.type === 'FILE' && message.file ? <FileMessage file={message.file} state={downloads[message.file.id]} onDownload={() => void downloadFile(message.file!.id)} /> : <div className="bubble">{message.type === 'FILE' ? 'Tệp đính kèm không còn khả dụng.' : message.content}</div>}</div>
          </div>)}
          {typing && <p className="chat-typing">Đang nhập…</p>}
        </div>
        {uploadState?.conversationId === active.id && <div className={`chat-upload-status is-${uploadState.status}`} role="status"><strong>{uploadState.name}</strong><small>{uploadState.status === 'complete' ? 'Đã gửi tệp' : uploadState.status === 'failed' ? uploadState.error : `${uploadState.percent ?? 0}% · ${formatFileSize(uploadState.loaded)} / ${formatFileSize(uploadState.total ?? 0)}`}</small>{uploadState.status === 'uploading' && <progress max={100} value={uploadState.percent ?? 0} />}{uploadState.status !== 'uploading' && <button type="button" aria-label="Đóng trạng thái tải lên" onClick={() => setUploadState(null)}>×</button>}</div>}
        <form className="composer" onSubmit={event => { event.preventDefault(); void sendMessage(); }}>
          {selectedFile && <div className="chat-pending-attachment"><strong>{selectedFile.name}</strong><small>{formatFileSize(selectedFile.size)} · Sẵn sàng gửi</small><button type="button" aria-label="Bỏ tệp đính kèm" onClick={() => setSelectedFile(null)} disabled={sending}>×</button></div>}
          <button type="button" className="compose-button" title="Đính kèm tệp" onClick={() => fileInput.current?.click()} disabled={sending}><Icon name="paperclip" size={20} /></button>
          <textarea ref={composerInput} rows={1} value={draft} onChange={event => { const value = event.currentTarget.value; setDraft(value); setError(''); if (active) realtimeClient.send({ type: value ? 'chat.typing.start' : 'chat.typing.stop', payload: { conversationId: active.id } }); }} onKeyDown={event => { if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); if (!sending && (draft.trim() || selectedFile)) void sendMessage(); } }} maxLength={4000} placeholder={`Nhắn tin cho ${activeTitle}`} aria-label="Tin nhắn" title="Enter để gửi, Shift + Enter để xuống dòng"/>
          <input ref={fileInput} className="chat-file-picker" type="file" onChange={event => { const file = event.currentTarget.files?.[0]; setSelectedFile(file ?? null); event.currentTarget.value = ''; }} aria-label="Chọn tệp"/>
          <button type="submit" className="send-button" title="Gửi tin nhắn" disabled={sending || (!draft.trim() && !selectedFile)}>{sending ? <span className="loading-spinner" /> : <Icon name="send" size={20} />}</button>
        </form>
      </> : <div className="chat-empty chat-no-selection"><span className="empty-illustration"><Icon name="message" size={35} /></span><strong>Kết nối bắt đầu từ một lời chào</strong><p>Chọn một thành viên hoặc tạo nhóm để cùng trò chuyện.</p></div>}</section>

      <aside className="chat-info detail-panel" aria-label="Chi tiết cuộc trò chuyện"><button ref={infoClose} className="icon-button chat-info-close" aria-label="Đóng chi tiết" onClick={() => setInfoOpen(false)}><Icon name="x" size={18} /></button>{active ? <>
        <div className="detail-top"><span className={`avatar avatar-${paletteColor(active.id)} profile-avatar`}>{activeTitle.slice(0, 1).toUpperCase()}<span className={activePeer && online.has(activePeer.userId) ? 'presence-dot' : 'presence-dot offline'}/></span><h2>{activeTitle}</h2><p>{active.type === 'GROUP' ? `${active.members.length} thành viên` : `@${activePeer?.username ?? ''}`} · {activePeer && online.has(activePeer.userId) ? 'Đang hoạt động' : 'Ngoại tuyến'}</p></div>
        <nav className="chat-info-tabs"><button type="button" className={rightTab === 'details' ? 'is-active' : ''} onClick={() => setRightTab('details')}>Chi tiết</button><button type="button" className={rightTab === 'files' ? 'is-active' : ''} onClick={() => setRightTab('files')}>Tệp <span>{sharedFiles.length}</span></button></nav>
        {rightTab === 'files' ? <section className="shared-files">{sharedFiles.length ? sharedFiles.map(file => <button key={file.id} onClick={() => void downloadFile(file.id, file.name)}><span className="file-icon">{file.name.split('.').pop()?.slice(0, 2).toUpperCase()}</span><span><strong>{file.name}</strong><small>{file.senderName} · {formatFileSize(file.size)}</small></span><span aria-hidden="true">↓</span></button>) : <p className="chat-info-empty">Chưa có tệp được chia sẻ.</p>}</section> : active.type === 'GROUP' ? <div className="detail-section"><div className="section-title"><strong>Thành viên</strong><span>{active.members.length}</span></div>{active.members.map(member => <div className="chat-info-member" key={member.userId}><span className="chat-avatar chat-info-member-avatar">{member.displayName.slice(0, 1).toUpperCase()}</span><span><strong>{member.displayName}</strong><small>{member.role === 'ADMIN' ? 'Quản trị viên' : 'Thành viên'}</small></span>{member.role === 'MEMBER' && active.members.some(item => item.role === 'ADMIN' && item.userId === userId) && <button aria-label={`Xóa ${member.displayName}`} onClick={() => void removePerson(member.userId, member.displayName)}>×</button>}</div>)}{active.members.some(member => member.role === 'ADMIN' && member.userId === userId) && <button className="chat-info-add" onClick={() => void addPeople()}>＋ Thêm thành viên</button>}</div> : <div className="detail-section"><div className="section-title"><strong>Liên hệ</strong></div><p>{activePeer?.displayName}</p><small>@{activePeer?.username}</small></div>}
      </> : <p className="chat-info-empty">Chọn cuộc trò chuyện để xem chi tiết.</p>}</aside>
    </div>
    {groupModalOpen && <Modal labelledBy="group-modal-title" onClose={closeGroupModal} busy={busy}>
      <form className="group-modal" onSubmit={event => { event.preventDefault(); void createGroup(); }}>
        <header className="group-modal-header">
          <span className="group-modal-icon" aria-hidden="true"><Icon name="users" size={23} /></span>
          <span className="group-modal-heading"><strong id="group-modal-title">Tạo nhóm mới</strong><small>Kết nối và chia sẻ trong mạng LAN</small></span>
          <button type="button" className="group-modal-close" aria-label="Đóng" onClick={closeGroupModal} disabled={busy}>×</button>
        </header>
        <div className="group-modal-content">
          <label className="group-field-label" htmlFor="group-name">Tên nhóm</label>
          <input id="group-name" className="group-name-input" value={groupName} onChange={event => { setGroupName(event.target.value); setGroupCreateError(''); }} maxLength={100} placeholder="Ví dụ: Nhóm dự án LAN-Media" autoFocus />
          <div className="group-members-heading">
            <span><strong>Thêm thành viên</strong><small>Đã chọn {groupMemberIds.length} người</small></span>
            <span className="group-selection-count">{groupMemberIds.length}/{contacts.length}</span>
          </div>
          <label className="group-search">
            <span aria-hidden="true">⌕</span>
            <input value={groupQuery} onChange={event => setGroupQuery(event.target.value)} placeholder="Tìm theo tên hoặc tài khoản..." aria-label="Tìm thành viên" />
          </label>
          <div className="group-contact-list" aria-label="Danh sách thành viên">
            {contacts.filter(person => `${person.displayName} ${person.username}`.toLocaleLowerCase().includes(groupQuery.trim().toLocaleLowerCase())).map(person => {
              const selected = groupMemberIds.includes(person.id);
              return <button type="button" key={person.id} className={`group-contact${selected ? ' is-selected' : ''}`} onClick={() => {
                setGroupMemberIds(current => selected ? current.filter(id => id !== person.id) : [...current, person.id]);
                setGroupCreateError('');
              }} aria-pressed={selected}>
                <span className={`group-contact-avatar avatar-${paletteColor(person.id)}`}>{person.displayName.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase()}</span>
                <span className="group-contact-copy"><strong>{person.displayName}</strong><small>@{person.username} · {online.has(person.id) ? 'Đang hoạt động' : 'Ngoại tuyến'}</small></span>
                <span className={`group-contact-check${selected ? ' is-checked' : ''}`} aria-hidden="true">{selected ? '✓' : ''}</span>
              </button>;
            })}
            {!contacts.some(person => `${person.displayName} ${person.username}`.toLocaleLowerCase().includes(groupQuery.trim().toLocaleLowerCase())) && <p className="group-contact-empty">Không tìm thấy thành viên phù hợp.</p>}
          </div>
          {groupCreateError && <p className="group-modal-error" role="alert">{groupCreateError}</p>}
        </div>
        <footer className="group-modal-footer">
          <div className="group-selected-avatars" aria-label={`${groupMemberIds.length} thành viên đã chọn`}>
            {groupMemberIds.slice(0, 5).map(id => {
              const person = contacts.find(item => item.id === id);
              return person ? <span key={id} className={`group-selected-avatar avatar-${paletteColor(id)}`} title={person.displayName}>{person.displayName.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase()}</span> : null;
            })}
            {groupMemberIds.length > 5 && <span className="group-selected-more">+{groupMemberIds.length - 5}</span>}
          </div>
          <div className="group-modal-actions">
            <button type="button" className="group-cancel-button" onClick={closeGroupModal} disabled={busy}>Hủy</button>
            <button type="submit" className="group-create-button" disabled={busy || !groupName.trim() || !groupMemberIds.length}>{busy ? 'Đang tạo…' : 'Tạo nhóm'}</button>
          </div>
        </footer>
      </form>
    </Modal>}
    {addMembersModalOpen && active?.type === 'GROUP' && <Modal labelledBy="add-members-modal-title" onClose={closeAddMembersModal} busy={busy}>
      <form className="group-modal" onSubmit={event => { event.preventDefault(); void addSelectedMembers(); }}>
        <header className="group-modal-header">
          <span className="group-modal-icon" aria-hidden="true"><Icon name="users" size={23} /></span>
          <span className="group-modal-heading"><strong id="add-members-modal-title">Thêm thành viên</strong><small>Chọn người để thêm vào {active.name ?? 'nhóm này'}</small></span>
          <button type="button" className="group-modal-close" aria-label="Đóng" onClick={closeAddMembersModal} disabled={busy}>×</button>
        </header>
        <div className="group-modal-content">
          <div className="group-members-heading">
            <span><strong>Danh bạ</strong><small>Đã chọn {addMemberIds.length} người</small></span>
            <span className="group-selection-count">{addMemberIds.length}/{contacts.filter(person => !active.members.some(member => member.userId === person.id)).length}</span>
          </div>
          <label className="group-search">
            <span aria-hidden="true">⌕</span>
            <input value={addMembersQuery} onChange={event => setAddMembersQuery(event.target.value)} placeholder="Tìm theo tên hoặc tài khoản..." aria-label="Tìm thành viên cần thêm" autoFocus />
          </label>
          <div className="group-contact-list" aria-label="Danh sách thành viên chưa có trong nhóm">
            {contacts.filter(person => !active.members.some(member => member.userId === person.id)
              && `${person.displayName} ${person.username}`.toLocaleLowerCase().includes(addMembersQuery.trim().toLocaleLowerCase())).map(person => {
              const selected = addMemberIds.includes(person.id);
              return <button type="button" key={person.id} className={`group-contact${selected ? ' is-selected' : ''}`} onClick={() => {
                setAddMemberIds(current => selected ? current.filter(id => id !== person.id) : [...current, person.id]);
                setAddMembersError('');
              }} aria-pressed={selected}>
                <span className={`group-contact-avatar avatar-${paletteColor(person.id)}`}>{person.displayName.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase()}</span>
                <span className="group-contact-copy"><strong>{person.displayName}</strong><small>@{person.username} · {online.has(person.id) ? 'Đang hoạt động' : 'Ngoại tuyến'}</small></span>
                <span className={`group-contact-check${selected ? ' is-checked' : ''}`} aria-hidden="true">{selected ? '✓' : ''}</span>
              </button>;
            })}
            {!contacts.some(person => !active.members.some(member => member.userId === person.id)
              && `${person.displayName} ${person.username}`.toLocaleLowerCase().includes(addMembersQuery.trim().toLocaleLowerCase())) && <p className="group-contact-empty">Không còn thành viên phù hợp để thêm.</p>}
          </div>
          {addMembersError && <p className="group-modal-error" role="alert">{addMembersError}</p>}
        </div>
        <footer className="group-modal-footer">
          <div className="group-selected-avatars" aria-label={`${addMemberIds.length} thành viên đã chọn`}>
            {addMemberIds.slice(0, 5).map(id => {
              const person = contacts.find(item => item.id === id);
              return person ? <span key={id} className={`group-selected-avatar avatar-${paletteColor(id)}`} title={person.displayName}>{person.displayName.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase()}</span> : null;
            })}
            {addMemberIds.length > 5 && <span className="group-selected-more">+{addMemberIds.length - 5}</span>}
          </div>
          <div className="group-modal-actions">
            <button type="button" className="group-cancel-button" onClick={closeAddMembersModal} disabled={busy}>Hủy</button>
            <button type="submit" className="group-create-button" disabled={busy || !addMemberIds.length}>{busy ? 'Đang thêm…' : 'Thêm thành viên'}</button>
          </div>
        </footer>
      </form>
    </Modal>}
  </div>;
}
