import Image from "next/image";

export function BrandLogo({ url, width = 160, height = 52 }: { url?: string; width?: number; height?: number }) {
  return <Image src={url ?? "/brand/nauticsecure-logo.png"} width={width} height={height} alt="NauticSecure"
    unoptimized style={url ? { objectFit: "contain" } : undefined} />;
}
