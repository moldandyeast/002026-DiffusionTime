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
 * Resolves when the asset bytes have been pulled into the HTTP cache, or
 * after a timeout (so a single slow asset doesn't hang the whole warmup).
 *
 * Uses fetch() rather than Image()/<video> elements because the latter rely
 * on `canplaythrough`/`onload` events that are unreliable for videos
 * (detached <video> elements often don't commit to buffering, and
 * canplaythrough firing depends on the server supporting Range requests).
 * Draining the body via fetch lands the bytes in the HTTP cache; the actual
 * <img>/<video> element pulls from cache when it mounts.
 */
export async function preloadOne(url: string, timeoutMs = 15000): Promise<void> {
  if (typeof window === "undefined") return
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), timeoutMs)
  try {
    const r = await fetch(url, { signal: ctrl.signal, credentials: "same-origin" })
    if (r.ok && r.body) {
      // Drain the response body so it's fully cached by the browser.
      await r.arrayBuffer()
    }
  } catch {
    // Timeout or network error — swallow so warmup completes regardless.
  } finally {
    clearTimeout(timer)
  }
}
