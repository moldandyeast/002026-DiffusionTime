"use client"
import { useEffect, useState } from "react"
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

  const commitTitle = () => {
    if (title !== scene.title) onChange({ ...scene, title })
  }
  const commitPrompt = () => {
    if (prompt !== scene.prompt) onChange({ ...scene, prompt })
  }

  return (
    <aside style={{ width: 320, padding: 12, borderLeft: "1px solid #ddd", overflow: "auto", fontFamily: "Commit Mono, monospace", fontSize: 13 }}>
      <input
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        onBlur={commitTitle}
        onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur() }}
        style={{ width: "100%", padding: 6, fontWeight: 600 }}
      />
      <textarea
        value={prompt}
        onChange={(e) => setPrompt(e.target.value)}
        onBlur={commitPrompt}
        onKeyDown={(e) => {
          if ((e.metaKey || e.ctrlKey) && e.key === "Enter") (e.target as HTMLTextAreaElement).blur()
        }}
        rows={5}
        style={{ width: "100%", padding: 6, marginTop: 8 }}
        placeholder="Scene prompt"
      />
      <select
        value={scene.modelChoice}
        onChange={(e) => onChange({ ...scene, modelChoice: e.target.value as Scene["modelChoice"] })}
        style={{ width: "100%", padding: 6, marginTop: 8 }}
      >
        <option value="flux-2-pro-edit">flux 2 pro edit (strongest refs)</option>
        <option value="nano-banana">nano-banana (refs)</option>
        <option value="gpt-image-2">gpt-image-2 (no refs)</option>
        <option value="flux-pro">flux-pro (no refs)</option>
        <option value="flux-ultra">flux-ultra (no refs)</option>
      </select>
      {(scene.refIds.length > 0 || scene.sceneRefIds.length > 0) &&
        scene.modelChoice !== "nano-banana" &&
        scene.modelChoice !== "flux-2-pro-edit" && (
        <div style={{ marginTop: 6, padding: 6, background: "#fff3cd", border: "1px solid #ffeeba", borderRadius: 4, fontSize: 11, color: "#664d03", display: "flex", gap: 6, alignItems: "center" }}>
          <span style={{ flex: 1 }}>{scene.modelChoice} ignores reference images. Use flux-2-pro-edit (strongest) or nano-banana.</span>
          <button
            onClick={() => onChange({ ...scene, modelChoice: "flux-2-pro-edit" })}
            style={{ padding: "2px 8px", fontSize: 11 }}
          >
            switch
          </button>
        </div>
      )}
      {scene.modelChoice === "flux-2-pro-edit" && scene.refIds.length === 0 && scene.sceneRefIds.length === 0 && (
        <div style={{ marginTop: 6, padding: 6, background: "#f8d7da", border: "1px solid #f5c6cb", borderRadius: 4, fontSize: 11, color: "#842029" }}>
          flux-2-pro-edit requires at least one reference image. Attach a moodboard ref or scene ref, or pick a different model.
        </div>
      )}

      <div style={{ fontSize: 11, opacity: 0.7, marginTop: 10 }}>moodboard refs</div>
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

      <div style={{ fontSize: 11, opacity: 0.7, marginTop: 10 }}>scene refs</div>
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

      <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
        <button
          onClick={() => {
            commitTitle()
            commitPrompt()
            onGenerate(prompt)
          }}
          disabled={busy}
          style={{ flex: 1 }}
        >
          {busy ? "…" : "Generate"}
        </button>
        <button onClick={onSetStart} style={{ flex: 1 }}>Set start</button>
      </div>

      <hr style={{ margin: "12px 0" }} />

      <LanguageEditBox onSubmit={onLanguageEdit} disabled={!scene.stillPath || busy} />
      <button onClick={onMaskEdit} disabled={!scene.stillPath || busy} style={{ width: "100%", marginTop: 6 }}>Mask edit&hellip;</button>

      <div style={{ display: "flex", gap: 6, marginTop: 6 }}>
        <select
          value={scene.loopModel}
          onChange={(e) => onChange({ ...scene, loopModel: e.target.value as Scene["loopModel"] })}
          style={{ flex: 1, padding: 6, fontSize: 12 }}
          title="Video model for loop animation"
        >
          <option value="pixverse-4.5">pixverse 4.5</option>
          <option value="kling-1.6-pro">kling 1.6 pro</option>
          <option value="seedance-pro">seedance pro</option>
          <option value="vidu-q1">vidu q1</option>
        </select>
        <button onClick={onAnimate} disabled={!scene.stillPath || busy} style={{ flex: 1 }}>Animate (loop)</button>
      </div>

      <hr style={{ margin: "12px 0" }} />

      <details>
        <summary>History ({scene.history.length})</summary>
        <ul style={{ listStyle: "none", padding: 0, margin: "6px 0", display: "grid", gap: 6 }}>
          {scene.history.map((rev) => (
            <li key={rev.id} style={{ display: "flex", gap: 6, alignItems: "center" }}>
              <img src={resolveAsset(rev.resultPath)} alt="" style={{ width: 60, height: 34, objectFit: "cover", border: "1px solid #ddd" }} />
              <div style={{ fontSize: 11 }}>
                <div>{rev.kind}</div>
                <div style={{ opacity: 0.6 }}>{rev.prompt.slice(0, 40)}</div>
              </div>
              <button
                onClick={() => onChange({ ...scene, stillPath: rev.resultPath })}
                style={{ marginLeft: "auto" }}
              >
                use
              </button>
            </li>
          ))}
        </ul>
      </details>

      <hr style={{ margin: "12px 0" }} />

      <button onClick={onDelete} style={{ color: "#c00", width: "100%" }}>Delete scene</button>
    </aside>
  )
}

