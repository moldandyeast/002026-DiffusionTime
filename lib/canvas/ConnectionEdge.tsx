"use client"
import { BaseEdge, getBezierPath, type EdgeProps } from "@xyflow/react"

export function ConnectionEdge(props: EdgeProps) {
  const [path] = getBezierPath({
    sourceX: props.sourceX, sourceY: props.sourceY,
    targetX: props.targetX, targetY: props.targetY,
    sourcePosition: props.sourcePosition,
    targetPosition: props.targetPosition,
  })
  return <BaseEdge path={path} markerEnd={props.markerEnd} style={{ strokeWidth: 2 }} />
}
