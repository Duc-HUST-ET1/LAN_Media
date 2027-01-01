import { fileKind } from '../../utils/files';
import Icon from './Icon';
export default function FileIcon({ name, size = 28 }: { name: string; size?: number }) {
  const kind = fileKind(name);
  return <span className={`file-icon tone-${kind.tone}`}><Icon name={kind.icon} size={size} weight="duotone" /></span>;
}
