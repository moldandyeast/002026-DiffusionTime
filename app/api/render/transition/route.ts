import { NextResponse } from "next/server"
import { z } from "zod"
import { getStorage } from "@/lib/storage/instance"
import { generateTransition } from "@/lib/render/transition"

const Input = z.object({ projectId: z.string(), connectionId: z.string(), motionPrompt: z.string().optional() })

export async function POST(req: Request) {
  const { projectId, connectionId, motionPrompt } = Input.parse(await req.json())
  const storage = getStorage()
  const bp = await storage.readBlueprint(projectId)
  const conn = bp.connections.find((c) => c.id === connectionId)
  if (!conn) return new NextResponse("connection not found", { status: 404 })
  const from = bp.scenes.find((s) => s.id === conn.fromSceneId)
  const to = bp.scenes.find((s) => s.id === conn.toSceneId)
  if (!from?.stillPath || !to?.stillPath) return new NextResponse("both scenes need stills", { status: 400 })

  const fal = (await import("@/lib/render/fal-client")).getFalClient()
  const upload = async (path: string) => {
    const bytes = await storage.readAsset(projectId, path)
    const file = new File([new Uint8Array(bytes)], path.split("/").pop() ?? "img.png", { type: "image/png" })
    return await fal.storage.upload(file)
  }
  const fromUrl = await upload(from.stillPath)
  const toUrl = await upload(to.stillPath)

  try {
    const buf = await generateTransition({ fromUrl, toUrl, motionPrompt })
    const path = `assets/transitions/${connectionId}.mp4`
    await storage.writeAsset(projectId, path, buf)
    const updated = {
      ...bp,
      connections: bp.connections.map((c) =>
        c.id !== connectionId ? c : { ...c, transitionPath: path, transitionModel: "pixverse-4.5" as const },
      ),
    }
    await storage.writeBlueprint(projectId, updated)
    return NextResponse.json({ path })
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 502 })
  }
}
