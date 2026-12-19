"use client";

/**
 * A secondary action whose form opens in a modal instead of expanding inline in the page
 * (replaces `<details><summary>Label</summary>form…</details>`). The form inside is unchanged:
 * same fields, validation, API calls and messages. Built on the shared Radix Dialog, so focus
 * moves in and returns to the button, Escape and the close button dismiss it, the page scroll is
 * locked and it becomes a bottom sheet on phones. The dialog renders inside the nearest
 * dashboard workspace so its fields keep the workspace form styling.
 */
import { useCallback, useState, type ReactNode } from "react";
import { Dialog } from "./ui-dialog";

export function ModalAction({ label, title, description, children, size = "md", tone = "default", className, open: controlled, onOpenChange, disabled }: {
  /** Text of the button that opens the dialog (also the dialog title unless `title` is given). */
  label: ReactNode;
  title?: ReactNode;
  description?: ReactNode;
  children: ReactNode | ((close: () => void) => ReactNode);
  size?: "sm" | "md" | "lg" | "xl";
  tone?: "default" | "primary" | "danger";
  className?: string;
  /** Optional controlled state, for forms that already track whether they are open. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  disabled?: boolean;
}) {
  const [own, setOwn] = useState(false);
  const open = controlled ?? own;
  const setOpen = useCallback((value: boolean) => { setOwn(value); onOpenChange?.(value); }, [onOpenChange]);
  const [container, setContainer] = useState<HTMLElement | null>(null);
  const anchor = useCallback((node: HTMLButtonElement | null) => {
    setContainer(node?.closest<HTMLElement>(".admin-workspace") ?? null);
  }, []);
  const close = useCallback(() => setOpen(false), [setOpen]);
  return <Dialog open={open} onOpenChange={setOpen} size={size} title={title ?? label} description={description}
    container={container} className={`ns-modal-action${tone === "danger" ? " ns-modal-danger" : ""}${className ? " " + className : ""}`}
    trigger={<button type="button" ref={anchor} disabled={disabled} className={`ns-button ns-modal-trigger${tone === "primary" ? " ns-primary" : tone === "danger" ? " ns-modal-trigger-danger" : ""}`}>{label}</button>}>
    {typeof children === "function" ? children(close) : children}
  </Dialog>;
}
