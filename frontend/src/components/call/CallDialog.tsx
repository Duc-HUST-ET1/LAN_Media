import { useEffect, useId, useRef, useState } from 'react';
import type { AuthUser } from '../../api/AuthApi';
import type { CallController } from '../../hooks/useCall';
import Icon from '../common/Icon';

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
function initials(name: string) { return name.trim().split(/\s+/).slice(-2).map(p => p[0]).join('').toUpperCase() || 'LM'; }
export default function CallDialog({ call, contacts }: { call: CallController; contacts: AuthUser[] }) {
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
  return <>
    {!active && call.error && <div className="call-error-toast" role="alert"><span>{call.error}</span><button aria-label="Đóng thông báo cuộc gọi" onClick={call.dismissError}><Icon name="x" size={18} /></button></div>}
    <dialog ref={dialog} className="call-dialog" aria-labelledby={titleId} onCancel={event => { event.preventDefault(); setConfirmEnd(p => !p); }}>
      <audio ref={audio} autoPlay />
      {active && <div className={`call-surface${video && !incoming ? ' call-surface--video' : ' call-surface--voice'}`}>
        <header className="call-header"><div className="call-header-identity"><span className="call-brand-icon"><Icon name={video ? 'camera' : 'call'} size={22} /></span><div><p className="call-eyebrow">LAN MEDIA · {video ? 'CUỘC GỌI VIDEO' : 'CUỘC GỌI THOẠI'}</p><div className="call-connection"><span className={connected ? 'connected' : ''} /><span role="status">{status}</span>{connected && <time>{duration}</time>}</div></div></div><button className="call-close" aria-label="Đóng cuộc gọi" onClick={() => setConfirmEnd(true)}><Icon name="x" size={20} /></button></header>
        {call.error && <div className="call-inline-error" role="alert">{call.error}</div>}
        {audioBlocked && <div className="call-audio-notice" role="status"><span>Trình duyệt đang chặn âm thanh.</span><button onClick={() => void toggleAudio()}>Bật âm thanh</button></div>}
        {confirmEnd ? <div className="call-confirm"><span className="call-confirm-icon"><Icon name="call" size={30} /></span><h2 id={titleId}>{incoming ? 'Từ chối cuộc gọi?' : 'Kết thúc cuộc gọi?'}</h2><p>{incoming ? 'Bạn có thể liên hệ lại từ trang Cuộc gọi.' : `Bạn đang trong cuộc gọi với ${name}.`}</p><div><button className="call-confirm-button" data-confirm-focus onClick={() => setConfirmEnd(false)}>Quay lại</button><button className="call-confirm-button danger" onClick={() => incoming ? call.reject() : call.end()}>{incoming ? 'Từ chối' : 'Kết thúc'}</button></div></div> : <>
          <div className={`call-stage${video && !incoming ? ' is-video' : ''}`}>
            {!(video && !incoming) && <div className="call-invitation"><span className="call-invitation-kicker">{incoming ? 'MỘT KẾT NỐI ĐANG ĐẾN' : 'KHÔNG GIAN TRÒ CHUYỆN'}</span><p>Gần nhau.<br /><span>Qua từng cuộc gọi.</span></p><div className="call-invitation-note"><Icon name="wifi" size={16} />Kết nối trong mạng nội bộ của bạn</div></div>}
            {video && !incoming && <video ref={remoteVideo} autoPlay playsInline muted className="call-main-video" hidden={!remoteHasVideo} aria-label={`Video của ${name}`} />}
            <div className={`call-identity${video && !incoming && remoteHasVideo ? ' over-video' : ''}`}>
              {!(video && !incoming && remoteHasVideo) && <div className={`call-avatar${!connected ? ' is-ringing' : ''}`} aria-hidden="true">{initials(name)}</div>}
              <h2 id={titleId}>{name}</h2>
              {!(video && !incoming && remoteHasVideo) && <p>{incoming ? `muốn gọi ${video ? 'video' : 'thoại'} cho bạn` : connected ? video ? 'Đang chờ hình ảnh từ đối phương' : 'Cuộc gọi đang diễn ra' : phase.includes('connecting') ? 'Đang thiết lập cuộc gọi…' : 'Đang chờ đối phương trả lời'}</p>}
            </div>
            {video && !incoming && <div className="call-local-preview"><video ref={localVideo} autoPlay playsInline muted hidden={call.cameraOff || !localHasVideo} aria-label="Video của bạn" />{(call.cameraOff || !localHasVideo) && <div className="call-local-fallback"><Icon name={call.cameraOff ? 'video-off' : 'user'} size={25} /><span>{call.cameraOff ? 'Camera đã tắt' : 'Camera chưa sẵn sàng'}</span></div>}<span className="call-local-label">Bạn{call.muted ? ' · Mic đã tắt' : ''}</span></div>}
          </div>
          <footer className="call-footer"><span className="call-footer-note"><Icon name={video ? 'camera' : 'call'} size={15} />{video ? 'Không gian video' : 'Không gian thoại'}</span>{incoming ? <div className="call-controls incoming">
            <button className="call-control end" onClick={call.reject}><span><Icon name="call" /></span><small>Từ chối</small></button><button className="call-control accept" data-call-focus onClick={() => void accept()} disabled={accepting}><span>{accepting ? <i className="loading-spinner" /> : <Icon name={video ? 'camera' : 'call'} />}</span><small>{accepting ? 'Đang nhận…' : 'Trả lời'}</small></button>
          </div> : <div className="call-controls">
            <button className={`call-control${call.muted ? ' off' : ''}`} disabled={!localAudio} onClick={call.toggleMute} aria-pressed={call.muted} aria-label={call.muted ? 'Bật mic' : 'Tắt mic'}><span><Icon name="mic" />{call.muted && <i className="control-slash" />}</span><small>{call.muted ? 'Bật mic' : 'Tắt mic'}</small></button>
            {video && <button className={`call-control${call.cameraOff ? ' off' : ''}`} disabled={!localCamera} onClick={call.toggleCamera} aria-pressed={call.cameraOff} aria-label={call.cameraOff ? 'Bật camera' : 'Tắt camera'}><span><Icon name={call.cameraOff ? 'video-off' : 'camera'} /></span><small>{call.cameraOff ? 'Bật camera' : 'Tắt camera'}</small></button>}
            <button className={`call-control${audioMuted ? ' off' : ''}`} disabled={!call.remote} onClick={() => void toggleAudio()} aria-pressed={audioMuted} aria-label={audioMuted || audioBlocked ? 'Bật âm thanh' : 'Tắt âm thanh'}><span><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="m11 5-6 4H2v6h3l6 4V5ZM15 8a6 6 0 0 1 0 8M18 5a10 10 0 0 1 0 14" /></svg>{audioMuted && <i className="control-slash" />}</span><small>{audioMuted ? 'Bật âm thanh' : 'Âm thanh'}</small></button>
            <button className="call-control end" data-call-focus onClick={() => call.end()}><span><Icon name="call" /></span><small>Kết thúc</small></button>
          </div>}</footer>
        </>}
      </div>}
    </dialog>
  </>;
}
