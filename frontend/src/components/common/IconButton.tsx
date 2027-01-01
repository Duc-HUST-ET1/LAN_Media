import type { ComponentProps, ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { Spinner } from '@/components/ui/spinner';
import Icon, { type IconName } from './Icon';

type Props = Omit<ComponentProps<typeof Button>, 'children' | 'aria-label'> & { icon: IconName; label: string; hint?: ReactNode; iconSize?: number; loading?: boolean };
/** An icon-only button: always named for screen readers, and named on hover or keyboard focus for everyone else. */
export default function IconButton({ icon, label, hint, iconSize = 22, loading = false, variant = 'ghost', size = 'icon', ...props }: Props) {
  return <Tooltip>
    <TooltipTrigger render={<Button variant={variant} size={size} aria-label={label} {...props} />}>{loading ? <Spinner /> : <Icon name={icon} size={iconSize} />}</TooltipTrigger>
    <TooltipContent>{hint ?? label}</TooltipContent>
  </Tooltip>;
}
