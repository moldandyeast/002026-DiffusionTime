"use client"
import { useReducer, useMemo, useEffect, useState, useRef, useCallback } from "react"
import type { Blueprint, Connection } from "@/lib/domain/types"
import { createPlayerState, navigate, transitionEnded, restart, type PlayerState } from "./stateMachine"
import { allWarmupAssets, preloadOne } from "./preload"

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

const IDLE_MS = 3200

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

  // Warmup: preload every reachable asset before showing the player. This
  // makes the first scene + every navigation feel instant. We show a loader
  // with progress until done; a per-asset timeout prevents one slow asset
  // from hanging everything, and the user can skip past the loader after
  // a brief delay if anything goes sideways.
  const [warmedUp, setWarmedUp] = useState(false)
  const [warmupProgress, setWarmupProgress] = useState({ loaded: 0, total: 0 })
  useEffect(() => {
    let cancelled = false
    const urls = allWarmupAssets(blueprint, resolveAsset)
    setWarmupProgress({ loaded: 0, total: urls.length })
    if (urls.length === 0) {
      // Nothing to warm up (e.g. fresh project, no generated stills yet).
      // Skip the loader entirely.
      setWarmedUp(true)
      return
    }
    let count = 0
    const t0 = performance.now()
    console.log("[player] warmup start", urls.length, "asset(s)")
    Promise.all(
      urls.map((url) =>
        preloadOne(url).then(() => {
          if (cancelled) return
          count += 1
          setWarmupProgress((p) => ({ ...p, loaded: count }))
        }),
      ),
    ).then(() => {
      if (cancelled) return
      console.log("[player] warmup done in", Math.round(performance.now() - t0), "ms")
      setWarmedUp(true)
    })
    return () => { cancelled = true }
  }, [blueprint, resolveAsset])
  const skipWarmup = useCallback(() => {
    console.log("[player] warmup skipped by user")
    setWarmedUp(true)
  }, [])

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

  // Surface chrome briefly each scene change so the title chip cycles.
  useEffect(() => { showChrome() }, [state.currentSceneId, showChrome])

  // Compute the stage dimensions explicitly. CSS-only aspect-ratio sizing
  // collapses when the inner content is absolutely positioned (which the
  // animated .ff-scene-frame is), so we measure the viewport and size the
  // stage in JS. Robust across browsers, handles fullscreen + window resize.
  const ratioNum =
    blueprint.ratio === "1:1" ? 1 :
    blueprint.ratio === "4:3" ? 4 / 3 :
    16 / 9
  const [stage, setStage] = useState({ w: 0, h: 0 })
  useEffect(() => {
    function recompute() {
      const el = containerRef.current
      const w = el?.clientWidth ?? window.innerWidth
      const h = el?.clientHeight ?? window.innerHeight
      const stageW = Math.min(w, h * ratioNum)
      const stageH = stageW / ratioNum
      setStage({ w: Math.floor(stageW), h: Math.floor(stageH) })
    }
    recompute()
    window.addEventListener("resize", recompute)
    document.addEventListener("fullscreenchange", recompute)
    return () => {
      window.removeEventListener("resize", recompute)
      document.removeEventListener("fullscreenchange", recompute)
    }
  }, [ratioNum])

  const scene = blueprint.scenes.find((s) => s.id === state.currentSceneId)
  const outgoing = useMemo(
    () => blueprint.connections.filter((c) => c.fromSceneId === state.currentSceneId),
    [blueprint, state.currentSceneId],
  )
  if (!scene) return <div style={{ color: "#fff", padding: 24 }}>scene missing</div>

  if (!warmedUp) {
    return (
      <WarmupScreen
        loaded={warmupProgress.loaded}
        total={warmupProgress.total}
        onSkip={skipWarmup}
      />
    )
  }

  const activeTransition: Connection | undefined =
    state.phase === "transition"
      ? blueprint.connections.find((c) => c.id === state.activeConnectionId)
      : undefined
  const isEnding = state.phase === "scene" && outgoing.length === 0
  const isTransitioning = state.phase === "transition"

  return (
    <>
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
            width: stage.w || "auto",
            height: stage.h || "auto",
            overflow: "hidden",
            background: "#000",
          }}
        >
          <div
            key={`frame-${state.phase}-${state.currentSceneId}-${state.activeConnectionId ?? ""}`}
            className="ff-scene-frame"
          >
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
              {/* Friendly placeholder when the current scene has no media yet. */}
              {state.phase === "scene" && !scene.loopPath && !scene.stillPath && (
                <div style={{
                  width: "100%", height: "100%",
                  background: "#0a0a0b",
                  display: "grid", placeItems: "center", padding: 24,
                }}>
                  <div style={{ display: "grid", gap: 12, placeItems: "center", textAlign: "center", maxWidth: 480 }}>
                    <div style={{
                      fontSize: 10, letterSpacing: "0.24em",
                      textTransform: "uppercase", color: "rgba(255,255,255,0.45)",
                    }}>
                      scene not generated yet
                    </div>
                    <div style={{ fontSize: 13, color: "rgba(255,255,255,0.7)" }}>
                      &ldquo;{scene.title || "untitled"}&rdquo;
                    </div>
                    {scene.prompt && (
                      <div style={{
                        fontSize: 11, color: "rgba(255,255,255,0.45)",
                        fontStyle: "italic", maxHeight: 80, overflow: "hidden",
                      }}>
                        {scene.prompt.slice(0, 200)}
                      </div>
                    )}
                    {exitHref && (
                      <a
                        href={exitHref}
                        style={{
                          ...minimalButtonStyle,
                          padding: "8px 14px",
                          fontSize: 11,
                          textDecoration: "none",
                          marginTop: 8,
                        }}
                      >
                        ← back to story
                      </a>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Cinematic vignette: stronger at the edges, soft in the middle. */}
            <div style={{
              position: "absolute", inset: 0, pointerEvents: "none",
              background: "radial-gradient(ellipse at center, rgba(0,0,0,0) 45%, rgba(0,0,0,0.35) 78%, rgba(0,0,0,0.7) 100%)",
            }} />
            {/* Top + bottom soft fades — gentle cinema framing without forced mattes. */}
            <div style={{
              position: "absolute", left: 0, right: 0, top: 0, height: "12%", pointerEvents: "none",
              background: "linear-gradient(to bottom, rgba(0,0,0,0.45), rgba(0,0,0,0))",
            }} />
            <div style={{
              position: "absolute", left: 0, right: 0, bottom: 0, height: "16%", pointerEvents: "none",
              background: "linear-gradient(to top, rgba(0,0,0,0.55), rgba(0,0,0,0))",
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

        {/* Bottom-center scene title — runs a per-scene fade cycle. */}
        {!isTransitioning && scene.title && (
          <div
            key={`title-${scene.id}`}
            className="ff-title-cycle"
            style={{
              position: "absolute",
              bottom: 28,
              left: "50%",
              transform: "translate(-50%, 0)",
              padding: "5px 12px",
              fontSize: 10,
              letterSpacing: "0.18em",
              textTransform: "uppercase",
              color: "rgba(255,255,255,0.7)",
              background: "rgba(0,0,0,0.42)",
              border: "1px solid rgba(255,255,255,0.06)",
              borderRadius: 2,
              backdropFilter: "blur(6px)",
              WebkitBackdropFilter: "blur(6px)",
              pointerEvents: "none",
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

function WarmupScreen({ loaded, total, onSkip }: { loaded: number; total: number; onSkip: () => void }) {
  const pct = total === 0 ? 100 : Math.round((loaded / total) * 100)
  const [skipVisible, setSkipVisible] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setSkipVisible(true), 4000)
    return () => clearTimeout(t)
  }, [])
  return (
    <div style={{
      position: "fixed",
      inset: 0,
      background: "#000",
      zIndex: 1000,
      display: "grid",
      placeItems: "center",
      fontFamily: "'Commit Mono', ui-monospace, monospace",
      color: "rgba(255,255,255,0.7)",
    }}>
      <div style={{ display: "grid", gap: 14, placeItems: "center", minWidth: 280 }}>
        <div style={{
          fontSize: 10,
          letterSpacing: "0.24em",
          textTransform: "uppercase",
          color: "rgba(255,255,255,0.45)",
        }}>
          preparing experience
        </div>
        <div style={{
          width: 260,
          height: 2,
          background: "rgba(255,255,255,0.08)",
          borderRadius: 1,
          overflow: "hidden",
        }}>
          <div style={{
            width: `${pct}%`,
            height: "100%",
            background: "var(--cine-red)",
            transition: "width 200ms ease",
          }} />
        </div>
        <div style={{ fontSize: 10, color: "rgba(255,255,255,0.4)" }}>
          {loaded} / {total} {total === 1 ? "asset" : "assets"}
        </div>
        <button
          onClick={onSkip}
          style={{
            marginTop: 12,
            padding: "6px 14px",
            fontSize: 10,
            letterSpacing: "0.16em",
            textTransform: "uppercase",
            background: "transparent",
            color: "rgba(255,255,255,0.55)",
            border: "1px solid rgba(255,255,255,0.18)",
            borderRadius: 4,
            cursor: "pointer",
            fontFamily: "inherit",
            opacity: skipVisible ? 1 : 0,
            transition: "opacity 400ms ease",
            pointerEvents: skipVisible ? "auto" : "none",
          }}
        >
          ▶ begin
        </button>
      </div>
    </div>
  )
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
