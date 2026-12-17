import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ConfirmContext, type ConfirmOptions } from './confirm';

interface PendingConfirm {
  /** Each question gets a fresh dialog. */
  id: number;
  options: ConfirmOptions;
  resolve: (confirmed: boolean) => void;
}

/** Provides `useConfirm()` and renders its dialog. */
export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [pending, setPending] = useState<PendingConfirm | null>(null);
  const pendingRef = useRef<PendingConfirm | null>(null);
  const lastIdRef = useRef(0);

  const confirm = useCallback(
    (options: ConfirmOptions) =>
      new Promise<boolean>((resolve) => {
        // A new question replaces one that is still open, which counts as cancelled.
        pendingRef.current?.resolve(false);
        lastIdRef.current += 1;
        const next = { id: lastIdRef.current, options, resolve };
        pendingRef.current = next;
        setPending(next);
      }),
    [],
  );

  const settle = useCallback((confirmed: boolean) => {
    const current = pendingRef.current;
    pendingRef.current = null;
    setPending(null);
    current?.resolve(confirmed);
  }, []);

  return (
    <ConfirmContext value={confirm}>
      {children}
      {pending && <ConfirmDialog key={pending.id} options={pending.options} onClose={settle} />}
    </ConfirmContext>
  );
}

function ConfirmDialog({
  options,
  onClose,
}: {
  options: ConfirmOptions;
  onClose: (confirmed: boolean) => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    // showModal() traps focus, puts the rest of the page behind a backdrop and
    // focuses the first button (Cancel), the safe choice.
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className="dialog"
      aria-labelledby="confirm-title"
      aria-describedby={options.message ? 'confirm-message' : undefined}
      // Submit buttons set returnValue; Escape closes with an empty one.
      onClose={(event) => onClose(event.currentTarget.returnValue === 'confirm')}
      // A tap on the backdrop (outside the form) cancels.
      onClick={(event) => {
        if (event.target === event.currentTarget) event.currentTarget.close();
      }}
    >
      <form method="dialog" className="dialog-body">
        <h2 id="confirm-title" className="dialog-title">
          {options.title}
        </h2>
        {options.message && (
          <p id="confirm-message" className="dialog-message">
            {options.message}
          </p>
        )}
        <div className="dialog-actions">
          <button type="submit" value="cancel" className="btn">
            {options.cancelLabel ?? 'Cancel'}
          </button>
          <button
            type="submit"
            value="confirm"
            className={options.destructive ? 'btn btn-danger-solid' : 'btn btn-primary'}
          >
            {options.confirmLabel ?? 'OK'}
          </button>
        </div>
      </form>
    </dialog>
  );
}
