import { createContext, useContext } from 'react';

export interface ConfirmOptions {
  title: string;
  message?: string;
  /** Label of the confirming button, e.g. "Delete". */
  confirmLabel?: string;
  cancelLabel?: string;
  /** Shows the confirming button in the danger colour. */
  destructive?: boolean;
}

/** Shows a confirmation dialog; resolves to true when the user confirms. */
export type ConfirmFn = (options: ConfirmOptions) => Promise<boolean>;

export const ConfirmContext = createContext<ConfirmFn | null>(null);

/** "Are you sure?" before deletes and other actions that can't be undone. */
export function useConfirm(): ConfirmFn {
  const confirm = useContext(ConfirmContext);
  if (!confirm) throw new Error('useConfirm() needs a <ConfirmProvider> above it.');
  return confirm;
}
