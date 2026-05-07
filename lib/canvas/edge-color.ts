// Deterministic source-id → hue mapping. All edges leaving a scene share the
// same hue so a branch reads at a glance: scene A → 5a + 5b are both magenta,
// scene C → 6 is teal, etc.

export function hueFor(id: string): number {
  // djb2 hash, then mod 360.
  let h = 5381
  for (let i = 0; i < id.length; i++) {
    h = ((h << 5) + h + id.charCodeAt(i)) >>> 0
  }
  return h % 360
}

export function edgeColor(sourceSceneId: string, opts: { selected?: boolean; intensity?: number } = {}): string {
  const h = hueFor(sourceSceneId)
  const sat = opts.selected ? 78 : 58
  const light = opts.selected ? 66 : 56
  return `hsl(${h}, ${sat}%, ${light}%)`
}

export function edgeColorAlpha(sourceSceneId: string, alpha: number): string {
  const h = hueFor(sourceSceneId)
  return `hsla(${h}, 60%, 56%, ${alpha})`
}
