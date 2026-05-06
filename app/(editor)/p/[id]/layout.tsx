import Link from "next/link"
import { getStorage } from "@/lib/storage/instance"

export default async function ProjectLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: { id: string }
}) {
  const m = await getStorage().readManifest(params.id)
  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100vh" }}>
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
        <strong>{m.title}</strong>
        <span style={{ opacity: 0.5 }}>{m.ratio}</span>
        <nav style={{ marginLeft: "auto", display: "flex", gap: 16 }}>
          <Link href={`/p/${params.id}/story`}>Story</Link>
          <Link href={`/p/${params.id}/moodboard`}>Moodboard</Link>
          <Link href={`/p/${params.id}/play`}>Play</Link>
        </nav>
      </header>
      <div style={{ flex: 1, minHeight: 0 }}>{children}</div>
    </div>
  )
}
