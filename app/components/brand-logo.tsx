import Image from "next/image";
import { pwaBrandName } from "../navigation-brand";

export function BrandLogo({ url, width = 160, height = 52 }: { url?: string; width?: number; height?: number }) {
  return <Image src={url ?? (pwaBrandName === "Schepenkring" ? "/sk/logo.png" : "/brand/nauticsecure-logo.png")} width={width} height={height} alt={pwaBrandName}
    unoptimized loading="eager" style={{ objectFit: "contain", height: "auto" }} />;
}
