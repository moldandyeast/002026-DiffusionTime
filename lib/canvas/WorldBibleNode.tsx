"use client"
import { useEffect, useState } from "react"

export type WorldBibleNodeData = {
  worldBible: string
  onChange: (next: string) => void
}

export function WorldBibleNode({ data }: { data: WorldBibleNodeData }) {
  const [value, setValue] = useState(data.worldBible)
  useEffect(() => { setValue(data.worldBible) }, [data.worldBible])
  return (
    <div style={{
      width: 360,
      background: "var(--surface-2)",
      border: "1px solid var(--line)",
      borderRadius: 6,
      padding: 10,
    }}>
      <div style={{
        fontSize: 10, letterSpacing: "0.08em", textTransform: "uppercase",
        color: "var(--text-faded)", marginBottom: 6,
      }}>
        world bible
      </div>
      <textarea
        className="ff-textarea"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onBlur={() => { if (value !== data.worldBible) data.onChange(value) }}
        rows={8}
        style={{ width: "100%", resize: "vertical" }}
        placeholder="visual style, palette, recurring motifs, characters…"
      />
    </div>
  )
}
