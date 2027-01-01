import { useEffect, useId, useRef, useState } from 'react';
import type { AuthUser } from '../../api/AuthApi';
import type { CallController } from '../../hooks/useCall';
import Avatar from '../common/Avatar';
import Icon from '../common/Icon';
import { useCornerSnap } from './useCornerSnap';

function useVideoAvailable(stream: MediaStream | null) {
  const [available, setAvailable] = useState(false);
  useEffect(() => {
    if (!stream) { setAvailable(false); return; }
    const observed = new Set<MediaStreamTrack>();
    const update = () => {
      for (const track of stream.getVideoTracks()) if (!observed.has(track)) { observed.add(track); track.addEventListener('mute', update); track.addEventListener('unmute', update); track.addEventListener('ended', update); }
      setAvailable(stream.getVideoTracks().some(track => track.readyState === 'live' && !track.muted && track.enabled));
    };
    stream.addEventListener('addtrack', update); stream.addEventListener('removetrack', update); update();
    return () => { stream.removeEventListener('addtrack', update); stream.removeEventListener('removetrack', update); for (const track of observed) { track.removeEventListener('mute', update); track.removeEventListener('unmute', update); track.removeEventListener('ended', update); } };
  }, [stream]);
  return available;
}
export default function CallDialog({ call, self, contacts }: { call: CallController; self: AuthUser; contacts: AuthUser[] }) {
  const active = call.call;
  const isOpen = !!active;
  const incoming = !!active?.incoming;
  const video = active?.type === 'video';
  const connected = !!active?.connectedAt;
  const name = contacts.find(p => p.id === active?.peerId)?.displayName ?? active?.peerName ?? 'Thành viên LAN';
  const dialog = useRef<HTMLDialogElement>(null);
  const localVideo = useRef<HTMLVideoElement>(null);
  const remoteVideo = useRef<HTMLVideoElement>(null);
  const audio = useRef<HTMLAudioElement>(null);
  const [audioMuted, setAudioMuted] = useState(false);
  const [audioBlocked, setAudioBlocked] = useState(false);
  const [accepting, setAccepting] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const titleId = useId();
  const preview = useCornerSnap<HTMLDivElement>();
  const remoteHasVideo = useVideoAvailable(call.remote);
  const localHasVideo = useVideoAvailable(call.local);
  useEffect(() => {
    const element = dialog.current;
    if (!element || !isOpen) return;
    const previous = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    setAudioMuted(false); setAudioBlocked(false); setConfirmEnd(false); setAccepting(false);
    if (!element.open) element.showModal();
    return () => { element.close(); document.body.style.overflow = overflow; if (previous?.isConnected) previous.focus({ preventScroll: true }); };
  }, [isOpen]);
  useEffect(() => {
    const frame = requestAnimationFrame(() => dialog.current?.querySelector<HTMLButtonElement>(confirmEnd ? '[data-confirm-focus]' : '[data-call-focus]')?.focus({ preventScroll: true }));
    return () => cancelAnimationFrame(frame);
  }, [confirmEnd, incoming, isOpen]);
  useEffect(() => {
    const element = localVideo.current;
    if (element) { element.srcObject = call.local; if (call.local) void element.play().catch(() => undefined); }
    return () => { if (element) element.srcObject = null; };
  }, [call.local, incoming, video, isOpen, confirmEnd]);
  useEffect(() => {
    const element = remoteVideo.current;
    if (element) { element.srcObject = call.remote; if (call.remote) void element.play().catch(() => undefined); }
    return () => { if (element) element.srcObject = null; };
  }, [call.remote, incoming, video, isOpen, confirmEnd]);
  useEffect(() => {
    const element = audio.current;
    let cancelled = false;
    if (element) {
      element.srcObject = call.remote; element.muted = audioMuted;
      if (call.remote) void element.play().then(() => { if (!cancelled) setAudioBlocked(false); }).catch(() => { if (!cancelled) setAudioBlocked(true); });
    }
    return () => { cancelled = true; if (element) element.srcObject = null; };
  }, [call.remote, audioMuted, isOpen]);
  async function toggleAudio() {
    const element = audio.current; if (!element) return;
    if (audioMuted || audioBlocked) { element.muted = false; setAudioMuted(false); try { await element.play(); setAudioBlocked(false); } catch { setAudioBlocked(true); } }
    else { element.muted = true; setAudioMuted(true); }
  }
  async function accept() { if (accepting) return; setAccepting(true); try { await call.accept(); } finally { setAccepting(false); } }
  const phase = active?.phase.toLowerCase() ?? '';
  const status = incoming ? 'Cuộc gọi đến' : connected ? 'Đã kết nối' : phase.includes('ringing') ? 'Đang đổ chuông…' : phase.includes('connecting') ? 'Đang kết nối…' : 'Đang gọi…';
  const duration = `${String(Math.floor(call.duration / 60)).padStart(2, '0')}:${String(call.duration % 60).padStart(2, '0')}`;
  const localAudio = !!call.local?.getAudioTracks().some(track => track.readyState === 'live');
  const localCamera = !!call.local?.getVideoTracks().some(track => track.readyState === 'live');
  const inVideo = video && !incoming;
  const showingVideo = inVideo && remoteHasVideo;
  const lineState = connected ? 'connected' : phase.includes('connecting') ? 'connecting' : incoming ? 'incoming' : 'ringing';
  return <>
    {!active && call.error && <div className="toast call-error-toast" role="alert"><Icon name="phone-missed" /><span>{call.error}</span><button className="icon-button" aria-label="Đóng thông báo cuộc gọi" onClick={call.dismissError}><Icon name="x" size={18} /></button></div>}
    <dialog ref={dialog} className="call-dialog" aria-labelledby={titleId} onCancel={event => { event.preventDefault(); setConfirmEnd(p => !p); }}>
      <audio ref={audio} autoPlay />
      {active && <div className={`call-surface${showingVideo ? ' has-video' : ''}`}>
        {confirmEnd ? <div className="call-confirm">
          <h2 id={titleId}>{incoming ? 'Từ chối cuộc gọi?' : 'Kết thúc cuộc gọi?'}</h2>
          <p>{incoming ? `${name} sẽ được báo là bạn đã từ chối.` : `Cuộc gọi với ${name} vẫn đang tiếp tục.`}</p>
          <div><button className="call-text-button" data-confirm-focus onClick={() => setConfirmEnd(false)}>Quay lại</button><button className="call-text-button danger" onClick={() => incoming ? call.reject() : call.end()}>{incoming ? 'Từ chối' : 'Kết thúc'}</button></div>
        </div> : <>
          {inVideo && <video ref={remoteVideo} autoPlay playsInline muted className="call-main-video" hidden={!remoteHasVideo} aria-label={`Video của ${name}`} />}
          <header className="call-header">
            <div className="call-status"><Icon name={video ? 'camera' : 'call'} size={22} weight="fill" /><span role="status">{status}</span>{connected && <time>{duration}</time>}</div>
            <button className="call-close" aria-label="Đóng cuộc gọi" onClick={() => setConfirmEnd(true)}><Icon name="x" size={22} /></button>
          </header>
          {(call.error || audioBlocked) && <div className="call-notices">
            {call.error && <div className="call-notice" role="alert"><Icon name="warning" /><span>{call.error}</span></div>}
            {audioBlocked && <div className="call-notice" role="status"><Icon name="speaker-off" /><span>Trình duyệt đang chặn âm thanh.</span><button onClick={() => void toggleAudio()}>Bật âm thanh</button></div>}
          </div>}
          <div className={`call-stage is-${lineState}`}>
            {!showingVideo && <div className="call-line" aria-hidden="true">
              <Avatar id={self.id} name={self.displayName} size="lg" />
              <span className="call-wire"><i /></span>
              <Avatar id={active.peerId} name={name} size="xl" />
            </div>}
            <div className="call-identity">
              <h2 id={titleId}>{name}</h2>
              {!showingVideo && <p>{incoming ? `đang gọi ${video ? 'video' : 'thoại'} cho bạn` : connected ? video ? 'Đang chờ hình ảnh từ đối phương' : 'Hai bạn đang nói chuyện' : phase.includes('connecting') ? 'Đang nối đường truyền' : 'Đang chờ trả lời'}</p>}
            </div>
          </div>
          {inVideo && <div ref={preview} className="call-local-preview" role="button" tabIndex={0} aria-label="Khung hình của bạn, bấm để chuyển góc" title="Kéo hoặc bấm để chuyển góc">
            <video ref={localVideo} autoPlay playsInline muted hidden={call.cameraOff || !localHasVideo} aria-label="Video của bạn" />
            {(call.cameraOff || !localHasVideo) && <div className="call-local-fallback"><Icon name={call.cameraOff ? 'video-off' : 'user'} size={28} /><span>{call.cameraOff ? 'Camera đã tắt' : 'Camera chưa sẵn sàng'}</span></div>}
            {call.muted && <span className="call-local-muted"><Icon name="mic-off" size={16} weight="fill" /></span>}
          </div>}
          <footer className="call-footer">{incoming ? <div className="call-controls incoming">
            <button className="call-control end" onClick={call.reject}><span><Icon name="phone-end" size={30} weight="fill" /></span><small>Từ chối</small></button>
            <button className="call-control accept" data-call-focus onClick={() => void accept()} disabled={accepting}><span>{accepting ? <i className="loading-spinner" /> : <Icon name={video ? 'camera' : 'call'} size={30} weight="fill" />}</span><small>{accepting ? 'Đang nhận…' : 'Trả lời'}</small></button>
          </div> : <div className="call-controls">
            <button className={`call-control${call.muted ? ' off' : ''}`} disabled={!localAudio} onClick={call.toggleMute} aria-pressed={call.muted} aria-label={call.muted ? 'Bật mic' : 'Tắt mic'}><span><Icon name={call.muted ? 'mic-off' : 'mic'} size={26} weight="fill" /></span><small>{call.muted ? 'Bật mic' : 'Tắt mic'}</small></button>
            {video && <button className={`call-control${call.cameraOff ? ' off' : ''}`} disabled={!localCamera} onClick={call.toggleCamera} aria-pressed={call.cameraOff} aria-label={call.cameraOff ? 'Bật camera' : 'Tắt camera'}><span><Icon name={call.cameraOff ? 'video-off' : 'camera'} size={26} weight="fill" /></span><small>{call.cameraOff ? 'Bật camera' : 'Tắt camera'}</small></button>}
            <button className={`call-control${audioMuted ? ' off' : ''}`} disabled={!call.remote} onClick={() => void toggleAudio()} aria-pressed={audioMuted} aria-label={audioMuted || audioBlocked ? 'Bật loa' : 'Tắt loa'}><span><Icon name={audioMuted || audioBlocked ? 'speaker-off' : 'speaker'} size={26} weight="fill" /></span><small>{audioMuted || audioBlocked ? 'Bật loa' : 'Tắt loa'}</small></button>
            <button className="call-control end" data-call-focus onClick={() => call.end()}><span><Icon name="phone-end" size={28} weight="fill" /></span><small>Kết thúc</small></button>
          </div>}</footer>
        </>}
      </div>}
    </dialog>
  </>;
}
