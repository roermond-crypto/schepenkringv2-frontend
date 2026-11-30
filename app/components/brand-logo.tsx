import Image from "next/image";
import { pwaBrandName } from "../navigation-brand";

export function BrandLogo({ url, width = 160, height = 52 }: { url?: string; width?: number; height?: number }) {
  if (!url && pwaBrandName === "Schepenkring") return <span style={{fontWeight:800,fontSize:20,letterSpacing:-.6}}>Schepenkring</span>;
  return <Image src={url ?? "/brand/nauticsecure-logo.png"} width={width} height={height} alt={pwaBrandName}
    unoptimized loading="eager" style={{ objectFit: "contain", height: "auto" }} />;
}
