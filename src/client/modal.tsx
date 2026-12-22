import { useEffect, useRef, type KeyboardEvent, type ReactNode } from 'react';

// focusDialog: long review dialogs start at their top, announced by title and description, instead of jumping to the first control far below.
export function Modal({ open, title, id, busy = false, wide = false, focusDialog = false, onClose, children }: { open: boolean; title: string; id: string; busy?: boolean; wide?: boolean; focusDialog?: boolean; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null); const trigger = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const element = ref.current;
    if (open) { trigger.current = document.activeElement as HTMLElement; element?.showModal(); if (focusDialog && element) { element.focus(); element.scrollTop = 0; } }
    else if (element?.open) { element.close(); trigger.current?.focus(); }
    return () => { if (element?.open) { element.close(); if (trigger.current?.isConnected) trigger.current.focus(); } };
  }, [open]);
  function trap(event: KeyboardEvent<HTMLDialogElement>) {
    if (event.key !== 'Tab') return;
    const controls = [...event.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),[tabindex="0"]')].filter(element => element.getClientRects().length);
    const first = controls[0], last = controls.at(-1);
    if (!first) { event.preventDefault(); event.currentTarget.focus(); }
    else if (event.shiftKey && (document.activeElement === first || document.activeElement === event.currentTarget)) { event.preventDefault(); last!.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  }
  return <dialog className={wide ? 'ab-panel rms-modal rms-modal--wide' : 'ab-panel rms-modal'} id={id} ref={ref} tabIndex={-1} aria-labelledby={`${id}-heading`} aria-describedby={`${id}-description`} aria-busy={busy} onKeyDown={trap} onCancel={event => { event.preventDefault(); if (!busy) onClose(); }}><h2 id={`${id}-heading`} className="ab-panel-title">{title}</h2>{children}</dialog>;
}
