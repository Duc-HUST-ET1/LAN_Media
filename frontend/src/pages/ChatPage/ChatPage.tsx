import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChatApi, type ChatMessage, type Conversation } from '../../api/ChatApi';
import { FileApi, type TransferProgress } from '../../api/FileApi';
import { FileMessage, formatFileSize, type DownloadState } from '../../components/chat/FileMessage';
import { realtimeClient, type RealtimeEvent } from '../../api/RealtimeClient';
import './ChatPage.css';
import type { CallController } from '../../hooks/useCall';
import Icon from '../../components/common/Icon';
import Avatar from '../../components/common/Avatar';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import FormDialog from '../../components/common/FormDialog';
import IconButton from '../../components/common/IconButton';
import SearchField from '../../components/common/SearchField';
import Segmented from '../../components/common/Segmented';
import { EmptyState, ListSkeleton, UnreadBadge } from '../../components/common/States';
import { Button } from '@/components/ui/button';
import { Field, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import { Spinner } from '@/components/ui/spinner';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import FileIcon from '../../components/common/FileIcon';
const timeOf = (value: string) => new Intl.DateTimeFormat('vi-VN', { hour: '2-digit', minute: '2-digit' }).format(new Date(value));
const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();
function dayLabel(value: string): string {
  const date = new Date(value), today = new Date(), yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (sameDay(date, today)) return 'Hôm nay';
  if (sameDay(date, yesterday)) return 'Hôm qua';
  return new Intl.DateTimeFormat('vi-VN', { day: 'numeric', month: 'long', year: date.getFullYear() === today.getFullYear() ? undefined : 'numeric' }).format(date);
}
function listTime(value: string): string {
  const date = new Date(value);
  return sameDay(date, new Date()) ? timeOf(value) : new Intl.DateTimeFormat('vi-VN', { day: 'numeric', month: 'numeric' }).format(date);
}
/** Messages from one person within five minutes read as a single block. */
function continues(message: ChatMessage, previous?: ChatMessage): boolean {
  return !!previous && previous.senderId === message.senderId && sameDay(new Date(previous.createdAt), new Date(message.createdAt)) && Date.parse(message.createdAt) - Date.parse(previous.createdAt) < 300_000;
}
const phone = '(max-width: 760px)';
const openedFromHistory = () => (history.state as { lanChat?: string } | null)?.lanChat ?? null;
type Contact = Awaited<ReturnType<typeof ChatApi.contacts>>[number];
function MemberPicker({ people, total, online, query, onQuery, searchLabel, listLabel, emptyText, selected, onToggle }: { people: Contact[]; total: number; online: Set<string>; query: string; onQuery: (value: string) => void; searchLabel: string; listLabel: string; emptyText: string; selected: string[]; onToggle: (id: string) => void }) {
  const text = query.trim().toLocaleLowerCase();
  const matches = people.filter(person => `${person.displayName} ${person.username}`.toLocaleLowerCase().includes(text));
  return <>
    <div className="picker-heading"><strong>Thành viên</strong><span className="numeric">Đã chọn {selected.length}/{total}</span></div>
    <SearchField label={searchLabel} value={query} onChange={onQuery} placeholder="Tìm tên hoặc tài khoản" />
    <div className="picker-list" role="group" aria-label={listLabel}>
      {matches.map(person => <button type="button" key={person.id} className="picker-person" onClick={() => onToggle(person.id)} aria-pressed={selected.includes(person.id)}>
        <Avatar id={person.id} name={person.displayName} online={online.has(person.id)} /><span className="conversation-copy"><strong>{person.displayName}</strong><small>@{person.username}</small></span><span className="picker-check" aria-hidden="true"><Icon name="check" size={16} weight="bold" /></span>
      </button>)}
      {!matches.length && <p className="picker-empty">{emptyText}</p>}
    </div>
  </>;
}
export default function ChatPage({ userId, call, initialConversationId = null, websocketStatus = 'disconnected', unread, onView }: { unread: Record<string, number>; onView: (conversationId: string | null) => void; userId: string; call: CallController; initialConversationId?: string | null; websocketStatus?: 'connected' | 'connecting' | 'disconnected' }) {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [contacts, setContacts] = useState<Awaited<ReturnType<typeof ChatApi.contacts>>>([]);
  const [online, setOnline] = useState<Set<string>>(new Set());
  const [activeId, setActiveId] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [conversationFilter, setConversationFilter] = useState<'all' | 'groups'>('all');
  const [mobileChatOpen, setMobileChatOpen] = useState(!!initialConversationId || !!openedFromHistory());
  const [infoOpen, setInfoOpen] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [messageVersion, setMessageVersion] = useState(0);
  const narrow = useMediaQuery(phone);
  // On phones an open conversation is a history entry, so the system Back button returns to the list.
  useEffect(() => { const back = () => { const id = openedFromHistory(); if (id) setActiveId(id); setMobileChatOpen(!!id); }; window.addEventListener('popstate', back); return () => window.removeEventListener('popstate', back); }, []);
  const openChatView = useCallback((id: string) => { setActiveId(id); setMobileChatOpen(true); if (matchMedia(phone).matches) history[openedFromHistory() ? 'replaceState' : 'pushState']({ lanChat: id }, ''); }, []);
  const closeChatView = () => { if (openedFromHistory()) history.back(); else setMobileChatOpen(false); };
  const connectionStatus = websocketStatus;
  const initialId = useRef(openedFromHistory() ?? initialConversationId);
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
  const [removing, setRemoving] = useState<{ id: string; name: string } | null>(null);
  const [removeError, setRemoveError] = useState('');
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
  const viewing = !narrow || mobileChatOpen ? activeId : null;
  useEffect(() => { onView(viewing); return () => onView(null); }, [viewing, onView]);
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
  const activeTitle = active?.type === 'GROUP' ? active.name ?? 'Nhóm' : activePeer?.displayName ?? 'Trò chuyện';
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
  useEffect(() => { if (initialConversationId && !openedFromHistory()) { initialId.current = initialConversationId; setActiveId(initialConversationId); setMobileChatOpen(true); } }, [initialConversationId]);
  useEffect(() => {
    setSelectedFile(null); setUploadState(null); setSharedFiles([]); setMessages([]); setInfoOpen(false);
    if (!activeId) { setMessages([]); return; }
    let current = true;
    setMessagesLoading(true);
    ChatApi.messages(activeId).then(items => { if (current) setMessages(items); }).catch(cause => { if (current) setError(cause instanceof Error ? cause.message : 'Không thể tải tin nhắn.'); }).finally(() => { if (current) setMessagesLoading(false); });
    ChatApi.files(activeId).then(items => { if (current) setSharedFiles(items); }).catch(cause => { if (current) setError(cause instanceof Error ? cause.message : 'Không thể tải tệp đã chia sẻ.'); });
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
      if (event.type === 'error') setError(event.error?.message ?? 'Máy chủ không thực hiện được yêu cầu.');
    });
    return unsubscribe;
  }, [activeId, refresh]);
  useEffect(() => {
    const frame = requestAnimationFrame(() => { const element = scrollRef.current; element?.scrollTo({ top: element.scrollHeight, behavior: 'auto' }); });
    return () => cancelAnimationFrame(frame);
  }, [messages, mobileChatOpen]);
  async function openDirect(id: string) { setBusy(true); try { const conversation = await ChatApi.direct(id); await refresh(); openChatView(conversation.id); } catch (e) { setError(e instanceof Error ? e.message : 'Không thể mở trò chuyện.'); } finally { setBusy(false); } }
  async function createGroup() {
    const name = groupName.trim();
    if (!name) { setGroupCreateError('Vui lòng nhập tên nhóm.'); return; }
    if (!groupMemberIds.length) { setGroupCreateError('Chọn ít nhất một thành viên để tạo nhóm.'); return; }
    setBusy(true); setGroupCreateError('');
    try {
      const conversation = await ChatApi.group(name, groupMemberIds);
      await refresh();
      openChatView(conversation.id);
      setGroupModalOpen(false);
      setGroupName('');
      setGroupQuery('');
      setGroupMemberIds([]);
    } catch (e) { setGroupCreateError(e instanceof Error ? e.message : 'Không thể tạo nhóm.'); }
    finally { setBusy(false); }
  }
  async function sendMessage() {
    const content = draft.trim();
    if (!content && !selectedFile) { setError('Nhập tin nhắn hoặc đính kèm tệp trước khi gửi.'); return; }
    if (!active) { setError('Chọn một cuộc trò chuyện trước.'); return; }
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
          const reason = cause instanceof Error ? cause.message : 'Không gửi được tệp.';
          setUploadState({ conversationId, name: file.name, status: 'failed', loaded: 0, total: file.size, error: reason });
          if (activeId === conversationId) setError(reason);
          return;
        }
      }
      if (content) {
        // Cleared before the reply so the next message can be typed at once; put back if sending fails.
        setDraft('');
        const message = await ChatApi.sendMessage(conversationId, content).catch(cause => { if (activeIdRef.current === conversationId) setDraft(current => current || content); throw cause; });
        if (activeIdRef.current === conversationId) setMessages(old => old.some(item => item.id === message.id) ? old : [...old, message]);
        realtimeClient.send({ type: 'chat.typing.stop', payload: { conversationId } });
      }
    } catch (cause) {
      if (activeIdRef.current === conversationId) setError(cause instanceof Error ? cause.message : 'Không gửi được tin nhắn.');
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
      setDownloads(old => ({ ...old, [fileId]: { ...old[fileId], status: 'failed', error: cause instanceof Error ? cause.message : 'Không tải được tệp.' } }));
    }
  }
  function addPeople() {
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
  async function removePerson() {
    if (!active || !removing) return;
    setBusy(true); setRemoveError('');
    try { await ChatApi.removeMember(active.id, removing.id); await refresh(); setRemoving(null); }
    catch (e) { setRemoveError(e instanceof Error ? e.message : 'Không thể xóa thành viên.'); }
    finally { setBusy(false); }
  }
  const isAdmin = !!active?.members.some(member => member.role === 'ADMIN' && member.userId === userId);
  const isGroup = active?.type === 'GROUP';
  const peerOnline = !!activePeer && online.has(activePeer.userId);
  const callDisabled = !activePeer || !!call.call || connectionStatus !== 'connected';
  const availablePeople = contacts.filter(person => !active?.members.some(member => member.userId === person.id));
  const toggleId = (id: string) => (current: string[]) => current.includes(id) ? current.filter(item => item !== id) : [...current, id];
  return <div className={`chat-page${mobileChatOpen ? ' mobile-chat-open' : ''}${infoOpen ? ' info-open' : ''}`}>
    {error && <div className="chat-error" role="alert"><Icon name="warning" /><span>{error}</span><Button variant="outline" onClick={() => { setError(''); setMessageVersion(p => p + 1); void refresh(); }}>Thử lại</Button><IconButton icon="x" iconSize={18} label="Đóng lỗi" hint="Đóng" onClick={() => setError('')} /></div>}
    <aside className="conversation-panel">
      <header className="panel-heading"><h1>Tin nhắn</h1><IconButton className="text-primary-text" icon="user-plus" iconSize={24} label="Tạo nhóm mới" onClick={() => { setGroupCreateError(''); setGroupModalOpen(true); }} disabled={busy || !contacts.length} /></header>
      <div className="px-4"><SearchField label="Tìm người hoặc nhóm" value={query} onChange={setQuery} placeholder="Tìm người hoặc nhóm" /></div>
      {!query.trim() && onlineContacts.length > 0 && <section className="online-people" aria-label="Thành viên đang trực tuyến">{onlineContacts.slice(0, 8).map(person => <button key={person.id} aria-label={`Trò chuyện với ${person.displayName}`} title={person.displayName} onClick={() => void openDirect(person.id)} disabled={busy}><Avatar id={person.id} name={person.displayName} online /><small>{person.displayName.trim().split(/\s+/).at(-1)}</small></button>)}</section>}
      <Segmented className="conversation-filter" label="Lọc cuộc trò chuyện" value={conversationFilter} onChange={setConversationFilter} options={[{ value: 'all', label: 'Tất cả' }, { value: 'groups', label: 'Nhóm' }]} />
      <div className="conversation-list">
        {visibleConversations.map(conversation => {
          const peer = conversation.members.find(member => member.userId !== userId);
          const group = conversation.type === 'GROUP';
          const waiting = unread[conversation.id] ?? 0;
          const label = group ? conversation.name ?? 'Nhóm' : peer?.displayName ?? 'Trò chuyện';
          return <button key={conversation.id} onClick={() => { openChatView(conversation.id); }} className={`conversation${activeId === conversation.id ? ' active' : ''}${waiting ? ' unread' : ''}`} aria-current={activeId === conversation.id ? 'true' : undefined}>
            <Avatar id={peer?.userId ?? conversation.id} name={label} group={group} online={!group && peer ? online.has(peer.userId) : undefined} />
            <span className="conversation-copy"><span className="conversation-top"><strong>{label}</strong><time dateTime={conversation.updatedAt}>{listTime(conversation.updatedAt)}</time></span><span className="conversation-bottom"><small>{group ? `${conversation.members.length} thành viên` : `@${peer?.username ?? ''}`}</small>{waiting > 0 && <UnreadBadge count={waiting} />}</span></span>
          </button>;
        })}
        {matchingContacts.map(person => <button key={person.id} className="conversation" onClick={() => void openDirect(person.id)} disabled={busy}>
          <Avatar id={person.id} name={person.displayName} online={online.has(person.id)} /><span className="conversation-copy"><strong>{person.displayName}</strong><small>@{person.username}, chưa nhắn tin</small></span>
        </button>)}
        {initialLoading && <ListSkeleton rows={6} label="Đang tải trò chuyện" />}
        {!initialLoading && !error && !visibleConversations.length && !matchingContacts.length && <p className="list-empty">{query.trim() ? 'Không tìm thấy người hoặc cuộc trò chuyện nào.' : conversationFilter === 'groups' ? 'Chưa có nhóm nào. Bấm biểu tượng thêm người ở trên để tạo nhóm.' : 'Chưa có ai khác trên máy chủ này. Khi có người đăng ký, bạn sẽ thấy họ ở đây.'}</p>}
      </div>
    </aside>

    <section className="chat-panel" aria-label="Cuộc trò chuyện">{active ? <>
      <header className="chat-header">
        <IconButton className="-mr-2 hidden max-[760px]:inline-flex" icon="back" iconSize={24} label="Quay lại danh sách trò chuyện" hint="Quay lại" onClick={closeChatView} />
        <Avatar id={activePeer?.userId ?? active.id} name={activeTitle} group={isGroup} online={isGroup ? undefined : peerOnline} />
        <div className="contact-copy"><h2 title={activeTitle}>{activeTitle}</h2><p>{isGroup ? `${active.members.length} thành viên` : peerOnline ? 'Đang trực tuyến' : 'Ngoại tuyến'}</p></div>
        <div className="header-actions">
          {!isGroup && <><IconButton className="text-primary-text" icon="call" iconSize={24} label="Gọi thoại" disabled={callDisabled} onClick={() => activePeer && void call.start(activePeer.userId, activeTitle, 'voice')} /><IconButton className="text-primary-text" icon="camera" iconSize={24} label="Gọi video" disabled={callDisabled} onClick={() => activePeer && void call.start(activePeer.userId, activeTitle, 'video')} /></>}
          {isGroup && isAdmin && <IconButton className="text-primary-text" icon="user-plus" iconSize={24} label="Thêm thành viên" onClick={addPeople} />}
          <IconButton className="hidden max-[1379px]:inline-flex" icon="panel" iconSize={24} label="Chi tiết cuộc trò chuyện" hint="Chi tiết" aria-expanded={infoOpen} onClick={() => setInfoOpen(p => !p)} />
        </div>
      </header>
      {connectionStatus === 'disconnected' && <p className="chat-offline" role="status"><Icon name="wifi-off" />Mất kết nối tới máy chủ, đang thử lại. Tạm thời chưa gọi được.</p>}
      <div className="messages" ref={scrollRef}>
        {messagesLoading && <div className="workspace-loading"><Spinner />Đang tải tin nhắn…</div>}
        {!messagesLoading && !messages.length && <div className="chat-empty"><Avatar id={activePeer?.userId ?? active.id} name={activeTitle} group={isGroup} size="lg" /><strong>{activeTitle}</strong><p>Chưa có tin nhắn. Gửi lời chào đầu tiên.</p></div>}
        {messages.map((message, index) => {
          const previous = messages[index - 1], next = messages[index + 1];
          const outgoing = message.senderId === userId, joined = continues(message, previous), last = !next || !continues(next, message);
          return <div key={message.id} className="message-item">
            {(!previous || !sameDay(new Date(previous.createdAt), new Date(message.createdAt))) && <p className="day-divider"><span>{dayLabel(message.createdAt)}</span></p>}
            <div className={`message-row ${outgoing ? 'outgoing' : 'incoming'}${joined ? ' joined' : ''}${last ? ' last' : ''}`}>
              {!outgoing && (last ? <Avatar id={message.senderId} name={message.senderName} size="sm" /> : <span className="avatar-space" />)}
              <div className="message-body">
                {!outgoing && isGroup && !joined && <strong className="message-sender">{message.senderName}</strong>}
                {message.type === 'FILE' && message.file ? <FileMessage file={message.file} state={downloads[message.file.id]} onDownload={() => void downloadFile(message.file!.id)} /> : <div className="bubble" title={new Date(message.createdAt).toLocaleString('vi-VN')}>{message.type === 'FILE' ? 'Tệp đính kèm không còn nữa.' : message.content}</div>}
                {last && <time dateTime={message.createdAt}>{timeOf(message.createdAt)}</time>}
              </div>
            </div>
          </div>;
        })}
        {typing && <p className="chat-typing" role="status"><i /><i /><i /><span className="sr-only">Đang nhập</span></p>}
      </div>
      {uploadState?.conversationId === active.id && <div className={`chat-attachment is-${uploadState.status}`} role="status"><FileIcon name={uploadState.name} /><div><strong>{uploadState.name}</strong><small className="numeric">{uploadState.status === 'complete' ? 'Đã gửi tệp' : uploadState.status === 'failed' ? uploadState.error : `${uploadState.percent ?? 0}%, ${formatFileSize(uploadState.loaded)} / ${formatFileSize(uploadState.total ?? 0)}`}</small>{uploadState.status === 'uploading' && <Progress value={uploadState.percent ?? null} aria-label={`Đang gửi ${uploadState.name}`} />}</div>{uploadState.status !== 'uploading' && <IconButton icon="x" iconSize={18} label="Đóng trạng thái tải lên" hint="Đóng" onClick={() => setUploadState(null)} />}</div>}
      {selectedFile && uploadState?.status !== 'uploading' && <div className="chat-attachment"><FileIcon name={selectedFile.name} /><div><strong>{selectedFile.name}</strong><small>{formatFileSize(selectedFile.size)}, sẵn sàng gửi</small></div><IconButton icon="x" iconSize={18} label="Bỏ tệp đính kèm" onClick={() => setSelectedFile(null)} disabled={sending} /></div>}
      <form className="composer" onSubmit={event => { event.preventDefault(); void sendMessage(); }}>
        <IconButton className="rounded-[15px] hover:bg-card dark:hover:bg-card" icon="paperclip" iconSize={24} label="Đính kèm tệp" onClick={() => fileInput.current?.click()} disabled={sending} />
        <textarea ref={composerInput} rows={1} value={draft} onChange={event => { const value = event.currentTarget.value; setDraft(value); setError(''); if (active) realtimeClient.send({ type: value ? 'chat.typing.start' : 'chat.typing.stop', payload: { conversationId: active.id } }); }} onKeyDown={event => { if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); if (!sending && (draft.trim() || selectedFile)) void sendMessage(); } }} maxLength={4000} placeholder="Nhập tin nhắn" aria-label="Tin nhắn" title="Enter để gửi, Shift + Enter để xuống dòng" />
        <input ref={fileInput} className="chat-file-picker" hidden type="file" onChange={event => { const file = event.currentTarget.files?.[0]; setSelectedFile(file ?? null); event.currentTarget.value = ''; }} aria-label="Chọn tệp" />
        <IconButton type="submit" variant="default" className="send-button rounded-[15px] disabled:bg-transparent disabled:text-muted-foreground" icon="send" label="Gửi tin nhắn" loading={sending} disabled={sending || (!draft.trim() && !selectedFile)} />
      </form>
    </> : <EmptyState icon="message" title="Chưa mở cuộc trò chuyện nào">Chọn một người trong danh sách, hoặc tạo nhóm để nhắn cho nhiều người.</EmptyState>}</section>

    <aside className="chat-info" aria-label="Chi tiết cuộc trò chuyện"><IconButton ref={infoClose} className="absolute top-3 right-3 hidden max-[1379px]:inline-flex" icon="x" label="Đóng chi tiết" hint="Đóng" onClick={() => setInfoOpen(false)} />{active ? <>
      <div className="detail-top"><Avatar id={activePeer?.userId ?? active.id} name={activeTitle} group={isGroup} size="xl" online={isGroup ? undefined : peerOnline} /><h2>{activeTitle}</h2><p>{isGroup ? `${active.members.length} thành viên` : `@${activePeer?.username ?? ''}`}</p></div>
      <Segmented className="mb-3.5 w-full *:flex-1" label="Nội dung chi tiết" value={rightTab} onChange={setRightTab} options={[{ value: 'details', label: isGroup ? 'Thành viên' : 'Liên hệ' }, { value: 'files', label: `Tệp (${sharedFiles.length})` }]} />
      {rightTab === 'files' ? <div className="shared-files">{sharedFiles.length ? sharedFiles.map(file => <button key={file.id} title={`Tải xuống ${file.name}`} onClick={() => void downloadFile(file.id, file.name)}><FileIcon name={file.name} /><span className="conversation-copy"><strong>{file.name}</strong><small>{formatFileSize(file.size)}, {file.senderName}</small></span><Icon name="download" /></button>) : <p className="list-empty">Chưa có tệp nào trong cuộc trò chuyện này.</p>}</div>
        : isGroup ? <div className="member-list">{active.members.map(member => <div className="member-row" key={member.userId}><Avatar id={member.userId} name={member.displayName} online={online.has(member.userId)} /><span className="conversation-copy"><strong>{member.displayName}</strong><small>{member.role === 'ADMIN' ? 'Quản trị viên' : 'Thành viên'}</small></span>{member.role === 'MEMBER' && isAdmin && <IconButton icon="x" iconSize={18} label={`Xóa ${member.displayName}`} hint="Xóa khỏi nhóm" onClick={() => { setRemoveError(''); setRemoving({ id: member.userId, name: member.displayName }); }} />}</div>)}{isAdmin && <Button variant="outline" className="mt-3 w-full" onClick={addPeople}><Icon name="user-plus" />Thêm thành viên</Button>}</div>
        : <dl className="data-list"><div><dt>Tên hiển thị</dt><dd>{activePeer?.displayName}</dd></div><div><dt>Tên đăng nhập</dt><dd>{activePeer?.username}</dd></div><div><dt>Trạng thái</dt><dd>{peerOnline ? 'Đang trực tuyến' : 'Ngoại tuyến'}</dd></div></dl>}
    </> : <p className="list-empty">Chọn cuộc trò chuyện để xem chi tiết.</p>}</aside>

    {groupModalOpen && <FormDialog title="Tạo nhóm mới" submitLabel="Tạo nhóm" busyLabel="Đang tạo…" busy={busy} disabled={!groupName.trim() || !groupMemberIds.length} error={groupCreateError} onSubmit={() => void createGroup()} onClose={() => { setGroupModalOpen(false); setGroupCreateError(''); }}>
      <Field><FieldLabel htmlFor="group-name">Tên nhóm</FieldLabel><Input id="group-name" value={groupName} onChange={event => { setGroupName(event.target.value); setGroupCreateError(''); }} maxLength={100} placeholder="Nhóm đồ án mạng" /></Field>
      <MemberPicker people={contacts} total={contacts.length} online={online} query={groupQuery} onQuery={setGroupQuery} searchLabel="Tìm thành viên" listLabel="Danh sách thành viên" emptyText="Không tìm thấy thành viên phù hợp." selected={groupMemberIds} onToggle={id => { setGroupMemberIds(toggleId(id)); setGroupCreateError(''); }} />
    </FormDialog>}
    {addMembersModalOpen && isGroup && <FormDialog title={`Thêm vào ${active?.name ?? 'nhóm'}`} submitLabel="Thêm thành viên" busyLabel="Đang thêm…" busy={busy} disabled={!addMemberIds.length} error={addMembersError} onSubmit={() => void addSelectedMembers()} onClose={() => { setAddMembersModalOpen(false); setAddMembersError(''); }}>
      <MemberPicker people={availablePeople} total={availablePeople.length} online={online} query={addMembersQuery} onQuery={setAddMembersQuery} searchLabel="Tìm thành viên cần thêm" listLabel="Danh sách thành viên chưa có trong nhóm" emptyText="Không còn ai phù hợp để thêm." selected={addMemberIds} onToggle={id => { setAddMemberIds(toggleId(id)); setAddMembersError(''); }} />
    </FormDialog>}
    {removing && <ConfirmDialog title="Xóa khỏi nhóm?" description={`${removing.name} sẽ không còn xem được tin nhắn và tệp trong nhóm này.`} confirmLabel="Xóa khỏi nhóm" busyLabel="Đang xóa…" busy={busy} error={removeError} onConfirm={() => void removePerson()} onClose={() => setRemoving(null)} />}
  </div>;
}
