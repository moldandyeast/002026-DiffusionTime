import { getStorage } from "@/lib/storage/instance"
import { WorkspaceNav } from "./_workspace-nav"

export default async function ProjectLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: { id: string }
}) {
  const m = await getStorage().readManifest(params.id)
  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100vh", background: "var(--bg)" }}>
      <WorkspaceNav id={params.id} title={m.title} ratio={m.ratio} />
      <div style={{ flex: 1, minHeight: 0 }}>{children}</div>
    </div>
  )
}
