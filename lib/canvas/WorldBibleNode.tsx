"use client"

export type WorldBibleNodeData = {
  worldBible: string
  onChange: (next: string) => void
}

export function WorldBibleNode({ data }: { data: WorldBibleNodeData }) {
  return (
    <div style={{ width: 360, background: "#fffbe6", border: "1px solid #ddd", borderRadius: 6, padding: 8, fontFamily: "Commit Mono, monospace" }}>
      <div style={{ fontSize: 11, fontWeight: 600, marginBottom: 4 }}>world bible</div>
      <textarea
        value={data.worldBible}
        onChange={(e) => data.onChange(e.target.value)}
        rows={8}
        style={{ width: "100%", padding: 6, fontFamily: "inherit", fontSize: 12 }}
      />
    </div>
  )
}
