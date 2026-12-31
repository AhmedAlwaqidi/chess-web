import { defineConfig } from "vite";
import { cpSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const pkg = JSON.parse(
  readFileSync(resolve(__dirname, "package.json"), "utf8")
);
const sha = process.env.GITHUB_SHA?.slice(0, 7) || "dev";
const VERSION = `${pkg.version}+${sha}`;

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
  define: {
    __APP_VERSION__: JSON.stringify(VERSION),
  },
  build: {
    outDir: "../dist",
    emptyOutDir: true,
  },
});
