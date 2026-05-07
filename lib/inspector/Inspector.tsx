"use client"
import { useEffect, useRef, useState } from "react"
import type { Scene } from "@/lib/domain/types"

export function Inspector({
  scene,
  resolveAsset,
  onChange,
  onGenerate,
  onAnimate,
  onLanguageEdit,
  onMaskEdit,
  onSetStart,
  onDelete,
  onImportUpload,
  onImportFromMoodboard,
  busy,
  availableRefs,
  availableScenes,
}: {
  scene: Scene
  resolveAsset: (path: string) => string
  onChange: (next: Scene) => void
  onGenerate: (promptOverride?: string) => void
  onAnimate: () => void
  onLanguageEdit: (instruction: string) => void
  onMaskEdit: () => void
  onSetStart: () => void
  onDelete: () => void
  onImportUpload: (file: File) => void
  onImportFromMoodboard: (imageId: string) => void
  busy: boolean
  availableRefs: { id: string; path: string }[]
  availableScenes: { id: string; title: string; stillPath: string | null }[]
}) {
  // Local buffers so typing doesn't trigger blueprint writes (and re-renders)
  // on every keystroke. Persist on blur or Cmd/Ctrl+Enter.
  const [title, setTitle] = useState(scene.title)
  const [prompt, setPrompt] = useState(scene.prompt)
  useEffect(() => { setTitle(scene.title) }, [scene.id, scene.title])
  useEffect(() => { setPrompt(scene.prompt) }, [scene.id, scene.prompt])

  const commitTitle = () => { if (title !== scene.title) onChange({ ...scene, title }) }
  const commitPrompt = () => { if (prompt !== scene.prompt) onChange({ ...scene, prompt }) }
  const fileInputRef = useRef<HTMLInputElement>(null)

  return (
    <aside style={{
      width: 340,
      flexShrink: 0,
      padding: 16,
      borderLeft: "1px solid var(--line)",
      overflowY: "auto",
      overflowX: "hidden",
      background: "var(--surface-1)",
    }}>
      <Section label="scene">
        <input
          className="ff-input"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onBlur={commitTitle}
          onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur() }}
          style={{ width: "100%", fontWeight: 700 }}
        />
        <textarea
          className="ff-textarea"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          onBlur={commitPrompt}
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === "Enter") (e.target as HTMLTextAreaElement).blur()
          }}
          rows={5}
          style={{ width: "100%", marginTop: 8, resize: "vertical" }}
          placeholder="Scene prompt"
        />
      </Section>

      <Section label="model">
        <select
          className="ff-select"
          value={scene.modelChoice}
          onChange={(e) => onChange({ ...scene, modelChoice: e.target.value as Scene["modelChoice"] })}
          style={{ width: "100%" }}
        >
          <option value="flux-2-pro-edit">flux 2 pro edit · strongest refs</option>
          <option value="nano-banana">nano-banana · refs</option>
          <option value="gpt-image-2">gpt-image-2 · no refs</option>
          <option value="flux-pro">flux-pro · no refs</option>
          <option value="flux-ultra">flux-ultra · no refs</option>
        </select>
        {(scene.refIds.length > 0 || scene.sceneRefIds.length > 0) &&
          scene.modelChoice !== "nano-banana" &&
          scene.modelChoice !== "flux-2-pro-edit" && (
          <Notice tone="warn">
            <span style={{ flex: 1 }}>{scene.modelChoice} ignores reference images.</span>
            <button
              className="ff-button"
              onClick={() => onChange({ ...scene, modelChoice: "flux-2-pro-edit" })}
              style={{ padding: "2px 8px", fontSize: 11 }}
            >
              switch
            </button>
          </Notice>
        )}
        {scene.modelChoice === "flux-2-pro-edit" && scene.refIds.length === 0 && scene.sceneRefIds.length === 0 && (
          <Notice tone="danger">flux-2-pro-edit requires at least one reference. Attach a ref or pick another model.</Notice>
        )}
      </Section>

      <Section label="moodboard refs">
        <RefChips
          scene={scene}
          resolveAsset={resolveAsset}
          refImages={availableRefs}
          onToggle={(refId) =>
            onChange({
              ...scene,
              refIds: scene.refIds.includes(refId)
                ? scene.refIds.filter((r) => r !== refId)
                : [...scene.refIds, refId],
            })
          }
        />
      </Section>

      <Section label="scene refs">
        <SceneChips
          scene={scene}
          resolveAsset={resolveAsset}
          scenes={availableScenes}
          onToggle={(sceneId) =>
            onChange({
              ...scene,
              sceneRefIds: scene.sceneRefIds.includes(sceneId)
                ? scene.sceneRefIds.filter((s) => s !== sceneId)
                : [...scene.sceneRefIds, sceneId],
            })
          }
        />
      </Section>

      <div style={{ display: "flex", gap: 6, marginTop: 16 }}>
        <button
          className="ff-button ff-button-primary"
          onClick={() => { commitTitle(); commitPrompt(); onGenerate(prompt) }}
          disabled={busy}
          style={{ flex: 1 }}
        >
          {busy ? "…" : "generate"}
        </button>
        <button className="ff-button" onClick={onSetStart} style={{ flex: 1 }}>set start</button>
      </div>

      <Section label="use existing image">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          style={{ display: "none" }}
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) onImportUpload(f)
            e.currentTarget.value = ""
          }}
        />
        <button
          className="ff-button"
          onClick={() => fileInputRef.current?.click()}
          disabled={busy}
          style={{ width: "100%" }}
        >
          upload from disk…
        </button>
        {availableRefs.length > 0 ? (
          <div style={{ marginTop: 8 }}>
            <div className="ff-faded" style={{ fontSize: 11, marginBottom: 4 }}>or pick from moodboard</div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
              {availableRefs.map((r) => (
                <button
                  key={r.id}
                  onClick={() => onImportFromMoodboard(r.id)}
                  disabled={busy}
                  title="use as scene still"
                  style={{
                    padding: 0,
                    background: "transparent",
                    border: "1px solid var(--line)",
                    borderRadius: 2,
                    cursor: busy ? "not-allowed" : "pointer",
                    opacity: busy ? 0.5 : 1,
                  }}
                  onMouseEnter={(e) => { if (!busy) e.currentTarget.style.borderColor = "var(--text-muted)" }}
                  onMouseLeave={(e) => { e.currentTarget.style.borderColor = "var(--line)" }}
                >
                  <img
                    src={resolveAsset(r.path)}
                    alt=""
                    style={{ width: 48, height: 48, objectFit: "cover", display: "block" }}
                  />
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="ff-faded" style={{ fontSize: 11, marginTop: 6 }}>no moodboard images yet</div>
        )}
      </Section>

      <hr className="ff-divider" />

      <Section label="edit">
        <LanguageEditBox onSubmit={onLanguageEdit} disabled={!scene.stillPath || busy} />
        <button
          className="ff-button"
          onClick={onMaskEdit}
          disabled={!scene.stillPath || busy}
          style={{ width: "100%", marginTop: 6 }}
        >
          mask edit…
        </button>
      </Section>

      <Section label="loop">
        <select
          className="ff-select"
          value={scene.loopModel}
          onChange={(e) => onChange({ ...scene, loopModel: e.target.value as Scene["loopModel"] })}
          style={{ width: "100%" }}
          title="Video model for loop animation"
        >
          <option value="pixverse-4.5">pixverse 4.5</option>
          <option value="kling-1.6-pro">kling 1.6 pro</option>
          <option value="seedance-pro">seedance pro</option>
          <option value="vidu-q1">vidu q1</option>
        </select>
        <LoopPromptBox
          value={scene.loopPrompt}
          onCommit={(next) => onChange({ ...scene, loopPrompt: next })}
        />
        <button
          className="ff-button"
          onClick={onAnimate}
          disabled={!scene.stillPath || busy}
          style={{ width: "100%", marginTop: 6 }}
        >
          animate (loop)
        </button>
      </Section>

      <hr className="ff-divider" />

      <details>
        <summary style={{ cursor: "pointer", color: "var(--text-muted)", fontSize: 11, letterSpacing: "0.06em", textTransform: "uppercase" }}>
          history ({scene.history.length})
        </summary>
        <ul style={{ listStyle: "none", padding: 0, margin: "8px 0", display: "grid", gap: 6 }}>
          {scene.history.map((rev) => (
            <li key={rev.id} style={{ display: "flex", gap: 8, alignItems: "center", minWidth: 0 }}>
              <img
                src={resolveAsset(rev.resultPath)}
                alt=""
                style={{ width: 48, height: 28, objectFit: "cover", border: "1px solid var(--line)", borderRadius: 2, flexShrink: 0 }}
              />
              <div style={{ fontSize: 11, flex: 1, minWidth: 0 }}>
                <div className="ff-muted">{rev.kind}</div>
                <div
                  className="ff-faded"
                  title={rev.prompt}
                  style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}
                >
                  {rev.prompt}
                </div>
              </div>
              <button
                className="ff-button"
                onClick={() => onChange({ ...scene, stillPath: rev.resultPath })}
                style={{ padding: "2px 8px", fontSize: 11, flexShrink: 0 }}
              >
                use
              </button>
            </li>
          ))}
        </ul>
      </details>

      <hr className="ff-divider" />

      <button className="ff-button ff-button-danger" onClick={onDelete} style={{ width: "100%" }}>
        delete scene
      </button>
    </aside>
  )
}

