import { readFileSync } from "node:fs";
import { join } from "node:path";
import { pwaBrand } from "./pwa-brand";

/** Both brands use their logo mark as the app icon. */
export function brandIcon(size: number, { opaque }: { opaque: boolean }) {
  const mark = `data:image/png;base64,${readFileSync(join(process.cwd(), pwaBrand.mark === "SK" ? "public/sk/icon.png" : "public/brand/shield.png")).toString("base64")}`;
  return <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: opaque ? "#ffffff" : "transparent" }}>
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src={mark} width={Math.round(size * (opaque ? 0.78 : 1))} height={Math.round(size * (opaque ? 0.78 : 1))} alt="" />
  </div>;
}
