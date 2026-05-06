import type { Blueprint } from "@/lib/domain/types"

export type PlayerState =
  | { phase: "scene"; currentSceneId: string; activeConnectionId: null }
  | { phase: "transition"; currentSceneId: string; activeConnectionId: string }

export function createPlayerState(bp: Blueprint): PlayerState {
  return { phase: "scene", currentSceneId: bp.startSceneId, activeConnectionId: null }
}

export function navigate(state: PlayerState, connectionId: string, bp: Blueprint): PlayerState {
  const conn = bp.connections.find((c) => c.id === connectionId)
  if (!conn) return state
  if (conn.fromSceneId !== state.currentSceneId) return state
  if (conn.transitionPath) {
    return { phase: "transition", currentSceneId: state.currentSceneId, activeConnectionId: conn.id }
  }
  return { phase: "scene", currentSceneId: conn.toSceneId, activeConnectionId: null }
}

export function transitionEnded(state: PlayerState, bp: Blueprint): PlayerState {
  if (state.phase !== "transition") return state
  const conn = bp.connections.find((c) => c.id === state.activeConnectionId)
  if (!conn) return state
  return { phase: "scene", currentSceneId: conn.toSceneId, activeConnectionId: null }
}

export function restart(_state: PlayerState, bp: Blueprint): PlayerState {
  return createPlayerState(bp)
}
