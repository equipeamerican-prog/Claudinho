import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Ecomm-Ranch – Controle de gastos",
    short_name: "EcomRanch",
    description: "Controle de gastos do rancho dividido entre três sócios.",
    start_url: "/",
    display: "standalone",
    background_color: "#f6eedc",
    theme_color: "#2e1d12",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
