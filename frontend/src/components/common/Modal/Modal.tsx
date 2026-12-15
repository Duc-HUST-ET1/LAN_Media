import { useEffect, useRef, type ReactNode } from 'react';
import './Modal.css';
export default function Modal({ children, labelledBy, onClose, className = '', busy = false }: { children: ReactNode; labelledBy: string; onClose: () => void; className?: string; busy?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const dialog = ref.current; const previous = document.activeElement as HTMLElement | null; if (!dialog) return; dialog.showModal(); return () => { dialog.close(); if (previous?.isConnected) previous.focus(); }; }, []);
  return <dialog ref={ref} className={`app-modal ${className}`} aria-labelledby={labelledBy} onCancel={event => { event.preventDefault(); if (!busy) onClose(); }} onClick={event => { if (event.target === event.currentTarget && !busy) { const bounds = event.currentTarget.getBoundingClientRect(); if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) onClose(); } }}>{children}</dialog>;
}
