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
    <main style={{ maxWidth: 720, margin: "0 auto", padding: "64px 32px" }}>
      <header style={{ marginBottom: 32 }}>
        <div className="ff-faded" style={{ fontSize: 11, letterSpacing: "0.08em", textTransform: "uppercase" }}>
          focal-first
        </div>
        <h1 style={{ fontSize: 22, fontWeight: 700, marginTop: 4 }}>Projects</h1>
      </header>

      <form onSubmit={create} style={{ display: "flex", gap: 8, marginBottom: 24 }}>
        <input
          className="ff-input"
          placeholder="New project title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          style={{ flex: 1 }}
        />
        <select className="ff-select" value={ratio} onChange={(e) => setRatio(e.target.value as Ratio)}>
          <option value="16:9">16:9</option>
          <option value="4:3">4:3</option>
          <option value="1:1">1:1</option>
        </select>
        <button className="ff-button" type="submit" disabled={creating || !title.trim()}>
          {creating ? "creating…" : "create"}
        </button>
      </form>

      <ul style={{ listStyle: "none", padding: 0, borderTop: "1px solid var(--line)" }}>
        {projects.length === 0 && (
          <li className="ff-faded" style={{ padding: "16px 0", fontSize: 12 }}>no projects yet</li>
        )}
        {projects.map((p) => (
          <li key={p.id} style={{ borderBottom: "1px solid var(--line)" }}>
            <Link
              href={`/p/${p.id}/story`}
              style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", padding: "12px 0", gap: 16 }}
            >
              <span>{p.title}</span>
              <span className="ff-faded" style={{ fontSize: 11 }}>{p.ratio} · {p.id}</span>
            </Link>
          </li>
        ))}
      </ul>

      <footer
        style={{
          marginTop: 64,
          paddingTop: 16,
          borderTop: "1px solid var(--line-soft)",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "baseline",
          fontSize: 10,
          letterSpacing: "0.12em",
          textTransform: "uppercase",
          color: "var(--text-faded)",
        }}
      >
        <span>focal-first</span>
        <span>
          made with{" "}
          <span style={{ color: "var(--cine-red)", letterSpacing: "0.04em", fontStyle: "italic", textTransform: "none" }}>
            Claude
          </span>{" "}
          by{" "}
          <span style={{ color: "var(--text-muted)", letterSpacing: "0.04em", textTransform: "none" }}>
            Ramon Marc
          </span>
        </span>
      </footer>
    </main>
  )
}
