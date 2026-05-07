import { NextResponse } from "next/server"
import { nanoid } from "nanoid"
import { getStorage } from "@/lib/storage/instance"
import { generate } from "@/lib/render/generate"
import { BlueprintSchema } from "@/lib/domain/schema"
import { z } from "zod"
import { ModelChoiceSchema } from "@/lib/domain/schema"

const Input = z.object({
  projectId: z.string(),
  sceneId: z.string(),
  prompt: z.string(),
  model: ModelChoiceSchema,
})

export async function POST(req: Request) {
  const { projectId, sceneId, prompt, model } = Input.parse(await req.json())

  const storage = getStorage()
  const bp = await storage.readBlueprint(projectId)
  const mb = await storage.readMoodboard(projectId)
  const scene = bp.scenes.find((s) => s.id === sceneId)
  if (!scene) return new NextResponse("scene not found", { status: 404 })

  // Resolve ref URLs to absolute URLs the fal endpoint can fetch.
  // For local dev we proxy via the asset route. Note: fal must be able to
  // reach localhost; for v2.0 we accept that fal cannot fetch local URLs and
  // therefore refs only work when the moodboard image was uploaded to a public
  // URL OR we upload the asset to fal's storage first. v2.0 takes the simple
  // path and uploads ref bytes to fal storage on demand.
  const fal = (await import("@/lib/render/fal-client")).getFalClient()
  const refUrls: string[] = []
  // Moodboard refs.
  for (const refId of scene.refIds) {
    const img = mb.images.find((i) => i.id === refId)
    if (!img) continue
    const bytes = await storage.readAsset(projectId, img.path)
    const file = new File([new Uint8Array(bytes)], img.path.split("/").pop() ?? "ref.png", {
      type: img.path.endsWith(".png") ? "image/png" : "image/jpeg",
    })
    const uploaded = await fal.storage.upload(file)
    refUrls.push(uploaded)
  }
  // Scene refs — upload the current still of each referenced scene.
  for (const refSceneId of scene.sceneRefIds) {
    const refScene = bp.scenes.find((s) => s.id === refSceneId)
    if (!refScene?.stillPath) continue
    const bytes = await storage.readAsset(projectId, refScene.stillPath)
    const file = new File([new Uint8Array(bytes)], refScene.stillPath.split("/").pop() ?? "scene-ref.png", {
      type: "image/png",
    })
    const uploaded = await fal.storage.upload(file)
    refUrls.push(uploaded)
  }

  try {
    const out = await generate({
      prompt,
      worldBible: mb.worldBible,
      refUrls,
      ratio: bp.ratio,
      model,
    })

    const revisionId = nanoid(8)
    const resultPath = `assets/scenes/${sceneId}/rev/${revisionId}.png`
    await storage.writeAsset(projectId, resultPath, out.imageBytes)

    const updated = BlueprintSchema.parse({
      ...bp,
      scenes: bp.scenes.map((s) =>
        s.id !== sceneId
          ? s
          : {
              ...s,
              prompt,
              modelChoice: model,
              stillPath: resultPath,
              history: [
                ...s.history,
                {
                  id: revisionId,
                  kind: "generate" as const,
                  prompt,
                  resultPath,
                  createdAt: new Date().toISOString(),
                },
              ],
            },
      ),
    })
    await storage.writeBlueprint(projectId, updated)

    return NextResponse.json({ revisionId, resultPath })
  } catch (err) {
    return NextResponse.json(
      { error: String(err), modelEcho: model },
      { status: 502 },
    )
  }
}
