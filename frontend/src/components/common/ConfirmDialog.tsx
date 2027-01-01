import { useState } from 'react';
import { AlertDialog, AlertDialogAction, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';

/** Asks before something that cannot be undone. Mount it to open it. */
export default function ConfirmDialog({ title, description, confirmLabel, busyLabel = '', busy = false, cancelLabel = 'Hủy', error, onConfirm, onClose }: { title: string; description: string; confirmLabel: string; busyLabel?: string; busy?: boolean; cancelLabel?: string; error?: string; onConfirm: () => void; onClose: () => void }) {
  const [open, setOpen] = useState(true);
  return <AlertDialog open={open} onOpenChange={next => { if (!next && !busy) setOpen(false); }} onOpenChangeComplete={next => { if (!next) onClose(); }}><AlertDialogContent>
    <AlertDialogHeader><AlertDialogTitle>{title}</AlertDialogTitle><AlertDialogDescription className="wrap-anywhere">{description}</AlertDialogDescription></AlertDialogHeader>
    {error && <p className="form-error" role="alert">{error}</p>}
    <AlertDialogFooter><Button variant="outline" disabled={busy} onClick={() => setOpen(false)}>{cancelLabel}</Button><AlertDialogAction variant="destructive" disabled={busy} onClick={onConfirm}>{busy && <Spinner />}{busy ? busyLabel : confirmLabel}</AlertDialogAction></AlertDialogFooter>
  </AlertDialogContent></AlertDialog>;
}
