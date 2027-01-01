import { useSyncExternalStore } from 'react';
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(change => { const list = matchMedia(query); list.addEventListener('change', change); return () => list.removeEventListener('change', change); }, () => matchMedia(query).matches);
}
