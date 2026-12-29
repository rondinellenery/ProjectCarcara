import { defineConfig } from "vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import { nitro } from "nitro/vite";
import pzLocal from "./tools/pz-local.mjs";
export default defineConfig(({ mode, command }) => {
  return {
    server: { host: "127.0.0.1", port: 8080, strictPort: true },
    resolve: { tsconfigPaths: true, dedupe: ["react", "react-dom"] },
    plugins: [
      pzLocal(),
      tailwind(),
      tanstackStart({ server: { entry: "server" } }),
      react(),
      ...(command === "build" ? nitro({ preset: "node-server" }) : []),
    ],
  };
});
