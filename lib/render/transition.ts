import { getFalClient } from "./fal-client"
import type { TransitionModel } from "@/lib/domain/types"

// Start+end-frame interpolation. Models vary in field names for the end frame
// (end_image_url, tail_image_url, last_image_url). Pixverse 4.5 has the
// dedicated /transition endpoint; the others use their i2v endpoint with an
// extra end-frame parameter. If you see a 502, verify against fal's docs/error.
function dispatch(model: TransitionModel, fromUrl: string, toUrl: string, prompt: string): {
  endpoint: string
  input: Record<string, unknown>
} {
  switch (model) {
    case "pixverse-4.5":
      return {
        endpoint: "fal-ai/pixverse/v4.5/transition",
        input: { first_image_url: fromUrl, end_image_url: toUrl, prompt, duration: "5" },
      }
    case "kling-1.6-pro":
      return {
        endpoint: "fal-ai/kling-video/v1.6/pro/image-to-video",
        // Kling supports an optional tail_image_url for end-frame conditioning.
        input: { image_url: fromUrl, tail_image_url: toUrl, prompt, duration: "5", aspect_ratio: "16:9" },
      }
    case "seedance-pro":
      // Seedance Pro has motion-focused i2v; if start+end isn't supported, the
      // call returns the loop-style result conditioned on the start frame only.
      return {
        endpoint: "fal-ai/bytedance/seedance/v1/pro/image-to-video",
        input: { image_url: fromUrl, end_image_url: toUrl, prompt, duration: "5" },
      }
    case "vidu-q1":
      return {
        endpoint: "fal-ai/vidu/q1/start-end-to-video",
        input: { start_image_url: fromUrl, end_image_url: toUrl, prompt },
      }
  }
}

export async function generateTransition(input: {
  fromUrl: string
  toUrl: string
  motionPrompt?: string
  model: TransitionModel
}): Promise<{ buffer: Buffer; modelEcho: string }> {
  const fal = getFalClient()
  const prompt = input.motionPrompt ?? "smooth cinematic transition"
  const { endpoint, input: payload } = dispatch(input.model, input.fromUrl, input.toUrl, prompt)
  const result = await fal.subscribe(endpoint, { input: payload, logs: false })
  const url = (result.data as { video?: { url?: string } })?.video?.url
  if (!url) throw new Error(`No video url in ${endpoint} response`)
  const r = await fetch(url)
  return { buffer: Buffer.from(await r.arrayBuffer()), modelEcho: endpoint }
}
