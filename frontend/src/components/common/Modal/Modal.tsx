import { useEffect, useRef, type PointerEvent, type ReactNode } from 'react';
import './Modal.css';
export default function Modal({ children, labelledBy, onClose, className = '', busy = false }: { children: ReactNode; labelledBy: string; onClose: () => void; className?: string; busy?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const drag = useRef<{ id: number; startY: number; lastY: number; lastTime: number; velocity: number } | null>(null);
  useEffect(() => { const dialog = ref.current; const previous = document.activeElement as HTMLElement | null; if (!dialog) return; dialog.showModal(); return () => { dialog.close(); if (previous?.isConnected) previous.focus(); }; }, []);
  // On phones the dialog is a sheet: pull the handle down, or flick it, to close. The close and cancel buttons do the same.
  function grab(event: PointerEvent<HTMLDivElement>) {
    if (busy || drag.current || !ref.current) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { id: event.pointerId, startY: event.clientY, lastY: event.clientY, lastTime: event.timeStamp, velocity: 0 };
    ref.current.style.transition = 'none';
  }
  function pull(event: PointerEvent<HTMLDivElement>) {
    const current = drag.current;
    if (!current || current.id !== event.pointerId || !ref.current) return;
    const elapsed = event.timeStamp - current.lastTime;
    if (elapsed > 0) current.velocity = (event.clientY - current.lastY) / elapsed;
    current.lastY = event.clientY; current.lastTime = event.timeStamp;
    const distance = event.clientY - current.startY;
    ref.current.style.transform = `translateY(${distance > 0 ? distance : distance * 0.15}px)`;
  }
  function release(event: PointerEvent<HTMLDivElement>) {
    const current = drag.current, dialog = ref.current;
    if (!current || current.id !== event.pointerId || !dialog) return;
    drag.current = null;
    const projected = event.clientY - current.startY + current.velocity * 100;
    dialog.style.transition = 'transform .24s cubic-bezier(.2, .9, .3, 1)';
    if (event.type === 'pointerup' && projected > dialog.offsetHeight * 0.4) onClose();
    else dialog.style.transform = '';
  }
  return <dialog ref={ref} className={`app-modal ${className}`} aria-labelledby={labelledBy} onCancel={event => { event.preventDefault(); if (!busy) onClose(); }} onClick={event => { if (event.target === event.currentTarget && !busy) { const bounds = event.currentTarget.getBoundingClientRect(); if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) onClose(); } }}><div className="modal-grab" aria-hidden="true" onPointerDown={grab} onPointerMove={pull} onPointerUp={release} onPointerCancel={release} />{children}</dialog>;
}
