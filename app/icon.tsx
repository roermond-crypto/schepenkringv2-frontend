import { ImageResponse } from "next/og";
import { pwaBrand } from "./pwa-brand";

export const size = { width: 512, height: 512 };
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    <div style={{
      width: "100%", height: "100%", display: "flex", flexDirection: "column",
      alignItems: "center", justifyContent: "center", background: pwaBrand.color,
      color: "#fff", fontSize: "36vw", fontWeight: 700,
    }}>
      {pwaBrand.mark}
      <div style={{ display: "flex", width: "52%", height: "3%", background: "#49c8b6", borderRadius: 12 }} />
    </div>,
    size,
  );
}
