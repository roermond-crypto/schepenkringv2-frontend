import type { ElementType } from "react";

/** Public rendering of a CMS text block: formatted HTML (sanitized by the backend on save and on output) or the plain text stored before formatting existed. */
export function RichView({ value, className, lang, as: Tag = "p" }: {value: string; className?: string; lang?: string; as?: ElementType}) {
  const formatted = /<(h2|h3|p|ol|ul|strong|em|a)[\s>]/i.test(value) && !/<\s*script|\son\w+\s*=|javascript:/i.test(value);
  if (!formatted) return <Tag className={className} lang={lang} style={{whiteSpace: "pre-line"}}>{value.replace(/<[^>]*>/g, "")}</Tag>;
  return <div className={`${className ?? ""} cms-rich-text`.trim()} lang={lang} dangerouslySetInnerHTML={{__html: value}} />;
}
