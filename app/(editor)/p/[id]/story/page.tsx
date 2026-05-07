"use client"
import "@xyflow/react/dist/style.css"
import {
  ReactFlow, ReactFlowProvider, Background, Controls,
  useNodesState, useEdgesState, useReactFlow,
  type Connection as RFConnection, type Node, type Edge,
} from "@xyflow/react"
import { useEffect, useMemo, useState, useCallback, useRef } from "react"
import { nanoid } from "nanoid"
import type { Blueprint, Connection, Moodboard, Scene } from "@/lib/domain/types"
import { SceneNode } from "@/lib/canvas/SceneNode"
import { ConnectionEdge } from "@/lib/canvas/ConnectionEdge"
import { HotspotEditor } from "@/lib/canvas/HotspotEditor"
import { Inspector } from "@/lib/inspector/Inspector"
import { MaskBrush } from "@/lib/canvas/MaskBrush"
import { edgeColor } from "@/lib/canvas/edge-color"

const nodeTypes = { scene: SceneNode }
const edgeTypes = { connection: ConnectionEdge }

export default function StoryCanvas({ params }: { params: { id: string } }) {
  return (
    <ReactFlowProvider>
      <StoryCanvasInner params={params} />
    </ReactFlowProvider>
  )
}

function StoryCanvasInner({ params }: { params: { id: string } }) {
  const [bp, setBp] = useState<Blueprint | null>(null)
  const [mb, setMb] = useState<Moodboard | null>(null)
  const [selected, setSelected] = useState<string | null>(null)
  const [selectedEdge, setSelectedEdge] = useState<string | null>(null)
  const [pendingConnection, setPendingConnection] = useState<RFConnection | null>(null)
  const [maskingScene, setMaskingScene] = useState<Scene | null>(null)
  const [editingHotspotConnId, setEditingHotspotConnId] = useState<string | null>(null)
  // Organic-mode: drop a connection on empty space → spawn a new scene there
  // by typing what happens next.
  const [organicNew, setOrganicNew] = useState<{
    sourceId: string
    flowPosition: { x: number; y: number }
    screenPosition: { x: number; y: number }
  } | null>(null)
  // Per-id busy markers. Key is sceneId or connectionId; value is the human
  // label shown on the corresponding node/edge while the call is in flight.
  const [busyById, setBusyById] = useState<Record<string, string>>({})

  // Tracks the source node of an in-flight connect drag so we can detect
  // "released on empty space" inside onConnectEnd. onConnect fires first
  // when a target was hit; we clear the ref there. If onConnectEnd runs
  // with the ref still set, the drag landed on nothing.
  const dragSourceRef = useRef<string | null>(null)
  const { screenToFlowPosition } = useReactFlow()

  const setBusy = useCallback((id: string, label: string) => {
    setBusyById((b) => ({ ...b, [id]: label }))
  }, [])
  const clearBusy = useCallback((id: string) => {
    setBusyById((b) => {
      const next = { ...b }
      delete next[id]
      return next
    })
  }, [])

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
    return bp.scenes.map((s) => {
      const outgoing = bp.connections.filter((c) => c.fromSceneId === s.id)
      return {
        id: s.id,
        type: "scene",
        position: s.position,
        data: {
          scene: s,
          resolveAsset,
          isStart: bp.startSceneId === s.id,
          busyLabel: busyById[s.id],
          outgoingHotspots: outgoing.map((c) => ({
            id: c.id,
            hotspot: c.hotspot,
            color: edgeColor(c.fromSceneId),
            label: c.label,
          })),
        },
      }
    })
  }, [bp, resolveAsset, busyById])

  const persistConnectionPatch = useCallback(async (connectionId: string, patch: Partial<Connection>) => {
    setBp((prev) => {
      if (!prev) return prev
      const next = {
        ...prev,
        connections: prev.connections.map((c) => (c.id === connectionId ? { ...c, ...patch } : c)),
      }
      // Fire-and-forget persist — debounced is overkill here; users rarely
      // change a single edge twice in 100ms.
      void fetch(`/api/projects/${params.id}/blueprint`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(next),
      })
      return next
    })
  }, [params.id])

  const edges = useMemo<Edge[]>(() => {
    if (!bp) return []
    return bp.connections.map((c) => ({
      id: c.id,
      source: c.fromSceneId,
      target: c.toSceneId,
      type: "connection",
      data: {
        transitionPath: c.transitionPath,
        resolveAsset,
        busyLabel: busyById[c.id],
        color: edgeColor(c.fromSceneId),
        selectedColor: edgeColor(c.fromSceneId, { selected: true }),
        labelOffset: c.labelOffset ?? { x: 0, y: 0 },
        onLabelMove: (offset: { x: number; y: number }) =>
          persistConnectionPatch(c.id, { labelOffset: offset }),
      },
    }))
  }, [bp, resolveAsset, busyById, persistConnectionPatch])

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

  const onConnectStart = useCallback((_: unknown, params: { nodeId: string | null }) => {
    dragSourceRef.current = params.nodeId
  }, [])

  const onConnect = useCallback((conn: RFConnection) => {
    // Drag landed on a target handle — disable organic mode for this drag.
    dragSourceRef.current = null
    if (!bp || !conn.source || !conn.target) return
    const fromScene = bp.scenes.find((s) => s.id === conn.source)
    if (!fromScene?.stillPath) {
      alert("Generate the source scene's still before adding a hotspot.")
      return
    }
    setPendingConnection(conn)
  }, [bp])

  const onConnectEnd = useCallback((event: MouseEvent | TouchEvent) => {
    const sourceId = dragSourceRef.current
    dragSourceRef.current = null
    if (!sourceId || !bp) return
    const fromScene = bp.scenes.find((s) => s.id === sourceId)
    if (!fromScene) return
    // Pull screen coords whether mouse or touch.
    const point = "clientX" in event
      ? { x: event.clientX, y: event.clientY }
      : event.changedTouches?.[0]
        ? { x: event.changedTouches[0].clientX, y: event.changedTouches[0].clientY }
        : null
    if (!point) return
    const flowPos = screenToFlowPosition(point)
    setOrganicNew({
      sourceId,
      flowPosition: { x: flowPos.x, y: flowPos.y },
      screenPosition: point,
    })
  }, [bp, screenToFlowPosition])

  async function confirmHotspot(h: { x: number; y: number; w: number; h: number }) {
    if (!bp || !pendingConnection?.source || !pendingConnection?.target) return
    const newConn: Connection = {
      id: nanoid(8),
      fromSceneId: pendingConnection.source,
      toSceneId: pendingConnection.target,
      hotspot: h,
      transitionPath: null,
      motionPrompt: "",
      labelOffset: { x: 0, y: 0 },
      transitionHistory: [],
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
      loopPrompt: "",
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
    setBusy(scene.id, `generating · ${scene.modelChoice}`)
    try {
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
      if (!res.ok) {
        const body = await res.json().catch(() => ({}))
        console.error("generate failed:", body)
        setBusy(scene.id, `error: ${body.error?.toString().slice(0, 60) ?? "unknown"}`)
        setTimeout(() => clearBusy(scene.id), 4000)
        return
      }
      const fresh = await (await fetch(`/api/projects/${params.id}/blueprint`)).json()
      setBp(fresh)
      clearBusy(scene.id)
    } catch (err) {
      console.error(err)
      setBusy(scene.id, "error: network")
      setTimeout(() => clearBusy(scene.id), 4000)
    }
  }

  if (!bp) return <div style={{ padding: 24, color: "var(--text-muted)" }}>loading…</div>

  const pendingFromScene = pendingConnection
    ? bp.scenes.find((s) => s.id === pendingConnection.source)
    : null

  const busyCount = Object.keys(busyById).length

  return (
    <div style={{ display: "flex", height: "100%", background: "var(--bg)" }}>
      <div style={{ position: "relative", flex: 1 }}>
        <div style={{
          position: "absolute", top: 12, left: 12, zIndex: 10,
          display: "flex", gap: 6,
          background: "var(--surface-1)", padding: 6,
          border: "1px solid var(--line)", borderRadius: 6,
        }}>
          <button className="ff-button" onClick={addScene}>+ scene</button>
          <button className="ff-button" onClick={() => generateForSelected()} disabled={!selected}>generate</button>
        </div>
        {busyCount > 0 && (
          <div style={{
            position: "absolute", top: 12, right: 12, zIndex: 10,
            display: "flex", alignItems: "center", gap: 8,
            background: "var(--surface-1)", padding: "6px 10px",
            border: "1px solid var(--line)", borderRadius: 6,
            fontSize: 11,
          }}>
            <span style={{
              width: 10, height: 10, borderRadius: "50%",
              border: "2px solid rgba(255,255,255,0.18)",
              borderTopColor: "var(--accent-blue)",
              animation: "ff-spin 0.9s linear infinite",
            }} />
            <span className="ff-muted">{busyCount} running</span>
          </div>
        )}
        <ReactFlow
          nodes={rfNodes}
          edges={rfEdges}
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onConnectStart={onConnectStart}
          onConnect={onConnect}
          onConnectEnd={onConnectEnd}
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
        {organicNew && bp && (
          <OrganicPrompt
            screenX={organicNew.screenPosition.x}
            screenY={organicNew.screenPosition.y}
            onCancel={() => setOrganicNew(null)}
            onSubmit={async (prompt) => {
              const sourceScene = bp.scenes.find((s) => s.id === organicNew.sourceId)
              if (!sourceScene) { setOrganicNew(null); return }
              const newSceneId = nanoid(8)
              const newConnId = nanoid(8)
              const newScene: Scene = {
                id: newSceneId,
                title: prompt.split(/\s+/).slice(0, 4).join(" ") || "untitled",
                position: organicNew.flowPosition,
                prompt,
                // Default to flux-2-pro-edit when the source has a still — the
                // organic flow benefits most from strong reference fidelity.
                modelChoice: sourceScene.stillPath ? "flux-2-pro-edit" : "nano-banana",
                refIds: [],
                sceneRefIds: sourceScene.stillPath ? [sourceScene.id] : [],
                stillPath: null,
                loopPath: null,
                loopModel: "pixverse-4.5",
                loopPrompt: "",
                history: [],
              }
              const newConn: Connection = {
                id: newConnId,
                fromSceneId: sourceScene.id,
                toSceneId: newSceneId,
                // Default centered hotspot — author can refine via "edit hotspot".
                hotspot: { x: 0.35, y: 0.35, w: 0.3, h: 0.3 },
                transitionPath: null,
                motionPrompt: "",
                labelOffset: { x: 0, y: 0 },
                transitionHistory: [],
              }
              const next = {
                ...bp,
                scenes: [...bp.scenes, newScene],
                connections: [...bp.connections, newConn],
                startSceneId: bp.startSceneId || newSceneId,
              }
              await persistBlueprint(next)
              setOrganicNew(null)
              // Auto-generate the new scene if the source has a still (so the
              // ref chain works). Otherwise leave it for the user to generate.
              if (sourceScene.stillPath) {
                setBusy(newSceneId, `generating · ${newScene.modelChoice}`)
                try {
                  const res = await fetch("/api/render/generate", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      projectId: params.id,
                      sceneId: newSceneId,
                      prompt,
                      model: newScene.modelChoice,
                    }),
                  })
                  if (!res.ok) {
                    const body = await res.json().catch(() => ({}))
                    setBusy(newSceneId, `error: ${body.error?.toString().slice(0, 60) ?? "unknown"}`)
                    setTimeout(() => clearBusy(newSceneId), 4000)
                    return
                  }
                  const fresh = await (await fetch(`/api/projects/${params.id}/blueprint`)).json()
                  setBp(fresh)
                  clearBusy(newSceneId)
                } catch {
                  setBusy(newSceneId, "error: network")
                  setTimeout(() => clearBusy(newSceneId), 4000)
                }
              }
            }}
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
            busy={!!busyById[scene.id]}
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
              setBusy(scene.id, `animating · ${scene.loopModel}`)
              try {
                const res = await fetch("/api/render/loop", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ projectId: params.id, sceneId: scene.id }),
                })
                if (!res.ok) {
                  const body = await res.json().catch(() => ({}))
                  setBusy(scene.id, `error: ${body.error?.toString().slice(0, 60) ?? "unknown"}`)
                  setTimeout(() => clearBusy(scene.id), 4000)
                  return
                }
                const fresh = await (await fetch(`/api/projects/${params.id}/blueprint`)).json()
                setBp(fresh)
                clearBusy(scene.id)
              } catch {
                setBusy(scene.id, "error: network")
                setTimeout(() => clearBusy(scene.id), 4000)
              }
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
              setBusy(scene.id, "editing · language")
              try {
                const res = await fetch("/api/render/edit", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ kind: "language", projectId: params.id, sceneId: scene.id, instruction }),
                })
                if (!res.ok) {
                  const body = await res.json().catch(() => ({}))
                  setBusy(scene.id, `error: ${body.error?.toString().slice(0, 60) ?? "unknown"}`)
                  setTimeout(() => clearBusy(scene.id), 4000)
                  return
                }
                const fresh = await (await fetch(`/api/projects/${params.id}/blueprint`)).json()
                setBp(fresh)
                clearBusy(scene.id)
              } catch {
                setBusy(scene.id, "error: network")
                setTimeout(() => clearBusy(scene.id), 4000)
              }
            }}
            onMaskEdit={() => setMaskingScene(scene)}
            onImportUpload={async (file) => {
              const sceneId = scene.id
              setBusy(sceneId, "importing · upload")
              try {
                const dataUrl = await new Promise<string>((resolve, reject) => {
                  const r = new FileReader()
                  r.onload = () => resolve(String(r.result))
                  r.onerror = () => reject(r.error)
                  r.readAsDataURL(file)
                })
                const res = await fetch("/api/render/import-still", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    source: "upload",
                    projectId: params.id,
                    sceneId,
                    dataUrl,
                    filename: file.name,
                  }),
                })
                if (!res.ok) {
                  const body = await res.json().catch(() => ({}))
                  setBusy(sceneId, `error: ${body.error?.toString().slice(0, 60) ?? "unknown"}`)
                  setTimeout(() => clearBusy(sceneId), 4000)
                  return
                }
                const fresh = await (await fetch(`/api/projects/${params.id}/blueprint`)).json()
                setBp(fresh)
                clearBusy(sceneId)
              } catch {
                setBusy(sceneId, "error: read failed")
                setTimeout(() => clearBusy(sceneId), 4000)
              }
            }}
            onImportFromMoodboard={async (imageId) => {
              const sceneId = scene.id
              setBusy(sceneId, "importing · moodboard")
              try {
                const res = await fetch("/api/render/import-still", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    source: "moodboard",
                    projectId: params.id,
                    sceneId,
                    imageId,
                  }),
                })
                if (!res.ok) {
                  const body = await res.json().catch(() => ({}))
                  setBusy(sceneId, `error: ${body.error?.toString().slice(0, 60) ?? "unknown"}`)
                  setTimeout(() => clearBusy(sceneId), 4000)
                  return
                }
                const fresh = await (await fetch(`/api/projects/${params.id}/blueprint`)).json()
                setBp(fresh)
                clearBusy(sceneId)
              } catch {
                setBusy(sceneId, "error: network")
                setTimeout(() => clearBusy(sceneId), 4000)
              }
            }}
          />
        )
      })()}
      {selectedEdge && bp && (() => {
        const c = bp.connections.find((x) => x.id === selectedEdge)
        if (!c) return null
        const fromScene = bp.scenes.find((s) => s.id === c.fromSceneId)
        const toScene = bp.scenes.find((s) => s.id === c.toSceneId)
        const isBusy = !!busyById[c.id]
        return (
          <ConnectionInspector
            connection={c}
            fromTitle={fromScene?.title ?? c.fromSceneId}
            toTitle={toScene?.title ?? c.toSceneId}
            fromHasStill={!!fromScene?.stillPath}
            transitionUrl={c.transitionPath ? resolveAsset(c.transitionPath) : null}
            resolveAsset={resolveAsset}
            busy={isBusy}
            onChange={async (next) => {
              await persistBlueprint({
                ...bp,
                connections: bp.connections.map((x) => (x.id === c.id ? next : x)),
              })
            }}
            onEditHotspot={() => setEditingHotspotConnId(c.id)}
            onGenerateTransition={async (motionPromptOverride) => {
              setBusy(c.id, `transition · ${c.transitionModel ?? "pixverse-4.5"}`)
              try {
                const res = await fetch("/api/render/transition", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    projectId: params.id,
                    connectionId: c.id,
                    motionPrompt: motionPromptOverride || c.motionPrompt || undefined,
                  }),
                })
                if (!res.ok) {
                  const body = await res.json().catch(() => ({}))
                  setBusy(c.id, `error: ${body.error?.toString().slice(0, 60) ?? "unknown"}`)
                  setTimeout(() => clearBusy(c.id), 4000)
                  return
                }
                const fresh = await (await fetch(`/api/projects/${params.id}/blueprint`)).json()
                setBp(fresh)
                clearBusy(c.id)
              } catch {
                setBusy(c.id, "error: network")
                setTimeout(() => clearBusy(c.id), 4000)
              }
            }}
            onDelete={async () => {
              if (!confirm("Delete this connection?")) return
              await persistBlueprint({
                ...bp,
                connections: bp.connections.filter((x) => x.id !== c.id),
              })
              setSelectedEdge(null)
            }}
          />
        )
      })()}
      {maskingScene?.stillPath && (
        <MaskBrush
          imageUrl={resolveAsset(maskingScene.stillPath)}
          onCancel={() => setMaskingScene(null)}
          onConfirm={async ({ prompt, maskBase64 }) => {
            const sceneId = maskingScene.id
            setBusy(sceneId, "editing · mask")
            setMaskingScene(null)
            try {
              const res = await fetch("/api/render/edit", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ kind: "mask", projectId: params.id, sceneId, prompt, maskBase64 }),
              })
              if (!res.ok) {
                const body = await res.json().catch(() => ({}))
                setBusy(sceneId, `error: ${body.error?.toString().slice(0, 60) ?? "unknown"}`)
                setTimeout(() => clearBusy(sceneId), 4000)
                return
              }
              const fresh = await (await fetch(`/api/projects/${params.id}/blueprint`)).json()
              setBp(fresh)
              clearBusy(sceneId)
            } catch {
              setBusy(sceneId, "error: network")
              setTimeout(() => clearBusy(sceneId), 4000)
            }
          }}
        />
      )}
    </div>
  )
}

