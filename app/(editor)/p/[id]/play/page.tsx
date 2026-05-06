"use client"
import { useEffect, useState, useCallback } from "react"
import { Player } from "@/lib/player/Player"
import type { Blueprint } from "@/lib/domain/types"

export default function PlayPage({ params }: { params: { id: string } }) {
  const [bp, setBp] = useState<Blueprint | null>(null)
  useEffect(() => {
    fetch(`/api/projects/${params.id}/blueprint`).then((r) => r.json()).then(setBp)
  }, [params.id])

  const resolveAsset = useCallback(
    (path: string) => `/api/projects/${params.id}/asset?path=${encodeURIComponent(path)}`,
    [params.id],
  )

  if (!bp) return <div>Loading…</div>
  return <Player blueprint={bp} resolveAsset={resolveAsset} />
}
