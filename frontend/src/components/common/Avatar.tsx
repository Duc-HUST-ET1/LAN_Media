import type { ReactNode } from 'react';
import Icon from './Icon';

/** Number of wires in a LAN cable; every member keeps the same wire colour on every screen. */
const WIRES = 8;
export function wireOf(id: string): number {
  let hash = 0;
  for (const character of id) hash = (hash * 31 + character.charCodeAt(0)) | 0;
  return Math.abs(hash) % WIRES;
}
const segmenter = typeof Intl !== 'undefined' && 'Segmenter' in Intl ? new Intl.Segmenter('vi', { granularity: 'grapheme' }) : null;
function firstCharacter(word: string): string {
  if (!segmenter) return Array.from(word)[0] ?? '';
  for (const part of segmenter.segment(word)) return part.segment;
  return '';
}
/** Vietnamese names are identified by their last two words: Nguyễn Minh Anh → MA. */
export function initials(name: string): string {
  const words = name.trim().split(/\s+/), readable = words.filter(word => /^[\p{L}\p{N}]/u.test(word));
  return (readable.length ? readable : words.slice(0, 1)).slice(-2).map(firstCharacter).join('').toLocaleUpperCase('vi') || '?';
}
export default function Avatar({ id, name, size = 'md', online, group = false, children }: { id: string; name: string; size?: 'sm' | 'md' | 'lg' | 'xl'; online?: boolean; group?: boolean; children?: ReactNode }) {
  return <span className={`avatar avatar-${size} ${group ? 'avatar-group' : `wire-${wireOf(id)}`}`} aria-hidden="true">
    {group ? <Icon name="users" size={size === 'xl' ? 44 : size === 'lg' ? 30 : 22} weight="fill" /> : initials(name)}
    {online !== undefined && <span className={`presence-dot${online ? '' : ' offline'}`} />}
    {children}
  </span>;
}
