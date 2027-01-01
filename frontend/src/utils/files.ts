import type { IconName } from '../components/common/Icon';
export type FileCategory = 'docs' | 'media' | 'design';
const kinds: { test: RegExp; icon: IconName; tone: string; category: FileCategory }[] = [
  { test: /\.(fig|sketch|xd|psd|ai|svg)$/i, icon: 'file-design', tone: 'violet', category: 'design' },
  { test: /\.(png|jpe?g|gif|webp)$/i, icon: 'file-image', tone: 'green', category: 'media' },
  { test: /\.(mp4|mov|webm)$/i, icon: 'file-video', tone: 'rose', category: 'media' },
  { test: /\.(mp3|wav)$/i, icon: 'file-audio', tone: 'orange', category: 'media' },
  { test: /\.pdf$/i, icon: 'file-pdf', tone: 'red', category: 'docs' },
  { test: /\.(docx?|odt)$/i, icon: 'file-doc', tone: 'blue', category: 'docs' },
  { test: /\.(xlsx?|csv|ods)$/i, icon: 'file-sheet', tone: 'green', category: 'docs' },
  { test: /\.(pptx?|odp)$/i, icon: 'file-slides', tone: 'orange', category: 'docs' },
  { test: /\.(zip|rar|7z|tar|gz)$/i, icon: 'file-zip', tone: 'brown', category: 'docs' },
  { test: /\.([cm]?[jt]sx?|py|java|c|cpp|h|cs|go|rs|php|html|css|json|sql|sh)$/i, icon: 'file-code', tone: 'violet', category: 'docs' },
  { test: /\.(txt|md|log)$/i, icon: 'file-text', tone: 'gray', category: 'docs' },
];
export function fileKind(name: string): { icon: IconName; tone: string; category: FileCategory } {
  return kinds.find(kind => kind.test.test(name)) ?? { icon: 'file', tone: 'gray', category: 'docs' };
}
