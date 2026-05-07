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

/** Reachable scene IDs from the start scene via BFS. */
export function reachable(bp: Blueprint): Set<string> {
  const seen = new Set<string>()
  if (!bp.scenes.some((s) => s.id === bp.startSceneId)) return seen
  const stack = [bp.startSceneId]
  while (stack.length > 0) {
    const id = stack.pop()!
    if (seen.has(id)) continue
    seen.add(id)
    for (const c of bp.connections.filter((c) => c.fromSceneId === id)) {
      stack.push(c.toSceneId)
    }
  }
  return seen
}

/**
 * Every asset URL the player can hit while walking the experience from start.
 * Used by warmup to preload before showing the player.
 */
export function allWarmupAssets(bp: Blueprint, resolveAsset: (p: string) => string): string[] {
  const reach = reachable(bp)
  const urls: string[] = []
  for (const s of bp.scenes) {
    if (!reach.has(s.id)) continue
    if (s.stillPath) urls.push(resolveAsset(s.stillPath))
    if (s.loopPath) urls.push(resolveAsset(s.loopPath))
  }
  for (const c of bp.connections) {
    if (!reach.has(c.fromSceneId) || !reach.has(c.toSceneId)) continue
    if (c.transitionPath) urls.push(resolveAsset(c.transitionPath))
  }
  return Array.from(new Set(urls))
}

/**
 * Resolves when the asset is buffered enough to play smoothly, or after a
 * timeout (so a single slow asset doesn't block the whole warmup).
 */
export function preloadOne(url: string, timeoutMs = 12000): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve()
  return new Promise<void>((resolve) => {
    let done = false
    const finish = () => { if (!done) { done = true; resolve() } }
    const t = setTimeout(finish, timeoutMs)

    if (url.endsWith(".mp4") || url.endsWith(".webm")) {
      const v = document.createElement("video")
      v.preload = "auto"
      v.muted = true
      v.playsInline = true
      v.addEventListener("canplaythrough", () => { clearTimeout(t); finish() }, { once: true })
      v.addEventListener("loadeddata", () => { clearTimeout(t); finish() }, { once: true })
      v.addEventListener("error", () => { clearTimeout(t); finish() }, { once: true })
      v.src = url
      v.load()
    } else {
      const img = new Image()
      img.onload = () => { clearTimeout(t); finish() }
      img.onerror = () => { clearTimeout(t); finish() }
      img.src = url
    }
  })
}
