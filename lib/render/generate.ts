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

  // When refs are attached, frame the prompt as a delta from the references.
  // For flux-2-pro-edit we also use the @image1, @image2... referencing
  // primitive the model exposes — much stronger anchoring than English alone.
  const refList = input.refUrls.map((_, i) => `@image${i + 1}`).join(", ")
  const fluxRefSyntax = input.model === "flux-2-pro-edit" && input.refUrls.length > 0
    ? `Use ${refList} as canonical reference images. `
    : ""
  const continuationPrefix = input.refUrls.length > 0
    ? fluxRefSyntax +
      "This image is a direct visual continuation of the attached reference image(s). " +
      "Match exactly: lighting, time of day, color palette, photographic/artistic style, " +
      "location aesthetic, atmospheric mood, and any recurring characters, props, vessels, " +
      "or landmarks. Treat the references as the canonical look of this world. " +
      "New action/composition for this frame: "
    : ""

  const sections = [
    input.worldBible.trim(),
    continuationPrefix + input.prompt,
  ].filter((s) => s.length > 0)
  const fullPrompt = sections.join("\n\n")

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
    case "nano-banana":      return "fal-ai/nano-banana"
    case "flux-2-pro-edit":  return "fal-ai/flux-2-pro/edit"
    case "gpt-image-2":      return "openai/gpt-image-2/text-to-image"
    case "flux-pro":         return "fal-ai/flux-pro/v1.1"
    case "flux-ultra":       return "fal-ai/flux-pro/v1.1-ultra"
  }
}

function ratioToImageSize(ratio: Ratio): { width: number; height: number } {
  switch (ratio) {
    case "1:1": return { width: 1024, height: 1024 }
    case "4:3": return { width: 1440, height: 1080 }
    case "16:9": return { width: 1920, height: 1080 }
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
    case "flux-2-pro-edit":
      // Edit endpoint requires image_urls. Use image_size (px) instead of aspect_ratio.
      return { prompt, image_urls: refUrls, image_size: ratioToImageSize(ratio) }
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
