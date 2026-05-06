import { NextResponse } from "next/server"
import { nanoid } from "nanoid"
import { z } from "zod"
import { getStorage } from "@/lib/storage/instance"
import { editLanguage, editMask } from "@/lib/render/edit"
import { BlueprintSchema } from "@/lib/domain/schema"

const Input = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("language"), projectId: z.string(), sceneId: z.string(), instruction: z.string() }),
  z.object({ kind: z.literal("mask"), projectId: z.string(), sceneId: z.string(), prompt: z.string(), maskBase64: z.string() }),
])

export async function POST(req: Request) {
  const parsed = Input.parse(await req.json())
  const storage = getStorage()
  const bp = await storage.readBlueprint(parsed.projectId)
  const mb = await storage.readMoodboard(parsed.projectId)
  const scene = bp.scenes.find((s) => s.id === parsed.sceneId)
  if (!scene?.stillPath) return new NextResponse("scene missing still", { status: 400 })

  const fal = (await import("@/lib/render/fal-client")).getFalClient()

  // Upload current still to fal storage so the edit endpoint can fetch it.
  const stillBytes = await storage.readAsset(parsed.projectId, scene.stillPath)
  const stillFile = new File([new Uint8Array(stillBytes)], "still.png", { type: "image/png" })
  const stillUrl = await fal.storage.upload(stillFile)

  try {
    const revisionId = nanoid(8)
    let result: { imageBytes: Buffer; modelEcho: string }
    let kind: "edit-language" | "edit-mask"
    let maskRelPath: string | undefined
    let prompt: string

    if (parsed.kind === "language") {
      result = await editLanguage({ imageUrl: stillUrl, instruction: parsed.instruction, worldBible: mb.worldBible })
      kind = "edit-language"
      prompt = parsed.instruction
    } else {
      // Persist the mask alongside the revision.
      const maskDataUrl = parsed.maskBase64
      const base64Part = maskDataUrl.split(",").pop() ?? maskDataUrl
      const maskBytes = Buffer.from(base64Part, "base64")
      maskRelPath = `assets/scenes/${parsed.sceneId}/rev/${revisionId}.mask.png`
      await storage.writeAsset(parsed.projectId, maskRelPath, maskBytes)
      const maskFile = new File([new Uint8Array(maskBytes)], "mask.png", { type: "image/png" })
      const maskUrl = await fal.storage.upload(maskFile)
      result = await editMask({ imageUrl: stillUrl, maskUrl, prompt: parsed.prompt })
      kind = "edit-mask"
      prompt = parsed.prompt
    }

    const resultPath = `assets/scenes/${parsed.sceneId}/rev/${revisionId}.png`
    await storage.writeAsset(parsed.projectId, resultPath, result.imageBytes)

    const updated = BlueprintSchema.parse({
      ...bp,
      scenes: bp.scenes.map((s) =>
        s.id !== parsed.sceneId
          ? s
          : {
              ...s,
              stillPath: resultPath,
              history: [
                ...s.history,
                { id: revisionId, kind, prompt, maskPath: maskRelPath, resultPath, createdAt: new Date().toISOString() },
              ],
            },
      ),
    })
    await storage.writeBlueprint(parsed.projectId, updated)
    return NextResponse.json({ revisionId, resultPath })
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 502 })
  }
}
