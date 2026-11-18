import type { MetadataRoute } from "next";
import { pwaBrand } from "./pwa-brand";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: pwaBrand.name,
    short_name: pwaBrand.name,
    lang: "nl",
    start_url: "/nl",
    scope: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: pwaBrand.color,
    icons: [
      { src: "/apple-icon", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon", sizes: "512x512", type: "image/png", purpose: "any" },
    ],
  };
}
