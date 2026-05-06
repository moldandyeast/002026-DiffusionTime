import { fal } from "@fal-ai/client"

let configured = false

export function getFalClient() {
  if (!configured) {
    const key = process.env.FAL_KEY
    if (!key) throw new Error("FAL_KEY missing in .env.local")
    fal.config({ credentials: key })
    configured = true
  }
  return fal
}

export type FalRequest = { input: Record<string, unknown> }