function RefChips({ scene, refImages, resolveAsset, onToggle }: {
  scene: Scene
  refImages: { id: string; path: string }[]
  resolveAsset: (p: string) => string
  onToggle: (refId: string) => void
}) {
  if (refImages.length === 0) return <div style={{ fontSize: 11, opacity: 0.5, marginTop: 8 }}>No moodboard refs yet</div>
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 4, marginTop: 8 }}>
      {refImages.map((r) => {
        const on = scene.refIds.includes(r.id)
        return (
          <button
            key={r.id}
            onClick={() => onToggle(r.id)}
            style={{ padding: 0, border: on ? "2px solid #0070f3" : "1px solid #ddd" }}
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
  if (scenes.length === 0) return <div style={{ fontSize: 11, opacity: 0.5, marginTop: 4 }}>No other scenes yet</div>
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 4, marginTop: 4 }}>
      {scenes.map((s) => {
        const on = scene.sceneRefIds.includes(s.id)
        return (
          <button
            key={s.id}
            onClick={() => onToggle(s.id)}
            title={s.title}
            style={{ padding: 0, border: on ? "2px solid #0070f3" : "1px solid #ddd", display: "block" }}
          >
            {s.stillPath
              ? <img src={resolveAsset(s.stillPath)} alt="" style={{ width: 48, height: 48, objectFit: "cover", display: "block" }} />
              : <div style={{ width: 48, height: 48, display: "grid", placeItems: "center", fontSize: 9, color: "#888", background: "#f7f7f7" }}>{s.title.slice(0, 3) || "—"}</div>}
          </button>
        )
      })}
    </div>
  )
}

function LanguageEditBox({ onSubmit, disabled }: { onSubmit: (s: string) => void; disabled: boolean }) {
  return (
    <form onSubmit={(e) => { e.preventDefault(); const v = (e.currentTarget.elements.namedItem("inst") as HTMLInputElement).value; if (v.trim()) onSubmit(v) }}>
      <input name="inst" placeholder="Edit (e.g., remove the bird)" disabled={disabled} style={{ width: "100%", padding: 6 }} />
      <button type="submit" disabled={disabled} style={{ width: "100%", marginTop: 6 }}>Edit</button>
    </form>
  )
}
