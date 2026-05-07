import type { TransitionModel } from "@/lib/domain/types"
import { generateTransition } from "./transition"

const SEAMLESS_HINT = "seamless ambient loop, the scene returns to the exact starting frame"

/**
 * Generate a true seamless loop for a still by delegating to the transition
 * pipeline with the same image on both sides. Every video model fal exposes
 * (Pixverse 4.5, Kling 1.6 Pro, Seedance Pro, Vidu Q1) handles two-frame
 * interpolation; passing identical first/last frames yields a clip that
 * starts and ends on the exact same pixels — perfect for `<video loop>`.
 *
 * The user-supplied motion prompt is preserved; the seamless-hint is
 * appended so the model knows the visible motion should resolve back to
 * the starting position.
 */
export async function generateLoop(input: {
  imageUrl: string
  motionPrompt?: string
  model: TransitionModel
}): Promise<{ buffer: Buffer; modelEcho: string }> {
  const prompt = [input.motionPrompt?.trim(), SEAMLESS_HINT].filter(Boolean).join(". ")
  return generateTransition({
    fromUrl: input.imageUrl,
    toUrl: input.imageUrl,
    motionPrompt: prompt,
    model: input.model,
  })
}
