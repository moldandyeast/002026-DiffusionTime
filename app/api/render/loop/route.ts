import { NextResponse } from "next/server"
import { z } from "zod"
import { getStorage } from "@/lib/storage/instance"
import { generateLoop } from "@/lib/render/loop"
import { TransitionModelSchema } from "@/lib/domain/schema"

const Input = z.object({
  projectId: z.string(),
  sceneId: z.string(),
  motionPrompt: z.string().optional(),
  model: TransitionModelSchema.optional(),
})

export async function POST(req: Request) {
  const { projectId, sceneId, motionPrompt, model: modelOverride } = Input.parse(await req.json())
  const storage = getStorage()
  const bp = await storage.readBlueprint(projectId)
  const scene = bp.scenes.find((s) => s.id === sceneId)
  if (!scene?.stillPath) return new NextResponse("scene missing still", { status: 400 })
  const model = modelOverride ?? scene.loopModel
  // Fall back to the scene's stored loop prompt when no override is sent.
  const promptForLoop = motionPrompt ?? (scene.loopPrompt || undefined)

  const fal = (await import("@/lib/render/fal-client")).getFalClient()
  const stillBytes = await storage.readAsset(projectId, scene.stillPath)
  const stillFile = new File([new Uint8Array(stillBytes)], "still.png", { type: "image/png" })
  const stillUrl = await fal.storage.upload(stillFile)

  try {
    const { buffer } = await generateLoop({ imageUrl: stillUrl, motionPrompt: promptForLoop, model })
    const path = `assets/scenes/${sceneId}/loop.mp4`
    await storage.writeAsset(projectId, path, buffer)
    const updated = {
      ...bp,
      scenes: bp.scenes.map((s) => (s.id !== sceneId ? s : { ...s, loopPath: path, loopModel: model })),
    }
    await storage.writeBlueprint(projectId, updated)
    return NextResponse.json({ path, model })
  } catch (err) {
    return NextResponse.json({ error: String(err), modelEcho: model }, { status: 502 })
  }
}
