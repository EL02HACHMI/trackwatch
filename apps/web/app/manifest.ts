import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "TrackWatch",
    short_name: "TrackWatch",
    description: "Alertes simples quand un prix, un stock ou une information web change.",
    start_url: "/",
    display: "standalone",
    background_color: "#f7f9fb",
    theme_color: "#0f8f83",
    lang: "fr",
    categories: ["productivity", "shopping", "utilities"]
  };
}
