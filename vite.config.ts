import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  clearScreen: false,
  resolve: {
    dedupe: ["react", "react-dom"],
  },
  optimizeDeps: {
    exclude: ["@citedrive/storybook"],
  },
  server: {
    port: 1420,
    strictPort: true,
    fs: {
      allow: ["../.."],
    },
  },
  preview: {
    port: 1420,
  },
});
