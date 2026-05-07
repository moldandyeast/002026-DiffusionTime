"use client"
import type { MoodboardImage } from "@/lib/domain/types"

export type ImageNodeData = {
  image: MoodboardImage
  resolveAsset: (path: string) => string
  onDelete: () => void
}

export function ImageNode({ data }: { data: ImageNodeData }) {
  const { image, resolveAsset, onDelete } = data
  return (
    <div style={{ width: 200, background: "#fff", border: "1px solid #ddd", borderRadius: 6, overflow: "hidden", fontFamily: "Commit Mono, monospace" }}>
      <img src={resolveAsset(image.path)} alt="" style={{ width: "100%", display: "block" }} />
      <div style={{ display: "flex", padding: 4, gap: 4, alignItems: "center", fontSize: 11 }}>
        <span style={{ flex: 1, opacity: 0.6 }}>{image.source}</span>
        <button onClick={onDelete}>×</button>
      </div>
    </div>
  )
}
