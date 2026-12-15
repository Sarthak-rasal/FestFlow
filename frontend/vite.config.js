import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// During development, calls to /api go to the FastAPI backend on port 8000
export default defineConfig({
  plugins: [react()],
  build: { chunkSizeWarningLimit: 1500 },
  server: {
    proxy: { "/api": "http://localhost:8000" },
  },
});