function OrganicPrompt({
  screenX,
  screenY,
  onCancel,
  onSubmit,
}: {
  screenX: number
  screenY: number
  onCancel: () => void
  onSubmit: (prompt: string) => void
}) {
  const [value, setValue] = useState("")
  const inputRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  // Click-outside cancels.
  useEffect(() => {
    function onDocPointerDown(e: PointerEvent) {
      const el = inputRef.current?.closest('[data-organic-prompt="true"]')
      if (el && !el.contains(e.target as globalThis.Node)) onCancel()
    }
    document.addEventListener("pointerdown", onDocPointerDown)
    return () => document.removeEventListener("pointerdown", onDocPointerDown)
  }, [onCancel])

  return (
    <div
      data-organic-prompt="true"
      style={{
        position: "fixed",
        left: screenX,
        top: screenY,
        transform: "translate(-50%, 12px)",
        zIndex: 50,
        width: 320,
        background: "var(--surface-2)",
        border: "1px solid var(--accent-blue)",
        borderRadius: 6,
        boxShadow: "0 12px 32px rgba(0,0,0,0.55)",
        padding: 10,
      }}
    >
      <div style={{
        fontSize: 10, letterSpacing: "0.08em", textTransform: "uppercase",
        color: "var(--text-faded)", marginBottom: 6,
      }}>
        what happens next?
      </div>
      <textarea
        ref={inputRef}
        className="ff-textarea"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        rows={3}
        placeholder="describe the next scene"
        style={{ width: "100%", resize: "vertical" }}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault()
            if (value.trim()) onSubmit(value.trim())
          } else if (e.key === "Escape") {
            e.preventDefault()
            onCancel()
          }
        }}
      />
      <div style={{ display: "flex", gap: 6, marginTop: 8, justifyContent: "flex-end" }}>
        <button className="ff-button" onClick={onCancel}>cancel</button>
        <button
          className="ff-button ff-button-primary"
          onClick={() => { if (value.trim()) onSubmit(value.trim()) }}
          disabled={!value.trim()}
        >
          create
        </button>
      </div>
      <div className="ff-faded" style={{ fontSize: 10, marginTop: 6 }}>
        ↵ create · esc cancel
      </div>
    </div>
  )
}

