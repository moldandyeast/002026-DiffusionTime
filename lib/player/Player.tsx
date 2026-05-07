"use client"
import { useReducer, useMemo, useEffect, useState, useRef, useCallback } from "react"
import type { Blueprint, Connection } from "@/lib/domain/types"
import { createPlayerState, navigate, transitionEnded, restart, type PlayerState } from "./stateMachine"
import { outgoingAssets } from "./preload"

export type PlayerProps = {
  blueprint: Blueprint
  resolveAsset: (relativePath: string) => string
  /** When provided, a small "← back" affordance appears (used in /play; not in static export). */
  exitHref?: string
}

type Action =
  | { kind: "navigate"; connectionId: string }
  | { kind: "transition-end" }
  | { kind: "restart" }

const IDLE_MS = 2000

export function Player({ blueprint, resolveAsset, exitHref }: PlayerProps) {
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

  // Auto-hide chrome on idle.
  const [chromeVisible, setChromeVisible] = useState(true)
  const idleTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const showChrome = useCallback(() => {
    setChromeVisible(true)
    if (idleTimer.current) clearTimeout(idleTimer.current)
    idleTimer.current = setTimeout(() => setChromeVisible(false), IDLE_MS)
  }, [])
  useEffect(() => {
    showChrome()
    return () => { if (idleTimer.current) clearTimeout(idleTimer.current) }
  }, [showChrome])

  const containerRef = useRef<HTMLDivElement | null>(null)
  const requestFullscreen = useCallback(() => {
    const el = containerRef.current
    if (!el) return
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
    else el.requestFullscreen?.().catch(() => {})
  }, [])

  // ESC restarts only when not in fullscreen (fullscreen ESC exits fullscreen natively).
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "r" || e.key === "R") dispatch({ kind: "restart" })
      if (e.key === "f" || e.key === "F") requestFullscreen()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [requestFullscreen])

  const scene = blueprint.scenes.find((s) => s.id === state.currentSceneId)
  const outgoing = useMemo(
    () => blueprint.connections.filter((c) => c.fromSceneId === state.currentSceneId),
    [blueprint, state.currentSceneId],
  )
  if (!scene) return <div style={{ color: "#fff", padding: 24 }}>scene missing</div>

  const preloadUrls = outgoingAssets(blueprint, state.currentSceneId, resolveAsset)
  const aspect = blueprint.ratio === "1:1" ? "1 / 1" : blueprint.ratio === "4:3" ? "4 / 3" : "16 / 9"
  const activeTransition: Connection | undefined =
    state.phase === "transition"
      ? blueprint.connections.find((c) => c.id === state.activeConnectionId)
      : undefined
  const isEnding = state.phase === "scene" && outgoing.length === 0
  const isTransitioning = state.phase === "transition"

  return (
    <>
      {preloadUrls.map((url) => (
        <link key={url} rel="preload" as={url.endsWith(".mp4") ? "video" : "image"} href={url} />
      ))}
      <div
        ref={containerRef}
        onMouseMove={showChrome}
        onTouchStart={showChrome}
        style={{
          position: "fixed",
          inset: 0,
          background: "#000",
          zIndex: 1000,
          display: "grid",
          placeItems: "center",
          fontFamily: "'Commit Mono', ui-monospace, monospace",
          color: "#fff",
          cursor: chromeVisible ? "default" : "none",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            position: "relative",
            aspectRatio: aspect,
            maxHeight: "100%",
            maxWidth: "100%",
            width: "100%",
            height: "100%",
            display: "grid",
            placeItems: "center",
          }}
        >
          <div style={{ position: "relative", aspectRatio: aspect, maxHeight: "100%", maxWidth: "100%", width: "auto", height: "auto" }}>
            {state.phase === "scene" && scene.loopPath && (
              // eslint-disable-next-line jsx-a11y/media-has-caption
              <video
                src={resolveAsset(scene.loopPath)}
                autoPlay
                muted
                loop
                playsInline
                style={mediaStyle}
              />
            )}
            {state.phase === "scene" && !scene.loopPath && scene.stillPath && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={resolveAsset(scene.stillPath)} alt={scene.title} style={mediaStyle} draggable={false} />
            )}
            {state.phase === "transition" && activeTransition?.transitionPath && (
              // eslint-disable-next-line jsx-a11y/media-has-caption
              <video
                src={resolveAsset(activeTransition.transitionPath)}
                autoPlay
                muted
                playsInline
                onEnded={() => dispatch({ kind: "transition-end" })}
                style={mediaStyle}
              />
            )}

            {/* Subtle vignette for cinematic depth. */}
            <div style={{
              position: "absolute", inset: 0, pointerEvents: "none",
              background: "radial-gradient(ellipse at center, rgba(0,0,0,0) 55%, rgba(0,0,0,0.45) 100%)",
            }} />

            {/* Hotspots — invisible by default, soft outline on hover. */}
            {state.phase === "scene" && !isEnding && outgoing.map((c) => (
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
                  background: showHotspots ? "rgba(255,80,80,0.12)" : "transparent",
                  border: showHotspots ? "1px solid rgba(255,80,80,0.7)" : "1px solid transparent",
                  borderRadius: 2,
                  cursor: "pointer",
                  transition: "border-color 120ms ease, background 120ms ease",
                  padding: 0,
                }}
                onMouseEnter={(e) => {
                  if (showHotspots) return
                  e.currentTarget.style.border = "1px solid rgba(255,255,255,0.55)"
                  e.currentTarget.style.background = "rgba(255,255,255,0.05)"
                }}
                onMouseLeave={(e) => {
                  if (showHotspots) return
                  e.currentTarget.style.border = "1px solid transparent"
                  e.currentTarget.style.background = "transparent"
                }}
              />
            ))}

            {/* Fin overlay. */}
            {isEnding && (
              <div style={{
                position: "absolute", inset: 0, display: "grid", placeItems: "center",
                background: "rgba(0,0,0,0.55)",
                opacity: 0,
                animation: "ff-fade-in 700ms 200ms ease forwards",
              }}>
                <div style={{ display: "grid", gap: 20, placeItems: "center", textAlign: "center" }}>
                  <div style={{
                    fontStyle: "italic",
                    fontSize: 64,
                    letterSpacing: "0.04em",
                    color: "rgba(255,255,255,0.92)",
                    textShadow: "0 2px 12px rgba(0,0,0,0.6)",
                  }}>
                    fin
                  </div>
                  <button
                    onClick={() => dispatch({ kind: "restart" })}
                    style={{
                      ...minimalButtonStyle,
                      padding: "10px 20px",
                      fontSize: 12,
                    }}
                  >
                    ↻ restart
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Top-right floating chrome — auto-hides on idle. */}
        <div
          style={{
            position: "absolute",
            top: 16,
            right: 16,
            display: "flex",
            gap: 6,
            opacity: chromeVisible ? 1 : 0,
            transition: "opacity 250ms ease",
            pointerEvents: chromeVisible ? "auto" : "none",
          }}
        >
          <IconButton title="restart (R)" onClick={() => dispatch({ kind: "restart" })}>
            ↻
          </IconButton>
          <IconButton title="fullscreen (F)" onClick={requestFullscreen}>
            ⤢
          </IconButton>
          {exitHref && (
            <a
              href={exitHref}
              title="back to story canvas"
              style={{
                ...minimalButtonStyle,
                width: 28,
                height: 28,
                display: "grid",
                placeItems: "center",
                fontSize: 14,
                textDecoration: "none",
              }}
            >
              ✕
            </a>
          )}
        </div>

        {/* Bottom-center scene title chip — fades during transition. */}
        {!isTransitioning && scene.title && (
          <div
            style={{
              position: "absolute",
              bottom: 20,
              left: "50%",
              transform: "translateX(-50%)",
              padding: "4px 10px",
              fontSize: 10,
              letterSpacing: "0.16em",
              textTransform: "uppercase",
              color: "rgba(255,255,255,0.55)",
              background: "rgba(0,0,0,0.35)",
              border: "1px solid rgba(255,255,255,0.06)",
              borderRadius: 2,
              opacity: chromeVisible ? 1 : 0,
              transition: "opacity 250ms ease",
            }}
          >
            {scene.title}
          </div>
        )}
      </div>
    </>
  )
}

