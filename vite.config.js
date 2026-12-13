import { defineConfig } from "vite";

// Sitio estático: index.html en la raíz y módulos ES en src/.
// `base: "./"` mantiene el artefacto portable en subcarpetas.
export default defineConfig({
  base: "./",
  server: {
    host: "127.0.0.1",
  },
  build: {
    outDir: "dist",
    assetsDir: "assets",
    sourcemap: false,
    target: "es2020",
  },
});
