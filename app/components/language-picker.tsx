"use client";

import { Check, ExternalLink } from "lucide-react";
import Image from "next/image";
import { useEffect, useId, useRef, useState } from "react";
import { liveSite } from "../content";

export function LanguagePicker() {
  const [open, setOpen] = useState(false);
  const picker = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    function closeOutside(event: PointerEvent) {
      if (event.target instanceof Node && !picker.current?.contains(event.target)) setOpen(false);
    }
    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, [open]);

  return (
    <div
      className="language-picker"
      ref={picker}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(event) => {
        if (event.key !== "Escape" || !open) return;
        event.stopPropagation();
        setOpen(false);
        trigger.current?.focus();
      }}
    >
      <button
        type="button"
        className="language-toggle"
        ref={trigger}
        aria-label="Taal kiezen. Huidige taal: Nederlands"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen(!open)}
      >
        <Image src="/brand/netherlands.png" width={20} height={20} alt="" unoptimized />
      </button>
      <ul id={panelId} className="language-panel" aria-label="Talen" hidden={!open}>
        <li className="language-current"><span lang="nl">Nederlands</span><Check size={17} aria-label="Huidige taal" /></li>
        <li><a href={`${liveSite}/en`} hrefLang="en" onClick={() => setOpen(false)}><span lang="en">English</span><ExternalLink size={15} aria-hidden="true" /></a></li>
      </ul>
    </div>
  );
}
