"use client"
import Link from "next/link"

export function WorkspaceNav({ id, title, ratio }: { id: string; title: string; ratio: string }) {
  async function handleExport() {
    const r = await fetch(`/api/export/${id}`, { method: "POST" })
    const j = await r.json()
    if (r.ok) alert(`Exported to ${j.outDir}`)
    else alert("Export failed: " + j.error)
  }

  return (
    <header
      style={{
        display: "flex",
        gap: 16,
        alignItems: "center",
        padding: "8px 16px",
        borderBottom: "1px solid #ddd",
      }}
    >
      <Link href="/">← Projects</Link>
      <strong>{title}</strong>
      <span style={{ opacity: 0.5 }}>{ratio}</span>
      <nav style={{ marginLeft: "auto", display: "flex", gap: 16, alignItems: "center" }}>
        <Link href={`/p/${id}/story`}>Story</Link>
        <Link href={`/p/${id}/moodboard`}>Moodboard</Link>
        <Link href={`/p/${id}/play`}>Play</Link>
        <button onClick={handleExport}>Export</button>
      </nav>
    </header>
  )
}
