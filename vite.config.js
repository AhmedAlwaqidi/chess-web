import { defineConfig } from "vite";
import { cpSync } from "node:fs";
import { resolve } from "node:path";

// The app loads classic <script> tags and static assets by relative path, so
// the build must ship js/, vendor/ and assets/ verbatim next to index.html.
function copyStaticDirs() {
  return {
    name: "copy-static-dirs",
    apply: "build",
    closeBundle() {
      const outDir = resolve(__dirname, "dist");
      for (const dir of ["js", "vendor", "assets"]) {
        cpSync(resolve(__dirname, "src", dir), resolve(outDir, dir), {
          recursive: true,
        });
      }
    },
  };
}

export default defineConfig({
  root: "src",
  base: "./",
  plugins: [copyStaticDirs()],
  build: {
    outDir: "../dist",
    emptyOutDir: true,
  },
});
