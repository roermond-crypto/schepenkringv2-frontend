import { ImageResponse } from "next/og";
import { brandIcon } from "./brand-icon";

export const size = { width: 512, height: 512 };
export const contentType = "image/png";

// Browser tab / PWA icon: the logo shield on a transparent background.
export default function Icon() {
  return new ImageResponse(brandIcon(size.width, { opaque: false }), size);
}
