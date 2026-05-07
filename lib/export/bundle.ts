import { promises as fs } from "node:fs"
import { join } from "node:path"
import type { Blueprint } from "@/lib/domain/types"
import type { ProjectStorage } from "@/lib/storage"
import { reachableSceneIds, validateForExport } from "./validate"

export type ExportResult = {
  outDir: string
  reachable: string[]
  unreachable: string[]
  totalAssets: number
}

export async function bundle(opts: {
  storage: ProjectStorage
  projectId: string
  outRoot: string                // typically <repo>/exports
  playerJsPath: string           // typically <repo>/dist/player.js
}): Promise<ExportResult> {
  const bp = await opts.storage.readBlueprint(opts.projectId)
  const v = validateForExport(bp)
  if (!v.ok) {
    throw new Error(
      `Export validation failed: missingStills=[${v.missingStills.join(",")}] startSceneMissing=${v.startSceneMissing}`,
    )
  }
  const reachable = reachableSceneIds(bp)

  const outDir = join(opts.outRoot, `${opts.projectId}-${stamp()}`)
  await fs.mkdir(outDir, { recursive: true })

  // 1. Player JS bundle
  await fs.copyFile(opts.playerJsPath, join(outDir, "player.js"))

  // 2. Strip blueprint to reachable subset, keep relative paths
  const stripped: Blueprint = {
    ...bp,
    scenes: bp.scenes.filter((s) => reachable.has(s.id)),
    connections: bp.connections.filter((c) => reachable.has(c.fromSceneId) && reachable.has(c.toSceneId)),
  }

  // 3. Walk and copy assets reachable from blueprint
  const paths = new Set<string>()
  for (const s of stripped.scenes) {
    if (s.stillPath) paths.add(s.stillPath)
    if (s.loopPath) paths.add(s.loopPath)
  }
  for (const c of stripped.connections) {
    if (c.transitionPath) paths.add(c.transitionPath)
  }

  for (const rel of Array.from(paths)) {
    const dest = join(outDir, rel)
    await fs.mkdir(join(dest, ".."), { recursive: true })
    const data = await opts.storage.readAsset(opts.projectId, rel)
    await fs.writeFile(dest, data)
  }

  // 4. index.html
  const safeBlueprint = JSON.stringify(stripped).replace(/<\/script>/gi, "<\\/script>")
  const html = `<!doctype html>
<html><head>
<meta charset="utf-8" />
<title>${escapeHtml(bp.title)}</title>
<style>html,body,#root{margin:0;height:100%;background:#000;font-family:monospace;color:#fff}</style>
</head>
<body>
<div id="root"></div>
<script>window.__BLUEPRINT__ = ${safeBlueprint};</script>
<script src="./player.js"></script>
</body></html>
`
  await fs.writeFile(join(outDir, "index.html"), html)

  return {
    outDir,
    reachable: Array.from(reachable),
    unreachable: v.unreachable,
    totalAssets: paths.size,
  }
}

function stamp(): string {
  return new Date().toISOString().replace(/[:.]/g, "-")
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!))
}
