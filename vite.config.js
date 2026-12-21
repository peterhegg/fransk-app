import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  base: "/fransk-app/",
  define: { __BUILD_TIME__: JSON.stringify(new Date().toISOString()) },
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      strategies: "injectManifest",
      srcDir: "src",
      filename: "sw.js",
      injectManifest: {
        // Latin-subset fonts only; other unicode-range subsets load on demand.
        globPatterns: ["**/*.{js,css,html}", "**/*-latin-{300,400,500,600}-*.woff2", "**/*latin-wght-normal*.woff2"],
        // Photos are cached at runtime in src/sw.js, never precached.
        globIgnores: ["img/photos/**"],
      },
      manifest: {
        name: "L'Atelier",
        short_name: "L'Atelier",
        description: "Lær fransk og sveitsertysk på din måte",
        id: "/fransk-app/",
        categories: ["education"],
        lang: "no",
        theme_color: "#091526",
        background_color: "#091526",
        display: "standalone",
        orientation: "portrait",
        start_url: "/fransk-app/",
        icons: [
          { src: "icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "icon-512.png", sizes: "512x512", type: "image/png" },
          { src: "icon-maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
          { src: "icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" }
        ]
      }
    })
  ]
});