function Section({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{ marginTop: 14 }}>
      <div style={{
        fontSize: 10,
        letterSpacing: "0.08em",
        textTransform: "uppercase",
        color: "var(--text-faded)",
        marginBottom: 6,
      }}>
        {label}
      </div>
      {children}
    </div>
  )
}

function Notice({ tone, children }: { tone: "warn" | "danger"; children: React.ReactNode }) {
  const bg = tone === "warn" ? "var(--warn-bg)" : "var(--danger-bg)"
  const fg = tone === "warn" ? "var(--warn)" : "var(--danger)"
  return (
    <div style={{
      marginTop: 6,
      padding: 8,
      background: bg,
      border: `1px solid ${fg}`,
      borderRadius: 4,
      fontSize: 11,
      color: fg,
      display: "flex",
      gap: 6,
      alignItems: "center",
    }}>
      {children}
    </div>
  )
}

function RefChips({ scene, refImages, resolveAsset, onToggle }: {
  scene: Scene
  refImages: { id: string; path: string }[]
  resolveAsset: (p: string) => string
  onToggle: (refId: string) => void
}) {
  if (refImages.length === 0) return <div className="ff-faded" style={{ fontSize: 11 }}>no moodboard refs yet</div>
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
      {refImages.map((r) => {
        const on = scene.refIds.includes(r.id)
        return (
          <button
            key={r.id}
            onClick={() => onToggle(r.id)}
            style={{ padding: 0, background: "transparent", border: on ? "2px solid var(--accent-blue)" : "1px solid var(--line)", cursor: "pointer", borderRadius: 2 }}
          >
            <img src={resolveAsset(r.path)} alt="" style={{ width: 48, height: 48, objectFit: "cover", display: "block" }} />
          </button>
        )
      })}
    </div>
  )
}

