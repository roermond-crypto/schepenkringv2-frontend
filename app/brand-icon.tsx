import { readFileSync } from "node:fs";
import { join } from "node:path";
import { pwaBrand } from "./pwa-brand";

/** NauticSecure uses the shield from its logo; other brands keep their lettermark. */
export function brandIcon(size: number, { opaque }: { opaque: boolean }) {
  if (pwaBrand.mark === "NS") {
    const shield = `data:image/png;base64,${readFileSync(join(process.cwd(), "public/brand/shield.png")).toString("base64")}`;
    return <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: opaque ? "#ffffff" : "transparent" }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={shield} width={Math.round(size * (opaque ? 0.78 : 1))} height={Math.round(size * (opaque ? 0.78 : 1))} alt="" />
    </div>;
  }
  return <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", background: pwaBrand.color, color: "#fff", fontSize: Math.round(size * 0.36), fontWeight: 700 }}>
    {pwaBrand.mark}
    <div style={{ display: "flex", width: "52%", height: "3%", background: "#49c8b6", borderRadius: 4 }} />
  </div>;
}
