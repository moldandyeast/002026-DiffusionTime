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
    <div style={{
      width: 200,
      background: "var(--surface-1)",
      border: "1px solid var(--line)",
      borderRadius: 6,
      overflow: "hidden",
    }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={resolveAsset(image.path)} alt="" style={{ width: "100%", display: "block" }} />
      <div style={{
        display: "flex", padding: "6px 8px", gap: 6,
        alignItems: "center", fontSize: 11,
        borderTop: "1px solid var(--line-soft)",
      }}>
        <span className="ff-faded" style={{ flex: 1 }}>{image.source}</span>
        <button
          className="ff-button"
          onClick={onDelete}
          style={{ padding: "2px 8px", fontSize: 11 }}
        >
          ×
        </button>
      </div>
    </div>
  )
}
