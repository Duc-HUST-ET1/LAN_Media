import { useEffect, useRef, useState } from 'react';
import { Dialog as DialogPrimitive } from '@base-ui/react/dialog';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogDescription, DialogOverlay, DialogPortal, DialogTitle } from '@/components/ui/dialog';
import { Spinner } from '@/components/ui/spinner';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import type { AuthUser } from '../../api/AuthApi';
import type { CallController } from '../../hooks/useCall';
import Avatar from '../common/Avatar';
import ConfirmDialog from '../common/ConfirmDialog';
import Icon, { type IconName } from '../common/Icon';
import { CallTile, StreamVideo } from './CallTile';
import { useCornerSnap } from './useCornerSnap';
import { useSpeaking } from './useSpeaking';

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
function useFullscreen() {
  const [full, setFull] = useState(false);
  useEffect(() => { const change = () => setFull(!!document.fullscreenElement); document.addEventListener('fullscreenchange', change); return () => document.removeEventListener('fullscreenchange', change); }, []);
  return { full, toggle: () => { void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => undefined); } };
}
function CallButton({ icon, label, off, tone, ...props }: { icon: IconName; label: string; off?: boolean; tone?: 'end'; disabled?: boolean; onClick: () => void }) {
  return <Tooltip><TooltipTrigger render={<button type="button" className={`call-button${off ? ' is-off' : ''}${tone ? ` is-${tone}` : ''}`} aria-label={label} aria-pressed={off} {...props} />}>
    <span><Icon name={icon} size={24} weight="fill" /></span><small aria-hidden="true">{label}</small>
  </TooltipTrigger><TooltipContent className="call-tip" sideOffset={8}>{label}</TooltipContent></Tooltip>;
}
function Quality({ latency }: { latency: number }) {
  const [icon, word] = latency < 80 ? ['signal-full', 'tốt'] as const : latency < 250 ? ['signal-medium', 'trung bình'] as const : ['signal-low', 'yếu'] as const;
  const time = latency < 1 ? '<1 ms' : `${Math.round(latency)} ms`;
  return <span className={`call-quality is-${icon}`} title={`Đường truyền ${word}, độ trễ ${time}`}><Icon name={icon} size={20} weight="fill" /><span className="sr-only">Đường truyền {word}, độ trễ </span><span className="numeric">{time}</span></span>;
}

