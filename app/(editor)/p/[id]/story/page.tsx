"use client"
import "@xyflow/react/dist/style.css"
import { ReactFlow, Background, Controls, useNodesState } from "@xyflow/react"
import { useEffect, useMemo, useState, useCallback } from "react"
import { nanoid } from "nanoid"
import type { Blueprint, Scene } from "@/lib/domain/types"
import { SceneNode } from "@/lib/canvas/SceneNode"

const nodeTypes = { scene: SceneNode }

export default function StoryCanvas({ params }: { params: { id: string } }) {
  const [bp, setBp] = useState<Blueprint | null>(null)
  const [selected, setSelected] = useState<string | null>(null)

  useEffect(() => {
    fetch(`/api/projects/${params.id}/blueprint`).then((r) => r.json()).then(setBp)
  }, [params.id])

  const resolveAsset = useCallback(
    (path: string) => `/api/projects/${params.id}/asset?path=${encodeURIComponent(path)}`,
    [params.id],
  )

  const nodes = useMemo(() => {
    if (!bp) return []
    return bp.scenes.map((s) => ({
      id: s.id,
      type: "scene",
      position: s.position,
      data: { scene: s, resolveAsset, isStart: bp.startSceneId === s.id },
    }))
  }, [bp, resolveAsset])

  const [rfNodes, setRfNodes, onNodesChange] = useNodesState(nodes)
  useEffect(() => setRfNodes(nodes), [nodes, setRfNodes])

  async function addScene() {
    if (!bp) return
    const newScene: Scene = {
      id: nanoid(8),
      title: "Untitled",
      position: { x: 100, y: 100 },
      prompt: "A foggy harbor at dawn",
      modelChoice: "nano-banana",
      refIds: [],
      stillPath: null,
      loopPath: null,
      history: [],
    }
    const updated: Blueprint = {
      ...bp,
      scenes: [...bp.scenes, newScene],
      startSceneId: bp.startSceneId || newScene.id,
    }
    setBp(updated)
    await fetch(`/api/projects/${params.id}/blueprint`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(updated),
    })
  }

  async function generateForSelected() {
    if (!bp || !selected) return
    const scene = bp.scenes.find((s) => s.id === selected)
    if (!scene) return
    const res = await fetch("/api/render/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        projectId: params.id,
        sceneId: selected,
        prompt: scene.prompt,
        model: scene.modelChoice,
      }),
    })
    if (!res.ok) {
      console.error(await res.json())
      return
    }
    // Reload blueprint
    const fresh = await (await fetch(`/api/projects/${params.id}/blueprint`)).json()
    setBp(fresh)
  }

  if (!bp) return <div>Loading…</div>

  return (
    <div style={{ position: "relative", height: "100%" }}>
      <div
        style={{
          position: "absolute",
          top: 8,
          left: 8,
          zIndex: 10,
          display: "flex",
          gap: 8,
          background: "#fff",
          padding: 8,
          border: "1px solid #ddd",
          borderRadius: 6,
        }}
      >
        <button onClick={addScene}>+ Scene</button>
        <button onClick={generateForSelected} disabled={!selected}>
          Generate selected
        </button>
      </div>
      <ReactFlow
        nodes={rfNodes}
        edges={[]}
        nodeTypes={nodeTypes}
        onNodesChange={onNodesChange}
        onSelectionChange={(p) => setSelected(p.nodes[0]?.id ?? null)}
        onNodeDragStop={async (_, node) => {
          if (!bp) return
          const updated: Blueprint = {
            ...bp,
            scenes: bp.scenes.map((s) =>
              s.id !== node.id ? s : { ...s, position: { x: node.position.x, y: node.position.y } },
            ),
          }
          setBp(updated)
          await fetch(`/api/projects/${params.id}/blueprint`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(updated),
          })
        }}
        fitView
      >
        <Background />
        <Controls />
      </ReactFlow>
    </div>
  )
}
