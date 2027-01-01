import { useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from '@/components/ui/drawer';
import { Spinner } from '@/components/ui/spinner';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import IconButton from './IconButton';

interface Props { title: string; description?: string; submitLabel: string; busyLabel: string; busy: boolean; disabled?: boolean; error?: string; onSubmit: () => void; onClose: () => void; children: ReactNode }
/** A short form in a dialog, or in a drawer that can be pulled down on phones. Mount it to open it. */
export default function FormDialog({ title, description, submitLabel, busyLabel, busy, disabled, error, onSubmit, onClose, children }: Props) {
  const phone = useMediaQuery('(max-width: 640px)');
  const [open, setOpen] = useState(true);
  const root = { open, onOpenChange: (next: boolean) => { if (!next && !busy) setOpen(false); }, onOpenChangeComplete: (next: boolean) => { if (!next) onClose(); } };
  const body = <>{children}{error && <p className="form-error" role="alert">{error}</p>}</>;
  const submit = <Button type="submit" disabled={busy || disabled}>{busy && <Spinner />}{busy ? busyLabel : submitLabel}</Button>;
  const cancel = <Button variant="outline" disabled={busy} onClick={() => setOpen(false)}>Hủy</Button>;
  const handle = (event: { preventDefault: () => void }) => { event.preventDefault(); onSubmit(); };
  if (phone) return <Drawer {...root} showSwipeHandle><DrawerContent>
    <form className="flex min-h-0 flex-col" onSubmit={handle}>
      <header className="flex items-start gap-3 pt-2 pr-3 pl-5"><div className="grid min-w-0 flex-1 gap-1 pt-2"><DrawerTitle className="wrap-anywhere">{title}</DrawerTitle>{description && <DrawerDescription className="wrap-anywhere">{description}</DrawerDescription>}</div><IconButton icon="x" label="Đóng" disabled={busy} onClick={() => setOpen(false)} /></header>
      <div className="grid min-h-0 gap-4 overflow-y-auto px-5 py-3">{body}</div>
      <footer className="grid grid-cols-2 gap-3 px-5 pt-2 pb-[max(20px,env(safe-area-inset-bottom))]">{cancel}{submit}</footer>
    </form>
  </DrawerContent></Drawer>;
  return <Dialog {...root}><DialogContent showCloseButton={false}>
    <form className="grid gap-5" onSubmit={handle}>
      <DialogHeader className="pr-10"><DialogTitle className="wrap-anywhere">{title}</DialogTitle>{description && <DialogDescription className="wrap-anywhere">{description}</DialogDescription>}</DialogHeader>
      {body}
      <DialogFooter>{cancel}{submit}</DialogFooter>
      <IconButton icon="x" label="Đóng" className="absolute top-4 right-4" disabled={busy} onClick={() => setOpen(false)} />
    </form>
  </DialogContent></Dialog>;
}