function ConnectionInspector({
  connection,
  fromTitle,
  toTitle,
  fromHasStill,
  transitionUrl,
  resolveAsset,
  busy,
  onChange,
  onEditHotspot,
  onGenerateTransition,
  onDelete,
}: {
  connection: Connection
  fromTitle: string
  toTitle: string
  fromHasStill: boolean
  transitionUrl: string | null
  resolveAsset: (path: string) => string
  busy: boolean
  onChange: (next: Connection) => void
  onEditHotspot: () => void
  onGenerateTransition: (motionPromptOverride?: string) => void
  onDelete: () => void
}) {
  const [motion, setMotion] = useState(connection.motionPrompt ?? "")
  useEffect(() => { setMotion(connection.motionPrompt ?? "") }, [connection.id, connection.motionPrompt])
  const commitMotion = () => {
    if (motion !== (connection.motionPrompt ?? "")) onChange({ ...connection, motionPrompt: motion })
  }

  return (
    <aside style={{
      width: 320,
      flexShrink: 0,
      padding: 16,
      borderLeft: "1px solid var(--line)",
      background: "var(--surface-1)",
      overflowY: "auto",
      overflowX: "hidden",
    }}>
      <div style={{
        fontSize: 10, letterSpacing: "0.08em", textTransform: "uppercase",
        color: "var(--text-faded)", marginBottom: 6,
      }}>
        connection
      </div>
      <div className="ff-muted" style={{ fontSize: 12 }}>
        {fromTitle} <span className="ff-faded">→</span> {toTitle}
      </div>

      <div style={{ marginTop: 12 }}>
        <button className="ff-button" onClick={onEditHotspot} disabled={!fromHasStill} style={{ width: "100%" }}>
          edit hotspot
        </button>
      </div>

      <div style={{ marginTop: 16 }}>
        <div style={{
          fontSize: 10, letterSpacing: "0.08em", textTransform: "uppercase",
          color: "var(--text-faded)", marginBottom: 6,
        }}>
          transition
        </div>
        <select
          className="ff-select"
          value={connection.transitionModel ?? "pixverse-4.5"}
          onChange={(e) => onChange({ ...connection, transitionModel: e.target.value as Connection["transitionModel"] })}
          style={{ width: "100%" }}
          title="Video model for transition"
        >
          <option value="pixverse-4.5">pixverse 4.5</option>
          <option value="kling-1.6-pro">kling 1.6 pro</option>
          <option value="seedance-pro">seedance pro</option>
          <option value="vidu-q1">vidu q1</option>
        </select>
        <textarea
          className="ff-textarea"
          value={motion}
          onChange={(e) => setMotion(e.target.value)}
          onBlur={commitMotion}
          onKeyDown={(e) => { if ((e.metaKey || e.ctrlKey) && e.key === "Enter") (e.target as HTMLTextAreaElement).blur() }}
          rows={3}
          placeholder="motion: how the scenes transition (optional)"
          style={{ width: "100%", marginTop: 6, resize: "vertical" }}
        />
        <button
          className="ff-button ff-button-primary"
          onClick={() => { commitMotion(); onGenerateTransition(motion) }}
          disabled={busy}
          style={{ width: "100%", marginTop: 6 }}
        >
          {busy ? "…" : "generate transition"}
        </button>
        {transitionUrl && (
          // eslint-disable-next-line jsx-a11y/media-has-caption
          <video
            src={transitionUrl}
            controls
            style={{ width: "100%", marginTop: 8, border: "1px solid var(--line)", borderRadius: 4, background: "#000" }}
          />
        )}
      </div>

      {(connection.transitionHistory ?? []).length > 0 && (
        <div style={{ marginTop: 14 }}>
          <details>
            <summary style={{
              cursor: "pointer", color: "var(--text-muted)", fontSize: 11,
              letterSpacing: "0.06em", textTransform: "uppercase",
            }}>
              history ({(connection.transitionHistory ?? []).length})
            </summary>
            <ul style={{ listStyle: "none", padding: 0, margin: "8px 0", display: "grid", gap: 6 }}>
              {(connection.transitionHistory ?? []).slice().reverse().map((rev) => (
                <li
                  key={rev.id}
                  style={{ display: "flex", gap: 8, alignItems: "center", minWidth: 0 }}
                >
                  {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
                  <video
                    src={resolveAsset(rev.resultPath)}
                    autoPlay loop muted playsInline
                    style={{
                      width: 64, height: 36,
                      objectFit: "cover", flexShrink: 0,
                      border: rev.resultPath === connection.transitionPath
                        ? "1px solid var(--accent-blue)"
                        : "1px solid var(--line)",
                      borderRadius: 2,
                      background: "#000",
                    }}
                  />
                  <div style={{ fontSize: 11, flex: 1, minWidth: 0 }}>
                    <div className="ff-muted">{rev.model}</div>
                    <div
                      className="ff-faded"
                      title={rev.motionPrompt || "(no motion prompt)"}
                      style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}
                    >
                      {rev.motionPrompt || "—"}
                    </div>
                  </div>
                  <button
                    className="ff-button"
                    disabled={rev.resultPath === connection.transitionPath}
                    onClick={() => onChange({
                      ...connection,
                      transitionPath: rev.resultPath,
                      transitionModel: rev.model,
                    })}
                    style={{ padding: "2px 8px", fontSize: 11, flexShrink: 0 }}
                  >
                    use
                  </button>
                </li>
              ))}
            </ul>
          </details>
        </div>
      )}

      <hr className="ff-divider" />

      <button className="ff-button ff-button-danger" onClick={onDelete} style={{ width: "100%" }}>
        delete connection
      </button>
    </aside>
  )
}
