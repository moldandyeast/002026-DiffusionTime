import { getFalClient } from "./fal-client"

const ENDPOINT = "fal-ai/pixverse/v4.5/transition"

export async function generateTransition(input: {
  fromUrl: string
  toUrl: string
  motionPrompt?: string
}): Promise<Buffer> {
  const fal = getFalClient()
  const result = await fal.subscribe(ENDPOINT, {
    input: {
      first_image_url: input.fromUrl,
      end_image_url: input.toUrl,
      prompt: input.motionPrompt ?? "smooth cinematic transition",
      duration: "5",
    },
    logs: false,
  })
  const url = (result.data as { video?: { url?: string } })?.video?.url
  if (!url) throw new Error("No video url in pixverse transition response")
  const r = await fetch(url)
  return Buffer.from(await r.arrayBuffer())
}
