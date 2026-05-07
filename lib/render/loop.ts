import { getFalClient } from "./fal-client"
import type { TransitionModel } from "@/lib/domain/types"

const LOOP_PROMPT_SUFFIX = "subtle continuous ambient motion, seamlessly loops"

// Endpoint paths for image-to-video on each model. Pixverse is the verified
// default from v1; Kling/Seedance/Vidu paths reflect the canonical fal slugs
// at time of writing — if a 502 surfaces, check the actual fal error response
// (per the v1 retro: trust fal errors over AI-summarized docs).
function endpointFor(model: TransitionModel): string {
  switch (model) {
    case "pixverse-4.5": return "fal-ai/pixverse/v4.5/image-to-video"
    case "kling-1.6-pro": return "fal-ai/kling-video/v1.6/pro/image-to-video"
    case "seedance-pro": return "fal-ai/bytedance/seedance/v1/pro/image-to-video"
    case "vidu-q1": return "fal-ai/vidu/q1/image-to-video"
  }
}

function buildInput(model: TransitionModel, imageUrl: string, prompt: string): Record<string, unknown> {
  switch (model) {
    case "pixverse-4.5":
      return { image_url: imageUrl, prompt, duration: "5" }
    case "kling-1.6-pro":
      return { image_url: imageUrl, prompt, duration: "5", aspect_ratio: "16:9" }
    case "seedance-pro":
      return { image_url: imageUrl, prompt, duration: "5" }
    case "vidu-q1":
      return { image_url: imageUrl, prompt }
  }
}

export async function generateLoop(input: {
  imageUrl: string
  motionPrompt?: string
  model: TransitionModel
}): Promise<{ buffer: Buffer; modelEcho: string }> {
  const fal = getFalClient()
  const prompt = [input.motionPrompt, LOOP_PROMPT_SUFFIX].filter(Boolean).join(", ")
  const endpoint = endpointFor(input.model)
  const result = await fal.subscribe(endpoint, {
    input: buildInput(input.model, input.imageUrl, prompt),
    logs: false,
  })
  const url = (result.data as { video?: { url?: string } })?.video?.url
  if (!url) throw new Error(`No video url in ${endpoint} response`)
  const r = await fetch(url)
  return { buffer: Buffer.from(await r.arrayBuffer()), modelEcho: endpoint }
}
