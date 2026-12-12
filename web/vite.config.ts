import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import { reactRouter } from "@react-router/dev/vite";
import tailwindcss from "@tailwindcss/vite";
export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./app", import.meta.url)) } },
  optimizeDeps: { exclude: ["@jsquash/webp"] },
  plugins: [tailwindcss(), reactRouter()],
  server: { proxy: { "/api": "http://127.0.0.1:8080" } },
  worker: { format: "es" },
  build: { target: "es2022" },
});
