import { mediaPath, type CmsImage, type CmsLocale } from "../cms";

export function CmsPicture({ image, locale, fallbackAlt = "", priority = false, privatePreview = false }: {
  image: CmsImage; locale: CmsLocale; fallbackAlt?: string; priority?: boolean; privatePreview?: boolean;
}) {
  const url = mediaPath(image.url, privatePreview);
  if (!url) return null;
  const variants = image.variants.filter(variant => variant.width && mediaPath(variant.url, privatePreview));
  const sizes = "(max-width: 760px) 100vw, 50vw";
  const srcSet = (format: string) => [...new Map(variants.filter(v => v.format === format)
    .map(v => [v.width, mediaPath(v.url, privatePreview) + " " + v.width + "w"])).values()].join(", ") || undefined;
  const fallback = variants.find(v => v.format === "png" || v.format === "jpeg");
  return <picture>
    {srcSet("webp") && <source type="image/webp" srcSet={srcSet("webp")} sizes={sizes} />}
    <img src={mediaPath(fallback?.url, privatePreview) ?? url} srcSet={fallback ? srcSet(fallback.format) : undefined}
      sizes={sizes} alt={image.alt_text[locale] ?? image.alt_text.nl ?? fallbackAlt} loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : undefined} />
  </picture>;
}
