"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";

export function CmsDialog({ title, close, children }: {title: string; close?: () => void; children: ReactNode}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const node = dialog.current;
    node?.showModal();
    return () => node?.close();
  }, []);
  return <dialog className="cms-ui cms-dialog" ref={dialog} aria-labelledby={id} onCancel={e => { e.preventDefault(); close?.(); }}>
    <header className="cms-actions"><h2 id={id}>{title}</h2>{close && <button type="button" onClick={close}>Sluiten</button>}</header>
    {children}
  </dialog>;
}
