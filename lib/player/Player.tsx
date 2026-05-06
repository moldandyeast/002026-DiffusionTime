"use client"
import { useState } from "react"
import type { Blueprint } from "@/lib/domain/types"

export type PlayerProps = {
  blueprint: Blueprint
  resolveAsset: (relativePath: string) => string
}

export function Player({ blueprint, resolveAsset }: PlayerProps) {
  const [currentId, setCurrentId] = useState(blueprint.startSceneId)
  const scene = blueprint.scenes.find((s) => s.id === currentId)
  if (!scene) return <div>Scene not found</div>

  const aspect =
    blueprint.ratio === "1:1" ? "1 / 1" :
    blueprint.ratio === "4:3" ? "4 / 3" :
    "16 / 9"

  return (
    <div style={{ display: "grid", placeItems: "center", height: "100%", background: "#000" }}>
      <div style={{ position: "relative", aspectRatio: aspect, maxHeight: "95%", maxWidth: "95%", width: "auto" }}>
        {scene.stillPath ? (
          <img
            src={resolveAsset(scene.stillPath)}
            alt={scene.title}
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
          />
        ) : (
          <div style={{ color: "#fff", padding: 16 }}>scene &quot;{scene.title}&quot; not yet generated</div>
        )}
        <button
          onClick={() => setCurrentId(blueprint.startSceneId)}
          style={{ position: "absolute", top: 8, left: 8, padding: 4 }}
        >
          ↻ Restart
        </button>
      </div>
    </div>
  )
}
