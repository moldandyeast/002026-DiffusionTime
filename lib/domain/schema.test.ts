import { describe, it, expect } from "vitest"
import { BlueprintSchema, ManifestSchema, MoodboardSchema } from "./schema"

const validBlueprint = {
  version: 1,
  id: "demo",
  title: "Demo",
  ratio: "16:9",
  startSceneId: "s1",
  scenes: [
    {
      id: "s1",
      title: "Opening",
      position: { x: 0, y: 0 },
      prompt: "A foggy harbor at dawn",
      modelChoice: "nano-banana",
      refIds: [],
      stillPath: null,
      loopPath: null,
      history: [],
    },
  ],
  connections: [],
}

describe("BlueprintSchema", () => {
  it("accepts a minimal valid blueprint", () => {
    const parsed = BlueprintSchema.parse(validBlueprint)
    expect(parsed.id).toBe("demo")
  })

  it("rejects unknown ratio", () => {
    expect(() => BlueprintSchema.parse({ ...validBlueprint, ratio: "21:9" })).toThrow()
  })

  it("rejects version other than 1", () => {
    expect(() => BlueprintSchema.parse({ ...validBlueprint, version: 2 })).toThrow()
  })

  it("rejects scene with unknown modelChoice", () => {
    const bad = {
      ...validBlueprint,
      scenes: [{ ...validBlueprint.scenes[0], modelChoice: "stable-diffusion" }],
    }
    expect(() => BlueprintSchema.parse(bad)).toThrow()
  })
})

describe("ManifestSchema", () => {
  it("accepts a minimal manifest", () => {
    const m = {
      version: 1,
      id: "demo",
      title: "Demo",
      ratio: "16:9",
      createdAt: "2026-05-06T12:00:00Z",
      updatedAt: "2026-05-06T12:00:00Z",
    }
    expect(() => ManifestSchema.parse(m)).not.toThrow()
  })
})

describe("MoodboardSchema", () => {
  it("accepts a minimal moodboard", () => {
    const m = {
      version: 1,
      worldBible: "",
      worldBiblePosition: { x: 0, y: 0 },
      images: [],
    }
    expect(() => MoodboardSchema.parse(m)).not.toThrow()
  })
})
