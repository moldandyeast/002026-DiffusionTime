import { NextResponse } from "next/server"
import { nanoid } from "nanoid"
import { z } from "zod"
import { getStorage } from "@/lib/storage/instance"
import { generate } from "@/lib/render/generate"
import { ModelChoiceSchema } from "@/lib/domain/schema"

const Input = z.object({
  projectId: z.string(),
  prompt: z.string(),
  model: ModelChoiceSchema,
})

export async function POST(req: Request) {
  const { projectId, prompt, model } = Input.parse(await req.json())
  const storage = getStorage()
  const bp = await storage.readBlueprint(projectId)
  const mb = await storage.readMoodboard(projectId)

  try {
    const out = await generate({ prompt, worldBible: mb.worldBible, refUrls: [], ratio: bp.ratio, model })
    const id = nanoid(8)
    const path = `assets/moodboard/${id}.png`
    await storage.writeAsset(projectId, path, out.imageBytes)
    const next = {
      ...mb,
      images: [
        ...mb.images,
        { id, position: { x: 200, y: 200 }, source: "generated" as const, path, prompt },
      ],
    }
    await storage.writeMoodboard(projectId, next)
    return NextResponse.json({ id, path })
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 502 })
  }
}
