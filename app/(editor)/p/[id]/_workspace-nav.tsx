"use client"
import Link from "next/link"
import { usePathname } from "next/navigation"

export function WorkspaceNav({ id, title, ratio }: { id: string; title: string; ratio: string }) {
  const pathname = usePathname()
  const tab = (slug: string) => pathname?.endsWith(`/${slug}`)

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
        padding: "10px 16px",
        borderBottom: "1px solid var(--line)",
        background: "var(--bg)",
        height: 48,
      }}
    >
      <Link href="/" className="ff-faded" style={{ fontSize: 12 }}>← projects</Link>
      <span style={{ width: 1, height: 16, background: "var(--line)" }} />
      <strong style={{ fontWeight: 700 }}>{title}</strong>
      <span className="ff-tag" style={{ fontSize: 10 }}>{ratio}</span>
      <nav style={{ marginLeft: "auto", display: "flex", gap: 4, alignItems: "center" }}>
        <NavTab href={`/p/${id}/story`} active={!!tab("story")}>story</NavTab>
        <NavTab href={`/p/${id}/moodboard`} active={!!tab("moodboard")}>moodboard</NavTab>
        <NavTab href={`/p/${id}/play`} active={!!tab("play")}>play</NavTab>
        <button onClick={handleExport} className="ff-button" style={{ marginLeft: 12 }}>export</button>
      </nav>
    </header>
  )
}

function NavTab({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      style={{
        padding: "5px 10px",
        borderRadius: 4,
        fontSize: 12,
        background: active ? "var(--surface-2)" : "transparent",
        color: active ? "var(--text)" : "var(--text-muted)",
        border: "1px solid",
        borderColor: active ? "var(--line)" : "transparent",
      }}
    >
      {children}
    </Link>
  )
}
