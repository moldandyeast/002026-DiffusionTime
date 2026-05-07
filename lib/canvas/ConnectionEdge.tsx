"use client"
import { EdgeLabelRenderer, getBezierPath, useReactFlow, type EdgeProps } from "@xyflow/react"
import { useCallback, useRef, useState } from "react"

export type ConnectionEdgeData = {
  transitionPath?: string | null
  resolveAsset?: (path: string) => string
  busyLabel?: string
  /** Color computed from the source scene id; same as that scene's hotspot color. */
  color: string
  selectedColor: string
  /** Persisted offset of the label/preview chip from the curve midpoint. */
  labelOffset: { x: number; y: number }
  /** Called with the new offset (flow-space px) when the user drags the chip. */
  onLabelMove: (offset: { x: number; y: number }) => void
}

export function ConnectionEdge(props: EdgeProps) {
  const [path, midX, midY] = getBezierPath({
    sourceX: props.sourceX,
    sourceY: props.sourceY,
    targetX: props.targetX,
    targetY: props.targetY,
    sourcePosition: props.sourcePosition,
    targetPosition: props.targetPosition,
  })
  const data = props.data as ConnectionEdgeData
  const transitionPath = data.transitionPath ?? null
  const resolveAsset = data.resolveAsset
  const busyLabel = data.busyLabel
  const selected = !!props.selected
  const stroke = selected ? data.selectedColor : data.color

  // Local drag state for the chip — committed to blueprint on pointerup.
  const [draggingOffset, setDraggingOffset] = useState<{ x: number; y: number } | null>(null)
  const dragRef = useRef<{ startFlow: { x: number; y: number }; baseOffset: { x: number; y: number } } | null>(null)
  const { screenToFlowPosition } = useReactFlow()

  const onChipPointerDown = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation()
    e.currentTarget.setPointerCapture(e.pointerId)
    const startFlow = screenToFlowPosition({ x: e.clientX, y: e.clientY })
    dragRef.current = { startFlow, baseOffset: data.labelOffset }
    setDraggingOffset(data.labelOffset)
  }, [data.labelOffset, screenToFlowPosition])

  const onChipPointerMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    const r = dragRef.current
    if (!r) return
    const cur = screenToFlowPosition({ x: e.clientX, y: e.clientY })
    setDraggingOffset({
      x: r.baseOffset.x + (cur.x - r.startFlow.x),
      y: r.baseOffset.y + (cur.y - r.startFlow.y),
    })
  }, [screenToFlowPosition])

  const onChipPointerUp = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return
    const final = draggingOffset ?? data.labelOffset
    dragRef.current = null
    setDraggingOffset(null)
    e.currentTarget.releasePointerCapture(e.pointerId)
    data.onLabelMove(final)
  }, [draggingOffset, data])

  const offset = draggingOffset ?? data.labelOffset
  const labelX = midX + offset.x
  const labelY = midY + offset.y

  return (
    <>
      {/* Underlay: subtle hairline backing for depth. */}
      <path
        d={path}
        fill="none"
        stroke="rgba(255,255,255,0.06)"
        strokeWidth={selected ? 3 : 2}
      />
      {/* Animated dashed stroke — direction = source → target, color = source. */}
      <path
        d={path}
        fill="none"
        strokeWidth={selected ? 2.2 : 1.6}
        stroke={stroke}
        strokeDasharray="6 6"
        strokeLinecap="round"
        className="ff-edge-flow"
        style={{ pointerEvents: "none" }}
      />
      {/* Tether line from the geometric midpoint to the (possibly offset) chip,
          so it's clear which edge a moved chip belongs to. */}
      {(offset.x !== 0 || offset.y !== 0) && (
        <line
          x1={midX} y1={midY} x2={labelX} y2={labelY}
          stroke={stroke}
          strokeOpacity={0.4}
          strokeWidth={1}
          strokeDasharray="2 4"
          style={{ pointerEvents: "none" }}
        />
      )}
      {/* Wider invisible hit-area for selecting/clicking the edge. */}
      <path
        d={path}
        fill="none"
        stroke="transparent"
        strokeWidth={20}
        style={{ cursor: "pointer" }}
      />

      {(transitionPath || busyLabel || true) && resolveAsset && (
        <EdgeLabelRenderer>
          <div
            className="nodrag nopan"
            onPointerDown={onChipPointerDown}
            onPointerMove={onChipPointerMove}
            onPointerUp={onChipPointerUp}
            style={{
              position: "absolute",
              transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
              pointerEvents: "all",
              cursor: draggingOffset ? "grabbing" : "grab",
              borderRadius: 6,
              overflow: "hidden",
              border: `1px solid ${selected ? stroke : "var(--line)"}`,
              boxShadow: `0 4px 16px rgba(0,0,0,0.5)`,
              background: "var(--surface-2)",
              minWidth: transitionPath ? 144 : 36,
              userSelect: "none",
              touchAction: "none",
            }}
            title={transitionPath ? "drag to reposition" : "edge"}
          >
            {transitionPath && (
              // eslint-disable-next-line jsx-a11y/media-has-caption
              <video
                src={resolveAsset(transitionPath)}
                autoPlay
                loop
                muted
                playsInline
                style={{ display: "block", width: 144, height: 81, objectFit: "cover", pointerEvents: "none" }}
              />
            )}
            {!transitionPath && !busyLabel && (
              <div
                style={{
                  width: 36, height: 20,
                  display: "grid", placeItems: "center",
                  fontSize: 10,
                  color: stroke,
                  background: "transparent",
                }}
              >
                ●
              </div>
            )}
            {busyLabel && (
              <div style={{
                width: 144,
                height: transitionPath ? "auto" : 81,
                padding: transitionPath ? "6px 8px" : 0,
                display: "flex",
                gap: 8,
                alignItems: "center",
                justifyContent: "center",
                fontSize: 11,
                color: "var(--text)",
                background: transitionPath ? "rgba(0,0,0,0.55)" : undefined,
                ...(transitionPath ? { position: "absolute", inset: 0 } : {}),
              }}>
                <span style={{
                  width: 12, height: 12, borderRadius: "50%",
                  border: "2px solid rgba(255,255,255,0.18)",
                  borderTopColor: stroke,
                  animation: "ff-spin 0.9s linear infinite",
                  flexShrink: 0,
                }} />
                <span>{busyLabel}</span>
              </div>
            )}
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  )
}
