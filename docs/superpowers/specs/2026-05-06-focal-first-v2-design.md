# Focal-First v2 — Design

**Date:** 2026-05-06
**Status:** Brainstormed, awaiting plan
**Predecessor:** v1 retro at `~/Downloads/focal-first/docs/retros/2026-05-05-v1-retro.md`

## Refined thesis

v2 is **a novel story-game engine for authoring AI-generated point-and-click narrative experiences.** The author builds on a spatial canvas, anchored by a moodboard that defines the world's visual language. v2.0 is an authoring tool first; static export to "showcase" is a secondary surface; persistent player memory/state is data-model-accommodated but not built.

v1's "focal-first" composition doctrine — the multi-ratio cropping ellipse — is dropped. Narrative players pick one device and stay. The project keeps the name for continuity but the doctrine no longer drives architecture.

## Scope: v2.0 deliverable

- An authoring tool that lets one author build a story-driven point-and-click experience locally on their machine.
- One ~10-minute demo experience, built in v2.0, that ships with the repo as a portfolio piece and serves as the regression test.
- Static export so the demo can be hosted online for showcase.

**Approach (per "demo-driven, just-in-time engine"):** the demo's needs drive engine features. The engine grows because the story demands it, not because the spec said so. The demo is constrained to exercise breadth — linear path with at least one branch, both still and looped scenes, both natural-language and mask edits, at least one transition.

## Player & ratio

- **Player target:** desktop browser, single device per project.
- **Ratio:** chosen at project creation from `{1:1, 4:3, 16:9}`. Locked thereafter. Default 16:9.

## Stack & deployment

- **v2.0 stack:** Next.js (App Router) running locally on `localhost:3000`. No deployment.
- **Storage:** project folders on disk under `projects/`.
- **Future iteration:** Tauri v2 desktop app. Architecture preserves a clean `lib/storage/` seam so the future port replaces only the filesystem implementation.
- **Decision: Tauri over Electron** for the future desktop port — smaller binary, lower memory, Rust handles disk-heavy asset operations cleanly, and the author already ships Tauri apps (Saga).

## Project layout

```
focal-first-v2/
├── app/                      # Next.js (App Router)
│   ├── (editor)/
│   │   ├── page.tsx          # projects landing
│   │   └── p/[id]/
│   │       ├── story/        # story canvas
│   │       ├── moodboard/    # moodboard canvas
│   │       └── play/         # in-app preview player
│   ├── api/
│   │   ├── render/           # fal calls (gen, edit, loop, transition)
│   │   └── projects/         # filesystem ops (CRUD, list, asset I/O)
│   └── layout.tsx
├── lib/
│   ├── storage/              # storage abstraction (Tauri-portable seam)
│   │   ├── index.ts          # ProjectStorage interface
│   │   └── node-fs.ts        # current Node-fs implementation
│   ├── render/               # fal pipeline modules
│   │   ├── generate.ts
│   │   ├── edit.ts
│   │   ├── loop.ts
│   │   └── transition.ts
│   ├── domain/
│   │   ├── types.ts
│   │   └── schema.ts         # zod schemas
│   └── player/               # runtime engine (shared by /play AND export)
├── projects/                 # user projects (gitignored except _demo blueprint files)
│   └── <slug>/
│       ├── manifest.json
│       ├── blueprint.json
│       ├── moodboard.json
│       └── assets/
└── exports/                  # static-export output (gitignored)
```

### Architectural principles

1. **Storage abstraction** is the only Tauri-portable seam. All fs goes through `lib/storage/`.
2. **Render pipeline** is per-task modules. Models swap without touching UI.
3. **Player is shared** between `/play` and static export. No drift.
4. **Domain layer (zod)** validates blueprint/moodboard/manifest on every read and write.

## Data model

Three JSON files per project, each with a `version` field for future migrations.

### `blueprint.json` — the game

