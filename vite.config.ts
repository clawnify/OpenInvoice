import path from "path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: { outDir: "dist", emptyOutDir: true },
  resolve: { alias: { "@": path.resolve(__dirname, "./src/client") } },
  server: {
    proxy: {
      "/api": {
        target: "http://localhost:8796",
        changeOrigin: true,
        headers: {
          "X-Clawnify-Org-Id": "local-dev-org",
          "X-Clawnify-Caller": "user",
          "X-Clawnify-User-Name": "You",
        },
      },
    },
  },
});
