import { ImageResponse } from "next/og";
import { brandIcon } from "./brand-icon";

export const size = { width: 192, height: 192 };
export const contentType = "image/png";

// Home-screen icon: iOS needs an opaque square, so the shield sits on white.
export default function AppleIcon() {
  return new ImageResponse(brandIcon(size.width, { opaque: true }), size);
}