function SceneChips({ scene, scenes, resolveAsset, onToggle }: {
  scene: Scene
  scenes: { id: string; title: string; stillPath: string | null }[]
  resolveAsset: (p: string) => string
  onToggle: (sceneId: string) => void
}) {
  if (scenes.length === 0) return <div className="ff-faded" style={{ fontSize: 11 }}>no other scenes yet</div>
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
      {scenes.map((s) => {
        const on = scene.sceneRefIds.includes(s.id)
        return (
          <button
            key={s.id}
            onClick={() => onToggle(s.id)}
            title={s.title}
            style={{ padding: 0, background: "transparent", border: on ? "2px solid var(--accent-blue)" : "1px solid var(--line)", cursor: "pointer", borderRadius: 2 }}
          >
            {s.stillPath
              ? <img src={resolveAsset(s.stillPath)} alt="" style={{ width: 48, height: 48, objectFit: "cover", display: "block" }} />
              : <div style={{ width: 48, height: 48, display: "grid", placeItems: "center", fontSize: 9, color: "var(--text-faded)", background: "var(--surface-2)" }}>{s.title.slice(0, 3) || "—"}</div>}
          </button>
        )
      })}
    </div>
  )
}

function LoopPromptBox({ value, onCommit }: { value: string; onCommit: (s: string) => void }) {
  const [v, setV] = useState(value)
  useEffect(() => { setV(value) }, [value])
  return (
    <textarea
      className="ff-textarea"
      value={v}
      onChange={(e) => setV(e.target.value)}
      onBlur={() => { if (v !== value) onCommit(v) }}
      onKeyDown={(e) => {
        if ((e.metaKey || e.ctrlKey) && e.key === "Enter") (e.target as HTMLTextAreaElement).blur()
      }}
      rows={2}
      placeholder="motion: how this scene should loop (optional)"
      style={{ width: "100%", marginTop: 6, resize: "vertical" }}
    />
  )
}

function LanguageEditBox({ onSubmit, disabled }: { onSubmit: (s: string) => void; disabled: boolean }) {
  return (
    <form onSubmit={(e) => {
      e.preventDefault()
      const v = (e.currentTarget.elements.namedItem("inst") as HTMLInputElement).value
      if (v.trim()) onSubmit(v)
    }}>
      <input
        className="ff-input"
        name="inst"
        placeholder="edit (e.g., remove the bird)"
        disabled={disabled}
        style={{ width: "100%" }}
      />
      <button className="ff-button" type="submit" disabled={disabled} style={{ width: "100%", marginTop: 6 }}>edit</button>
    </form>
  )
}
