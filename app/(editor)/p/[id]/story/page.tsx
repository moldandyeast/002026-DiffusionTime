"use client"
import "@xyflow/react/dist/style.css"
import {
  ReactFlow, Background, Controls, useNodesState, useEdgesState,
  type Connection as RFConnection, type Node, type Edge,
} from "@xyflow/react"
import { useEffect, useMemo, useState, useCallback } from "react"
import { nanoid } from "nanoid"
import type { Blueprint, Connection, Moodboard, Scene } from "@/lib/domain/types"
import { SceneNode } from "@/lib/canvas/SceneNode"
import { ConnectionEdge } from "@/lib/canvas/ConnectionEdge"
import { HotspotEditor } from "@/lib/canvas/HotspotEditor"
import { Inspector } from "@/lib/inspector/Inspector"
import { MaskBrush } from "@/lib/canvas/MaskBrush"

const nodeTypes = { scene: SceneNode }
const edgeTypes = { connection: ConnectionEdge }

export default function StoryCanvas({ params }: { params: { id: string } }) {
  const [bp, setBp] = useState<Blueprint | null>(null)
  const [mb, setMb] = useState<Moodboard | null>(null)
  const [selected, setSelected] = useState<string | null>(null)
  const [selectedEdge, setSelectedEdge] = useState<string | null>(null)
  const [pendingConnection, setPendingConnection] = useState<RFConnection | null>(null)
  const [maskingScene, setMaskingScene] = useState<Scene | null>(null)
  const [editingHotspotConnId, setEditingHotspotConnId] = useState<string | null>(null)

  useEffect(() => {
    fetch(`/api/projects/${params.id}/blueprint`).then((r) => r.json()).then(setBp)
  }, [params.id])

  useEffect(() => {
    fetch(`/api/projects/${params.id}/moodboard`).then((r) => r.json()).then(setMb)
  }, [params.id])

  const resolveAsset = useCallback(
    (path: string) => `/api/projects/${params.id}/asset?path=${encodeURIComponent(path)}`,
    [params.id],
  )

  const nodes = useMemo<Node[]>(() => {
    if (!bp) return []
    return bp.scenes.map((s) => ({
      id: s.id,
      type: "scene",
      position: s.position,
      data: { scene: s, resolveAsset, isStart: bp.startSceneId === s.id },
    }))
  }, [bp, resolveAsset])

  const edges = useMemo<Edge[]>(() => {
    if (!bp) return []
    return bp.connections.map((c) => ({
      id: c.id,
      source: c.fromSceneId,
      target: c.toSceneId,
      type: "connection",
      data: { transitionPath: c.transitionPath, resolveAsset },
    }))
  }, [bp, resolveAsset])

  const [rfNodes, setRfNodes, onNodesChange] = useNodesState(nodes)
  const [rfEdges, setRfEdges, onEdgesChange] = useEdgesState(edges)
  useEffect(() => {
    setRfNodes((prev) => {
      const prevById = new Map(prev.map((n) => [n.id, n]))
      return nodes.map((n) => {
        const p = prevById.get(n.id)
        return p ? { ...n, selected: p.selected, dragging: p.dragging } : n
      })
    })
  }, [nodes, setRfNodes])
  useEffect(() => {
    setRfEdges((prev) => {
      const prevById = new Map(prev.map((e) => [e.id, e]))
      return edges.map((e) => {
        const p = prevById.get(e.id)
        return p ? { ...e, selected: p.selected } : e
      })
    })
  }, [edges, setRfEdges])

  async function persistBlueprint(next: Blueprint) {
    setBp(next)
    await fetch(`/api/projects/${params.id}/blueprint`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(next),
    })
  }

  const onConnect = useCallback((conn: RFConnection) => {
    if (!bp || !conn.source || !conn.target) return
    const fromScene = bp.scenes.find((s) => s.id === conn.source)
    if (!fromScene?.stillPath) {
      alert("Generate the source scene's still before adding a hotspot.")
      return
    }
    setPendingConnection(conn)
  }, [bp])

  async function confirmHotspot(h: { x: number; y: number; w: number; h: number }) {
    if (!bp || !pendingConnection?.source || !pendingConnection?.target) return
    const newConn: Connection = {
      id: nanoid(8),
      fromSceneId: pendingConnection.source,
      toSceneId: pendingConnection.target,
      hotspot: h,
      transitionPath: null,
    }
    // Auto-attach the source scene as a visual ref on the target — connecting
    // A → B usually means B should visually echo A. Deduped; the user can
    // detach via the inspector's scene-ref chips if they don't want it.
    const targetId = pendingConnection.target
    const sourceId = pendingConnection.source
    await persistBlueprint({
      ...bp,
      connections: [...bp.connections, newConn],
      scenes: bp.scenes.map((s) =>
        s.id !== targetId
          ? s
          : { ...s, sceneRefIds: s.sceneRefIds.includes(sourceId) ? s.sceneRefIds : [...s.sceneRefIds, sourceId] },
      ),
    })
    setPendingConnection(null)
  }

  async function addScene() {
    if (!bp) return
    const s: Scene = {
      id: nanoid(8),
      title: "Untitled",
      position: { x: 100 + bp.scenes.length * 60, y: 100 + bp.scenes.length * 40 },
      prompt: "",
      modelChoice: "nano-banana",
      refIds: [],
      sceneRefIds: [],
      stillPath: null,
      loopPath: null,
      loopModel: "pixverse-4.5",
      history: [],
    }
    await persistBlueprint({
      ...bp,
      scenes: [...bp.scenes, s],
      startSceneId: bp.startSceneId || s.id,
    })
  }

  async function generateForSelected(promptOverride?: string) {
    if (!bp || !selected) return
    const scene = bp.scenes.find((s) => s.id === selected)
    if (!scene) return
    const promptToUse = promptOverride ?? scene.prompt
    const res = await fetch("/api/render/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        projectId: params.id,
        sceneId: selected,
        prompt: promptToUse,
        model: scene.modelChoice,
      }),
    })
    if (!res.ok) { console.error(await res.json()); return }
    const fresh = await (await fetch(`/api/projects/${params.id}/blueprint`)).json()
    setBp(fresh)
  }

  if (!bp) return <div>Loading&hellip;</div>

  const pendingFromScene = pendingConnection
    ? bp.scenes.find((s) => s.id === pendingConnection.source)
    : null

  return (
    <div style={{ display: "flex", height: "100%" }}>
      <div style={{ position: "relative", flex: 1 }}>
        <div style={{ position: "absolute", top: 8, left: 8, zIndex: 10, display: "flex", gap: 8, background: "#fff", padding: 8, border: "1px solid #ddd", borderRadius: 6 }}>
          <button onClick={addScene}>+ Scene</button>
          <button onClick={() => generateForSelected()} disabled={!selected}>Generate selected</button>
        </div>
        <ReactFlow
          nodes={rfNodes}
          edges={rfEdges}
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={onConnect}
          onSelectionChange={(p) => {
            setSelected(p.nodes[0]?.id ?? null)
            setSelectedEdge(p.edges[0]?.id ?? null)
          }}
          onNodeDragStop={async (_, node) => {
            if (!bp) return
            await persistBlueprint({
              ...bp,
              scenes: bp.scenes.map((s) =>
                s.id !== node.id ? s : { ...s, position: { x: node.position.x, y: node.position.y } },
              ),
            })
          }}
          fitView
        >
          <Background />
          <Controls />
        </ReactFlow>
        {pendingFromScene?.stillPath && (
          <HotspotEditor
            imageUrl={resolveAsset(pendingFromScene.stillPath)}
            onCancel={() => setPendingConnection(null)}
            onConfirm={confirmHotspot}
          />
        )}
        {editingHotspotConnId && bp && (() => {
          const conn = bp.connections.find((x) => x.id === editingHotspotConnId)
          const fromScene = conn ? bp.scenes.find((s) => s.id === conn.fromSceneId) : null
          if (!conn || !fromScene?.stillPath) return null
          return (
            <HotspotEditor
              imageUrl={resolveAsset(fromScene.stillPath)}
              initial={conn.hotspot}
              onCancel={() => setEditingHotspotConnId(null)}
              onConfirm={async (h) => {
                await persistBlueprint({
                  ...bp,
                  connections: bp.connections.map((x) =>
                    x.id === conn.id ? { ...x, hotspot: h } : x,
                  ),
                })
                setEditingHotspotConnId(null)
              }}
            />
          )
        })()}
      </div>
      {selected && !selectedEdge && bp && (() => {
        const scene = bp.scenes.find((s) => s.id === selected)
        if (!scene) return null
        return (
          <Inspector
            scene={scene}
            resolveAsset={resolveAsset}
            busy={false}
            availableRefs={(mb?.images ?? []).map((i) => ({ id: i.id, path: i.path }))}
            availableScenes={bp.scenes
              .filter((s) => s.id !== scene.id)
              .map((s) => ({ id: s.id, title: s.title, stillPath: s.stillPath }))}
            onChange={async (next) => {
              await persistBlueprint({
                ...bp,
                scenes: bp.scenes.map((s) => (s.id === scene.id ? next : s)),
              })
            }}
            onGenerate={(promptOverride) => generateForSelected(promptOverride)}
            onAnimate={async () => {
              await fetch("/api/render/loop", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ projectId: params.id, sceneId: scene.id }),
              })
              const fresh = await (await fetch(`/api/projects/${params.id}/blueprint`)).json()
              setBp(fresh)
            }}
            onSetStart={() => persistBlueprint({ ...bp, startSceneId: scene.id })}
            onDelete={async () => {
              if (!confirm("Delete this scene?")) return
              if (bp.startSceneId === scene.id) { alert("Reassign start before deleting."); return }
              await persistBlueprint({
                ...bp,
                scenes: bp.scenes.filter((s) => s.id !== scene.id),
                connections: bp.connections.filter((c) => c.fromSceneId !== scene.id && c.toSceneId !== scene.id),
              })
              setSelected(null)
            }}
            onLanguageEdit={async (instruction) => {
              await fetch("/api/render/edit", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ kind: "language", projectId: params.id, sceneId: scene.id, instruction }),
              })
              const fresh = await (await fetch(`/api/projects/${params.id}/blueprint`)).json()
              setBp(fresh)
            }}
            onMaskEdit={() => setMaskingScene(scene)}
          />
        )
      })()}
      {selectedEdge && bp && (() => {
        const c = bp.connections.find((x) => x.id === selectedEdge)
        if (!c) return null
        const fromScene = bp.scenes.find((s) => s.id === c.fromSceneId)
        const toScene = bp.scenes.find((s) => s.id === c.toSceneId)
        return (
          <aside style={{ width: 280, padding: 12, borderLeft: "1px solid #ddd", fontFamily: "Commit Mono, monospace", fontSize: 13, overflow: "auto" }}>
            <h3 style={{ margin: "0 0 8px" }}>Connection</h3>
            <div style={{ fontSize: 12, opacity: 0.7 }}>
              {fromScene?.title ?? c.fromSceneId} &rarr; {toScene?.title ?? c.toSceneId}
            </div>
            <button
              style={{ width: "100%", marginTop: 8 }}
              onClick={() => setEditingHotspotConnId(c.id)}
              disabled={!fromScene?.stillPath}
            >
              Edit hotspot
            </button>
            <select
              value={c.transitionModel ?? "pixverse-4.5"}
              onChange={async (e) => {
                const next = e.target.value as NonNullable<typeof c.transitionModel>
                await persistBlueprint({
                  ...bp,
                  connections: bp.connections.map((x) =>
                    x.id === c.id ? { ...x, transitionModel: next } : x,
                  ),
                })
              }}
              style={{ width: "100%", marginTop: 8, padding: 6, fontSize: 12 }}
              title="Video model for transition"
            >
              <option value="pixverse-4.5">pixverse 4.5</option>
              <option value="kling-1.6-pro">kling 1.6 pro</option>
              <option value="seedance-pro">seedance pro</option>
              <option value="vidu-q1">vidu q1</option>
            </select>
            <button
              style={{ width: "100%", marginTop: 8 }}
              onClick={async () => {
                await fetch("/api/render/transition", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ projectId: params.id, connectionId: c.id }),
                })
                const fresh = await (await fetch(`/api/projects/${params.id}/blueprint`)).json()
                setBp(fresh)
              }}
            >
              Generate transition
            </button>
            {c.transitionPath && (
              // eslint-disable-next-line jsx-a11y/media-has-caption
              <video src={resolveAsset(c.transitionPath)} controls style={{ width: "100%", marginTop: 8 }} />
            )}
            <hr style={{ margin: "12px 0" }} />
            <button
              style={{ width: "100%", color: "#c00" }}
              onClick={async () => {
                if (!confirm("Delete this connection?")) return
                await persistBlueprint({
                  ...bp,
                  connections: bp.connections.filter((x) => x.id !== c.id),
                })
                setSelectedEdge(null)
              }}
            >
              Delete connection
            </button>
          </aside>
        )
      })()}
      {maskingScene?.stillPath && (
        <MaskBrush
          imageUrl={resolveAsset(maskingScene.stillPath)}
          onCancel={() => setMaskingScene(null)}
          onConfirm={async ({ prompt, maskBase64 }) => {
            await fetch("/api/render/edit", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ kind: "mask", projectId: params.id, sceneId: maskingScene.id, prompt, maskBase64 }),
            })
            setMaskingScene(null)
            const fresh = await (await fetch(`/api/projects/${params.id}/blueprint`)).json()
            setBp(fresh)
          }}
        />
      )}
    </div>
  )
}
