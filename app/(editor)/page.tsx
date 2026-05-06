"use client"
import { useEffect, useState } from "react"
import Link from "next/link"
import type { Manifest, Ratio } from "@/lib/domain/types"

export default function ProjectsLanding() {
  const [projects, setProjects] = useState<Manifest[]>([])
  const [creating, setCreating] = useState(false)
  const [title, setTitle] = useState("")
  const [ratio, setRatio] = useState<Ratio>("16:9")

  async function refresh() {
    const r = await fetch("/api/projects")
    setProjects(await r.json())
  }

  useEffect(() => { refresh() }, [])

  async function create(e: React.FormEvent) {
    e.preventDefault()
    if (!title.trim()) return
    setCreating(true)
    await fetch("/api/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, ratio }),
    })
    setTitle("")
    setCreating(false)
    await refresh()
  }

  return (
    <main style={{ padding: 32, fontFamily: "Commit Mono, monospace" }}>
      <h1>Projects</h1>
      <form onSubmit={create} style={{ display: "flex", gap: 8, margin: "16px 0" }}>
        <input
          placeholder="Title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          style={{ flex: 1, padding: 8 }}
        />
        <select value={ratio} onChange={(e) => setRatio(e.target.value as Ratio)} style={{ padding: 8 }}>
          <option value="16:9">16:9</option>
          <option value="4:3">4:3</option>
          <option value="1:1">1:1</option>
        </select>
        <button type="submit" disabled={creating} style={{ padding: 8 }}>
          {creating ? "Creating…" : "New project"}
        </button>
      </form>
      <ul style={{ listStyle: "none", padding: 0 }}>
        {projects.map((p) => (
          <li key={p.id} style={{ padding: 8, borderBottom: "1px solid #ddd" }}>
            <Link href={`/p/${p.id}/story`}>
              {p.title} <span style={{ opacity: 0.5 }}>· {p.ratio} · {p.id}</span>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  )
}
