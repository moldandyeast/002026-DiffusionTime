import { getFalClient } from "./fal-client"

export type LanguageEditInput = {
  imageUrl: string
  instruction: string
  worldBible: string
}
export type MaskEditInput = {
  imageUrl: string
  maskUrl: string
  prompt: string
}
export type EditOutput = {
  imageBytes: Buffer
  modelEcho: string
  rawResponse: unknown
}

const LANGUAGE_ENDPOINT = process.env.LANGUAGE_EDIT_ENDPOINT ?? "fal-ai/nano-banana/edit"
const MASK_ENDPOINT = "fal-ai/flux-pro/v1/fill"

export async function editLanguage(input: LanguageEditInput): Promise<EditOutput> {
  const fal = getFalClient()
  const fullPrompt = input.worldBible.trim()
    ? `${input.worldBible}\n\nEdit instruction: ${input.instruction}`
    : input.instruction
  const result = await fal.subscribe(LANGUAGE_ENDPOINT, {
    input: { prompt: fullPrompt, image_urls: [input.imageUrl] },
    logs: false,
  })
  const url = extractUrl(result.data)
  if (!url) throw new Error(`No image URL in fal response from ${LANGUAGE_ENDPOINT}`)
  const r = await fetch(url)
  return { imageBytes: Buffer.from(await r.arrayBuffer()), modelEcho: LANGUAGE_ENDPOINT, rawResponse: result.data }
}

export async function editMask(input: MaskEditInput): Promise<EditOutput> {
  const fal = getFalClient()
  const result = await fal.subscribe(MASK_ENDPOINT, {
    input: { prompt: input.prompt, image_url: input.imageUrl, mask_url: input.maskUrl },
    logs: false,
  })
  const url = extractUrl(result.data)
  if (!url) throw new Error(`No image URL in fal response from ${MASK_ENDPOINT}`)
  const r = await fetch(url)
  return { imageBytes: Buffer.from(await r.arrayBuffer()), modelEcho: MASK_ENDPOINT, rawResponse: result.data }
}

function extractUrl(data: unknown): string | null {
  const d = data as Record<string, unknown>
  if (d?.image && typeof (d.image as Record<string, unknown>).url === "string") return (d.image as Record<string, unknown>).url as string
  const images = d?.images as Array<Record<string, unknown>> | undefined
  if (Array.isArray(images) && images.length > 0 && typeof images[0].url === "string") return images[0].url as string
  return null
}
