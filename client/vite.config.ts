import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // Let tunnels (ngrok) reach the dev server. A leading dot allows every subdomain,
    // so a new ngrok URL works without editing this file.
    allowedHosts: [".ngrok-free.app", ".ngrok.app", ".ngrok.io"],
    proxy: {
      "/api": {
        target: "http://localhost:5000",
        changeOrigin: true,
        // The page and its /api calls share one origin through this proxy, so the browser's Origin
        // header (e.g. the ngrok URL) isn't meaningful to the API. Drop it, so the API's CORS check
        // treats these as the same-origin requests they are.
        configure: (proxy) => {
          const p = proxy as unknown as { on(event: "proxyReq", cb: (req: { removeHeader(name: string): void }) => void): void };
          p.on("proxyReq", (req) => req.removeHeader("origin"));
        },
      },
    },
  },
});
