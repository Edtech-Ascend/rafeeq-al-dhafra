import type { MetadataRoute } from "next";
import { APP } from "@/lib/config";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${APP.name} · ${APP.nameAr}`,
    short_name: APP.short,
    description: "Meet the people of Al Dhafra: local guides, family shops and experiences, with live translation.",
    start_url: "/",
    display: "standalone",
    background_color: "#f6efe3",
    theme_color: "#1c2b42",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
