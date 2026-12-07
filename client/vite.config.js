import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  // Load VITE_* variables from the repo-root .env (shared with the API).
  envDir: "..",
  server: {
    proxy: {
      "/api": {
        target: "http://localhost:3000",
        secure: false,
      },
      "/uploads": {
        target: "http://localhost:3000",
        secure: false,
      },
    },
  },
  plugins: [react(), tailwindcss()],
});
