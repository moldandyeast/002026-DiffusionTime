"use client"
import { useRef, useState, useCallback } from "react"
import type { Hotspot } from "@/lib/domain/types"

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
  const [drag, setDrag] = useState<{ start: [number, number]; end: [number, number] } | null>(null)
  const [hotspot, setHotspot] = useState<Hotspot | null>(initial ?? null)

  const onPointerDown = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    const rect = ref.current!.getBoundingClientRect()
    const x = (e.clientX - rect.left) / rect.width
    const y = (e.clientY - rect.top) / rect.height
    setDrag({ start: [x, y], end: [x, y] })
    setHotspot(null)
    // Capture on the handler element (the wrapping div), NOT on e.target which
    // would be the inner <img>. Capturing on the img redirects move/up events
    // to it and our handlers (on the parent) never see them.
    e.currentTarget.setPointerCapture(e.pointerId)
  }, [])

  const onPointerMove = useCallback((e: React.PointerEvent) => {
    if (!drag) return
    const rect = ref.current!.getBoundingClientRect()
    const x = (e.clientX - rect.left) / rect.width
    const y = (e.clientY - rect.top) / rect.height
    setDrag({ start: drag.start, end: [x, y] })
  }, [drag])

  const onPointerUp = useCallback(() => {
    if (!drag) return
    const [sx, sy] = drag.start
    const [ex, ey] = drag.end
    const x = Math.min(sx, ex)
    const y = Math.min(sy, ey)
    const w = Math.abs(ex - sx)
    const h = Math.abs(ey - sy)
    if (w > 0.01 && h > 0.01) setHotspot({ x, y, w, h })
    setDrag(null)
  }, [drag])

  const visible = hotspot ?? (drag ? toBox(drag.start, drag.end) : null)

  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.85)", zIndex: 100, display: "grid", placeItems: "center" }}>
      <div style={{ position: "relative", maxWidth: "90%", maxHeight: "90%" }}>
        <div ref={ref} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} style={{ position: "relative", touchAction: "none", userSelect: "none" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={imageUrl} alt="" style={{ display: "block", maxWidth: "100%", maxHeight: "80vh" }} />
          {visible && (
            <div
              style={{
                position: "absolute",
                left: `${visible.x * 100}%`,
                top: `${visible.y * 100}%`,
                width: `${visible.w * 100}%`,
                height: `${visible.h * 100}%`,
                border: "2px solid #0070f3",
                background: "rgba(0,112,243,0.12)",
                pointerEvents: "none",
              }}
            />
          )}
        </div>
        <div style={{ display: "flex", gap: 8, marginTop: 8, justifyContent: "flex-end" }}>
          <button onClick={onCancel}>Cancel</button>
          <button disabled={!hotspot} onClick={() => hotspot && onConfirm(hotspot)}>Confirm</button>
        </div>
      </div>
    </div>
  )
}

function toBox([sx, sy]: [number, number], [ex, ey]: [number, number]): Hotspot {
  return {
    x: Math.min(sx, ex),
    y: Math.min(sy, ey),
    w: Math.abs(ex - sx),
    h: Math.abs(ey - sy),
  }
}
