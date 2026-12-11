/// <reference types="vitest/config" />
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// The API runs on port 8000 for `npm run dev`. The end-to-end tests start
// their own API and point the proxy at it through API_URL.
const apiUrl = process.env.API_URL ?? "http://localhost:8000";

export default defineConfig({
  plugins: [react()],
  server: {
    port: Number(process.env.PORT ?? 5173),
    strictPort: true,
    proxy: { "/api": apiUrl },
  },
  test: {
    include: ["src/**/*.test.ts"],
  },
});
