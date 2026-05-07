import { describe, it, expect } from "vitest"
import { createPlayerState, navigate, restart } from "./stateMachine"
import type { Blueprint } from "@/lib/domain/types"

const bp: Blueprint = {
  version: 1,
  id: "t",
  title: "T",
  ratio: "16:9",
  startSceneId: "a",
  scenes: [
    { id: "a", title: "A", position: { x: 0, y: 0 }, prompt: "", modelChoice: "nano-banana", refIds: [], sceneRefIds: [], loopModel: "pixverse-4.5", loopPrompt: "", stillPath: null, loopPath: null, history: [] },
    { id: "b", title: "B", position: { x: 0, y: 0 }, prompt: "", modelChoice: "nano-banana", refIds: [], sceneRefIds: [], loopModel: "pixverse-4.5", loopPrompt: "", stillPath: null, loopPath: null, history: [] },
  ],
  connections: [
    { id: "c1", fromSceneId: "a", toSceneId: "b", hotspot: { x: 0, y: 0, w: 1, h: 1 }, transitionPath: null, motionPrompt: "", labelOffset: { x: 0, y: 0 }, transitionHistory: [] },
  ],
}

describe("player state machine", () => {
  it("starts at startSceneId", () => {
    const s = createPlayerState(bp)
    expect(s.currentSceneId).toBe("a")
    expect(s.phase).toBe("scene")
  })

  it("navigate enters transition phase if connection has transitionPath", () => {
    const bpT: Blueprint = { ...bp, connections: [{ ...bp.connections[0], transitionPath: "x.mp4" }] }
    const s0 = createPlayerState(bpT)
    const s1 = navigate(s0, "c1", bpT)
    expect(s1.phase).toBe("transition")
    expect(s1.activeConnectionId).toBe("c1")
  })

  it("navigate goes straight to scene if no transition", () => {
    const s = navigate(createPlayerState(bp), "c1", bp)
    expect(s.phase).toBe("scene")
    expect(s.currentSceneId).toBe("b")
  })

  it("restart returns to start", () => {
    const s = navigate(createPlayerState(bp), "c1", bp)
    expect(restart(s, bp).currentSceneId).toBe("a")
  })

  it("invalid connection id is a no-op", () => {
    const s0 = createPlayerState(bp)
    expect(navigate(s0, "missing", bp)).toBe(s0)
  })
})
