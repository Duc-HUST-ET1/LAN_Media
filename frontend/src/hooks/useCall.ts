import { useCallback, useEffect, useRef, useState } from 'react';
import { realtimeClient, type RealtimeEvent } from '../api/RealtimeClient';

export type CallType = 'voice' | 'video';
export interface CallState { callId: string; peerId: string; peerName: string; type: CallType; phase: string; incoming: boolean; connectedAt?: number; }
const iceServers: RTCIceServer[] = (import.meta.env.VITE_ICE_SERVERS ?? 'stun:stun.l.google.com:19302').split(',').map((urls: string) => ({ urls: urls.trim() }));
export function useCall() {
  const [call, setCall] = useState<CallState | null>(null); const [local, setLocal] = useState<MediaStream | null>(null); const [remote, setRemote] = useState<MediaStream | null>(null); const [muted, setMuted] = useState(false); const [cameraOff, setCameraOff] = useState(false); const [error, setError] = useState(''); const [duration, setDuration] = useState(0);
  /** What the other person has switched off, as they report it. */
  const [peerMedia, setPeerMedia] = useState({ muted: false, cameraOff: false });
  /** Round-trip time of the connection in milliseconds. */
  const [latency, setLatency] = useState<number | null>(null);
  const channel = useRef<RTCDataChannel | null>(null); const own = useRef({ muted: false, cameraOff: false });
  const shareMedia = () => { if (channel.current?.readyState === 'open') channel.current.send(JSON.stringify(own.current)); };
  const peer = useRef<RTCPeerConnection | null>(null); const stream = useRef<MediaStream | null>(null); const pending = useRef<RTCIceCandidateInit[]>([]); const callRef = useRef<CallState | null>(null);
  const update = (value: CallState | null) => { callRef.current = value; setCall(value); };
  const cleanup = useCallback(() => { peer.current?.close(); peer.current = null; stream.current?.getTracks().forEach(track => track.stop()); stream.current = null; pending.current = []; channel.current = null; own.current = { muted: false, cameraOff: false }; setPeerMedia({ muted: false, cameraOff: false }); setLatency(null); setLocal(null); setRemote(null); setMuted(false); setCameraOff(false); }, []);
  const end = useCallback((notify = true) => { const current = callRef.current; if (notify && current) realtimeClient.send({ type: current.incoming ? 'call_reject' : 'end_call', payload: { callId: current.callId } }); cleanup(); update(null); }, [cleanup]);
  const getMedia = useCallback(async (type: CallType) => {
    if (typeof RTCPeerConnection === 'undefined') throw new Error('Trình duyệt này không hỗ trợ gọi. Hãy cập nhật, hoặc dùng Chrome, Edge, Firefox hay Safari bản mới.');
    if (!navigator.mediaDevices?.getUserMedia) {
      if (!window.isSecureContext) throw new Error('Mic và camera bị chặn vì trang chưa dùng HTTPS. Hãy mở LAN Media bằng địa chỉ https://.');
      throw new Error('Trình duyệt này không cho dùng mic và camera. Hãy dùng trình duyệt mới hơn và cấp quyền cho trang.');
    }
    try {
      const media = await navigator.mediaDevices.getUserMedia({ audio: true, video: type === 'video' }); stream.current = media; setLocal(media); return media;
    } catch (cause) {
      if (cause instanceof DOMException && cause.name === 'NotAllowedError') throw new Error('Bạn chưa cho phép dùng mic hoặc camera. Cấp quyền trên thanh địa chỉ của trình duyệt rồi gọi lại.');
      if (cause instanceof DOMException && cause.name === 'NotFoundError') throw new Error(type === 'video' ? 'Không tìm thấy camera hoặc mic trên thiết bị này.' : 'Không tìm thấy mic trên thiết bị này.');
      if (cause instanceof DOMException && (cause.name === 'NotReadableError' || cause.name === 'AbortError')) throw new Error('Camera hoặc mic đang được ứng dụng khác dùng. Đóng ứng dụng đó rồi gọi lại.');
      throw cause;
    }
  }, []);
  const startPeer = useCallback(async (type: CallType) => {
    const pc = new RTCPeerConnection({ iceServers }); peer.current = pc;
    // Both sides open the same channel, so no extra signalling is needed. Without it a switched-off camera is just a black picture.
    const state = pc.createDataChannel('media-state', { negotiated: true, id: 1 }); channel.current = state;
    state.onopen = shareMedia;
    state.onmessage = event => { try { const value = JSON.parse(String(event.data)) as { muted?: unknown; cameraOff?: unknown }; setPeerMedia({ muted: value.muted === true, cameraOff: value.cameraOff === true }); } catch { /* Not a message this version understands. */ } };
    const media = stream.current ?? await getMedia(type); media.getTracks().forEach(track => pc.addTrack(track, media));
    pc.ontrack = event => setRemote(event.streams[0] ?? new MediaStream([event.track]));
    pc.onicecandidate = event => { const active = callRef.current; if (event.candidate && active) realtimeClient.send({ type: 'ice_candidate', payload: { callId: active.callId, candidate: event.candidate.toJSON() } }); };
    pc.onconnectionstatechange = () => { const active = callRef.current; if (pc.connectionState === 'connected' && active) update({ ...active, phase: 'Connected', connectedAt: active.connectedAt ?? Date.now() }); else if (pc.connectionState === 'failed' || pc.connectionState === 'disconnected') { setError('Đường truyền cuộc gọi bị ngắt.'); end(); } };
    return pc;
  }, [end, getMedia]);
  useEffect(() => realtimeClient.subscribe((event: RealtimeEvent) => {
    const p = event.payload ?? {}; const active = callRef.current;
    if (event.type === 'call_error') { setError(event.error?.message ?? 'Không thực hiện được cuộc gọi.'); if (active?.callId) end(); else if (active && !active.incoming) { cleanup(); update(null); } return; }
    if (event.type === 'incoming_call' && typeof p.callId === 'string' && typeof p.callerId === 'string' && (p.callType === 'voice' || p.callType === 'video')) { update({ callId: p.callId, peerId: p.callerId, peerName: typeof p.callerName === 'string' ? p.callerName : p.callerId, type: p.callType, phase: 'Incoming call', incoming: true }); return; }
    if (!active) return;
    if (event.type === 'call_ringing' && typeof p.callId === 'string') { update({ ...active, callId: p.callId, phase: 'Ringing...' }); return; }
    if (p.callId !== active.callId) return;
    if (event.type === 'call_missed') { cleanup(); update(null); setError(active.incoming ? 'Bạn đã bỏ lỡ cuộc gọi.' : 'Không có phản hồi sau 50 giây. Cuộc gọi nhỡ.'); return; }
    if (event.type === 'call_accepted') { update({ ...active, incoming: false, phase: 'Connecting...' }); void (async () => { try { const pc = await startPeer(active.type); const offer = await pc.createOffer(); await pc.setLocalDescription(offer); realtimeClient.send({ type: 'webrtc_offer', payload: { callId: active.callId, description: offer } }); } catch (e) { setError(e instanceof Error ? e.message : 'Không thể bắt đầu cuộc gọi.'); end(); } })(); }
    if (event.type === 'webrtc_offer' && p.description) void (async () => { try { const pc = peer.current ?? await startPeer(active.type); await pc.setRemoteDescription(p.description as RTCSessionDescriptionInit); for (const candidate of pending.current.splice(0)) await pc.addIceCandidate(candidate); const answer = await pc.createAnswer(); await pc.setLocalDescription(answer); realtimeClient.send({ type: 'webrtc_answer', payload: { callId: active.callId, description: answer } }); update({ ...active, phase: 'Connecting...' }); } catch (e) { setError(e instanceof Error ? e.message : 'Không nối được cuộc gọi.'); end(); } })();
    if (event.type === 'webrtc_answer' && p.description) {
      const currentPeer = peer.current;
      if (!currentPeer || currentPeer.signalingState !== 'have-local-offer') return;
      void currentPeer.setRemoteDescription(p.description as RTCSessionDescriptionInit).then(async () => {
        for (const candidate of pending.current.splice(0)) {
          try { await currentPeer.addIceCandidate(candidate); } catch { /* Match the trickle path: discard an invalid ICE candidate without ending the call. */ }
        }
      }).catch((cause: unknown) => {
        const detail = cause instanceof Error ? `${cause.name}: ${cause.message}` : String(cause);
        setError(`Không nối được cuộc gọi: ${detail}`);
        end();
      });
    }
    if (event.type === 'ice_candidate' && p.candidate) { const candidate = p.candidate as RTCIceCandidateInit; if (peer.current?.remoteDescription) void peer.current.addIceCandidate(candidate).catch(() => undefined); else pending.current.push(candidate); }
    if (event.type === 'call_rejected' || event.type === 'call_ended') { cleanup(); update(null); if (event.type === 'call_rejected') setError('Đối phương đã từ chối cuộc gọi.'); }
  }), [cleanup, end, startPeer]);
  useEffect(() => realtimeClient.onStatus(status => { if (status === 'disconnected' && callRef.current) { setError('Mất kết nối tới máy chủ, cuộc gọi đã dừng.'); cleanup(); update(null); } }), [cleanup]);
  useEffect(() => {
    if (!error) return;
    const timer = window.setTimeout(() => setError(''), 10_000);
    return () => window.clearTimeout(timer);
  }, [error]);
  useEffect(() => { if (!call?.connectedAt) { setDuration(0); return; } const tick = () => setDuration(Math.floor((Date.now() - (call.connectedAt ?? Date.now())) / 1000)); tick(); const timer = window.setInterval(tick, 1000); return () => window.clearInterval(timer); }, [call?.connectedAt]);
  useEffect(() => {
    if (!call?.connectedAt) return;
    const measure = async () => {
      const report = await peer.current?.getStats().catch(() => undefined); if (!report) return;
      report.forEach((entry: RTCIceCandidatePairStats) => { if (entry.type === 'candidate-pair' && entry.nominated && entry.state === 'succeeded' && entry.currentRoundTripTime !== undefined) setLatency(entry.currentRoundTripTime * 1000); });
    };
    void measure(); const timer = window.setInterval(() => void measure(), 3000);
    return () => window.clearInterval(timer);
  }, [call?.connectedAt]);
  const start = useCallback(async (peerId: string, peerName: string, type: CallType) => { setError(''); update({ callId: '', peerId, peerName, type, phase: 'Calling...', incoming: false }); if (!realtimeClient.send({ type: 'call_user', payload: { targetId: peerId, callType: type } })) { update(null); setError('Chưa kết nối được tới máy chủ. Hãy thử lại sau giây lát.'); } }, []);
  const accept = useCallback(async () => { const active = callRef.current; if (!active) return; try { await getMedia(active.type); if (!realtimeClient.send({ type: 'call_accept', payload: { callId: active.callId } })) throw new Error('Chưa kết nối được tới máy chủ. Hãy thử lại sau giây lát.'); update({ ...active, incoming: false, phase: 'Connecting...' }); } catch (e) { setError(e instanceof Error ? e.message : 'Không mở được mic hoặc camera.'); realtimeClient.send({ type: 'call_reject', payload: { callId: active.callId } }); cleanup(); update(null); } }, [cleanup, getMedia]);
  const toggleMute = () => { const next = !muted; stream.current?.getAudioTracks().forEach(track => { track.enabled = !next; }); setMuted(next); own.current.muted = next; shareMedia(); };
  const toggleCamera = () => { const next = !cameraOff; stream.current?.getVideoTracks().forEach(track => { track.enabled = !next; }); setCameraOff(next); own.current.cameraOff = next; shareMedia(); };
  return { call, local, remote, muted, cameraOff, peerMedia, latency, error, duration, start, accept, reject: () => end(true), end, dismissError: () => setError(''), toggleMute, toggleCamera };
}
export type CallController = ReturnType<typeof useCall>;