const mediaStyle: React.CSSProperties = {
  width: "100%",
  height: "100%",
  // Fill the frame fully. Generated images come back at the project ratio
  // so they fit exactly; imports/uploads with off-aspect dimensions crop
  // at the edges rather than letterboxing.
  objectFit: "cover",
  display: "block",
  background: "#000",
  userSelect: "none",
}

const minimalButtonStyle: React.CSSProperties = {
  background: "rgba(0,0,0,0.45)",
  color: "rgba(255,255,255,0.9)",
  border: "1px solid rgba(255,255,255,0.12)",
  borderRadius: 4,
  fontFamily: "'Commit Mono', ui-monospace, monospace",
  cursor: "pointer",
  backdropFilter: "blur(6px)",
  WebkitBackdropFilter: "blur(6px)",
  transition: "background 120ms ease, border-color 120ms ease",
  padding: 0,
}

function IconButton({ title, onClick, children }: { title: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      title={title}
      onClick={onClick}
      style={{
        ...minimalButtonStyle,
        width: 28,
        height: 28,
        display: "grid",
        placeItems: "center",
        fontSize: 14,
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.background = "rgba(255,255,255,0.12)"
        e.currentTarget.style.borderColor = "rgba(255,255,255,0.3)"
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.background = "rgba(0,0,0,0.45)"
        e.currentTarget.style.borderColor = "rgba(255,255,255,0.12)"
      }}
    >
      {children}
    </button>
  )
}
