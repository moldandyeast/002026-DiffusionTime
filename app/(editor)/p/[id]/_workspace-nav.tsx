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
        <PlayTab href={`/p/${id}/play`} active={!!tab("play")} />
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

function PlayTab({ href, active }: { href: string; active: boolean }) {
  return (
    <Link
      href={href}
      className="ff-play-tab"
      data-active={active}
      style={{
        marginLeft: 4,
        padding: "5px 12px 5px 10px",
        borderRadius: 4,
        fontSize: 12,
        fontWeight: 700,
        letterSpacing: "0.04em",
        display: "inline-flex",
        alignItems: "center",
        gap: 7,
        background: active ? "var(--cine-red)" : "var(--cine-red-bg)",
        color: active ? "#fff" : "var(--cine-red)",
        border: "1px solid",
        borderColor: active ? "var(--cine-red)" : "var(--cine-red-dim)",
        boxShadow: active ? "0 0 0 3px rgba(224,65,58,0.18)" : "none",
        transition: "background 120ms ease, border-color 120ms ease, box-shadow 120ms ease",
      }}
    >
      <svg width="9" height="10" viewBox="0 0 9 10" aria-hidden style={{ display: "block", flexShrink: 0 }}>
        <path d="M0 0 L9 5 L0 10 Z" fill="currentColor" />
      </svg>
      play
    </Link>
  )
}
