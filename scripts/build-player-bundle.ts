// Builds a standalone bundle of lib/player/Player.tsx into dist/player.js
// Uses esbuild for simplicity.
import { build } from "esbuild"
import { mkdirSync } from "node:fs"

mkdirSync("dist", { recursive: true })

build({
  entryPoints: ["lib/player/standalone.tsx"],
  bundle: true,
  format: "iife",
  target: "es2020",
  outfile: "dist/player.js",
  jsx: "automatic",
  loader: { ".tsx": "tsx", ".ts": "ts" },
  define: { "process.env.NODE_ENV": '"production"' },
}).then(() => {
  console.log("built dist/player.js")
}).catch((err) => {
  console.error(err)
  process.exit(1)
})
