import { describe, it, expect } from "vitest"
import { reachableSceneIds, validateForExport } from "./validate"
import type { Blueprint } from "@/lib/domain/types"

const bp: Blueprint = {
  version: 1, id: "x", title: "x", ratio: "16:9", startSceneId: "a",
  scenes: [
    { id: "a", title: "A", position: { x: 0, y: 0 }, prompt: "", modelChoice: "nano-banana", refIds: [], sceneRefIds: [], loopModel: "pixverse-4.5", loopPrompt: "", stillPath: "assets/scenes/a/still.png", loopPath: null, history: [] },
    { id: "b", title: "B", position: { x: 0, y: 0 }, prompt: "", modelChoice: "nano-banana", refIds: [], sceneRefIds: [], loopModel: "pixverse-4.5", loopPrompt: "", stillPath: "assets/scenes/b/still.png", loopPath: null, history: [] },
    { id: "c", title: "C orphan", position: { x: 0, y: 0 }, prompt: "", modelChoice: "nano-banana", refIds: [], sceneRefIds: [], loopModel: "pixverse-4.5", loopPrompt: "", stillPath: null, loopPath: null, history: [] },
  ],
  connections: [
    { id: "ab", fromSceneId: "a", toSceneId: "b", hotspot: { x: 0, y: 0, w: 1, h: 1 }, transitionPath: null, motionPrompt: "", labelOffset: { x: 0, y: 0 }, transitionHistory: [] },
  ],
}

describe("validateForExport", () => {
  it("computes reachable scenes from start", () => {
    expect(reachableSceneIds(bp)).toEqual(new Set(["a", "b"]))
  })
  it("passes when all reachable scenes have stillPath", () => {
    const r = validateForExport(bp)
    expect(r.ok).toBe(true)
    expect(r.unreachable).toEqual(["c"])
  })
  it("fails when a reachable scene has no still", () => {
    const broken: Blueprint = { ...bp, scenes: bp.scenes.map((s) => s.id === "b" ? { ...s, stillPath: null } : s) }
    const r = validateForExport(broken)
    expect(r.ok).toBe(false)
    expect(r.missingStills).toContain("b")
  })
  it("fails when startSceneId not in scenes", () => {
    const broken: Blueprint = { ...bp, startSceneId: "missing" }
    const r = validateForExport(broken)
    expect(r.ok).toBe(false)
  })
})
