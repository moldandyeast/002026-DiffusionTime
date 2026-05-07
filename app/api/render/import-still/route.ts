import { NextResponse } from "next/server"
import { nanoid } from "nanoid"
import { z } from "zod"
import { getStorage } from "@/lib/storage/instance"
import { BlueprintSchema } from "@/lib/domain/schema"

const Input = z.discriminatedUnion("source", [
  z.object({
    source: z.literal("upload"),
    projectId: z.string(),
    sceneId: z.string(),
    // data URL or raw base64; we strip the prefix.
    dataUrl: z.string(),
    filename: z.string().optional(),
  }),
  z.object({
    source: z.literal("moodboard"),
    projectId: z.string(),
    sceneId: z.string(),
    imageId: z.string(),
  }),
])

export async function POST(req: Request) {
  const parsed = Input.parse(await req.json())
  const storage = getStorage()
  const bp = await storage.readBlueprint(parsed.projectId)
  const scene = bp.scenes.find((s) => s.id === parsed.sceneId)
  if (!scene) return new NextResponse("scene not found", { status: 404 })

  // Resolve bytes + extension.
  let bytes: Buffer
  let ext: "png" | "jpg" | "webp" = "png"
  let label: string

  if (parsed.source === "upload") {
    const m = parsed.dataUrl.match(/^data:image\/(png|jpe?g|webp);base64,(.+)$/i)
    const b64 = m ? m[2] : parsed.dataUrl
    bytes = Buffer.from(b64, "base64")
    if (m) ext = m[1].toLowerCase().startsWith("jp") ? "jpg" : (m[1].toLowerCase() as "png" | "webp")
    label = `import: ${parsed.filename ?? "upload"}`
  } else {
    const mb = await storage.readMoodboard(parsed.projectId)
    const img = mb.images.find((i) => i.id === parsed.imageId)
    if (!img) return new NextResponse("moodboard image not found", { status: 404 })
    bytes = await storage.readAsset(parsed.projectId, img.path)
    const tail = img.path.split(".").pop()?.toLowerCase()
    ext = tail === "jpg" || tail === "jpeg" ? "jpg" : tail === "webp" ? "webp" : "png"
    label = `import from moodboard${img.caption ? `: ${img.caption}` : ""}`
  }

  const revisionId = nanoid(8)
  const resultPath = `assets/scenes/${parsed.sceneId}/rev/${revisionId}.${ext}`
  await storage.writeAsset(parsed.projectId, resultPath, bytes)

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
              {
                id: revisionId,
                kind: "import" as const,
                prompt: label,
                resultPath,
                createdAt: new Date().toISOString(),
              },
            ],
          },
    ),
  })
  await storage.writeBlueprint(parsed.projectId, updated)
  return NextResponse.json({ revisionId, resultPath })
}
