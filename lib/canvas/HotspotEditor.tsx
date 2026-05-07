"use client"
import { useRef, useState, useCallback } from "react"
import type { Hotspot } from "@/lib/domain/types"

type DragMode =
  | { kind: "draw"; start: [number, number] }
  | { kind: "move"; offset: [number, number]; original: Hotspot }
  | { kind: "resize"; corner: Corner; anchor: [number, number] }

type Corner = "tl" | "tr" | "bl" | "br"

// Corners are detected within this normalized radius around the rectangle's
// corner positions. Tuned for ~80px radius on a 1920px-wide editor.
const CORNER_HIT = 0.04
// Minimum normalized size to count as a real hotspot.
const MIN_SIZE = 0.02

export function HotspotEditor({
  imageUrl,
  initial,
  onConfirm,
  onCancel,
}: {
  imageUrl: string
  initial?: Hotspot
  onConfirm: (h: Hotspot) => void
  onCancel: () => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [hotspot, setHotspot] = useState<Hotspot | null>(initial ?? null)
  const [drag, setDrag] = useState<DragMode | null>(null)

  const toNorm = useCallback((clientX: number, clientY: number): [number, number] => {
    const rect = ref.current!.getBoundingClientRect()
    return [
      clamp01((clientX - rect.left) / rect.width),
      clamp01((clientY - rect.top) / rect.height),
    ]
  }, [])

  const cornerHit = useCallback((p: [number, number], h: Hotspot): Corner | null => {
    const corners: Record<Corner, [number, number]> = {
      tl: [h.x, h.y],
      tr: [h.x + h.w, h.y],
      bl: [h.x, h.y + h.h],
      br: [h.x + h.w, h.y + h.h],
    }
    let best: { corner: Corner; dist: number } | null = null
    for (const k of ["tl", "tr", "bl", "br"] as Corner[]) {
      const [cx, cy] = corners[k]
      const dx = p[0] - cx
      const dy = p[1] - cy
      const dist = Math.hypot(dx, dy)
      if (dist <= CORNER_HIT && (!best || dist < best.dist)) best = { corner: k, dist }
    }
    return best?.corner ?? null
  }, [])

  const insideHotspot = useCallback((p: [number, number], h: Hotspot): boolean => {
    return p[0] >= h.x && p[0] <= h.x + h.w && p[1] >= h.y && p[1] <= h.y + h.h
  }, [])

  const onPointerDown = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    const p = toNorm(e.clientX, e.clientY)
    e.currentTarget.setPointerCapture(e.pointerId)
    if (hotspot) {
      const corner = cornerHit(p, hotspot)
      if (corner) {
        // Anchor = the OPPOSITE corner; we resize relative to it.
        const anchor: [number, number] = corner === "tl"
          ? [hotspot.x + hotspot.w, hotspot.y + hotspot.h]
          : corner === "tr"
            ? [hotspot.x, hotspot.y + hotspot.h]
            : corner === "bl"
              ? [hotspot.x + hotspot.w, hotspot.y]
              : [hotspot.x, hotspot.y]
        setDrag({ kind: "resize", corner, anchor })
        return
      }
      if (insideHotspot(p, hotspot)) {
        setDrag({ kind: "move", offset: [p[0] - hotspot.x, p[1] - hotspot.y], original: hotspot })
        return
      }
    }
    // Empty canvas → start drawing a new rect; clear any existing.
    setDrag({ kind: "draw", start: p })
    setHotspot({ x: p[0], y: p[1], w: 0, h: 0 })
  }, [hotspot, toNorm, cornerHit, insideHotspot])

  const onPointerMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (!drag) return
    const p = toNorm(e.clientX, e.clientY)
    if (drag.kind === "draw") {
      const [sx, sy] = drag.start
      setHotspot({
        x: Math.min(sx, p[0]),
        y: Math.min(sy, p[1]),
        w: Math.abs(p[0] - sx),
        h: Math.abs(p[1] - sy),
      })
    } else if (drag.kind === "move") {
      const x = clamp01(p[0] - drag.offset[0])
      const y = clamp01(p[1] - drag.offset[1])
      // Clamp so the rectangle stays in bounds.
      const cx = Math.min(x, 1 - drag.original.w)
      const cy = Math.min(y, 1 - drag.original.h)
      setHotspot({ x: Math.max(0, cx), y: Math.max(0, cy), w: drag.original.w, h: drag.original.h })
    } else {
      const [ax, ay] = drag.anchor
      setHotspot({
        x: Math.min(ax, p[0]),
        y: Math.min(ay, p[1]),
        w: Math.abs(p[0] - ax),
        h: Math.abs(p[1] - ay),
      })
    }
  }, [drag, toNorm])

  const onPointerUp = useCallback(() => {
    if (!drag) return
    setDrag(null)
    setHotspot((h) => {
      if (!h) return h
      // Drop tiny rectangles that were probably accidental clicks.
      if (h.w < MIN_SIZE || h.h < MIN_SIZE) return null
      return h
    })
  }, [drag])

  const cursor: string =
    !drag && hotspot
      ? "default"
      : drag?.kind === "move"
        ? "grabbing"
        : drag?.kind === "resize"
          ? "nwse-resize"
          : "crosshair"

  return (
    <div style={{
      position: "fixed", inset: 0,
      background: "rgba(10,10,11,0.92)",
      backdropFilter: "blur(2px)",
      zIndex: 100, display: "grid", placeItems: "center",
    }}>
      <div style={{ position: "relative", maxWidth: "90%", maxHeight: "90%" }}>
        <div
          ref={ref}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          style={{ position: "relative", touchAction: "none", userSelect: "none", cursor }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={imageUrl} alt="" draggable={false} style={{ display: "block", maxWidth: "100%", maxHeight: "80vh", pointerEvents: "none" }} />
          {hotspot && (
            <>
              <div
                style={{
                  position: "absolute",
                  left: `${hotspot.x * 100}%`,
                  top: `${hotspot.y * 100}%`,
                  width: `${hotspot.w * 100}%`,
                  height: `${hotspot.h * 100}%`,
                  border: "2px solid #0070f3",
                  background: "rgba(0,112,243,0.12)",
                  pointerEvents: "none",
                  cursor: "move",
                }}
              />
              {(["tl", "tr", "bl", "br"] as Corner[]).map((c) => {
                const cx = c === "tl" || c === "bl" ? hotspot.x : hotspot.x + hotspot.w
                const cy = c === "tl" || c === "tr" ? hotspot.y : hotspot.y + hotspot.h
                return (
                  <div
                    key={c}
                    style={{
                      position: "absolute",
                      left: `${cx * 100}%`,
                      top: `${cy * 100}%`,
                      width: 12,
                      height: 12,
                      transform: "translate(-50%, -50%)",
                      background: "#0070f3",
                      border: "2px solid #fff",
                      borderRadius: 2,
                      pointerEvents: "none",
                      cursor: "nwse-resize",
                    }}
                  />
                )
              })}
            </>
          )}
        </div>
        <div style={{ display: "flex", gap: 8, marginTop: 12, justifyContent: "space-between", alignItems: "center" }}>
          <span className="ff-faded" style={{ fontSize: 11 }}>
            {hotspot ? "drag to move · drag corner to resize · drag empty area to redraw" : "drag to draw a hotspot rectangle"}
          </span>
          <div style={{ display: "flex", gap: 6 }}>
            <button className="ff-button" onClick={() => setHotspot(null)} disabled={!hotspot}>clear</button>
            <button className="ff-button" onClick={onCancel}>cancel</button>
            <button
              className="ff-button ff-button-primary"
              disabled={!hotspot || hotspot.w < MIN_SIZE || hotspot.h < MIN_SIZE}
              onClick={() => hotspot && onConfirm(hotspot)}
            >
              confirm
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

function clamp01(n: number): number {
  return Math.max(0, Math.min(1, n))
}