export default function CallDialog({ call, self, contacts }: { call: CallController; self: AuthUser; contacts: AuthUser[] }) {
  const active = call.call;
  const isOpen = !!active, incoming = !!active?.incoming, video = active?.type === 'video', connected = !!active?.connectedAt;
  const name = contacts.find(p => p.id === active?.peerId)?.displayName ?? active?.peerName ?? 'Thành viên LAN';
  const popup = useRef<HTMLDivElement>(null);
  const audio = useRef<HTMLAudioElement>(null);
  const [audioMuted, setAudioMuted] = useState(false);
  const [audioBlocked, setAudioBlocked] = useState(false);
  const [accepting, setAccepting] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const { error: callError, dismissError } = call;
  useEffect(() => { if (!isOpen && callError) { toast.error(callError, { id: 'call-error' }); dismissError(); } }, [isOpen, callError, dismissError]);
  useEffect(() => { setAudioMuted(false); setAudioBlocked(false); setConfirmEnd(false); setAccepting(false); if (!isOpen && document.fullscreenElement) void document.exitFullscreen().catch(() => undefined); }, [isOpen]);
  // The button that starts a call is disabled while it lasts, which drops its focus, so the dialog cannot give it back.
  const lastFocused = useRef<HTMLElement | null>(null);
  useEffect(() => { if (isOpen) return; const remember = (event: FocusEvent) => { lastFocused.current = event.target as HTMLElement; }; document.addEventListener('focusin', remember); return () => document.removeEventListener('focusin', remember); }, [isOpen]);
  const outgoing = useRef(false);
  useEffect(() => {
    if (!isOpen) return;
    outgoing.current = !incoming; const previous = lastFocused.current;
    return () => { if (outgoing.current) window.setTimeout(() => { if (previous?.isConnected && document.activeElement === document.body) previous.focus({ preventScroll: true }); }, 60); };
    // Only how the call began matters, not that it was answered later.
  }, [isOpen]);
  const preview = useCornerSnap<HTMLDivElement>();
  const fullscreen = useFullscreen();
  const remoteHasVideo = useVideoAvailable(call.remote) && !call.peerMedia.cameraOff;
  const localHasVideo = useVideoAvailable(call.local) && !call.cameraOff;
  const selfSpeaking = useSpeaking(call.local, connected && !call.muted);
  const peerSpeaking = useSpeaking(call.remote, connected && !call.peerMedia.muted);
  useEffect(() => {
    const element = audio.current;
    let cancelled = false;
    if (element) {
      element.srcObject = call.remote; element.muted = audioMuted;
      if (call.remote) void element.play().then(() => { if (!cancelled) setAudioBlocked(false); }).catch(() => { if (!cancelled) setAudioBlocked(true); });
    }
    return () => { cancelled = true; if (element) element.srcObject = null; };
  }, [call.remote, audioMuted]);
  async function toggleAudio() {
    const element = audio.current; if (!element) return;
    if (audioMuted || audioBlocked) { element.muted = false; setAudioMuted(false); try { await element.play(); setAudioBlocked(false); } catch { setAudioBlocked(true); } }
    else { element.muted = true; setAudioMuted(true); }
  }
  async function accept() { if (accepting) return; setAccepting(true); try { await call.accept(); } finally { setAccepting(false); } }
  const phase = active?.phase.toLowerCase() ?? '';
  const status = connected ? 'Đã kết nối' : phase.includes('connecting') ? 'Đang kết nối…' : phase.includes('ringing') ? 'Đang đổ chuông…' : 'Đang gọi…';
  const duration = `${String(Math.floor(call.duration / 60)).padStart(2, '0')}:${String(call.duration % 60).padStart(2, '0')}`;
  const localAudio = !!call.local?.getAudioTracks().some(track => track.readyState === 'live');
  const localCamera = !!call.local?.getVideoTracks().some(track => track.readyState === 'live');
  const speakerOff = audioMuted || audioBlocked;
  return <>
    <audio ref={audio} autoPlay />
    {/* Only Escape asks to close it: a stray click must not end a call. Focus goes to the window, not to a button, so typing in a chat cannot answer a call. */}
    {active && <Dialog open onOpenChange={(open, details) => { if (!open && details.reason === 'escape-key') setConfirmEnd(true); }}>
      <DialogPortal>
        {incoming ? <>
          <DialogOverlay className="max-[760px]:hidden" />
          <DialogPrimitive.Popup ref={popup} initialFocus={popup} className="call-incoming">
            <div className="call-ringing"><Avatar id={active.peerId} name={name} size="xl" /></div>
            <div className="call-who"><DialogTitle className="call-name text-2xl">{name}</DialogTitle><DialogDescription className="call-kind text-base text-[#aebcd4]"><Icon name={video ? 'camera' : 'call'} weight="fill" />{video ? 'Cuộc gọi video đến' : 'Cuộc gọi thoại đến'}</DialogDescription></div>
            <div className="call-answer">
              <Button size="lg" className="bg-[#d92b45] hover:bg-[#bb1f38] max-[760px]:h-[60px] max-[760px]:rounded-[20px]" onClick={call.reject}><Icon name="phone-end" size={24} weight="fill" /><span>Từ chối</span></Button>
              <Button size="lg" className="bg-[#12784a] hover:bg-[#0e623c] max-[760px]:h-[60px] max-[760px]:rounded-[20px]" disabled={accepting} onClick={() => void accept()}>{accepting ? <Spinner /> : <Icon name={video ? 'camera' : 'call'} size={24} weight="fill" />}<span>{accepting ? 'Đang mở…' : 'Trả lời'}</span></Button>
            </div>
          </DialogPrimitive.Popup>
        </> : <DialogPrimitive.Popup ref={popup} initialFocus={popup} className="call-window">
          <div className="call-stage">
            {(call.error || audioBlocked) && <div className="call-notices">
              {call.error && <div role="alert"><Icon name="warning" /><span>{call.error}</span></div>}
              {audioBlocked && <div role="status"><Icon name="speaker-off" /><span>Trình duyệt đang chặn âm thanh.</span><Button size="sm" onClick={() => void toggleAudio()}>Bật âm thanh</Button></div>}
            </div>}
            {!connected ? <div className="call-waiting">
              <div className="call-ringing"><Avatar id={active.peerId} name={name} size="xl" /></div>
              <div className="call-who"><DialogTitle className="call-name text-2xl">{name}</DialogTitle><p className="call-kind" role="status">{status}</p></div>
            </div> : video ? <CallTile id={active.peerId} name={name} label={name} speaking={peerSpeaking} muted={call.peerMedia.muted} note={call.peerMedia.cameraOff ? 'Camera đang tắt' : 'Đang chờ hình ảnh'}>
              <StreamVideo stream={call.remote} hidden={!remoteHasVideo} className="call-main-video" label={`Video của ${name}`} />
            </CallTile> : <div className="call-pair">
              <CallTile id={active.peerId} name={name} label={name} speaking={peerSpeaking} muted={call.peerMedia.muted} />
              <CallTile id={self.id} name={self.displayName} label="Bạn" speaking={selfSpeaking} muted={call.muted} />
            </div>}
            {video && call.local && <div ref={preview} className={`call-self${selfSpeaking ? ' is-speaking' : ''}`} role="button" tabIndex={0} aria-label="Khung hình của bạn, bấm để chuyển góc" title="Kéo hoặc bấm để chuyển góc">
              <StreamVideo stream={call.local} hidden={!localHasVideo} mirrored label="Video của bạn" />
              {!localHasVideo && <div className="call-self-off"><Icon name="video-off" size={24} weight="fill" /><span>{call.cameraOff ? 'Camera đã tắt' : 'Camera chưa sẵn sàng'}</span></div>}
              {call.muted && <span className="call-self-muted"><Icon name="mic-off" size={14} weight="fill" /></span>}
            </div>}
          </div>
          <div className="call-info">{connected && <><DialogTitle className="call-info-name">{name}</DialogTitle><span className="sr-only" role="status">{status}</span><time>{duration}</time></>}</div>
          <div className="call-controls">
            <CallButton icon={call.muted ? 'mic-off' : 'mic'} label={call.muted ? 'Bật mic' : 'Tắt mic'} off={call.muted} disabled={!localAudio} onClick={call.toggleMute} />
            {video && <CallButton icon={call.cameraOff ? 'video-off' : 'camera'} label={call.cameraOff ? 'Bật camera' : 'Tắt camera'} off={call.cameraOff} disabled={!localCamera} onClick={call.toggleCamera} />}
            <CallButton icon={speakerOff ? 'speaker-off' : 'speaker'} label={speakerOff ? 'Bật loa' : 'Tắt loa'} off={speakerOff} disabled={!call.remote} onClick={() => void toggleAudio()} />
            <CallButton icon="phone-end" label="Kết thúc" tone="end" onClick={() => call.end()} />
          </div>
          <div className="call-tools">
            {connected && call.latency !== null && <Quality latency={call.latency} />}
            {video && document.fullscreenEnabled && <Tooltip><TooltipTrigger render={<button type="button" className="call-tool" aria-label={fullscreen.full ? 'Thoát toàn màn hình' : 'Toàn màn hình'} onClick={fullscreen.toggle} />}><Icon name={fullscreen.full ? 'shrink' : 'expand'} size={22} /></TooltipTrigger><TooltipContent className="call-tip" sideOffset={8}>{fullscreen.full ? 'Thoát toàn màn hình' : 'Toàn màn hình'}</TooltipContent></Tooltip>}
          </div>
        </DialogPrimitive.Popup>}
        {confirmEnd && <ConfirmDialog title={incoming ? 'Từ chối cuộc gọi?' : 'Kết thúc cuộc gọi?'} description={incoming ? `${name} sẽ được báo là bạn đã từ chối.` : `Cuộc gọi với ${name} vẫn đang tiếp tục.`} cancelLabel="Quay lại" confirmLabel={incoming ? 'Từ chối' : 'Kết thúc'} onConfirm={() => incoming ? call.reject() : call.end()} onClose={() => setConfirmEnd(false)} />}
      </DialogPortal>
    </Dialog>}
  </>;
}
