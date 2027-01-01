import { useCallback, useRef } from 'react';

const project = (velocity: number) => (velocity / 1000) * 0.99 / (1 - 0.99);
const rubberband = (over: number, size: number) => (over * size * 0.55) / (size + 0.55 * Math.abs(over));
const limit = (value: number, min: number, max: number, size: number) => value < min ? min + rubberband(value - min, size) : value > max ? max + rubberband(value - max, size) : value;

/**
 * Lets the self-view be dragged and thrown to any corner of its parent. The stylesheet decides the resting place;
 * this only adds a transform. A spring runs from the current position, so it can be caught again mid-flight.
 */
export function useCornerSnap<T extends HTMLElement>() {
  const detach = useRef<(() => void) | undefined>(undefined);
  return useCallback((element: T | null) => {
    detach.current?.(); detach.current = undefined;
    if (!element) return;
    let x = 0, y = 0, frame = 0, pointer = -1, startX = 0, startY = 0;
    let samples: { x: number; y: number; t: number }[] = [];
    let origin = { x: 0, y: 0 };
    let bounds = { minX: 0, maxX: 0, minY: 0, maxY: 0 };
    const draw = () => { element.style.transform = `translate3d(${x}px, ${y}px, 0)`; };
    const measure = () => {
      const parent = element.offsetParent as HTMLElement | null; if (!parent) return;
      const right = parent.clientWidth - element.offsetLeft - element.offsetWidth, bottom = parent.clientHeight - element.offsetTop - element.offsetHeight;
      const footer = parent.querySelector<HTMLElement>('.call-footer')?.offsetHeight ?? 0, header = parent.querySelector<HTMLElement>('.call-header')?.offsetHeight ?? 0;
      bounds = { minX: 16 - element.offsetLeft, maxX: right - 16, minY: header + 8 - element.offsetTop, maxY: bottom - footer - 8 };
    };
    const settle = (toX: number, toY: number, vx: number, vy: number) => {
      cancelAnimationFrame(frame);
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) { x = toX; y = toY; draw(); return; }
      const omega = 2 * Math.PI / 0.4, damping = 2 * 0.85 * omega; let last = performance.now();
      const step = (now: number) => {
        let dt = Math.min(now - last, 48) / 1000; last = now;
        for (; dt > 0; dt -= 0.004) { const h = Math.min(dt, 0.004); vx += (-omega * omega * (x - toX) - damping * vx) * h; vy += (-omega * omega * (y - toY) - damping * vy) * h; x += vx * h; y += vy * h; }
        if (Math.hypot(x - toX, y - toY) < 0.4 && Math.hypot(vx, vy) < 8) { x = toX; y = toY; draw(); return; }
        draw(); frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
    };
    const down = (event: PointerEvent) => {
      if (pointer !== -1 || event.button !== 0) return;
      cancelAnimationFrame(frame); measure(); pointer = event.pointerId; element.setPointerCapture(pointer);
      origin = { x: event.clientX, y: event.clientY }; startX = event.clientX - x; startY = event.clientY - y; samples = [{ x: event.clientX, y: event.clientY, t: event.timeStamp }];
    };
    const move = (event: PointerEvent) => {
      if (event.pointerId !== pointer) return;
      x = limit(event.clientX - startX, bounds.minX, bounds.maxX, element.offsetWidth); y = limit(event.clientY - startY, bounds.minY, bounds.maxY, element.offsetHeight); draw();
      samples = [...samples.filter(sample => event.timeStamp - sample.t < 80), { x: event.clientX, y: event.clientY, t: event.timeStamp }];
    };
    const up = (event: PointerEvent) => {
      if (event.pointerId !== pointer) return;
      pointer = -1;
      if (event.type === 'pointerup' && Math.hypot(event.clientX - origin.x, event.clientY - origin.y) < 8) { next(); return; }
      const first = samples[0], elapsed = (event.timeStamp - first.t) / 1000;
      const vx = elapsed > 0.01 ? (event.clientX - first.x) / elapsed : 0, vy = elapsed > 0.01 ? (event.clientY - first.y) / elapsed : 0;
      const near = (value: number, min: number, max: number) => Math.abs(value - min) < Math.abs(value - max) ? min : max;
      settle(near(x + project(vx), bounds.minX, bounds.maxX), near(y + project(vy), bounds.minY, bounds.maxY), vx, vy);
    };
    // Dragging must not be the only way to move it: a tap, Enter or Space goes to the next corner.
    const next = () => {
      measure();
      const left = Math.abs(x - bounds.minX) < Math.abs(x - bounds.maxX), top = Math.abs(y - bounds.minY) < Math.abs(y - bounds.maxY);
      if (left === top) settle(left ? bounds.maxX : bounds.minX, top ? bounds.minY : bounds.maxY, 0, 0); else settle(left ? bounds.minX : bounds.maxX, left ? bounds.minY : bounds.maxY, 0, 0);
    };
    const key = (event: KeyboardEvent) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); next(); } };
    // The corners move when the window is resized or the phone is rotated: return to the resting place.
    const reset = () => { cancelAnimationFrame(frame); x = 0; y = 0; element.style.transform = ''; };
    element.addEventListener('keydown', key); element.addEventListener('pointerdown', down); element.addEventListener('pointermove', move); element.addEventListener('pointerup', up); element.addEventListener('pointercancel', up); window.addEventListener('resize', reset);
    detach.current = () => { cancelAnimationFrame(frame); element.removeEventListener('keydown', key); element.removeEventListener('pointerdown', down); element.removeEventListener('pointermove', move); element.removeEventListener('pointerup', up); element.removeEventListener('pointercancel', up); window.removeEventListener('resize', reset); };
  }, []);
}
