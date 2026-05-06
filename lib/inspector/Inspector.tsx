"use client"
import type { Scene } from "@/lib/domain/types"

export function Inspector({
  scene,
  resolveAsset,
  onChange,
  onGenerate,
  onLanguageEdit,
  onMaskEdit,
  onSetStart,
  onDelete,
  busy,
}: {
  scene: Scene
  resolveAsset: (path: string) => string
  onChange: (next: Scene) => void
  onGenerate: () => void
  onLanguageEdit: (instruction: string) => void
  onMaskEdit: () => void
  onSetStart: () => void
  onDelete: () => void
  busy: boolean
}) {
  return (
    <aside style={{ width: 320, padding: 12, borderLeft: "1px solid #ddd", overflow: "auto", fontFamily: "Commit Mono, monospace", fontSize: 13 }}>
      <input
        value={scene.title}
        onChange={(e) => onChange({ ...scene, title: e.target.value })}
        style={{ width: "100%", padding: 6, fontWeight: 600 }}
      />
      <textarea
        value={scene.prompt}
        onChange={(e) => onChange({ ...scene, prompt: e.target.value })}
        rows={5}
        style={{ width: "100%", padding: 6, marginTop: 8 }}
        placeholder="Scene prompt"
      />
      <select
        value={scene.modelChoice}
        onChange={(e) => onChange({ ...scene, modelChoice: e.target.value as Scene["modelChoice"] })}
        style={{ width: "100%", padding: 6, marginTop: 8 }}
      >
        <option value="nano-banana">nano-banana</option>
        <option value="gpt-image-2">gpt-image-2</option>
        <option value="flux-pro">flux-pro</option>
        <option value="flux-ultra">flux-ultra</option>
      </select>

      <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
        <button onClick={onGenerate} disabled={busy} style={{ flex: 1 }}>{busy ? "…" : "Generate"}</button>
        <button onClick={onSetStart} style={{ flex: 1 }}>Set start</button>
      </div>

      <hr style={{ margin: "12px 0" }} />

      <LanguageEditBox onSubmit={onLanguageEdit} disabled={!scene.stillPath || busy} />
      <button onClick={onMaskEdit} disabled={!scene.stillPath || busy} style={{ width: "100%", marginTop: 6 }}>Mask edit&hellip;</button>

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

function LanguageEditBox({ onSubmit, disabled }: { onSubmit: (s: string) => void; disabled: boolean }) {
  return (
    <form onSubmit={(e) => { e.preventDefault(); const v = (e.currentTarget.elements.namedItem("inst") as HTMLInputElement).value; if (v.trim()) onSubmit(v) }}>
      <input name="inst" placeholder="Edit (e.g., remove the bird)" disabled={disabled} style={{ width: "100%", padding: 6 }} />
      <button type="submit" disabled={disabled} style={{ width: "100%", marginTop: 6 }}>Edit</button>
    </form>
  )
}
