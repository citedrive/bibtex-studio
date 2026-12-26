import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
// @ts-expect-error The JabRef bridge plugin is implemented in JavaScript.
import { jabrefBridgePlugin } from "./server/viteJabrefPlugin.mjs";

export default defineConfig({
  plugins: [react(), jabrefBridgePlugin()],
  clearScreen: false,
  resolve: {
    dedupe: ["react", "react-dom"],
  },
  server: {
    port: 1420,
    strictPort: true,
  },
  preview: {
    port: 1420,
  },
});
