"use client";

/**
 * shadcn-style Dialog / Sheet on Radix, styled by app/ui.css (`.ui-dialog-*`).
 * Focus trap, Escape, scroll lock and aria wiring come from Radix.
 *
 *   <Dialog open={open} onOpenChange={setOpen} title="…" description="…" footer={<>…buttons…</>}>…</Dialog>
 *   <Dialog side="right" …>   → slide-over sheet (drawers)
 *   const confirm = useConfirm(); if (await confirm({ title, body, confirmLabel, tone: "danger" })) …
 */
import * as RadixDialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";
import { useLocaleText } from "./ui-locale";

export type DialogProps = {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Element that opens the dialog (uncontrolled use). */
  trigger?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  size?: "sm" | "md" | "lg" | "xl";
  /** "center" = modal, "right" / "bottom" = sheet. */
  side?: "center" | "right" | "bottom";
  hideClose?: boolean;
  className?: string;
  /** Element to render into (defaults to document.body); lets a dialog inherit its workspace styles. */
  container?: HTMLElement | null;
};

export function Dialog({ open, onOpenChange, trigger, title, description, children, footer, size = "md", side = "center", hideClose, className, container }: DialogProps) {
  const text = useLocaleText();
  return <RadixDialog.Root open={open} onOpenChange={onOpenChange}>
    {trigger && <RadixDialog.Trigger asChild>{trigger}</RadixDialog.Trigger>}
    <RadixDialog.Portal container={container ?? undefined}>
      <RadixDialog.Overlay className="ui-dialog-overlay" />
      <RadixDialog.Content aria-modal="true" className={`ui-dialog ui-dialog-${side} ui-dialog-${size} ${className ?? ""}`.trim()}>
        <header className="ui-dialog-head">
          <div>
            <RadixDialog.Title className="ui-dialog-title">{title}</RadixDialog.Title>
            {description ? <RadixDialog.Description className="ui-dialog-description">{description}</RadixDialog.Description> : <RadixDialog.Description className="ui-sr-only">{typeof title === "string" ? title : ""}</RadixDialog.Description>}
          </div>
          {!hideClose && <RadixDialog.Close className="ui-dialog-close" aria-label={text.close}><X size={18} aria-hidden="true" /></RadixDialog.Close>}
        </header>
        {children !== undefined && <div className="ui-dialog-body">{children}</div>}
        {footer && <footer className="ui-dialog-foot">{footer}</footer>}
      </RadixDialog.Content>
    </RadixDialog.Portal>
  </RadixDialog.Root>;
}

export const DialogClose = RadixDialog.Close;

type ConfirmOptions = { title: ReactNode; body?: ReactNode; confirmLabel?: string; cancelLabel?: string; tone?: "default" | "danger" };
const ConfirmContext = createContext<((options: ConfirmOptions) => Promise<boolean>) | null>(null);

/** Wrap a subtree once; then `useConfirm()` returns an async confirm() that renders a proper dialog. */
export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<ConfirmOptions | null>(null);
  const resolver = useRef<(value: boolean) => void>(undefined);
  const text = useLocaleText();
  const confirm = useCallback((options: ConfirmOptions) => new Promise<boolean>(resolve => { resolver.current = resolve; setState(options); }), []);
  const settle = (value: boolean) => { resolver.current?.(value); resolver.current = undefined; setState(null); };
  return <ConfirmContext.Provider value={confirm}>
    {children}
    <Dialog open={!!state} onOpenChange={open => { if (!open) settle(false); }} size="sm" title={state?.title ?? ""} description={state?.body}
      footer={<>
        <button type="button" className="ui-button ui-button-outline" onClick={() => settle(false)}>{state?.cancelLabel ?? text.cancel}</button>
        <button type="button" className={`ui-button ${state?.tone === "danger" ? "ui-button-danger" : "ui-button-primary"}`} onClick={() => settle(true)} autoFocus>{state?.confirmLabel ?? text.confirm}</button>
      </>} />
  </ConfirmContext.Provider>;
}

export function useConfirm() {
  const confirm = useContext(ConfirmContext);
  // Outside a provider fall back to the browser dialog so callers never break.
  return confirm ?? (async (options: ConfirmOptions) => window.confirm(typeof options.title === "string" ? options.title : ""));
}