```ts
type Blueprint = {
  version: 1
  id: string                      // slug
  title: string
  ratio: "1:1" | "4:3" | "16:9"
  startSceneId: string

  scenes: Scene[]
  connections: Connection[]
}

type Scene = {
  id: string
  title: string
  position: { x: number, y: number }   // story-canvas position

  // Generation metadata
  prompt: string
  modelChoice: ModelChoice
  refIds: string[]                // moodboard image ids attached

  // Assets — all paths relative to project root.
  // stillPath always points at the current/latest still: it equals the
  // most recent SceneRevision.resultPath after any generate or edit.
  stillPath: string | null        // assets/scenes/<id>/still.png OR assets/scenes/<id>/rev/<rid>.png
  loopPath: string | null         // assets/scenes/<id>/loop.mp4 (optional)

  // Edit lineage — append-only. First entry is the original generation;
  // subsequent entries are language or mask edits in chronological order.
  history: SceneRevision[]
}

type SceneRevision = {
  id: string
  kind: "generate" | "edit-language" | "edit-mask"
  prompt: string
  maskPath?: string               // for mask edits
  resultPath: string              // assets/scenes/<sid>/rev/<rid>.png
  createdAt: string
}

type Connection = {
  id: string
  fromSceneId: string
  toSceneId: string
  hotspot: { x: number, y: number, w: number, h: number }  // 0..1 normalized rectangle
  label?: string
  transitionPath: string | null   // assets/transitions/<id>.mp4
  transitionModel?: TransitionModel
}

type ModelChoice = "nano-banana" | "gpt-image-2" | "flux-pro" | "flux-ultra"
type TransitionModel = "pixverse-4.5" | "kling-1.6-pro" | "seedance-pro" | "vidu-q1"
```

### `moodboard.json` — the world bible

```ts
type Moodboard = {
  version: 1
  worldBible: string              // free text, prepended to every scene prompt
  worldBiblePosition: { x: number, y: number }  // position of the singleton WorldBibleNode on the moodboard canvas
  images: MoodboardImage[]
}

type MoodboardImage = {
  id: string
  position: { x: number, y: number }
  source: "uploaded" | "generated"
  path: string                    // assets/moodboard/<id>.<ext>
  caption?: string
  prompt?: string                 // if generated
}
```

### `manifest.json` — project metadata

```ts
type Manifest = {
  version: 1
  id: string
  title: string
  ratio: Ratio
  createdAt: string
  updatedAt: string
  thumbnailPath?: string          // start scene's still
}
```

### Data-model rationale

- **Lineage in `Scene.history`** makes asset-orphan cleanup tractable: anything in `assets/scenes/<sid>/` not referenced by `stillPath` or `history` is collectible.
- **Connection-owned hotspots** (rather than scene-owned). For the v2.0 navigation-only model, a hotspot *is* a connection. Single-rectangle only.
- **No `Frame` god-object.** v1's `Frame` had ~12 fields with dead weight; v2.0 splits scene-state from connection-state cleanly.
- **All asset paths are relative.** Projects are portable: `cp -r projects/foo /elsewhere` works.
- **`startSceneId`** is explicit. Authors can rearrange without breaking.

### Deferred (architecturally accommodated, not built)

- `Scene.flagsRead`, `Scene.flagsWrite`, `Connection.condition` — added with a schema migration when memory/state lands. Zod's strict-on-load + version field makes that safe.

## Render pipeline

Four operations, each isolated in `lib/render/`. Each is one fal call wrapped with input validation, asset persistence, and lineage tracking.

### 1. Generate (text → still)

- **Inputs:** scene prompt + worldBible (prepended) + ref images (moodboard images attached as `refIds`) + project ratio + model choice.
- **Default model:** `nano-banana` (only model on fal with native multi-image refs).
- **Quality fallback:** `gpt-image-2` for hero scenes when refs aren't critical.
- **Alternates:** `flux-pro`, `flux-ultra` for compositional variety.
- **Output:** PNG to `assets/scenes/<sid>/still.png`. Appended to `Scene.history` as `kind: "generate"`.

### 2. Edit (still → still, post-generation refinement)

Two flavors, same module.

**a. Natural-language edit (primary surface).**
- **Model selection:** the implementation plan's first render-pipeline milestone verifies which natural-language image-edit model is on fal at build time. Preference order: (1) FLUX Kontext, (2) nano-banana edit, (3) gpt-image-1 edit-image. The chosen model is locked in `lib/render/edit.ts`. If none provide adequate quality, the natural-language edit feature is dropped from v2.0 and only mask-and-prompt edit ships.
- **Inputs:** current still + instruction ("remove the bird", "warmer lighting").
- **Output:** PNG appended to history as `kind: "edit-language"`. `Scene.stillPath` updated to the new revision's `resultPath`.

**b. Mask-and-prompt edit (precision tool).**
- **Model:** FLUX Pro Fill (only model on fal that does proper masked inpaint).
- **Mask convention (locked):** RGB, white = regen, black = preserve.
- **Inputs:** current still + mask + prompt for masked region.
- **Output:** PNG appended to history as `kind: "edit-mask"`. Mask saved alongside as `<rid>.mask.png` for reproducibility. `Scene.stillPath` updated to the new revision's `resultPath`.
- **UI:** brush in inline editor.

