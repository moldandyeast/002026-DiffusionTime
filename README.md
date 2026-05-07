# focal-first

> A spatial authoring tool for AI-generated, click-to-walk narrative experiences. Sketch the story like a graph, anchor a visual world in a moodboard, and the engine renders every frame and every transition. Export to a single static folder you can host anywhere.

Made with [Claude](https://claude.ai/) by Ramon Marc.

---

## What you'll make

You'll author point-and-click narratives where every scene is an AI-generated still (or seamless looped video), every connection is a clickable hotspot on that still, and every traversal can play a generated transition video between scenes. The result feels like a tiny film you can walk through — the kind of thing that lives between an interactive zine, a Twine game, and a short film.

You don't write code to use it. You drag scenes onto a canvas, type prompts, draw rectangles for clickable regions, and let fal.ai do the rendering. The tool runs locally, your project files live on your disk in a folder you can move and version, and you can publish the finished experience as a hostable static site.

---

## Try it in 5 minutes

### 1. Get a fal.ai API key

This is the only required account / service. fal.ai hosts every model the engine uses (image generation, image editing, image-to-video).

1. Go to **[fal.ai](https://fal.ai/)** and sign in.
2. Open **[fal.ai/dashboard/keys](https://fal.ai/dashboard/keys)** and create a key.
3. Add **a few dollars of credit** to your account — you'll need it. See [What it costs](#what-it-costs) below.

### 2. Clone and run

Requires Node 18+.

```bash
git clone https://github.com/moldandyeast/002026-DiffusionTime.git focal-first
cd focal-first
npm install
echo "FAL_KEY=paste-your-key-here" > .env.local
npm run dev
```

Open **http://localhost:3000**. You'll see a Projects landing page with three example projects pre-loaded.

### 3. Make your first scene

The fastest way to get a feel for the tool:

1. Click **create** on the landing page (16:9 ratio is a safe default).
2. On the empty story canvas, click **+ scene**. A blank scene node appears with the title "Untitled".
3. Click the new scene to select it. The right-side inspector opens.
4. Type a prompt — e.g. *"a sunset beach with a distant sailboat, palm trees, oil painting style"*.
5. Click **generate**. After ~20–30 s, the still appears in the scene node.

That's the core loop. From here you can:

- **Iterate**: edit the prompt and regenerate, or use the natural-language **edit** input ("warmer light", "remove the bird") to refine the existing still.
- **Tell a story**: click **+ scene** again, drag from the first scene's right handle to the second's left handle. A hotspot editor opens — draw a rectangle on the first scene to mark where the player clicks. Type the second scene's prompt and generate.
- **Or use organic mode**: drag from the first scene's right handle into empty canvas. A floating prompt appears: *"what happens next?"* — type the next scene's description, hit Enter, and the new scene is created, connected, and generated automatically. This is the fastest way to grow a story.
- **Walk it**: click the red **▶ play** button in the top-right. The cinema-style player loads, you click hotspots, and you walk your story end to end.
- **Polish**: select a scene and click **animate (loop)** to turn the still into a seamless looped video. Select a connection and click **generate transition** for an interpolated video between two scenes.
- **Ship it**: click **export** in the top-right. A self-contained folder lands in `exports/` — drop it on Vercel, Netlify, S3, GitHub Pages, anywhere.

### 4. Open one of the example projects

The three example projects (*abstracto*, *clacknarök*, *stardust*) on the landing page show the shape of a real authoring file — story graph, moodboard, hotspots, scene refs. Their rendered assets are intentionally **not** in the repo (they're large and ephemeral), so when you open one you'll see "not generated yet" placeholders. Hit **generate** on any scene to bring it to life with your own key.

---

## What it costs

All charges are per-render on fal.ai. Rough orders of magnitude:

| Action | Default model | ~Cost per render |
|---|---|---|
| Generate a still | nano-banana | $0.04 |
| Generate a still (high-fidelity refs) | flux-2-pro-edit | $0.04–0.05 |
| Natural-language edit | nano-banana edit | $0.04 |
| Mask edit | flux-pro fill | $0.05 |
| Loop a scene (5 s video) | pixverse 4.5 | $0.15 |
| Transition between scenes (5 s video) | pixverse 4.5 | $0.15 |

A 10-scene experience with a moodboard, a couple of edits per scene, two scene loops, and three transitions ends up around **$2–4 of fal credit**. Video models are the expensive part — ship the stills first, only animate scenes that earn motion.

You can swap models per-scene/per-connection in the inspector. Pixverse 4.5 is the cheap default; Kling 1.6 Pro is ~3× the price for noticeably better motion on tricky scenes.

---

## Tips that save you time

- **Lock the world early.** Open the **moodboard** tab before you generate scene 2. Drop in 3–5 reference images (uploaded or generated), and write a short *world bible* — palette, lighting, mood, recurring elements. The world bible prepends every scene render. Without it, scenes will drift visually.
- **Use scene references for continuity.** When you connect A → B, the source scene is auto-attached as a *scene reference* on the target. The renderer uses it to keep characters, locations, and lighting consistent. Toggle it off in the inspector if you want a hard cut to a different setting.
- **Pick `flux-2-pro-edit` when refs really matter.** It's the strongest at honoring reference images. nano-banana is faster and cheaper but takes more liberties.
- **Loop only the scenes that need it.** A scene with subtle ambient motion (waves, candlelight, smoke) gets a lot from a loop. A talky-frame doesn't. Loops cost ~3× a still.
- **Generate transitions last.** They're the most expensive op and the most sensitive to having clean, finalized stills on both sides. Get the story walkable on stills first; add transitions for the connections that benefit.
- **Keep the dev console open.** When something doesn't work (stuck warmup, failed render), the console shows the actual fal endpoint and error response. Pasting the error message is the fastest way to diagnose.

---

## Common gotchas

**Stuck on a black screen after a schema-changing update.** Run `npm run dev:clean`. This nukes `.next/` and restarts. Next.js's dev cache occasionally drifts out of sync with newly-added zod fields.

**Generation fails with a 502.** The error response includes `modelEcho` (the fal endpoint that was tried) and `error` (fal's actual message). Most often: an endpoint slug is out of date, or you've run out of fal credit. Check fal.ai's dashboard.

**Scene generation ignores my reference images.** Check the model dropdown — only `nano-banana` and `flux-2-pro-edit` accept references. The inspector shows a yellow warning + one-click switch when you have refs attached on a non-ref-supporting model.

**The player shows "scene not generated yet" but I have a still.** Your scene's `stillPath` may be set to a file that no longer exists on disk. Open the scene's history in the inspector and click "use" on a revision that has a thumbnail.

**Fonts look like default monospace, not Commit Mono.** Hard-refresh the browser (Cmd+Shift+R / Ctrl+Shift+R) to clear cached CSS.

---

## Concepts

| Term | Meaning |
|---|---|
| **Project** | A self-contained folder under `projects/<slug>/`. Holds one experience: blueprint + moodboard + assets + manifest. |
| **Blueprint** | The story graph: scenes, connections, and the start scene. JSON, validated by zod on every read/write. |
| **Scene** | A node. Has a prompt, a chosen render model, optional reference images, a generated still, optionally a looped video, and a history of revisions. |
| **Connection** | A directed edge from one scene to another. Carries a hotspot rectangle, an optional transition video, and an optional motion prompt. |
| **Hotspot** | A normalized rectangle (0–1) on a scene's still. Clicking it in the player navigates along the connection. |
| **Moodboard** | A second canvas holding world-anchoring images (uploaded or generated) and a free-form *world bible* text. Both feed into every scene render. |
| **Ratio** | One of `16:9`, `4:3`, `1:1`. Chosen at project creation, locked. |
| **Reference (ref)** | An image attached to a scene that the renderer uses as visual anchor. Two kinds: **moodboard refs** and **scene refs** (other scenes' stills, for continuity). |

---

## How it's built

### Tech stack

- **Next.js 14** (App Router) + **React 18** + **TypeScript**
- **@xyflow/react v12** — the story canvas and the moodboard canvas
- **zod** — schema validation, defaults, forward-compat
- **@fal-ai/client** — single-vendor render pipeline
- **vitest** — unit tests
- **esbuild** — bundles the standalone player for static export
- **Commit Mono** — self-hosted (`public/fonts/`)

No CSS framework. The design system is plain CSS custom properties + a small set of utility classes.

### Module layout

```
app/
├── (editor)/
│   ├── page.tsx                       # projects landing
│   └── p/[id]/
│       ├── layout.tsx                 # workspace shell
│       ├── _workspace-nav.tsx         # top tab bar
│       ├── story/page.tsx             # story canvas
│       ├── moodboard/page.tsx         # moodboard canvas
│       └── play/page.tsx              # cinema player
└── api/
    ├── projects/                      # CRUD project files
    ├── render/                        # fal-backed render endpoints
    └── export/[id]/                   # static-export bundler

lib/
├── domain/      # zod schemas + TS types (the contract)
├── storage/     # filesystem abstraction (Tauri-portable seam)
├── render/      # fal.ai pipeline modules (generate, edit, loop, transition)
├── player/      # Player component + state machine + warmup (shared with export)
├── canvas/      # SceneNode, ConnectionEdge, HotspotEditor, MaskBrush, ImageNode, …
├── inspector/   # right-side scene inspector
└── export/      # reachability validation + bundle writer

projects/        # user data (JSON committed for examples; assets gitignored)
exports/         # gitignored
public/fonts/    # Commit Mono
```

### Architectural principles

1. **Storage is the only Tauri-portable seam.** Every fs touch goes through `lib/storage/`. The future Tauri v2 desktop port replaces only `node-fs.ts`.
2. **The render pipeline is per-task modules.** Models swap without touching UI.
3. **The player is shared between dev and the static export.** Same React component renders `/play` and the exported `index.html`.
4. **Domain layer (zod) validates on every read and write.** Corrupt files surface loudly with typed errors.
5. **Per-scene/per-connection busy state, not global.** Multiple renders run in parallel; one slow asset never locks the UI.

---

## Models & rendering

### Image (still) models

| Model | Strengths | Refs? |
|---|---|---|
| `flux-2-pro-edit` | Strongest reference fidelity; up to 9 refs and `@imageN` syntax in prompts. | **yes — required** |
| `nano-banana` | Fast, cheap, native multi-image refs. Default. | yes |
| `gpt-image-2` | High photographic quality. | no (text-to-image only on fal) |
| `flux-pro` / `flux-ultra` | Strong artistic styles. | no in v2.0 |

When references are attached, the renderer auto-injects a continuation directive ahead of your prompt:

> *"This image is a direct visual continuation of the attached reference image(s). Match exactly: lighting, time of day, color palette, photographic/artistic style, location aesthetic, atmospheric mood, and any recurring characters, props, vessels, or landmarks. Treat the references as the canonical look of this world."*

For `flux-2-pro-edit`, this also includes explicit `@image1, @image2, ...` references the model interprets natively.

### Edit operations (image → image)

- **Natural-language edit** — `fal-ai/nano-banana/edit` by default. Preserves character/composition while editing per a text instruction. Configurable via the `LANGUAGE_EDIT_ENDPOINT` env var.
- **Mask + prompt edit** — `fal-ai/flux-pro/v1/fill`. Brush a region, give a prompt. RGB mask: white = regenerate, black = preserve.

### Video (loop / transition)

Both go through the *transition* family of endpoints (start-frame + end-frame interpolation). For loops, the same image is sent as both endpoints — guaranteeing seamless playback.

| Model | Endpoint | Cost (5 s) |
|---|---|---|
| `pixverse-4.5` | `fal-ai/pixverse/v4.5/transition` | ~$0.15 |
| `kling-1.6-pro` | `fal-ai/kling-video/v1.6/pro/image-to-video` (with `tail_image_url`) | ~$0.49 |
| `seedance-pro` | `fal-ai/bytedance/seedance/v1/pro/image-to-video` | varies |
| `vidu-q1` | `fal-ai/vidu/q1/start-end-to-video` | varies |

Pixverse 4.5 is the verified default. The others are wired with best-known canonical fal slugs; if a 502 surfaces, the JSON response includes `modelEcho` and `error` so the dispatcher can be tuned.

---

## The player

`lib/player/Player.tsx` is shared between `/play` (in-app preview) and the static export bundle. Same code, no drift.

- **Warmup**: every reachable still / loop / transition is fetched in parallel and drained into the HTTP cache before the first scene appears. Progress bar; `▶ begin` escape after 4 s if anything stalls.
- **Cinematic chrome**: each scene fades in with a tiny scale-settle. Soft radial vignette + top/bottom gradient fades. Scene title cycles in/out per scene.
- **Auto-hiding controls**: top-right floating chrome (restart, fullscreen, back) hides after 3.2 s of idle.
- **Hotspots**: invisible by default, soft outline on hover. `?debug=hotspots` makes them visibly red.
- **Transitions**: when navigating along a connection that has a transition video, it plays full-bleed before swapping to the next scene. No transition → instant cut.
- **Fin**: a scene with no outgoing connections is an ending. Italic `fin` overlay + restart.
- **Keyboard**: `R` restarts, `F` toggles fullscreen.

---

## Static export

Click **export** in the workspace nav (or `POST /api/export/<projectId>`):

1. **Reachability check** from `startSceneId` (BFS).
2. **Asset copy** of only what's reachable.
3. **Blueprint embedding** — stripped blueprint inlined into `index.html` as `window.__BLUEPRINT__`. Asset paths rewritten relative.
4. **Player bundle** — `lib/player/standalone.tsx` bundled by esbuild into `player.js`. Run `npm run build:player` once before exporting.
5. **Output** — a hostable folder under `exports/<slug>-<timestamp>/`.

Preview an export locally:

```bash
npx serve exports/<slug>-<timestamp>
```

---

## Project layout on disk

```
projects/<slug>/
├── manifest.json          # title, ratio, timestamps, thumbnail
├── blueprint.json         # the story graph
├── moodboard.json         # world bible + image refs
└── assets/                # gitignored
    ├── moodboard/
    ├── scenes/<sceneId>/
    │   ├── still.png
    │   ├── loop.mp4
    │   └── rev/<revId>.{png,mask.png}
    └── transitions/<connectionId>/<revId>.mp4
```

All asset paths in JSON files are relative to the project root, so `cp -r projects/foo /elsewhere` works without breakage. Files have a `version: 1` field for future schema migrations.

---

## Development

### Scripts

```bash
npm run dev           # next dev on localhost:3000
npm run dev:clean     # nuke .next/ and restart (use after schema changes)
npm run build         # production build
npm run build:player  # esbuild the standalone player bundle
npm run test          # vitest run
npm run test:watch    # vitest watch
npm run typecheck     # tsc --noEmit
npm run lint          # next lint
```

### Tests

Unit tests live alongside the modules they cover:

- `lib/domain/schema.test.ts` — zod round-trip + rejection of malformed input
- `lib/storage/node-fs.test.ts` — atomic writes, validation, path traversal, asset round-trip
- `lib/player/stateMachine.test.ts` — navigate / transition-end / restart
- `lib/export/validate.test.ts` — reachability BFS, missing-still detection

fal calls are not mocked. Visual verification on real renders is the integration test.

### Coding conventions

- Inline styles use design tokens (`var(--surface-1)` etc.); utility classes for chrome.
- `"use client"` only where required (interactivity / hooks).
- All asset paths in blueprints are project-relative.
- Schema fields are added with `.default(...)` so additive changes don't need migrations.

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

---

## Roadmap

The architecture accommodates these but v2.0 doesn't ship them:

- **Player memory / state** — conditional hotspots, "door is locked until you found the key". Schema seam exists; engine deferred.
- **Audio** — ambient soundscape per scene, music, sfx hooks.
- **Tauri v2 desktop port** — replaces `lib/storage/node-fs.ts` with `tauri-invoke.ts`; everything else unchanged.
- **Auto-deploy from export** — one-click ship to Vercel / Netlify / S3.
- **Verb model** — classic point-and-click verb-coin (look / use / take / talk).
- **Layered moodboard sections** — characters / locations / props / palette.
- **Multi-author / collaborative editing**.
- **Save / resume** — needs the memory engine first.

---

Made with [Claude](https://claude.ai/) by Ramon Marc.
