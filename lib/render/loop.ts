import { getFalClient } from "./fal-client"

const ENDPOINT = "fal-ai/pixverse/v4.5/image-to-video"
const LOOP_PROMPT_SUFFIX = "subtle continuous ambient motion, seamlessly loops"

export async function generateLoop(input: { imageUrl: string; motionPrompt?: string }): Promise<Buffer> {
  const fal = getFalClient()
  const prompt = [input.motionPrompt, LOOP_PROMPT_SUFFIX].filter(Boolean).join(", ")
  const result = await fal.subscribe(ENDPOINT, {
    input: { image_url: input.imageUrl, prompt, duration: "5" },
    logs: false,
  })
  const url = (result.data as { video?: { url?: string } })?.video?.url
  if (!url) throw new Error("No video url in pixverse response")
  const r = await fetch(url)
  return Buffer.from(await r.arrayBuffer())
}