### 3. Loop (still → looped video, polish pass)

- **Trigger:** explicit author action, never automatic.
- **Default model:** Pixverse 4.5 with prompt suffix `"subtle continuous ambient motion, seamlessly loops"`.
- **Fallback model:** Kling 1.6 Pro if Pixverse loops poorly.
- **Output:** MP4 to `assets/scenes/<sid>/loop.mp4`. Sets `Scene.loopPath`.
- **Runtime fallback:** if `loopPath` null, player uses `stillPath`.

### 4. Transition (still + still → transition video, polish pass)

- **Trigger:** explicit author action on a connection, never automatic.
- **Default model:** Pixverse 4.5 transition (cheapest start+end-frame i2v at $0.15/5s).
- **Inputs:** from-scene still + to-scene still + optional motion prompt.
- **Output:** MP4 to `assets/transitions/<cid>.mp4`. Sets `Connection.transitionPath`.
- **Runtime fallback:** if `transitionPath` null, player does instant cut.

### Pipeline-wide rules

- **Per-scene render state, not global.** Each scene/connection owns its own `{ status, step, error }`. No `isRendering` global — code-review red flag if it appears.
- **No server-side queue in v2.0.** Client-orchestrated parallel renders are fine for single-user. API routes are stateless.
- **Asset cleanup:**
  - Scene delete → delete `assets/scenes/<sid>/`.
  - Revision overwrite → keep history files (lineage is record).
  - Compact-project command (manual) prunes orphan revs.
  - Project delete → delete whole folder.
- **Demo-driven tests:** the demo project IS the regression test. Re-render its hero scenes after any prompt or model change. Visual eye-check.

### Explicitly NOT building

- v1's atmosphere step (circular alpha-mask periphery cleanup).
- Multiple ratios per scene.
- Style frames as separate concept (moodboard images are sole ref source).
- Multi-step planned pipelines.

## Canvas (story + moodboard)

Both canvases use react-flow. Same library, different node types. Routes: `/p/[id]/story`, `/p/[id]/moodboard`. Top-bar tabs switch between them.

### Story canvas

- **Node type:** `SceneNode` only. Renders thumbnail (loop video if present, else still, else placeholder), title strip, status indicator, hotspot rectangles overlaid, hover action buttons (edit, regenerate, animate, delete).
- **Edge type:** `ConnectionEdge`. Arrow from source to target. Inline transition video preview if `transitionPath` exists.
- **Authoring a connection:** click-drag from a scene → "place hotspot" mode opens with the source scene's image full-size → draw a rectangle → confirm.
- **Interactions:** pan, zoom, drag-node — all react-flow built-in. No hand-rolled threshold math.
- **Click empty area** = deselect. **Click scene** = select + open right-side inspector. **Right-click** = context menu. **Double-click** = focused scene editor modal (full-size still, inspector, history scrubber, language-edit input, mask brush).
- **Start scene:** marked explicitly, visually distinguished.
- **Inspector panel (right side):** title, prompt, model, ref chips (click to attach/detach moodboard images), revision history (click to revert).

### Moodboard canvas

- **Node types:** `ImageNode` (uploaded or generated reference image) + `WorldBibleNode` (singleton, editable text area).
- **Add image (uploaded):** drag-and-drop or "Add image" button. File copied into `assets/moodboard/`.
- **Add image (generated):** "Generate ref" button → modal → prompt → result becomes `ImageNode` on canvas. Single-pass, no refs (this IS refs).

### Persistence

- Viewport state per-canvas → `manifest.json`.
- Node positions → `blueprint.json` (story) and `moodboard.json` (moodboard).
- Saves debounced ~300ms after last change. All writes through `lib/storage/`.

### Workspace shell

```
┌────────────────────────────────────────────────────────────┐
│ ← Projects │ <Project Title> │ Story · Moodboard · Play  │
├──────────────────────────────────────────┬─────────────────┤
│  Active canvas                           │   Inspector     │
│                                          │   (selected)    │
└──────────────────────────────────────────┴─────────────────┘
```

### Not in v2.0

- Sketching/drawing on canvas (deferred — react-flow chosen specifically over tldraw).
- Layered moodboard sections (characters/locations/props/palette). Flat for v2.0.
- Polygon hotspots, multi-region hotspots, z-order.
- Per-scene ratio override.
- Minimap, search, "go to start scene".

## Player runtime

Shared module: `lib/player/`. Same React tree renders `/play` (preview) and the static export bundle.

