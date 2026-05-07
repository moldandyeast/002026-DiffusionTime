import { NextResponse } from "next/server"
import { nanoid } from "nanoid"
import { z } from "zod"
import { getStorage } from "@/lib/storage/instance"
import { generateTransition } from "@/lib/render/transition"
import { TransitionModelSchema } from "@/lib/domain/schema"

const Input = z.object({
  projectId: z.string(),
  connectionId: z.string(),
  motionPrompt: z.string().optional(),
  model: TransitionModelSchema.optional(),
})

export async function POST(req: Request) {
  const { projectId, connectionId, motionPrompt, model: modelOverride } = Input.parse(await req.json())
  const storage = getStorage()
  const bp = await storage.readBlueprint(projectId)
  const conn = bp.connections.find((c) => c.id === connectionId)
  if (!conn) return new NextResponse("connection not found", { status: 404 })
  const from = bp.scenes.find((s) => s.id === conn.fromSceneId)
  const to = bp.scenes.find((s) => s.id === conn.toSceneId)
  if (!from?.stillPath || !to?.stillPath) return new NextResponse("both scenes need stills", { status: 400 })
  const model = modelOverride ?? conn.transitionModel ?? "pixverse-4.5"
  const promptForRender = motionPrompt ?? (conn.motionPrompt || undefined)

  const fal = (await import("@/lib/render/fal-client")).getFalClient()
  const upload = async (path: string) => {
    const bytes = await storage.readAsset(projectId, path)
    const file = new File([new Uint8Array(bytes)], path.split("/").pop() ?? "img.png", { type: "image/png" })
    return await fal.storage.upload(file)
  }
  const fromUrl = await upload(from.stillPath)
  const toUrl = await upload(to.stillPath)

  try {
    const { buffer } = await generateTransition({ fromUrl, toUrl, motionPrompt: promptForRender, model })
    const revisionId = nanoid(8)
    const resultPath = `assets/transitions/${connectionId}/${revisionId}.mp4`
    await storage.writeAsset(projectId, resultPath, buffer)

    const updated = {
      ...bp,
      connections: bp.connections.map((c) =>
        c.id !== connectionId
          ? c
          : {
              ...c,
              transitionPath: resultPath,
              transitionModel: model,
              transitionHistory: [
                ...(c.transitionHistory ?? []),
                {
                  id: revisionId,
                  model,
                  motionPrompt: promptForRender ?? "",
                  resultPath,
                  createdAt: new Date().toISOString(),
                },
              ],
            },
      ),
    }
    await storage.writeBlueprint(projectId, updated)
    return NextResponse.json({ path: resultPath, revisionId, model })
  } catch (err) {
    return NextResponse.json({ error: String(err), modelEcho: model }, { status: 502 })
  }
}
