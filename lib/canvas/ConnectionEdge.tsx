"use client"
import { BaseEdge, EdgeLabelRenderer, getBezierPath, type EdgeProps } from "@xyflow/react"

export type ConnectionEdgeData = {
  transitionPath?: string | null
  resolveAsset?: (path: string) => string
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

  return (
    <>
      <BaseEdge path={path} markerEnd={props.markerEnd} style={{ strokeWidth: 2 }} />
      {transitionPath && resolveAsset && (
        <EdgeLabelRenderer>
          <div
            className="nodrag nopan"
            style={{
              position: "absolute",
              transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
              pointerEvents: "all",
              borderRadius: 6,
              overflow: "hidden",
              border: props.selected ? "2px solid #0070f3" : "1px solid rgba(255,255,255,0.6)",
              boxShadow: "0 4px 16px rgba(0,0,0,0.35)",
              background: "#000",
            }}
          >
            {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
            <video
              src={resolveAsset(transitionPath)}
              autoPlay
              loop
              muted
              playsInline
              style={{ display: "block", width: 144, height: 81, objectFit: "cover" }}
            />
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  )
}