```ts
type PlayerProps = {
  blueprint: Blueprint
  resolveAsset: (relativePath: string) => string  // injection point
}
```

- `/play`: `resolveAsset` returns dev-server URLs (`/api/projects/<id>/asset?path=...`).
- Export: `resolveAsset` returns relative paths into the export bundle.

This is the only difference between preview and export. No second implementation.

### UX

- Single-scene-at-a-time, full-bleed within the project's locked ratio (letterboxed if needed).
- If `loopPath` exists → `<video autoplay loop muted playsinline preload="auto">`. Else → `<img>`.
- Hotspots invisible by default; hover reveals soft outline; click triggers connection.
- Optional "explore" hint pulses briefly on entering a scene with un-discovered hotspots (toggleable).

### Navigation state machine

```
[scene shown] → click hotspot → [transition playing OR instant] → [next scene shown]
```

- If connection has `transitionPath`: play MP4 full-bleed; on `ended` swap to next scene.
- Else: instant cut. (Crossfade deferred — looks worse than a hard cut on un-tuned content.)
- During transition: hotspots disabled, clicks ignored.

### Preloading

- On scene mount, preload outgoing connection target stills + transitions (`<link rel="preload">` + `<video preload="auto">`).
- Player feels instant within ~1 hop.

### Shell

