import { useEffect, useRef, type ReactNode } from 'react';
import { cn } from '@/lib/utils';
import Avatar, { wireOf } from '../common/Avatar';
import Icon from '../common/Icon';

/** A muted picture: the sound is played once, by the call itself. */
export function StreamVideo({ stream, label, className, mirrored, hidden }: { stream: MediaStream | null; label: string; className?: string; mirrored?: boolean; hidden?: boolean }) {
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const element = video.current; if (!element) return;
    element.srcObject = stream; if (stream) void element.play().catch(() => undefined);
    return () => { element.srcObject = null; };
  }, [stream]);
  // Fills the tile, unless that would cut away most of the picture (a phone held upright, seen on a laptop).
  useEffect(() => {
    const element = video.current; if (!element) return;
    const fit = () => { const box = element.parentElement; if (!box || !element.videoWidth || !box.clientHeight) return; const ratio = (element.videoWidth / element.videoHeight) / (box.clientWidth / box.clientHeight); element.style.objectFit = mirrored || (ratio > 0.6 && ratio < 1.65) ? 'cover' : 'contain'; };
    const observer = new ResizeObserver(fit); if (element.parentElement) observer.observe(element.parentElement);
    element.addEventListener('resize', fit); element.addEventListener('loadedmetadata', fit); fit();
    return () => { observer.disconnect(); element.removeEventListener('resize', fit); element.removeEventListener('loadedmetadata', fit); };
  }, [mirrored]);
  return <video ref={video} autoPlay playsInline muted hidden={hidden} aria-label={label} className={cn('call-video', mirrored && 'is-mirrored', className)} />;
}

/** One person in the call, on the colour of their wire. */
export function CallTile({ id, name, label, speaking, muted, note, children }: { id: string; name: string; label: string; speaking: boolean; muted: boolean; note?: string; children?: ReactNode }) {
  return <div className={`call-tile wire-${wireOf(id)}${speaking ? ' is-speaking' : ''}`}>
    <div className="call-tile-person"><Avatar id={id} name={name} size="xl" />{note && <p>{note}</p>}</div>
    {children}
    <div className="call-tile-label">{muted && <Icon name="mic-off" size={16} weight="fill" />}<span>{label}</span>{muted && <span className="sr-only"> đang tắt mic</span>}</div>
  </div>;
}
