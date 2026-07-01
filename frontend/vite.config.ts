/**
 * vite.config.ts — Vite build configuration for the Founder CRM frontend.
 *
 * Development: Vite runs on port 5173. All /api/* requests are proxied to the
 * FastAPI backend on port 8765, so you can run both servers simultaneously
 * without CORS issues.
 *
 * Production: `npm run build` outputs to frontend/dist/, which FastAPI then
 * serves as static files. No Vite server needed in production.
 */

import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";

export default defineConfig({
  plugins: [react()],

  // Allow importing from @/ as an alias for src/
  // e.g., import { cn } from "@/lib/utils"
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },

  server: {
    port: 5173,
    proxy: {
      // Proxy all /api/* requests to the FastAPI backend during development.
      "/api": {
        target: "http://localhost:8765",
        changeOrigin: true,
      },
    },
  },

  build: {
    // Output to frontend/dist/ — FastAPI's static file directory.
    outDir: "dist",
    sourcemap: false,
  },

  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/test-setup.ts"],
  },
});
