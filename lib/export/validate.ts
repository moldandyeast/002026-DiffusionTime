import type { Blueprint } from "@/lib/domain/types"

export function reachableSceneIds(bp: Blueprint): Set<string> {
  const out = new Set<string>()
  if (!bp.scenes.some((s) => s.id === bp.startSceneId)) return out
  const stack = [bp.startSceneId]
  while (stack.length > 0) {
    const id = stack.pop()!
    if (out.has(id)) continue
    out.add(id)
    for (const c of bp.connections.filter((c) => c.fromSceneId === id)) {
      stack.push(c.toSceneId)
    }
  }
  return out
}

export type ExportValidation = {
  ok: boolean
  reachable: string[]
  unreachable: string[]
  missingStills: string[]
  startSceneMissing: boolean
}

export function validateForExport(bp: Blueprint): ExportValidation {
  const reachable = reachableSceneIds(bp)
  const reachableArr = Array.from(reachable)
  const unreachable = bp.scenes.map((s) => s.id).filter((id) => !reachable.has(id))
  const missingStills = bp.scenes.filter((s) => reachable.has(s.id) && !s.stillPath).map((s) => s.id)
  const startSceneMissing = !bp.scenes.some((s) => s.id === bp.startSceneId)
  return {
    ok: !startSceneMissing && missingStills.length === 0,
    reachable: reachableArr,
    unreachable,
    missingStills,
    startSceneMissing,
  }
}
