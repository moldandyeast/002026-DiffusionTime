"use client"
import { EdgeLabelRenderer, getBezierPath, type EdgeProps } from "@xyflow/react"

export type ConnectionEdgeData = {
  transitionPath?: string | null
  resolveAsset?: (path: string) => string
  busyLabel?: string
}

export function ConnectionEdge(props: EdgeProps) {
  const [path, labelX, labelY] = getBezierPath({
    sourceX: props.sourceX,
    sourceY: props.sourceY,
    targetX: props.targetX,
    targetY: props.targetY,
    sourcePosition: props.sourcePosition,
    targetPosition: props.targetPosition,
  })
  const data = props.data as ConnectionEdgeData | undefined
  const transitionPath = data?.transitionPath ?? null
  const resolveAsset = data?.resolveAsset
  const busyLabel = data?.busyLabel
  const selected = !!props.selected

  return (
    <>
      {/* Underlay: subtle hairline backing so the dashes ride on a faint guide. */}
      <path
        d={path}
        fill="none"
        stroke="rgba(255,255,255,0.06)"
        strokeWidth={selected ? 2.5 : 1.5}
      />
      {/* Animated dashed stroke — direction = source → target. */}
      <path
        d={path}
        fill="none"
        strokeWidth={selected ? 2 : 1.5}
        stroke={selected ? "var(--accent-blue)" : "var(--text-muted)"}
        strokeDasharray="6 6"
        strokeLinecap="round"
        className="ff-edge-flow"
        style={{ pointerEvents: "none" }}
      />
      {/* Wider invisible hit-area for selecting/clicking the edge. */}
      <path
        d={path}
        fill="none"
        stroke="transparent"
        strokeWidth={20}
        style={{ cursor: "pointer" }}
      />

      {(transitionPath || busyLabel) && resolveAsset && (
        <EdgeLabelRenderer>
          <div
            className="nodrag nopan"
            style={{
              position: "absolute",
              transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
              pointerEvents: "all",
              borderRadius: 6,
              overflow: "hidden",
              border: selected ? "1px solid var(--accent-blue)" : "1px solid var(--line)",
              boxShadow: "0 4px 16px rgba(0,0,0,0.5)",
              background: "var(--surface-2)",
              minWidth: 144,
            }}
          >
            {transitionPath && (
              // eslint-disable-next-line jsx-a11y/media-has-caption
              <video
                src={resolveAsset(transitionPath)}
                autoPlay
                loop
                muted
                playsInline
                style={{ display: "block", width: 144, height: 81, objectFit: "cover" }}
              />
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
                  borderTopColor: "var(--accent-blue)",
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
