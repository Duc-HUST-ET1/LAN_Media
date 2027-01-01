export const accents = [
  { value: '#2563eb', name: 'Xanh dương', onDark: '#93b8ff' },
  { value: '#6b46e5', name: 'Tím', onDark: '#b8a5ff' },
  { value: '#0b7a75', name: 'Xanh ngọc', onDark: '#6fd3cb' },
  { value: '#c2326b', name: 'Hồng', onDark: '#f79cc0' },
  { value: '#b84a08', name: 'Cam', onDark: '#ffb07a' },
] as const;
export interface Appearance { dark: boolean; accent: string; fontSize: string }
// The accent key is versioned: the previous design saved its default colour for everyone who opened the app.
const keys = { theme: 'lan-media.theme', accent: 'lan-media.accent.v2', fontSize: 'lan-media.font-size' };
function stored(key: string, fallback: string): string {
  try { const value: unknown = JSON.parse(localStorage.getItem(key) ?? 'null'); return typeof value === 'string' ? value : fallback; } catch { return fallback; }
}
export function readAppearance(): Appearance {
  const accent = stored(keys.accent, accents[0].value);
  return { dark: localStorage.getItem(keys.theme) === 'dark', accent: accents.some(item => item.value === accent) ? accent : accents[0].value, fontSize: stored(keys.fontSize, 'standard') };
}
/** Applied to <html> so sign-in, dialogs and calls follow the same settings as the workspace. */
export function applyAppearance({ dark, accent, fontSize }: Appearance): void {
  const root = document.documentElement;
  root.dataset.theme = dark ? 'dark' : 'light';
  root.dataset.text = fontSize;
  root.style.setProperty('--primary', accent);
  root.style.setProperty('--primary-text', dark ? accents.find(item => item.value === accent)?.onDark ?? accents[0].onDark : accent);
}
export function saveAppearance(value: Appearance): void {
  localStorage.setItem(keys.theme, value.dark ? 'dark' : 'light');
  localStorage.setItem(keys.accent, JSON.stringify(value.accent));
  localStorage.setItem(keys.fontSize, JSON.stringify(value.fontSize));
  applyAppearance(value);
}
