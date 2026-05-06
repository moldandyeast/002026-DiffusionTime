import { getFalClient } from "./fal-client"
import type { ModelChoice, Ratio } from "@/lib/domain/types"

export type GenerateInput = {
  prompt: string
  worldBible: string
  refUrls: string[]
  ratio: Ratio
  model: ModelChoice
}

export type GenerateOutput = {
  imageBytes: Buffer
  modelEcho: string
  rawResponse: unknown
}

export async function generate(input: GenerateInput): Promise<GenerateOutput> {
  const fal = getFalClient()

  const fullPrompt = input.worldBible.trim()
    ? `${input.worldBible}\n\n${input.prompt}`
    : input.prompt

  // ENGINEER NOTE: Verify endpoint paths against fal.ai docs at run time.
  // The mapping below reflects v1 working endpoints; revisit if they change.
  const endpoint = endpointFor(input.model)

  const result = await fal.subscribe(endpoint, {
    input: buildInput(input.model, fullPrompt, input.refUrls, input.ratio),
    logs: false,
  })

  // Fal returns image URL(s); fetch and return bytes.
  const url = extractFirstImageUrl(result.data)
  if (!url) throw new Error(`No image URL in fal response from ${endpoint}`)
  const res = await fetch(url)
  if (!res.ok) throw new Error(`Failed to fetch generated image: ${res.status}`)
  const imageBytes = Buffer.from(await res.arrayBuffer())

  return { imageBytes, modelEcho: endpoint, rawResponse: result.data }
}

function endpointFor(model: ModelChoice): string {
  switch (model) {
    case "nano-banana": return "fal-ai/nano-banana"
    case "gpt-image-2":  return "openai/gpt-image-2/text-to-image"
    case "flux-pro":     return "fal-ai/flux-pro/v1.1"
    case "flux-ultra":   return "fal-ai/flux-pro/v1.1-ultra"
  }
}

function buildInput(
  model: ModelChoice,
  prompt: string,
  refUrls: string[],
  ratio: Ratio,
): Record<string, unknown> {
  const aspect = ratio === "1:1" ? "1:1" : ratio === "4:3" ? "4:3" : "16:9"
  switch (model) {
    case "nano-banana":
      return refUrls.length > 0
        ? { prompt, image_urls: refUrls, aspect_ratio: aspect }
        : { prompt, aspect_ratio: aspect }
    case "gpt-image-2":
      return { prompt, aspect_ratio: aspect, quality: "high" }
    case "flux-pro":
    case "flux-ultra":
      return { prompt, aspect_ratio: aspect }
  }
}

function extractFirstImageUrl(data: unknown): string | null {
  // Common fal shapes: { image: { url } } | { images: [{ url }] }
  const d = data as Record<string, unknown>
  if (d?.image && typeof (d.image as Record<string, unknown>).url === "string") {
    return (d.image as Record<string, unknown>).url as string
  }
  const images = d?.images as Array<Record<string, unknown>> | undefined
  if (Array.isArray(images) && images.length > 0 && typeof images[0].url === "string") {
    return images[0].url as string
  }
  return null
}
