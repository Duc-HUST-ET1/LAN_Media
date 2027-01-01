import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { cn } from '@/lib/utils';
import Icon, { type IconName } from './Icon';

/** One choice out of a few, always with one selected. */
export default function Segmented<T extends string>({ label, value, options, onChange, className }: { label: string; value: T; options: { value: T; label: string; icon?: IconName }[]; onChange: (value: T) => void; className?: string }) {
  return <ToggleGroup aria-label={label} value={[value]} onValueChange={next => { const chosen = next[0] as T | undefined; if (chosen) onChange(chosen); }} spacing={1} className={cn('segmented max-w-full flex-wrap rounded-xl bg-muted p-1', className)}>
    {options.map(option => <ToggleGroupItem key={option.value} value={option.value} aria-label={option.icon ? option.label : undefined} title={option.icon ? option.label : undefined} className="text-muted-foreground aria-pressed:bg-card aria-pressed:text-foreground aria-pressed:shadow-sm dark:aria-pressed:bg-[#3a4a6e] pointer-coarse:h-11">{option.icon ? <Icon name={option.icon} /> : option.label}</ToggleGroupItem>)}
  </ToggleGroup>;
}