- Minimal. No device chrome (notches, traffic lights — that was v1's multi-ratio thesis demo).
- Restart button (top-left, fades on idle). Optional fullscreen toggle. Nothing else.

### Edge cases

- **Scene not yet rendered:** in `/play`, placeholder showing the scene's prompt. In export, build verifies reachability and warns about un-rendered scenes.
- **Loop video fails to load:** fall back to still silently.
- **Transition fails to load:** fall back to instant cut silently.
- **Dead-end scene (no outgoing hotspots):** valid — that's an ending. Player shows "fin" + restart.

### Not in v2.0

- Audio (music, ambient, SFX) — deferred to v2.1.
- Save/resume, choice history, achievements — needs state.
- Multiple-endings UI ("seen 2 of 4") — needs state.
- Mobile-specific gestures, swipe nav.
- Subtitles/captions.

## Project storage

### On disk

```
projects/<slug>/
├── manifest.json
├── blueprint.json
├── moodboard.json
└── assets/
    ├── moodboard/
    ├── scenes/<sid>/
    │   ├── still.png
    │   ├── loop.mp4
    │   └── rev/
    │       ├── <rid>.png
    │       └── <rid>.mask.png
    └── transitions/<cid>.mp4
```

### Storage abstraction (`lib/storage/`)

```ts
interface ProjectStorage {
  list(): Promise<Manifest[]>
  create(input: { title: string; ratio: Ratio }): Promise<Manifest>
  delete(id: string): Promise<void>

  readBlueprint(id: string): Promise<Blueprint>
  writeBlueprint(id: string, b: Blueprint): Promise<void>
  readMoodboard(id: string): Promise<Moodboard>
  writeMoodboard(id: string, m: Moodboard): Promise<void>
  readManifest(id: string): Promise<Manifest>
  writeManifest(id: string, m: Manifest): Promise<void>

  writeAsset(id: string, relativePath: string, data: Buffer): Promise<void>
  readAsset(id: string, relativePath: string): Promise<Buffer>
  deleteAsset(id: string, relativePath: string): Promise<void>
  resolveAssetUrl(id: string, relativePath: string): string
}
```

- Today: `node-fs.ts`, called from API routes.
- Future Tauri port: `tauri-invoke.ts` calling Rust commands. Nothing else changes.
- **Atomic writes:** temp file + rename for blueprint/moodboard/manifest.
- **Validation on every read:** zod parse on load. Corrupt files surface loudly — no silent defaults.

## Static export

- **Trigger:** "Export" action in workspace.
- **Output:** `exports/<slug>-<timestamp>/`, self-contained, hostable on any static site.

```
exports/<slug>-<timestamp>/
├── index.html             # player shell
├── _next/                 # static bundle (player only)
├── blueprint.json
└── assets/
    ├── scenes/...
    └── transitions/...
```

### Build steps

1. Compute reachability from `startSceneId`. Warn for unreachable scenes (omitted from export).
2. Verify every reachable scene has at least a `stillPath`. Fail otherwise (author chooses to fix or accept).
3. Bundle `lib/player/` via Next.js static export (`output: 'export'`).
4. Copy reachable assets into bundle; rewrite `blueprint.json` paths to relative.
5. `index.html` boots the player with embedded blueprint + asset paths resolving relative.

### Hosting

Folder drops onto Vercel, Netlify, S3+CloudFront, GitHub Pages. v2.0 does not auto-deploy.

### Stretch

`dev:serve-export` script: `npx serve exports/<slug>` for local verification.

### Not in v2.0 export

- Auto-deploy.
- Versioned exports (replacing). Each export is fresh-timestamped.
- Single-file ZIP. Folder only.
- Asset compression / WebP / video transcoding.
- Source-map / debug bundles.
- Embed-as-iframe wrapper.

## Project lifecycle commands

- **Create:** writes `manifest.json` + empty `blueprint.json` + `moodboard.json` + empty `assets/`.
- **Delete:** confirms, removes whole folder. Irreversible.
- **Compact:** scans `assets/scenes/<sid>/rev/` for files not referenced in `Scene.history`, deletes. Manual command, never automatic.
- **Duplicate:** copies project folder + new slug. Useful for forking a story.

## Error handling

### fal API errors

- Per-scene error state: `{ status: "error", message, model, step }`. UI surfaces inline.
- Retry button re-runs same call. No automatic retries (cost concern).
- All fal call sites log full request + response on error.
- API route wraps fal calls in try/catch; returns 502 + `{ error, modelEcho }`.

### Filesystem errors

- Storage abstraction throws typed errors (`ProjectNotFound`, `BlueprintCorrupt`, `AssetWriteFailed`).
- `/p/[id]` error boundary catches and surfaces recovery options. No silent defaults.

### Schema migration

- All blueprint/moodboard/manifest files have `version: 1`.
- Reader refuses higher-than-supported versions. Runs known migrations forward for lower.
- v2.0 ships no migrations — establishes the discipline.

### Player runtime

- Asset 404 → fall back per rules (loop→still, transition→cut). Logged, no crash.
- Unknown `startSceneId` → fail loudly in `/play`, fail export build.
- Dead-end with no outgoing connections → valid (ending).

### Author foot-guns

- Deleting a scene that's a connection target → confirms, removes connection too.
- Deleting the start scene → blocked; reassign first.
- Renaming/moving project folder externally → blueprint validates fine (relative paths); landing rescans on focus.

## Testing

### Demo as regression test

`projects/_demo/` ships with the repo (assets gitignored, blueprint + moodboard + world bible committed). Small, exercises every v2.0 surface.

### Manual smoke checklist

After any meaningful change:

1. Landing → demo project visible.
2. Story canvas → all scenes thumb, all connections arrow.
3. Moodboard → world bible + refs visible.
4. Generate a new scene → still appears <30s, lineage attached.
5. Natural-language edit → new revision appears.
6. Mask edit → new revision appears.
7. Generate loop on one scene → plays in story-canvas thumbnail.
8. Generate transition on one connection → plays inline on edge.
9. `/play` → walk demo end-to-end.
10. Export → folder produced. Open `index.html` via `npx serve` → demo plays identically.

### Automated (light)

- Zod schema round-trip tests for blueprint / moodboard / manifest.
- Storage abstraction unit tests against temp directory: atomic write, validation on read, delete, list.
- Player state-machine tests (no React render): from a blueprint fixture, simulate clicks → verify transitions, terminal state, reset.
- **No fal mocks for unit tests.** Eye-check via smoke.

### CI

None for v2.0. Single-user local tool. Run `npm run typecheck` + `npm run test` before pushing. Add CI when worthwhile.

## Dev workflow

```
npm run dev            # Next.js on localhost:3000
npm run typecheck
npm run test
npm run seed:demo      # populate projects/_demo
```

`.env.local`:

```
FAL_KEY=...
```

Single-vendor pipeline.

## Deliberately avoided in v2.0

- Telemetry/analytics.
- Auth/accounts.
- Background workers/job queues.
- Collaborative editing.
- Plugin system.
- i18n.
- Server-side queue.
- Audio.
- Player save/resume.
- Multi-ratio per project.
- Mobile-first player.

## Open questions for v2.1+

These were raised during brainstorming and are deliberately left for future work:

1. Should the moodboard layer into structured sections (characters / locations / props / palette) once we see how authors use it?
2. Audio pipeline shape — soundscape generation, music, SFX hooks per scene/transition.
3. State/memory engine — flag schema, conditional hotspots/connections, save/resume.
4. Verb model (look/use/take/talk) when a story actually wants it.
5. Multi-author / collaborative authoring.
6. Auto-deploy from export.
7. Tauri port — when v2.0 stabilizes and the seam is proven.
