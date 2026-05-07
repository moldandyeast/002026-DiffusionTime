"use client"
import "@xyflow/react/dist/style.css"
import { ReactFlow, Background, Controls, useNodesState, type Node } from "@xyflow/react"
import { useEffect, useMemo, useState, useCallback, useRef } from "react"
import { nanoid } from "nanoid"
import type { Moodboard, MoodboardImage } from "@/lib/domain/types"
import { ImageNode } from "@/lib/canvas/ImageNode"
import { WorldBibleNode } from "@/lib/canvas/WorldBibleNode"

const nodeTypes = { image: ImageNode, worldBible: WorldBibleNode }

export default function MoodboardPage({ params }: { params: { id: string } }) {
  const [mb, setMb] = useState<Moodboard | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    fetch(`/api/projects/${params.id}/moodboard`).then((r) => r.json()).then(setMb)
  }, [params.id])

  const resolveAsset = useCallback(
    (p: string) => `/api/projects/${params.id}/asset?path=${encodeURIComponent(p)}`,
    [params.id],
  )

  async function persist(next: Moodboard) {
    setMb(next)
    await fetch(`/api/projects/${params.id}/moodboard`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(next),
    })
  }

  const nodes = useMemo<Node[]>(() => {
    if (!mb) return []
    return [
      {
        id: "world-bible",
        type: "worldBible",
        position: mb.worldBiblePosition,
        data: {
          worldBible: mb.worldBible,
          onChange: (next: string) => persist({ ...mb, worldBible: next }),
        },
      },
      ...mb.images.map((img) => ({
        id: img.id,
        type: "image",
        position: img.position,
        data: {
          image: img,
          resolveAsset,
          onDelete: () =>
            persist({ ...mb, images: mb.images.filter((i) => i.id !== img.id) }),
        },
      })),
    ]
  }, [mb, resolveAsset])

  const [rfNodes, setRfNodes, onNodesChange] = useNodesState(nodes)
  useEffect(() => {
    setRfNodes((prev) => {
      const prevById = new Map(prev.map((n) => [n.id, n]))
      return nodes.map((n) => {
        const p = prevById.get(n.id)
        return p ? { ...n, selected: p.selected, dragging: p.dragging } : n
      })
    })
  }, [nodes, setRfNodes])

  async function handleUpload(files: FileList | null) {
    if (!mb || !files || files.length === 0) return
    let current = mb
    for (const file of Array.from(files)) {
      const id = nanoid(8)
      const ext = (file.name.split(".").pop() ?? "png").toLowerCase()
      const path = `assets/moodboard/${id}.${ext}`
      const buf = Buffer.from(await file.arrayBuffer())
      await fetch(`/api/projects/${params.id}/asset?path=${encodeURIComponent(path)}`, {
        method: "PUT",
        body: buf,
      })
      const img: MoodboardImage = {
        id,
        position: { x: 200 + current.images.length * 40, y: 100 + current.images.length * 40 },
        source: "uploaded",
        path,
      }
      current = { ...current, images: [...current.images, img] }
    }
    await persist(current)
  }

  if (!mb) return <div style={{ padding: 24, color: "var(--text-muted)" }}>loading…</div>

  return (
    <div style={{ position: "relative", height: "100%", background: "var(--bg)" }}>
      <div style={{
        position: "absolute", top: 12, left: 12, zIndex: 10,
        display: "flex", gap: 6,
        background: "var(--surface-1)", padding: 6,
        border: "1px solid var(--line)", borderRadius: 6,
      }}>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          multiple
          style={{ display: "none" }}
          onChange={(e) => handleUpload(e.target.files)}
        />
        <button className="ff-button" onClick={() => fileRef.current?.click()}>+ upload</button>
        <button
          className="ff-button"
          onClick={async () => {
            const prompt = window.prompt("Describe the reference to generate:")
            if (!prompt?.trim()) return
            await fetch("/api/render/moodboard-image", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ projectId: params.id, prompt, model: "nano-banana" }),
            })
            const fresh = await (await fetch(`/api/projects/${params.id}/moodboard`)).json()
            setMb(fresh)
          }}
        >
          generate ref
        </button>
      </div>
      <ReactFlow
        nodes={rfNodes}
        edges={[]}
        nodeTypes={nodeTypes}
        onNodesChange={onNodesChange}
        onNodeDragStop={async (_, node) => {
          if (!mb) return
          if (node.id === "world-bible") {
            await persist({ ...mb, worldBiblePosition: { x: node.position.x, y: node.position.y } })
          } else {
            await persist({
              ...mb,
              images: mb.images.map((img) =>
                img.id !== node.id ? img : { ...img, position: { x: node.position.x, y: node.position.y } },
              ),
            })
          }
        }}
        fitView
      >
        <Background />
        <Controls />
      </ReactFlow>
    </div>
  )
}
