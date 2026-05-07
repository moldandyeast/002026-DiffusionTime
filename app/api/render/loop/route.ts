import { NextResponse } from "next/server"
import { z } from "zod"
import { getStorage } from "@/lib/storage/instance"
import { generateLoop } from "@/lib/render/loop"

const Input = z.object({ projectId: z.string(), sceneId: z.string(), motionPrompt: z.string().optional() })

export async function POST(req: Request) {
  const { projectId, sceneId, motionPrompt } = Input.parse(await req.json())
  const storage = getStorage()
  const bp = await storage.readBlueprint(projectId)
  const scene = bp.scenes.find((s) => s.id === sceneId)
  if (!scene?.stillPath) return new NextResponse("scene missing still", { status: 400 })

  const fal = (await import("@/lib/render/fal-client")).getFalClient()
  const stillBytes = await storage.readAsset(projectId, scene.stillPath)
  const stillFile = new File([new Uint8Array(stillBytes)], "still.png", { type: "image/png" })
  const stillUrl = await fal.storage.upload(stillFile)

  try {
    const buf = await generateLoop({ imageUrl: stillUrl, motionPrompt })
    const path = `assets/scenes/${sceneId}/loop.mp4`
    await storage.writeAsset(projectId, path, buf)
    const updated = {
      ...bp,
      scenes: bp.scenes.map((s) => (s.id !== sceneId ? s : { ...s, loopPath: path })),
    }
    await storage.writeBlueprint(projectId, updated)
    return NextResponse.json({ path })
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 502 })
  }
}
