import type { ReactNode } from 'react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';
import { Skeleton } from '@/components/ui/skeleton';
import Icon, { type IconName } from './Icon';

export function EmptyState({ icon, title, children, action }: { icon: IconName; title: string; children: ReactNode; action?: ReactNode }) {
  return <Empty className="py-14"><EmptyHeader><EmptyMedia variant="icon"><Icon name={icon} size={28} /></EmptyMedia><EmptyTitle>{title}</EmptyTitle><EmptyDescription>{children}</EmptyDescription></EmptyHeader>{action && <EmptyContent>{action}</EmptyContent>}</Empty>;
}
export function LoadError({ title, message, onRetry }: { title: string; message: string; onRetry: () => void }) {
  return <Alert variant="destructive" className="mb-6"><Icon name="warning" /><AlertTitle>{title}</AlertTitle><AlertDescription className="wrap-anywhere">{message}</AlertDescription><Button variant="outline" size="sm" className="mt-2 justify-self-start text-foreground [[data-slot=alert]>svg~&]:col-start-2" onClick={onRetry}>Thử lại</Button></Alert>;
}
/** Keeps the shape of the list that is loading. Appears after a moment so quick loads do not flash. */
export function ListSkeleton({ rows = 4, label }: { rows?: number; label: string }) {
  return <div className="grid gap-1 animate-in fade-in-0 fill-mode-both delay-150" role="status"><span className="sr-only">{label}</span>{Array.from({ length: rows }, (_, row) => <div className="flex items-center gap-3.5 p-3" key={row} aria-hidden="true"><Skeleton className="size-11 rounded-[13px]" /><div className="grid flex-1 gap-2"><Skeleton className="h-3 w-3/5" /><Skeleton className="h-3 w-2/5" /></div></div>)}</div>;
}
export function UnreadBadge({ count }: { count: number }) {
  return <Badge className="badge min-w-5 px-1.5 tabular-nums">{count > 99 ? '99+' : count}<span className="sr-only"> tin nhắn chưa đọc</span></Badge>;
}
