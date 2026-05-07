"use client"
import { useReducer, useMemo } from "react"
import type { Blueprint, Connection } from "@/lib/domain/types"
import { createPlayerState, navigate, transitionEnded, restart, type PlayerState } from "./stateMachine"
import { outgoingAssets } from "./preload"

export type PlayerProps = {
  blueprint: Blueprint
  resolveAsset: (relativePath: string) => string
}

type Action =
  | { kind: "navigate"; connectionId: string }
  | { kind: "transition-end" }
  | { kind: "restart" }

export function Player({ blueprint, resolveAsset }: PlayerProps) {
  const showHotspots =
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).get("debug") === "hotspots"

  const [state, dispatch] = useReducer(
    (s: PlayerState, a: Action): PlayerState => {
      if (a.kind === "navigate") return navigate(s, a.connectionId, blueprint)
      if (a.kind === "transition-end") return transitionEnded(s, blueprint)
      return restart(s, blueprint)
    },
    blueprint,
    createPlayerState,
  )

  const scene = blueprint.scenes.find((s) => s.id === state.currentSceneId)
  const outgoing = useMemo(
    () => blueprint.connections.filter((c) => c.fromSceneId === state.currentSceneId),
    [blueprint, state.currentSceneId],
  )
  if (!scene) return <div>Scene missing</div>

  const preloadUrls = outgoingAssets(blueprint, state.currentSceneId, resolveAsset)
  const aspect = blueprint.ratio === "1:1" ? "1 / 1" : blueprint.ratio === "4:3" ? "4 / 3" : "16 / 9"
  const activeTransition: Connection | undefined =
    state.phase === "transition"
      ? blueprint.connections.find((c) => c.id === state.activeConnectionId)
      : undefined

  return (
    <>
      {preloadUrls.map((url) => (
        <link key={url} rel="preload" as={url.endsWith(".mp4") ? "video" : "image"} href={url} />
      ))}
    <div style={{ display: "grid", placeItems: "center", height: "100%", background: "#000" }}>
      <div style={{ position: "relative", aspectRatio: aspect, maxHeight: "95%", maxWidth: "95%" }}>
        {state.phase === "scene" && scene.loopPath && (
          // eslint-disable-next-line jsx-a11y/media-has-caption
          <video
            src={resolveAsset(scene.loopPath)}
            autoPlay
            muted
            loop
            playsInline
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
          />
        )}
        {state.phase === "scene" && !scene.loopPath && scene.stillPath && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={resolveAsset(scene.stillPath)} alt={scene.title} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        )}
        {state.phase === "transition" && activeTransition?.transitionPath && (
          <video
            src={resolveAsset(activeTransition.transitionPath)}
            autoPlay
            muted
            playsInline
            onEnded={() => dispatch({ kind: "transition-end" })}
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
          />
        )}
        {state.phase === "scene" &&
          outgoing.map((c) => (
            <button
              key={c.id}
              onClick={() => dispatch({ kind: "navigate", connectionId: c.id })}
              aria-label={c.label ?? "navigate"}
              style={{
                position: "absolute",
                left: `${c.hotspot.x * 100}%`,
                top: `${c.hotspot.y * 100}%`,
                width: `${c.hotspot.w * 100}%`,
                height: `${c.hotspot.h * 100}%`,
                background: showHotspots ? "rgba(255,0,0,0.1)" : "transparent",
                border: "none",
                cursor: "pointer",
                outline: showHotspots ? "1px solid red" : "1px solid transparent",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.outline = showHotspots ? "2px solid red" : "1px solid rgba(255,255,255,0.5)"
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.outline = showHotspots ? "1px solid red" : "1px solid transparent"
              }}
            />
          ))}
        {state.phase === "scene" && outgoing.length === 0 && (
          <div style={{
            position: "absolute", inset: 0, display: "grid", placeItems: "center",
            color: "#fff", fontFamily: "Commit Mono, monospace", fontSize: 32,
            background: "rgba(0,0,0,0.4)",
          }}>
            <div style={{ display: "grid", gap: 16, placeItems: "center" }}>
              <div>fin</div>
              <button onClick={() => dispatch({ kind: "restart" })} style={{ padding: "8px 16px", fontSize: 16 }}>↻ Restart</button>
            </div>
          </div>
        )}
        <button onClick={() => dispatch({ kind: "restart" })} style={{ position: "absolute", top: 8, left: 8 }}>
          ↻ Restart
        </button>
      </div>
    </div>
    </>
  )
}
