# focal-first

A canvas-first authoring tool for **AI-generated, story-driven, point-and-click narrative experiences**. You sketch the story spatially, anchor a visual world via a moodboard, draw connections that become clickable hotspots, and the engine renders each scene through fal.ai. The result is a hostable, looping, click-to-walk experience.

> Made with [Claude](https://claude.ai/) by Ramon Marc.

---

## Table of contents

1. [What it is](#what-it-is)
2. [Quick start](#quick-start)
3. [Concepts](#concepts)
4. [Authoring workflow](#authoring-workflow)
5. [Models & rendering](#models--rendering)
6. [The player](#the-player)
7. [Static export](#static-export)
8. [Project layout on disk](#project-layout-on-disk)
9. [Architecture](#architecture)
10. [Tech stack](#tech-stack)
11. [Development](#development)
12. [Roadmap](#roadmap)
13. [Spec & plan](#spec--plan)

---

## What it is

focal-first is the second iteration of a thesis about AI-rendered interactive narratives. v1 (separately archived in `~/Downloads/focal-first/`) explored a "focal-first" UI doctrine — central focus, sacrificial corners, multi-ratio crops. v2 keeps the name and the spirit but **refocuses on a single concrete deliverable**: a tool for building short, beautiful, click-to-walk story experiences whose every frame is AI-generated and whose every transition is AI-rendered video.

The author works on a **spatial story canvas**: scenes are nodes, click-paths are edges, hotspots are rectangles drawn on each scene's still. A separate **moodboard canvas** holds the world's visual language — uploaded references, AI-generated style frames, and a free-form world-bible text. References (moodboard images and other scenes' stills) get attached automatically at generate time, anchoring continuity across the experience.

The end product is hostable on any static site host: a single folder with HTML, JS, and assets. Players walk the experience scene by scene, with optional looped video on each scene and optional generated transition videos between them.

## Quick start

Requires Node 18+ and a fal.ai API key.

```bash
git clone <this repo>           # or operate in place
cd focal-first-v2
npm install
echo "FAL_KEY=your_key_here" > .env.local
npm run dev
```

Open `http://localhost:3000`. Create a project, pick a ratio, and you're authoring.

Three example projects ship with the repo — *abstracto*, *clacknarök*, and *stardust* — to show the shape of a real authoring file. Their **story graphs and moodboard configs are committed** (the JSON), but their **rendered assets are not** (gitignored, since they're large and ephemeral). When you open an example project, scenes will show the "not generated yet" placeholder until you regenerate them with your own fal key.

If you ever see `Cannot find module './vendor-chunks/...'` or similar after a schema change, run:

```bash
npm run dev:clean
```

This nukes `.next/` and restarts. (Next.js's dev cache occasionally drifts out of sync with renamed/added zod fields — `dev:clean` is the universal fix.)

## Concepts

| Concept | What it is |
|---|---|
| **Project** | A self-contained folder under `projects/<slug>/`. Holds one experience: blueprint + moodboard + assets + manifest. |
| **Blueprint** | The story graph: scenes, connections, and the start scene. Validated by zod on every read/write. |
| **Scene** | A node in the story graph. Has a prompt, a chosen render model, optional reference images, a generated still, optionally a looped video, and a history of revisions. |
| **Connection** | A directed edge from one scene to another. Carries a hotspot rectangle (the click-target on the source still), an optional transition video, and an optional motion prompt. |
| **Hotspot** | A normalized rectangle (0–1 in both axes) on a scene's still. Clicking it in the player navigates along the connection. |
| **Moodboard** | A second canvas holding world-anchoring images (uploaded or generated) and a free-form *world bible* text. Both feed into every scene render. |
| **Ratio** | One of `16:9`, `4:3`, `1:1`. Chosen at project creation, locked. Drives generation aspect ratio and player letterbox. |
| **Reference (ref)** | An image attached to a scene that the renderer uses as visual anchor. Two kinds: **moodboard refs** (curated/generated world art) and **scene refs** (other scenes' stills, for character/location continuity). |

## Authoring workflow

The intended creative loop:

### 1. Set up the moodboard

Open the **Moodboard** tab. Drop in reference images (drag-and-drop or "+ upload"), generate concept art ("generate ref"), and write a *world bible* — a free-form description of the world's visual style, palette, recurring motifs. The world bible prepends every scene render. Every uploaded/generated moodboard image becomes selectable as a reference for any scene.

### 2. Build the story spatially

On the **Story** tab:

- Click **+ scene** to add a new scene.
- Drag from a scene's right handle to another scene's left handle. The hotspot editor appears over the source scene's still — drag to draw a click-target rectangle, drag inside to move it, drag corners to resize.
- Connecting `A → B` automatically attaches A as a *scene reference* on B. If A and B are visually consistent (same world), the renderer will pick up the continuity. Toggle off in the inspector if undesired.

### 2a. Organic mode

Drag from a scene's right handle and **release on empty canvas**. A small prompt appears: *"what happens next?"*. Type a sentence. The system creates a new scene at the drop point, connects from the source with a default centered hotspot, attaches the source as a scene-ref, and immediately kicks off generation. Story builds organically by describing each next beat.

### 3. Generate a scene's still

Select a scene. The inspector shows:

- **prompt** — what this scene depicts.
- **model** — see [Models & rendering](#models--rendering).
- **moodboard refs** — attach/detach moodboard images as visual anchors.
- **scene refs** — attach/detach other scenes' stills (for character/location consistency).
- **generate** — fires the render call.

Or use **upload from disk** / **pick from moodboard** to import an existing image as the scene's still without generating.

Renders run in the background; the scene node shows a spinner overlay and busy label. The top-right of the canvas shows total in-flight count.

### 4. Iterate

Once a scene has a still, you can:

- **Edit (natural language)** — "remove the bird", "warmer lighting" — runs an image-edit model.
- **Mask edit** — brush a region, prompt to fill it (FLUX Pro Fill).
- Pick any **history** revision and click "use" to revert.

### 5. Polish via motion

- **Animate (loop)**: turn a still into a seamless looped video. The scene's "loop prompt" describes what should move (e.g. *"lighthouse beam rotates, waves rise and fall"*); the system always enforces "returns to the starting frame" so the result loops cleanly.
- **Generate transition** (per connection): start-frame + end-frame interpolation between the two scenes' stills, with an optional motion prompt (*"camera pushes forward, soft fade"*).

### 6. Walk the experience

The **Play** tab opens the cinema-style player. Hit play, the engine preloads every reachable asset, then drops you into the first scene. Click hotspots to navigate. **R** restarts, **F** toggles fullscreen.

### 7. Ship it

Click **Export**. The system writes a self-contained folder under `exports/<slug>-<timestamp>/`:

```
exports/<slug>-<timestamp>/
├── index.html
├── player.js          # the React player, bundled standalone
├── blueprint.json     # the game data (reachability-trimmed)
└── assets/            # only the assets reachable from start
    ├── scenes/...
    └── transitions/...
```

Drop this folder onto Vercel, Netlify, S3, GitHub Pages, or any static host. No backend.

## Models & rendering

All generation routes through [fal.ai](https://fal.ai). One API key in `.env.local`:

```
FAL_KEY=...
```

### Image (still) models

| Model | Strengths | Refs? |
|---|---|---|
| `flux-2-pro-edit` | Strongest reference fidelity; supports up to 9 refs and `@imageN` syntax in prompts. | **yes — required** |
| `nano-banana` | Fast, cheap, native multi-image refs. Default for most scenes. | yes |
| `gpt-image-2` | High photographic quality. | no (text-to-image only on fal) |
| `flux-pro` / `flux-ultra` | Strong artistic styles. | no in v2.0 |

When references are attached, the renderer **auto-injects a continuation directive** ahead of your prompt:

> *"This image is a direct visual continuation of the attached reference image(s). Match exactly: lighting, time of day, color palette, photographic/artistic style, location aesthetic, atmospheric mood, and any recurring characters, props, vessels, or landmarks. Treat the references as the canonical look of this world."*

For `flux-2-pro-edit`, this also includes explicit `@image1, @image2, ...` references the model interprets natively.

The inspector warns if you have refs attached on a non-ref-supporting model and offers a one-click switch.

### Edit operations (image → image)

- **Natural-language edit** (`fal-ai/nano-banana/edit` by default; configurable via `LANGUAGE_EDIT_ENDPOINT` env var). Preserves character/composition while editing per a text instruction.
- **Mask + prompt edit** (`fal-ai/flux-pro/v1/fill`). Brush a region, give a prompt. RGB mask: white = regenerate, black = preserve.

### Video (loop / transition)

Both loops and transitions go through the *transition* family of endpoints (start-frame + end-frame interpolation). For loops, the same image is sent as both endpoints — guaranteeing a seamless loop.

| Model | Endpoint | Cost (5s) |
|---|---|---|
| `pixverse-4.5` | `fal-ai/pixverse/v4.5/transition` | ~$0.15 |
| `kling-1.6-pro` | `fal-ai/kling-video/v1.6/pro/image-to-video` (with `tail_image_url`) | ~$0.49 |
| `seedance-pro` | `fal-ai/bytedance/seedance/v1/pro/image-to-video` | varies |
| `vidu-q1` | `fal-ai/vidu/q1/start-end-to-video` | varies |

Pixverse 4.5 is the verified default. The others are wired with best-known canonical fal slugs; if a 502 surfaces, the JSON response includes `modelEcho` and `error` so the dispatcher can be tuned per the v1-retro principle: **trust fal's actual error response over AI-summarized docs**.

## The player

The player (`lib/player/Player.tsx`) is a single React component shared between `/play` (in-app preview) and the static export bundle. Same code, no drift.

Behavior:

- **Warmup phase**: on mount, every reachable still / loop / transition is fetched in parallel, body drained into the HTTP cache. A subtle progress bar shows under "preparing experience". A `▶ begin` button fades in after 4 s as an escape hatch.
- **Cinematic chrome**: each scene fades in over 700 ms with a tiny scale settle. Soft radial vignette and top/bottom gradient fades. Bottom-center scene title chip cycles per scene.
- **Auto-hiding controls**: top-right floating chrome (restart, fullscreen, back-to-story-in-dev) hides after 3.2 s of idle. Cursor hides with it.
- **Hotspots**: invisible by default; soft outline + faint fill on hover. `?debug=hotspots` query string makes them visibly red for authoring.
- **Transitions**: when navigating along a connection that has a transition video, it plays full-bleed before swapping to the next scene. No transition → instant cut.
- **Fin**: a scene with no outgoing connections is an ending. An italic `fin` overlay fades in with a restart button.
- **Keyboard**: `R` restarts, `F` toggles fullscreen.

The player is wrapped in an explicit JS-computed stage (viewport-derived width × height in pixels) — CSS-only aspect-ratio sizing collapses with absolutely-positioned children, so we measure once and recompute on resize / fullscreenchange.

## Static export

`POST /api/export/<projectId>` (or click **Export**) produces:

1. **Reachability validation**: BFS from `startSceneId`. Unreachable scenes are skipped. Reachable scenes without a `stillPath` cause the export to fail with a clear error.
2. **Asset copy**: only assets actually referenced by the reachability-trimmed blueprint are copied.
3. **Blueprint embedding**: a stripped blueprint (reachable-only) is inlined into `index.html` as `window.__BLUEPRINT__`. Asset paths rewritten to relative.
4. **Player bundle**: `lib/player/standalone.tsx` is bundled by esbuild into a single `player.js` (run `npm run build:player` once to produce `dist/player.js`; the export step copies it).
5. **Output**: a hostable `exports/<slug>-<timestamp>/` folder.

To preview an export:

```bash
npx serve exports/<slug>-<timestamp>
```

## Project layout on disk

```
projects/<slug>/
├── manifest.json          # lightweight: title, ratio, timestamps, thumbnail
├── blueprint.json         # the story graph (zod-validated)
├── moodboard.json         # world bible + image refs
└── assets/
    ├── moodboard/<id>.<ext>
    ├── scenes/<sceneId>/
    │   ├── still.png      # historical default; `stillPath` may point here or to a rev
    │   ├── loop.mp4       # if generated
    │   └── rev/
    │       ├── <revId>.png      # every generate / edit / import lands here
    │       └── <revId>.mask.png # for mask edits
    └── transitions/<connectionId>.mp4
```

All asset paths in JSON files are **relative** to the project root, so `cp -r projects/foo /elsewhere` works without breakage. JSON files have a `version: 1` field for future schema migrations.

## Architecture

### Module layout

```
app/
├── (editor)/
│   ├── page.tsx                       # projects landing
│   └── p/[id]/
│       ├── layout.tsx                 # workspace shell
│       ├── _workspace-nav.tsx         # top tab bar with active "play" tab
│       ├── story/page.tsx             # story canvas (react-flow)
│       ├── moodboard/page.tsx         # moodboard canvas
│       └── play/page.tsx              # cinema player
├── api/
│   ├── projects/                      # CRUD project files (manifest, blueprint, moodboard, assets)
│   ├── render/
│   │   ├── generate/                  # text → still
│   │   ├── edit/                      # natural-language + mask edit (still → still)
│   │   ├── loop/                      # still → looped video
│   │   ├── transition/                # still+still → transition video
│   │   ├── moodboard-image/           # generate a moodboard ref
│   │   └── import-still/              # upload from disk / copy from moodboard
│   └── export/[id]/                   # static-export bundler
├── globals.css                        # design tokens + animations
└── layout.tsx
lib/
├── domain/
│   ├── types.ts                       # Blueprint, Scene, Connection, etc.
│   └── schema.ts                      # zod schemas, version validators, defaults
├── storage/
│   ├── index.ts                       # ProjectStorage interface (the Tauri-portable seam)
│   ├── node-fs.ts                     # current Node fs implementation
│   ├── instance.ts                    # singleton getStorage()
│   └── errors.ts                      # ProjectNotFound, BlueprintCorrupt, etc.
├── render/
│   ├── fal-client.ts                  # configured fal.ai client
│   ├── generate.ts                    # text → still pipeline
│   ├── edit.ts                        # language + mask edit pipelines
│   ├── loop.ts                        # delegates to transition with same image both sides
│   └── transition.ts                  # start+end-frame i2v dispatch (4 models)
├── player/
│   ├── Player.tsx                     # shared player component (used by /play AND export)
│   ├── stateMachine.ts                # pure logic (TDD'd)
│   ├── preload.ts                     # warmup helpers
│   └── standalone.tsx                 # esbuild entry for the export bundle
├── canvas/
│   ├── SceneNode.tsx                  # custom react-flow scene node
│   ├── ConnectionEdge.tsx             # color-coded animated edge with draggable label
│   ├── ImageNode.tsx                  # moodboard image node
│   ├── WorldBibleNode.tsx             # moodboard's editable world-bible singleton
│   ├── HotspotEditor.tsx              # full-screen rectangle editor
│   ├── MaskBrush.tsx                  # full-screen mask paint editor
│   └── edge-color.ts                  # source-id → hue mapping
├── inspector/
│   └── Inspector.tsx                  # scene inspector (right side of /story)
└── export/
    ├── validate.ts                    # reachability + export validation (pure, TDD'd)
    └── bundle.ts                      # writes the exports/<slug>/ folder
projects/                              # user data (assets gitignored except _demo)
exports/                               # gitignored
public/fonts/                          # self-hosted Commit Mono
docs/                                  # spec, plan, retros, demo brief
scripts/build-player-bundle.ts         # esbuild standalone bundle
```

### Architectural principles

1. **Storage abstraction is the Tauri-portable seam.** Every fs touch goes through `lib/storage/`. The future Tauri v2 desktop port (decided over Electron) replaces only `node-fs.ts` with a Tauri-invoke implementation. Nothing else changes.
2. **Render pipeline is per-task modules.** Models swap without touching UI.
3. **Player is shared between dev and export.** Same React component renders `/play` and `index.html` in the static export. No drift, ever.
4. **Domain layer (zod) validates on every read and write.** Corrupt files surface loudly with typed errors (`BlueprintCorrupt`, `ProjectNotFound`, etc.).
5. **Per-scene/per-connection busy state, not global.** Multiple renders run in parallel; one slow asset never locks the UI.

## Tech stack

- **Next.js 14** (App Router) + **React 18** + **TypeScript**
- **@xyflow/react v12** — both story and moodboard canvases
- **zod** — schema validation, defaults, forward-compat
- **@fal-ai/client** — single-vendor render pipeline
- **vitest** + **happy-dom** + **@testing-library/react** — 23 unit tests
- **esbuild** — static-export player bundle
- **nanoid** — short ids
- **Commit Mono** — self-hosted (`public/fonts/`)

No CSS framework; the design system is plain CSS custom properties + a small set of utility classes (`.ff-input`, `.ff-button`, `.ff-button-primary`, `.ff-button-danger`, `.ff-divider`, `.ff-tag`, `.ff-muted`, `.ff-faded`).

## Development

### Scripts

```bash
npm run dev           # next dev on localhost:3000
npm run dev:clean     # nuke .next/ and restart (fixes stale-cache errors after schema changes)
npm run build         # production next build
npm run build:player  # esbuild the standalone player bundle to dist/player.js
npm run test          # vitest run
npm run test:watch    # vitest watch
npm run typecheck     # tsc --noEmit
npm run lint          # next lint
```

### Test surface

Unit tests live alongside the modules they cover:

- `lib/domain/schema.test.ts` — zod round-trip + rejection of malformed input.
- `lib/storage/node-fs.test.ts` — atomic writes, validation on read, path traversal rejection, asset round-trip, list assets.
- `lib/player/stateMachine.test.ts` — navigate / transition-end / restart, no-op on bad input.
- `lib/export/validate.test.ts` — reachability BFS, missing-still detection, missing-start-scene detection.

All side-effecting fal calls are *not* mocked. The demo project under `projects/_demo/` is the integration test: re-render hero scenes after any prompt or model change and visually verify.

### Coding conventions

- Inline styles for layout + tokens (`var(--surface-1)`, etc.); utility classes for chrome.
- File-per-concern; no god components. The story canvas page is large by necessity (lots of state and handlers); inspector and connection-inspector are extracted into the same file but as named function components.
- `"use client"` only where required (interactivity / hooks). Server components default.
- All asset paths in blueprints are project-relative.
- Schema fields are added with `.default(...)` on the zod side so forward-compat doesn't require migrations for additive changes.

### Visual design tokens

```
--bg            #0a0a0b   /* page */
--surface-1     #131316   /* panels, scene nodes */
--surface-2     #1a1a1d   /* inspector, modals */
--surface-3     #232327   /* hover */
--line          #26262a
--line-soft     #1c1c20
--text          #e9e9ea
--text-muted    #8a8a8f
--text-faded    #5a5a5e
--accent-blue   #6ea8ff
--cine-red      #e0413a   /* play button, progress bar */
--danger        #ff5d6c
--warn          #d6a93c
```

## Roadmap

Things the architecture accommodates but v2.0 doesn't ship:

- **Player memory / state**: `Scene.flagsRead`, `Scene.flagsWrite`, `Connection.condition` for conditional hotspots ("door is locked until you found the key"). Schema seam exists; engine deferred.
- **Audio**: ambient soundscape per scene, music, sfx hooks. Has its own asset pipeline so it's a meaningful add.
- **Tauri v2 desktop port**: replaces `lib/storage/node-fs.ts` with `tauri-invoke.ts`; everything else unchanged. Decided over Electron for binary size, memory, and Rust-side asset handling.
- **Auto-deploy from export**: one-click ship to Vercel / Netlify / S3.
- **Verb model**: classic point-and-click verb-coin (look / use / take / talk). v2.0 is navigation-only.
- **Layered moodboard sections**: characters / locations / props / palette. Currently flat.
- **Multi-author / collaborative editing**: single-author, single-machine for now.
- **Save / resume**: needs the memory engine first.

## Spec & plan

The design and implementation plan live in `docs/`:

- `docs/superpowers/specs/2026-05-06-focal-first-v2-design.md` — the brainstormed design doc.
- `docs/superpowers/plans/2026-05-06-focal-first-v2.md` — the original step-by-step implementation plan.
- `docs/demo-brief.md` — the authoring brief template.

The v1 retro that informed v2 lives outside this repo at `~/Downloads/focal-first/docs/retros/2026-05-05-v1-retro.md`.

---

Made with [Claude](https://claude.ai/) by Ramon Marc.
