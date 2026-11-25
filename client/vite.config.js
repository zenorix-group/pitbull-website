import path from "path";
import os from "os";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  // OneDrive can lock Vite's temporary dependency directories while syncing.
  // Keep the cache in the OS temp directory so the first launch is reliable.
  cacheDir: path.join(os.tmpdir(), "pitbull-ecom-vite"),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
      "@common": path.resolve(__dirname, "./src/Common"),
      "@redux": path.resolve(__dirname, "./src/redux"),
    },
  },
  server: {
    host: "0.0.0.0",
    // Keep the development URL stable so the storefront and admin tab remain reachable.
    port: 5173,
    strictPort: true,
    // Serve the API from the same origin as the site, so the login cookie is first-party
    // and is sent on every admin request (localhost vs 127.0.0.1 counts as cross-site).
    proxy: {
      "/api": {
        target: process.env.VITE_API_PROXY_TARGET || "http://127.0.0.1:3001",
        changeOrigin: true,
      },
    },
    watch: {
      ignored: ["**/dist/**", "**/node_modules/**"],
    },
  },
});
