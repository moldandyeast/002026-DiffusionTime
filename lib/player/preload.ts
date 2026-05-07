import type { Blueprint } from "@/lib/domain/types"

export function outgoingAssets(bp: Blueprint, sceneId: string, resolveAsset: (p: string) => string): string[] {
  const urls: string[] = []
  for (const c of bp.connections.filter((c) => c.fromSceneId === sceneId)) {
    if (c.transitionPath) urls.push(resolveAsset(c.transitionPath))
    const target = bp.scenes.find((s) => s.id === c.toSceneId)
    if (target) {
      if (target.loopPath) urls.push(resolveAsset(target.loopPath))
      else if (target.stillPath) urls.push(resolveAsset(target.stillPath))
    }
  }
  return urls
}
