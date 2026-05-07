"use client"
import type { Scene } from "@/lib/domain/types"
import { Handle, Position } from "@xyflow/react"

export type SceneNodeData = {
  scene: Scene
  resolveAsset: (path: string) => string
  isStart: boolean
}

export function SceneNode({ data }: { data: SceneNodeData }) {
  const { scene, resolveAsset, isStart } = data
  const src = scene.stillPath ? resolveAsset(scene.stillPath) : null
  return (
    <div
      style={{
        width: 240,
        background: "#fff",
        border: isStart ? "2px solid #0070f3" : "1px solid #ddd",
        borderRadius: 6,
        overflow: "hidden",
        fontFamily: "Commit Mono, monospace",
      }}
    >
      <div style={{ padding: "4px 8px", fontSize: 12, fontWeight: 600 }}>
        {isStart && "▶ "}
        {scene.title || "Untitled scene"}
      </div>
      <div style={{ aspectRatio: "16 / 9", background: "#eee", display: "grid", placeItems: "center" }}>
        {scene.loopPath
          ? (
            // eslint-disable-next-line jsx-a11y/media-has-caption
            <video src={resolveAsset(scene.loopPath)} autoPlay muted loop playsInline style={{ width: "100%", height: "100%", objectFit: "cover" }} />
          )
          : src
          ? <img src={src} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
          : <span style={{ fontSize: 12, color: "#888" }}>not generated yet</span>}
      </div>
      <Handle type="target" position={Position.Left} />
      <Handle type="source" position={Position.Right} />
    </div>
  )
}
