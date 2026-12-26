import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
// @ts-expect-error The JabRef bridge plugin is implemented in JavaScript.
import { jabrefBridgePlugin } from "./server/viteJabrefPlugin.mjs";
// @ts-expect-error The Overleaf bridge plugin is implemented in JavaScript.
import { overleafBridgePlugin } from "./server/viteOverleafPlugin.mjs";

export default defineConfig({
  plugins: [react(), jabrefBridgePlugin(), overleafBridgePlugin()],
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
