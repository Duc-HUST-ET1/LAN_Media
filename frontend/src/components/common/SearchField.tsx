import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from '@/components/ui/input-group';
import { cn } from '@/lib/utils';
import Icon from './Icon';

export default function SearchField({ label, value, onChange, placeholder, className }: { label: string; value: string; onChange: (value: string) => void; placeholder: string; className?: string }) {
  return <InputGroup className={cn('search-box border-transparent bg-muted dark:bg-muted', className)}>
    <InputGroupAddon><Icon name="search" /></InputGroupAddon>
    <InputGroupInput aria-label={label} value={value} onChange={event => onChange(event.target.value)} placeholder={placeholder} className="text-ellipsis" />
    {value && <InputGroupAddon align="inline-end"><InputGroupButton size="icon-sm" aria-label="Xóa nội dung tìm" onClick={() => onChange('')}><Icon name="x" size={18} /></InputGroupButton></InputGroupAddon>}
  </InputGroup>;
}
