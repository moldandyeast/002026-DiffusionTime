"use client"
import type { Hotspot, Scene } from "@/lib/domain/types"
import { Handle, Position } from "@xyflow/react"

export type SceneNodeData = {
  scene: Scene
  resolveAsset: (path: string) => string
  isStart: boolean
  busyLabel?: string
  /** Outgoing connections' hotspots — overlaid on the preview, color-coded. */
  outgoingHotspots: { id: string; hotspot: Hotspot; color: string; label?: string }[]
}

export function SceneNode({ data }: { data: SceneNodeData }) {
  const { scene, resolveAsset, isStart, busyLabel, outgoingHotspots } = data
  const src = scene.stillPath ? resolveAsset(scene.stillPath) : null
  return (
    <div
      style={{
        width: 240,
        background: "var(--surface-1)",
        border: "1px solid",
        borderColor: isStart ? "var(--accent-blue)" : "var(--line)",
        borderRadius: 6,
        overflow: "hidden",
        position: "relative",
      }}
    >
      <div style={{
        padding: "6px 10px",
        fontSize: 11,
        fontWeight: 700,
        color: "var(--text)",
        display: "flex",
        alignItems: "center",
        gap: 6,
        borderBottom: "1px solid var(--line-soft)",
      }}>
        {isStart && <span style={{ color: "var(--accent-blue)" }}>▶</span>}
        <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {scene.title || "untitled"}
        </span>
      </div>
      <div style={{ aspectRatio: "16 / 9", background: "var(--surface-2)", display: "grid", placeItems: "center", position: "relative" }}>
        {scene.loopPath
          ? (
            // eslint-disable-next-line jsx-a11y/media-has-caption
            <video src={resolveAsset(scene.loopPath)} autoPlay muted loop playsInline style={{ width: "100%", height: "100%", objectFit: "cover" }} />
          )
          : src
          ? <img src={src} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
          : <span style={{ fontSize: 11, color: "var(--text-faded)" }}>not generated</span>}

        {/* Hotspot overlays — colored to match their connection's edge color. */}
        {outgoingHotspots.map((h) => (
          <div
            key={h.id}
            title={h.label ?? "hotspot"}
            style={{
              position: "absolute",
              left: `${h.hotspot.x * 100}%`,
              top: `${h.hotspot.y * 100}%`,
              width: `${h.hotspot.w * 100}%`,
              height: `${h.hotspot.h * 100}%`,
              border: `1.5px solid ${h.color}`,
              background: `${hslToRgba(h.color, 0.15)}`,
              borderRadius: 2,
              pointerEvents: "none",
              boxShadow: `0 0 0 1px rgba(0,0,0,0.35) inset`,
            }}
          />
        ))}

        {busyLabel && (
          <div style={{
            position: "absolute", inset: 0,
            background: "rgba(10,10,11,0.65)",
            color: "var(--text)", fontSize: 11,
            display: "flex", flexDirection: "column",
            gap: 8, alignItems: "center", justifyContent: "center",
          }}>
            <Spinner />
            <div>{busyLabel}</div>
          </div>
        )}
      </div>
      {busyLabel && (
        <div style={{
          position: "absolute", inset: 0,
          border: "1px solid var(--accent-blue)",
          borderRadius: 6,
          pointerEvents: "none",
          animation: "ff-pulse 1.4s ease-in-out infinite",
        }} />
      )}
      <Handle type="target" position={Position.Left} />
      <Handle type="source" position={Position.Right} />
    </div>
  )
}

function Spinner() {
  return (
    <div style={{
      width: 22, height: 22, borderRadius: "50%",
      border: "2px solid rgba(255,255,255,0.18)",
      borderTopColor: "var(--text)",
      animation: "ff-spin 0.9s linear infinite",
    }} />
  )
}

// "hsl(120, 60%, 55%)" + alpha → "hsla(120, 60%, 55%, 0.15)"
function hslToRgba(hsl: string, alpha: number): string {
  return hsl.replace(/^hsl\(/, "hsla(").replace(/\)$/, `, ${alpha})`)
}
