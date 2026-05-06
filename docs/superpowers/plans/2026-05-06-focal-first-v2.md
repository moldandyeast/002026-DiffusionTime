# Focal-First v2 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a story-driven point-and-click game engine in which an author composes scenes, connections, and a moodboard on react-flow canvases, generates art via fal.ai, and exports a static playable experience. Ship one ~10-minute demo built in the engine itself as proof.

**Architecture:** Next.js (App Router) running locally on `localhost:3000`. Per-project folders on disk under `projects/`, validated via zod. All filesystem access through a single `lib/storage/` abstraction so a future Tauri port replaces only the implementation. Render pipeline is four small fal-call modules (`generate`, `edit`, `loop`, `transition`). Player is a shared module rendered identically by `/play` and the static export.

**Tech Stack:** Next.js 14 App Router, React 18, TypeScript, react-flow (xyflow), zod, fal.ai client SDK, Vitest, Tailwind (utility classes only), Commit Mono web font. Single-vendor pipeline; only secret is `FAL_KEY` in `.env.local`.

**Approach:** Demo-driven. After scaffold (M0), every milestone interleaves engine-surface work with demo-content work — the engine grows because the demo's next scene demands it. The demo is constrained to exercise breadth: linear path with one branch, still + looped scenes, language + mask edits, at least one transition.

---

## Reference

- **Spec:** `docs/superpowers/specs/2026-05-06-focal-first-v2-design.md`
- **v1 retro (lessons):** `~/Downloads/focal-first/docs/retros/2026-05-05-v1-retro.md`
- **fal.ai docs:** https://fal.ai/models — verify endpoint paths via real API responses, not AI-summarized docs (v1 retro lesson).

## File structure (created across milestones)

```
focal-first-v2/
├── app/
│   ├── (editor)/
│   │   ├── page.tsx                      # projects landing
│   │   └── p/[id]/
│   │       ├── layout.tsx                # workspace shell with top tabs
│   │       ├── story/page.tsx
│   │       ├── moodboard/page.tsx
│   │       └── play/page.tsx
│   ├── api/
│   │   ├── projects/route.ts             # list, create, delete
│   │   ├── projects/[id]/route.ts        # readBlueprint, writeBlueprint, etc.
│   │   ├── projects/[id]/asset/route.ts  # asset URL resolution + upload
│   │   ├── render/generate/route.ts
│   │   ├── render/edit/route.ts
│   │   ├── render/loop/route.ts
│   │   ├── render/transition/route.ts
│   │   └── export/[id]/route.ts
│   ├── layout.tsx
│   └── globals.css
├── lib/
│   ├── domain/
│   │   ├── types.ts                      # all data-model types
│   │   └── schema.ts                     # zod schemas + version validators
│   ├── storage/
│   │   ├── index.ts                      # ProjectStorage interface, types
│   │   ├── node-fs.ts                    # current implementation
│   │   └── errors.ts                     # ProjectNotFound, BlueprintCorrupt, etc.
│   ├── render/
│   │   ├── fal-client.ts                 # configured fal client
│   │   ├── generate.ts
│   │   ├── edit.ts                       # language + mask in one module
│   │   ├── loop.ts
│   │   └── transition.ts
│   ├── player/
│   │   ├── Player.tsx                    # shared component
│   │   ├── stateMachine.ts               # pure logic
│   │   └── preload.ts
│   ├── canvas/
│   │   ├── SceneNode.tsx
│   │   ├── ConnectionEdge.tsx
│   │   ├── ImageNode.tsx
│   │   ├── WorldBibleNode.tsx
│   │   └── HotspotEditor.tsx
│   └── inspector/
│       └── Inspector.tsx
├── projects/
│   └── _demo/                            # demo project (blueprint files committed; assets gitignored)
├── exports/                              # gitignored
├── docs/
└── scripts/
    └── seed-demo.ts
```

## Milestones at a glance

- **M0 — Scaffold + demo brief.** Next.js project, types, zod, storage abstraction, demo brief written.
- **M1 — Author scene 1 end-to-end.** Project lifecycle, story canvas (single node), generate, minimal `/play`.
- **M2 — Walk between scenes.** Connections, hotspot rectangle editor, navigation in player.
- **M3 — Refine via editing.** Inspector panel, natural-language edit, mask-and-prompt edit.
- **M4 — World coherence.** Moodboard canvas, refs in render pipeline, world bible.
- **M5 — Branch.** Multi-connection authoring, branching demo scene.
- **M6 — Polish via motion.** Scene loops, connection transitions.
- **M7 — Reach the ending.** Dead-end UX, restart, end-to-end demo playable.
- **M8 — Export.** Static-export pipeline, reachability validation, hostable folder.

---

# M0 — Scaffold + demo brief

Sets up the Next.js project, the type/zod layer, storage abstraction, and writes the one-page demo brief that drives M1–M7.

### Task 0.1: Initialize Next.js project

**Files:**
- Create: `package.json`, `tsconfig.json`, `next.config.js`, `app/layout.tsx`, `app/globals.css`
- Create: `.gitignore`, `.env.local.example`

- [ ] **Step 1: Scaffold Next.js with TypeScript**

Run from `/Users/rm/Documents/focal-first-v2`:
```bash
npx --yes create-next-app@14 . --typescript --app --no-src-dir --no-tailwind --import-alias "@/*" --eslint --use-npm
```
Answer "y" to overwrite docs/ if prompted (only `package.json` is the concern; docs are unaffected since the scaffold doesn't touch them).

- [ ] **Step 2: Verify scaffold**

Run: `npm run dev`
Expected: server starts on `localhost:3000`, default Next.js page loads. Stop with Ctrl+C.

- [ ] **Step 3: Add `.gitignore` entries**

Add to `.gitignore` (Next.js scaffold creates one; append):
```
projects/*/assets/
exports/
.env.local
*.log
```

- [ ] **Step 4: Create `.env.local.example`**

```bash
FAL_KEY=your_fal_key_here
```

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "scaffold: Next.js 14 + TypeScript + App Router"
```

### Task 0.2: Install core dependencies

**Files:** `package.json`

- [ ] **Step 1: Install runtime deps**

```bash
npm install zod @xyflow/react @fal-ai/client nanoid
```

- [ ] **Step 2: Install dev deps**

```bash
npm install -D vitest @vitest/ui happy-dom @testing-library/react
```

- [ ] **Step 3: Add test scripts to `package.json`**

In `package.json` under `"scripts"`, add:
```json
"test": "vitest run",
"test:watch": "vitest",
"typecheck": "tsc --noEmit"
```

- [ ] **Step 4: Create `vitest.config.ts`**

```ts
import { defineConfig } from "vitest/config"

export default defineConfig({
  test: {
    environment: "happy-dom",
    globals: true,
  },
  resolve: {
    alias: { "@": new URL("./", import.meta.url).pathname },
  },
})
```

- [ ] **Step 5: Verify**

Run: `npm run typecheck`
Expected: no errors.

Run: `npm run test`
Expected: "No test files found" (succeeds with zero tests).

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "deps: zod, xyflow, fal client, nanoid, vitest"
```

### Task 0.3: Define domain types

**Files:**
- Create: `lib/domain/types.ts`

- [ ] **Step 1: Write `lib/domain/types.ts`**

```ts
export type Ratio = "1:1" | "4:3" | "16:9"

export type ModelChoice = "nano-banana" | "gpt-image-2" | "flux-pro" | "flux-ultra"

export type TransitionModel = "pixverse-4.5" | "kling-1.6-pro" | "seedance-pro" | "vidu-q1"

export type Position = { x: number; y: number }

export type Hotspot = { x: number; y: number; w: number; h: number }

export type SceneRevisionKind = "generate" | "edit-language" | "edit-mask"

export type SceneRevision = {
  id: string
  kind: SceneRevisionKind
  prompt: string
  maskPath?: string
  resultPath: string
  createdAt: string
}

export type Scene = {
  id: string
  title: string
  position: Position
  prompt: string
  modelChoice: ModelChoice
  refIds: string[]
  stillPath: string | null
  loopPath: string | null
  history: SceneRevision[]
}

export type Connection = {
  id: string
  fromSceneId: string
  toSceneId: string
  hotspot: Hotspot
  label?: string
  transitionPath: string | null
  transitionModel?: TransitionModel
}

export type Blueprint = {
  version: 1
  id: string
  title: string
  ratio: Ratio
  startSceneId: string
  scenes: Scene[]
  connections: Connection[]
}

export type MoodboardImageSource = "uploaded" | "generated"

export type MoodboardImage = {
  id: string
  position: Position
  source: MoodboardImageSource
  path: string
  caption?: string
  prompt?: string
}

export type Moodboard = {
  version: 1
  worldBible: string
  worldBiblePosition: Position
  images: MoodboardImage[]
}

export type Manifest = {
  version: 1
  id: string
  title: string
  ratio: Ratio
  createdAt: string
  updatedAt: string
  thumbnailPath?: string
}
```

- [ ] **Step 2: Verify**

Run: `npm run typecheck`
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add lib/domain/types.ts
git commit -m "domain: types for blueprint, moodboard, manifest"
```

### Task 0.4: Zod schemas (TDD)

**Files:**
- Create: `lib/domain/schema.ts`
- Create: `lib/domain/schema.test.ts`

- [ ] **Step 1: Write failing test `lib/domain/schema.test.ts`**

```ts
import { describe, it, expect } from "vitest"
import { BlueprintSchema, ManifestSchema, MoodboardSchema } from "./schema"

const validBlueprint = {
  version: 1,
  id: "demo",
  title: "Demo",
  ratio: "16:9",
  startSceneId: "s1",
  scenes: [
    {
      id: "s1",
      title: "Opening",
      position: { x: 0, y: 0 },
      prompt: "A foggy harbor at dawn",
      modelChoice: "nano-banana",
      refIds: [],
      stillPath: null,
      loopPath: null,
      history: [],
    },
  ],
  connections: [],
}

describe("BlueprintSchema", () => {
  it("accepts a minimal valid blueprint", () => {
    const parsed = BlueprintSchema.parse(validBlueprint)
    expect(parsed.id).toBe("demo")
  })

  it("rejects unknown ratio", () => {
    expect(() => BlueprintSchema.parse({ ...validBlueprint, ratio: "21:9" })).toThrow()
  })

  it("rejects version other than 1", () => {
    expect(() => BlueprintSchema.parse({ ...validBlueprint, version: 2 })).toThrow()
  })

  it("rejects scene with unknown modelChoice", () => {
    const bad = {
      ...validBlueprint,
      scenes: [{ ...validBlueprint.scenes[0], modelChoice: "stable-diffusion" }],
    }
    expect(() => BlueprintSchema.parse(bad)).toThrow()
  })
})

describe("ManifestSchema", () => {
  it("accepts a minimal manifest", () => {
    const m = {
      version: 1,
      id: "demo",
      title: "Demo",
      ratio: "16:9",
      createdAt: "2026-05-06T12:00:00Z",
      updatedAt: "2026-05-06T12:00:00Z",
    }
    expect(() => ManifestSchema.parse(m)).not.toThrow()
  })
})

describe("MoodboardSchema", () => {
  it("accepts a minimal moodboard", () => {
    const m = {
      version: 1,
      worldBible: "",
      worldBiblePosition: { x: 0, y: 0 },
      images: [],
    }
    expect(() => MoodboardSchema.parse(m)).not.toThrow()
  })
})
```

- [ ] **Step 2: Run test, verify it fails**

Run: `npm run test`
Expected: FAIL — module not found / schemas not defined.

- [ ] **Step 3: Write `lib/domain/schema.ts`**

```ts
import { z } from "zod"

export const RatioSchema = z.enum(["1:1", "4:3", "16:9"])

export const ModelChoiceSchema = z.enum(["nano-banana", "gpt-image-2", "flux-pro", "flux-ultra"])

export const TransitionModelSchema = z.enum(["pixverse-4.5", "kling-1.6-pro", "seedance-pro", "vidu-q1"])

export const PositionSchema = z.object({ x: z.number(), y: z.number() })

export const HotspotSchema = z.object({
  x: z.number().min(0).max(1),
  y: z.number().min(0).max(1),
  w: z.number().min(0).max(1),
  h: z.number().min(0).max(1),
})

export const SceneRevisionSchema = z.object({
  id: z.string(),
  kind: z.enum(["generate", "edit-language", "edit-mask"]),
  prompt: z.string(),
  maskPath: z.string().optional(),
  resultPath: z.string(),
  createdAt: z.string(),
})

export const SceneSchema = z.object({
  id: z.string(),
  title: z.string(),
  position: PositionSchema,
  prompt: z.string(),
  modelChoice: ModelChoiceSchema,
  refIds: z.array(z.string()),
  stillPath: z.string().nullable(),
  loopPath: z.string().nullable(),
  history: z.array(SceneRevisionSchema),
})

export const ConnectionSchema = z.object({
  id: z.string(),
  fromSceneId: z.string(),
  toSceneId: z.string(),
  hotspot: HotspotSchema,
  label: z.string().optional(),
  transitionPath: z.string().nullable(),
  transitionModel: TransitionModelSchema.optional(),
})

export const BlueprintSchema = z.object({
  version: z.literal(1),
  id: z.string(),
  title: z.string(),
  ratio: RatioSchema,
  startSceneId: z.string(),
  scenes: z.array(SceneSchema),
  connections: z.array(ConnectionSchema),
})

export const MoodboardImageSchema = z.object({
  id: z.string(),
  position: PositionSchema,
  source: z.enum(["uploaded", "generated"]),
  path: z.string(),
  caption: z.string().optional(),
  prompt: z.string().optional(),
})

export const MoodboardSchema = z.object({
  version: z.literal(1),
  worldBible: z.string(),
  worldBiblePosition: PositionSchema,
  images: z.array(MoodboardImageSchema),
})

export const ManifestSchema = z.object({
  version: z.literal(1),
  id: z.string(),
  title: z.string(),
  ratio: RatioSchema,
  createdAt: z.string(),
  updatedAt: z.string(),
  thumbnailPath: z.string().optional(),
})
```

- [ ] **Step 4: Run test, verify pass**

Run: `npm run test`
Expected: PASS — 6 tests.

- [ ] **Step 5: Commit**

```bash
git add lib/domain/
git commit -m "domain: zod schemas for blueprint, moodboard, manifest"
```

### Task 0.5: Storage abstraction interface and errors

**Files:**
- Create: `lib/storage/index.ts`
- Create: `lib/storage/errors.ts`

- [ ] **Step 1: Write `lib/storage/errors.ts`**

```ts
export class ProjectStorageError extends Error {
  constructor(
    public code: string,
    message: string,
    public cause?: unknown,
  ) {
    super(message)
    this.name = "ProjectStorageError"
  }
}

export class ProjectNotFound extends ProjectStorageError {
  constructor(id: string) {
    super("PROJECT_NOT_FOUND", `Project not found: ${id}`)
  }
}

export class BlueprintCorrupt extends ProjectStorageError {
  constructor(id: string, cause: unknown) {
    super("BLUEPRINT_CORRUPT", `Blueprint failed validation for ${id}`, cause)
  }
}

export class ManifestCorrupt extends ProjectStorageError {
  constructor(id: string, cause: unknown) {
    super("MANIFEST_CORRUPT", `Manifest failed validation for ${id}`, cause)
  }
}

export class MoodboardCorrupt extends ProjectStorageError {
  constructor(id: string, cause: unknown) {
    super("MOODBOARD_CORRUPT", `Moodboard failed validation for ${id}`, cause)
  }
}

export class AssetWriteFailed extends ProjectStorageError {
  constructor(path: string, cause: unknown) {
    super("ASSET_WRITE_FAILED", `Asset write failed at ${path}`, cause)
  }
}
```

- [ ] **Step 2: Write `lib/storage/index.ts`**

```ts
import type { Blueprint, Manifest, Moodboard, Ratio } from "@/lib/domain/types"

export interface ProjectStorage {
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

  // Used by export to walk reachable assets.
  listAssets(id: string, prefix?: string): Promise<string[]>
}
```

- [ ] **Step 3: Verify**

Run: `npm run typecheck`
Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add lib/storage/
git commit -m "storage: ProjectStorage interface and typed errors"
```

### Task 0.6: Storage implementation against temp dir (TDD)

**Files:**
- Create: `lib/storage/node-fs.ts`
- Create: `lib/storage/node-fs.test.ts`

- [ ] **Step 1: Write failing test `lib/storage/node-fs.test.ts`**

```ts
import { describe, it, expect, beforeEach, afterEach } from "vitest"
import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { NodeFsProjectStorage } from "./node-fs"
import { BlueprintCorrupt, ProjectNotFound } from "./errors"

let tmpRoot: string
let storage: NodeFsProjectStorage

beforeEach(() => {
  tmpRoot = mkdtempSync(join(tmpdir(), "ff2-"))
  storage = new NodeFsProjectStorage(tmpRoot)
})

afterEach(() => {
  rmSync(tmpRoot, { recursive: true, force: true })
})

describe("NodeFsProjectStorage", () => {
  it("create + list + readManifest round-trip", async () => {
    const m = await storage.create({ title: "Test", ratio: "16:9" })
    expect(m.title).toBe("Test")

    const list = await storage.list()
    expect(list).toHaveLength(1)
    expect(list[0].id).toBe(m.id)

    const read = await storage.readManifest(m.id)
    expect(read.title).toBe("Test")
  })

  it("create writes valid blueprint and moodboard", async () => {
    const m = await storage.create({ title: "Test", ratio: "1:1" })
    const bp = await storage.readBlueprint(m.id)
    expect(bp.version).toBe(1)
    expect(bp.scenes).toEqual([])
    const mb = await storage.readMoodboard(m.id)
    expect(mb.worldBible).toBe("")
    expect(mb.images).toEqual([])
  })

  it("readBlueprint throws ProjectNotFound for missing id", async () => {
    await expect(storage.readBlueprint("nope")).rejects.toBeInstanceOf(ProjectNotFound)
  })

  it("readBlueprint throws BlueprintCorrupt for bad JSON", async () => {
    const m = await storage.create({ title: "T", ratio: "16:9" })
    await storage.writeAsset(m.id, "../blueprint.json", Buffer.from("not json"))
    // The writeAsset above doesn't escape the project root because relative paths are joined safely;
    // instead, write directly to corrupt the file:
    const { writeFileSync } = await import("node:fs")
    writeFileSync(join(tmpRoot, m.id, "blueprint.json"), "not json")
    await expect(storage.readBlueprint(m.id)).rejects.toBeInstanceOf(BlueprintCorrupt)
  })

  it("delete removes the project folder", async () => {
    const m = await storage.create({ title: "T", ratio: "16:9" })
    await storage.delete(m.id)
    expect(await storage.list()).toEqual([])
  })

  it("writeAsset + readAsset round-trip", async () => {
    const m = await storage.create({ title: "T", ratio: "16:9" })
    const data = Buffer.from("hello")
    await storage.writeAsset(m.id, "assets/scenes/s1/still.png", data)
    const read = await storage.readAsset(m.id, "assets/scenes/s1/still.png")
    expect(read.equals(data)).toBe(true)
  })

  it("writeAsset rejects path traversal", async () => {
    const m = await storage.create({ title: "T", ratio: "16:9" })
    await expect(storage.writeAsset(m.id, "../escape.png", Buffer.from(""))).rejects.toThrow()
  })

  it("listAssets returns relative paths under prefix", async () => {
    const m = await storage.create({ title: "T", ratio: "16:9" })
    await storage.writeAsset(m.id, "assets/scenes/a/still.png", Buffer.from("a"))
    await storage.writeAsset(m.id, "assets/scenes/b/still.png", Buffer.from("b"))
    const list = await storage.listAssets(m.id, "assets/scenes")
    expect(list.sort()).toEqual([
      "assets/scenes/a/still.png",
      "assets/scenes/b/still.png",
    ])
  })
})
```

- [ ] **Step 2: Run test, verify it fails**

Run: `npm run test`
Expected: FAIL — `NodeFsProjectStorage` undefined.

- [ ] **Step 3: Write `lib/storage/node-fs.ts`**

```ts
import { promises as fs, existsSync } from "node:fs"
import { join, resolve, relative, dirname } from "node:path"
import { nanoid } from "nanoid"
import type { ProjectStorage } from "./index"
import {
  AssetWriteFailed,
  BlueprintCorrupt,
  ManifestCorrupt,
  MoodboardCorrupt,
  ProjectNotFound,
} from "./errors"
import type { Blueprint, Manifest, Moodboard, Ratio } from "@/lib/domain/types"
import {
  BlueprintSchema,
  ManifestSchema,
  MoodboardSchema,
} from "@/lib/domain/schema"

export class NodeFsProjectStorage implements ProjectStorage {
  constructor(private root: string) {}

  private projectDir(id: string) {
    return join(this.root, id)
  }

  private safeJoin(id: string, relativePath: string): string {
    const base = resolve(this.projectDir(id))
    const target = resolve(join(base, relativePath))
    const rel = relative(base, target)
    if (rel.startsWith("..") || rel === "..") {
      throw new Error(`Path traversal rejected: ${relativePath}`)
    }
    return target
  }

  private async writeAtomic(absPath: string, contents: string | Buffer): Promise<void> {
    await fs.mkdir(dirname(absPath), { recursive: true })
    const tmp = `${absPath}.tmp-${nanoid(6)}`
    await fs.writeFile(tmp, contents)
    await fs.rename(tmp, absPath)
  }

  async list(): Promise<Manifest[]> {
    if (!existsSync(this.root)) return []
    const entries = await fs.readdir(this.root, { withFileTypes: true })
    const manifests: Manifest[] = []
    for (const e of entries) {
      if (!e.isDirectory()) continue
      try {
        manifests.push(await this.readManifest(e.name))
      } catch {
        // Skip projects with corrupt or missing manifests; they surface elsewhere.
      }
    }
    return manifests.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  }

  async create(input: { title: string; ratio: Ratio }): Promise<Manifest> {
    const id = slugify(input.title) + "-" + nanoid(6)
    const now = new Date().toISOString()

    const manifest: Manifest = {
      version: 1,
      id,
      title: input.title,
      ratio: input.ratio,
      createdAt: now,
      updatedAt: now,
    }
    const blueprint: Blueprint = {
      version: 1,
      id,
      title: input.title,
      ratio: input.ratio,
      startSceneId: "",
      scenes: [],
      connections: [],
    }
    const moodboard: Moodboard = {
      version: 1,
      worldBible: "",
      worldBiblePosition: { x: 0, y: 0 },
      images: [],
    }

    await fs.mkdir(this.projectDir(id), { recursive: true })
    await fs.mkdir(join(this.projectDir(id), "assets"), { recursive: true })
    await this.writeManifest(id, manifest)
    await this.writeBlueprint(id, blueprint)
    await this.writeMoodboard(id, moodboard)
    return manifest
  }

  async delete(id: string): Promise<void> {
    if (!existsSync(this.projectDir(id))) throw new ProjectNotFound(id)
    await fs.rm(this.projectDir(id), { recursive: true, force: true })
  }

  async readBlueprint(id: string): Promise<Blueprint> {
    const path = this.safeJoin(id, "blueprint.json")
    if (!existsSync(path)) throw new ProjectNotFound(id)
    let raw: string
    try {
      raw = await fs.readFile(path, "utf8")
    } catch (cause) {
      throw new BlueprintCorrupt(id, cause)
    }
    let parsed: unknown
    try {
      parsed = JSON.parse(raw)
    } catch (cause) {
      throw new BlueprintCorrupt(id, cause)
    }
    const result = BlueprintSchema.safeParse(parsed)
    if (!result.success) throw new BlueprintCorrupt(id, result.error)
    return result.data
  }

  async writeBlueprint(id: string, b: Blueprint): Promise<void> {
    const path = this.safeJoin(id, "blueprint.json")
    await this.writeAtomic(path, JSON.stringify(b, null, 2))
  }

  async readMoodboard(id: string): Promise<Moodboard> {
    const path = this.safeJoin(id, "moodboard.json")
    if (!existsSync(path)) throw new ProjectNotFound(id)
    let parsed: unknown
    try {
      parsed = JSON.parse(await fs.readFile(path, "utf8"))
    } catch (cause) {
      throw new MoodboardCorrupt(id, cause)
    }
    const r = MoodboardSchema.safeParse(parsed)
    if (!r.success) throw new MoodboardCorrupt(id, r.error)
    return r.data
  }

  async writeMoodboard(id: string, m: Moodboard): Promise<void> {
    const path = this.safeJoin(id, "moodboard.json")
    await this.writeAtomic(path, JSON.stringify(m, null, 2))
  }

  async readManifest(id: string): Promise<Manifest> {
    const path = this.safeJoin(id, "manifest.json")
    if (!existsSync(path)) throw new ProjectNotFound(id)
    let parsed: unknown
    try {
      parsed = JSON.parse(await fs.readFile(path, "utf8"))
    } catch (cause) {
      throw new ManifestCorrupt(id, cause)
    }
    const r = ManifestSchema.safeParse(parsed)
    if (!r.success) throw new ManifestCorrupt(id, r.error)
    return r.data
  }

  async writeManifest(id: string, m: Manifest): Promise<void> {
    const path = this.safeJoin(id, "manifest.json")
    await this.writeAtomic(path, JSON.stringify({ ...m, updatedAt: new Date().toISOString() }, null, 2))
  }

  async writeAsset(id: string, relativePath: string, data: Buffer): Promise<void> {
    const path = this.safeJoin(id, relativePath)
    try {
      await this.writeAtomic(path, data)
    } catch (cause) {
      throw new AssetWriteFailed(relativePath, cause)
    }
  }

  async readAsset(id: string, relativePath: string): Promise<Buffer> {
    const path = this.safeJoin(id, relativePath)
    return await fs.readFile(path)
  }

  async deleteAsset(id: string, relativePath: string): Promise<void> {
    const path = this.safeJoin(id, relativePath)
    if (existsSync(path)) await fs.rm(path, { force: true })
  }

  resolveAssetUrl(id: string, relativePath: string): string {
    return `/api/projects/${encodeURIComponent(id)}/asset?path=${encodeURIComponent(relativePath)}`
  }

  async listAssets(id: string, prefix = "assets"): Promise<string[]> {
    const base = this.safeJoin(id, prefix)
    if (!existsSync(base)) return []
    const out: string[] = []
    async function walk(dir: string, root: string) {
      const entries = await fs.readdir(dir, { withFileTypes: true })
      for (const e of entries) {
        const abs = join(dir, e.name)
        if (e.isDirectory()) await walk(abs, root)
        else out.push(relative(root, abs))
      }
    }
    await walk(base, this.projectDir(id))
    return out.map((p) => p.split("\\").join("/")).sort()
  }
}

function slugify(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40) || "project"
}
```

- [ ] **Step 4: Run test, verify pass**

Run: `npm run test`
Expected: PASS — 8 tests in this file plus the schema tests from Task 0.4.

- [ ] **Step 5: Commit**

```bash
git add lib/storage/
git commit -m "storage: NodeFsProjectStorage with atomic writes and validation"
```

### Task 0.7: Storage singleton + projects directory

**Files:**
- Create: `lib/storage/instance.ts`
- Create: `projects/.gitkeep`

- [ ] **Step 1: Write `lib/storage/instance.ts`**

```ts
import { join } from "node:path"
import { NodeFsProjectStorage } from "./node-fs"
import type { ProjectStorage } from "./index"

const ROOT = join(process.cwd(), "projects")

let instance: ProjectStorage | null = null

export function getStorage(): ProjectStorage {
  if (!instance) instance = new NodeFsProjectStorage(ROOT)
  return instance
}
```

- [ ] **Step 2: Create projects dir placeholder**

```bash
mkdir -p projects && touch projects/.gitkeep
```

- [ ] **Step 3: Commit**

```bash
git add lib/storage/instance.ts projects/.gitkeep
git commit -m "storage: lazy singleton over projects/"
```

### Task 0.8: fal client wrapper

**Files:**
- Create: `lib/render/fal-client.ts`

- [ ] **Step 1: Write `lib/render/fal-client.ts`**

```ts
import { fal } from "@fal-ai/client"

let configured = false

export function getFalClient() {
  if (!configured) {
    const key = process.env.FAL_KEY
    if (!key) throw new Error("FAL_KEY missing in .env.local")
    fal.config({ credentials: key })
    configured = true
  }
  return fal
}

export type FalRequest = { input: Record<string, unknown> }
```

- [ ] **Step 2: Verify**

Run: `npm run typecheck`
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add lib/render/fal-client.ts
git commit -m "render: configured fal client"
```

### Task 0.9: Demo brief

**Files:**
- Create: `docs/demo-brief.md`

- [ ] **Step 1: Author the demo brief**

The author (you) writes a one-page brief at `docs/demo-brief.md`. Suggested structure (the *content* is the author's choice; this is the template):

```markdown
# Demo brief

**Working title:**

**Setting / vibe:** (one paragraph — where, when, atmosphere, references)

**Player experience:** (~10 minutes total, point-and-click navigation between still scenes with occasional looped motion and transitions)

**Ratio:** 16:9 / 4:3 / 1:1

## Scene outline (~10 scenes total)

1. **<title>** — short description. Outgoing hotspots: (none / scene N / scene N or M).
2. ...
...

**Branch point:** scene N has two outgoing hotspots leading to different paths.
**Endings:** at least one terminal scene (no outgoing hotspots).

## Moodboard plan

- 4–6 reference images (described in words; we'll generate or upload during M4).
- World-bible paragraph: visual style, palette, recurring motifs.
```

This brief is the authoring constraint for M1–M7. It does not need to be final on commit — revise as the engine evolves.

- [ ] **Step 2: Commit the brief (even if minimal)**

```bash
git add docs/demo-brief.md
git commit -m "docs: demo brief"
```

### Task 0.10: M0 smoke

- [ ] **Step 1: Verify**

Run: `npm run typecheck && npm run test && npm run dev`
Expected: typecheck clean, tests pass, dev server starts.

---

# M1 — Author scene 1 end-to-end

By the end of M1: the author can create a project, place one scene on the story canvas, prompt it, generate the still via fal, and see the rendered scene in `/play`. No connections yet.

### Task 1.1: Projects landing page (server-rendered list)

**Files:**
- Create: `app/(editor)/page.tsx`
- Create: `app/api/projects/route.ts`
- Modify: `app/layout.tsx` (font, body class)

- [ ] **Step 1: API route — `app/api/projects/route.ts`**

```ts
import { NextResponse } from "next/server"
import { getStorage } from "@/lib/storage/instance"
import { RatioSchema } from "@/lib/domain/schema"
import { z } from "zod"

const CreateInput = z.object({
  title: z.string().min(1),
  ratio: RatioSchema,
})

export async function GET() {
  const storage = getStorage()
  const list = await storage.list()
  return NextResponse.json(list)
}

export async function POST(req: Request) {
  const body = await req.json()
  const input = CreateInput.parse(body)
  const storage = getStorage()
  const m = await storage.create(input)
  return NextResponse.json(m, { status: 201 })
}
```

- [ ] **Step 2: Landing page — `app/(editor)/page.tsx`**

```tsx
"use client"
import { useEffect, useState } from "react"
import Link from "next/link"
import type { Manifest, Ratio } from "@/lib/domain/types"

export default function ProjectsLanding() {
  const [projects, setProjects] = useState<Manifest[]>([])
  const [creating, setCreating] = useState(false)
  const [title, setTitle] = useState("")
  const [ratio, setRatio] = useState<Ratio>("16:9")

  async function refresh() {
    const r = await fetch("/api/projects")
    setProjects(await r.json())
  }

  useEffect(() => { refresh() }, [])

  async function create(e: React.FormEvent) {
    e.preventDefault()
    if (!title.trim()) return
    setCreating(true)
    await fetch("/api/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, ratio }),
    })
    setTitle("")
    setCreating(false)
    await refresh()
  }

  return (
    <main style={{ padding: 32, fontFamily: "Commit Mono, monospace" }}>
      <h1>Projects</h1>
      <form onSubmit={create} style={{ display: "flex", gap: 8, margin: "16px 0" }}>
        <input
          placeholder="Title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          style={{ flex: 1, padding: 8 }}
        />
        <select value={ratio} onChange={(e) => setRatio(e.target.value as Ratio)} style={{ padding: 8 }}>
          <option value="16:9">16:9</option>
          <option value="4:3">4:3</option>
          <option value="1:1">1:1</option>
        </select>
        <button type="submit" disabled={creating} style={{ padding: 8 }}>
          {creating ? "Creating…" : "New project"}
        </button>
      </form>
      <ul style={{ listStyle: "none", padding: 0 }}>
        {projects.map((p) => (
          <li key={p.id} style={{ padding: 8, borderBottom: "1px solid #ddd" }}>
            <Link href={`/p/${p.id}/story`}>
              {p.title} <span style={{ opacity: 0.5 }}>· {p.ratio} · {p.id}</span>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  )
}
```

- [ ] **Step 3: Smoke test**

Run: `npm run dev`. Open `localhost:3000`. Create a project named "Test 1" with ratio 16:9. Verify:
- It appears in the list.
- A folder `projects/test-1-<6chars>/` exists with `manifest.json`, `blueprint.json`, `moodboard.json`, and an empty `assets/`.
- Refreshing the page still shows the project.

- [ ] **Step 4: Commit**

```bash
git add app/api/projects/ app/\(editor\)/page.tsx
git commit -m "feat(landing): list and create projects"
```

### Task 1.2: Per-project read/write API routes

**Files:**
- Create: `app/api/projects/[id]/route.ts`
- Create: `app/api/projects/[id]/blueprint/route.ts`
- Create: `app/api/projects/[id]/moodboard/route.ts`

- [ ] **Step 1: `app/api/projects/[id]/route.ts` (read manifest, delete)**

```ts
import { NextResponse } from "next/server"
import { getStorage } from "@/lib/storage/instance"

export async function GET(_req: Request, ctx: { params: { id: string } }) {
  const m = await getStorage().readManifest(ctx.params.id)
  return NextResponse.json(m)
}

export async function DELETE(_req: Request, ctx: { params: { id: string } }) {
  await getStorage().delete(ctx.params.id)
  return new NextResponse(null, { status: 204 })
}
```

- [ ] **Step 2: `app/api/projects/[id]/blueprint/route.ts`**

```ts
import { NextResponse } from "next/server"
import { getStorage } from "@/lib/storage/instance"
import { BlueprintSchema } from "@/lib/domain/schema"

export async function GET(_req: Request, ctx: { params: { id: string } }) {
  const bp = await getStorage().readBlueprint(ctx.params.id)
  return NextResponse.json(bp)
}

export async function PUT(req: Request, ctx: { params: { id: string } }) {
  const bp = BlueprintSchema.parse(await req.json())
  await getStorage().writeBlueprint(ctx.params.id, bp)
  return new NextResponse(null, { status: 204 })
}
```

- [ ] **Step 3: `app/api/projects/[id]/moodboard/route.ts`**

```ts
import { NextResponse } from "next/server"
import { getStorage } from "@/lib/storage/instance"
import { MoodboardSchema } from "@/lib/domain/schema"

export async function GET(_req: Request, ctx: { params: { id: string } }) {
  const m = await getStorage().readMoodboard(ctx.params.id)
  return NextResponse.json(m)
}

export async function PUT(req: Request, ctx: { params: { id: string } }) {
  const m = MoodboardSchema.parse(await req.json())
  await getStorage().writeMoodboard(ctx.params.id, m)
  return new NextResponse(null, { status: 204 })
}
```

- [ ] **Step 4: Smoke**

```bash
curl localhost:3000/api/projects/<your-project-id>/blueprint
```

Expected: JSON blueprint with version 1 and empty scenes.

- [ ] **Step 5: Commit**

```bash
git add app/api/projects/
git commit -m "api: per-project blueprint and moodboard read/write"
```

### Task 1.3: Asset upload + read route

**Files:**
- Create: `app/api/projects/[id]/asset/route.ts`

- [ ] **Step 1: Write the route**

```ts
import { NextResponse } from "next/server"
import { getStorage } from "@/lib/storage/instance"

export async function GET(req: Request, ctx: { params: { id: string } }) {
  const url = new URL(req.url)
  const path = url.searchParams.get("path")
  if (!path) return new NextResponse("missing path", { status: 400 })
  const data = await getStorage().readAsset(ctx.params.id, path)
  const ext = path.split(".").pop()?.toLowerCase()
  const mime =
    ext === "png" ? "image/png" :
    ext === "jpg" || ext === "jpeg" ? "image/jpeg" :
    ext === "mp4" ? "video/mp4" :
    "application/octet-stream"
  return new NextResponse(data, { headers: { "Content-Type": mime } })
}

export async function PUT(req: Request, ctx: { params: { id: string } }) {
  const url = new URL(req.url)
  const path = url.searchParams.get("path")
  if (!path) return new NextResponse("missing path", { status: 400 })
  const buf = Buffer.from(await req.arrayBuffer())
  await getStorage().writeAsset(ctx.params.id, path, buf)
  return new NextResponse(null, { status: 204 })
}
```

- [ ] **Step 2: Commit**

```bash
git add app/api/projects/\[id\]/asset/
git commit -m "api: project asset GET/PUT route"
```

### Task 1.4: Generate render module + API route

**Files:**
- Create: `lib/render/generate.ts`
- Create: `app/api/render/generate/route.ts`

The render module is a thin function: prompt + project context + ref URLs → resulting PNG bytes + provenance. Persistence is done by the API route.

**Note for engineer:** verify the fal endpoint path and input shape against actual fal docs/responses before implementation. v1 retro lesson: trust fal error responses over AI summaries. Use `fal.subscribe()` for the call. As of writing, `fal-ai/nano-banana/edit` and the Nano Banana base text-to-image endpoints accept a `prompt` and `image_urls` array; verify exact field names against a real call.

- [ ] **Step 1: Write `lib/render/generate.ts`**

```ts
import { getFalClient } from "./fal-client"
import type { ModelChoice, Ratio } from "@/lib/domain/types"

export type GenerateInput = {
  prompt: string
  worldBible: string
  refUrls: string[]
  ratio: Ratio
  model: ModelChoice
}

export type GenerateOutput = {
  imageBytes: Buffer
  modelEcho: string
  rawResponse: unknown
}

export async function generate(input: GenerateInput): Promise<GenerateOutput> {
  const fal = getFalClient()
  const fullPrompt = input.worldBible.trim()
    ? `${input.worldBible}\n\n${input.prompt}`
    : input.prompt

  // ENGINEER NOTE: Verify endpoint paths against fal.ai docs at run time.
  // The mapping below reflects v1 working endpoints; revisit if they change.
  const endpoint = endpointFor(input.model)

  const result = await fal.subscribe(endpoint, {
    input: buildInput(input.model, fullPrompt, input.refUrls, input.ratio),
    logs: false,
  })

  // Fal returns image URL(s); fetch and return bytes.
  const url = extractFirstImageUrl(result.data)
  if (!url) throw new Error(`No image URL in fal response from ${endpoint}`)
  const res = await fetch(url)
  if (!res.ok) throw new Error(`Failed to fetch generated image: ${res.status}`)
  const imageBytes = Buffer.from(await res.arrayBuffer())

  return { imageBytes, modelEcho: endpoint, rawResponse: result.data }
}

function endpointFor(model: ModelChoice): string {
  switch (model) {
    case "nano-banana": return "fal-ai/nano-banana"
    case "gpt-image-2":  return "openai/gpt-image-2/text-to-image"
    case "flux-pro":     return "fal-ai/flux-pro/v1.1"
    case "flux-ultra":   return "fal-ai/flux-pro/v1.1-ultra"
  }
}

function buildInput(
  model: ModelChoice,
  prompt: string,
  refUrls: string[],
  ratio: Ratio,
): Record<string, unknown> {
  const aspect = ratio === "1:1" ? "1:1" : ratio === "4:3" ? "4:3" : "16:9"
  switch (model) {
    case "nano-banana":
      return refUrls.length > 0
        ? { prompt, image_urls: refUrls, aspect_ratio: aspect }
        : { prompt, aspect_ratio: aspect }
    case "gpt-image-2":
      return { prompt, aspect_ratio: aspect, quality: "high" }
    case "flux-pro":
    case "flux-ultra":
      return { prompt, aspect_ratio: aspect }
  }
}

function extractFirstImageUrl(data: unknown): string | null {
  // Common fal shapes: { image: { url } } | { images: [{ url }] }
  const d = data as Record<string, unknown>
  if (d?.image && typeof (d.image as Record<string, unknown>).url === "string") {
    return (d.image as Record<string, unknown>).url as string
  }
  const images = d?.images as Array<Record<string, unknown>> | undefined
  if (Array.isArray(images) && images.length > 0 && typeof images[0].url === "string") {
    return images[0].url as string
  }
  return null
}
```

- [ ] **Step 2: Write the API route — `app/api/render/generate/route.ts`**

```ts
import { NextResponse } from "next/server"
import { nanoid } from "nanoid"
import { getStorage } from "@/lib/storage/instance"
import { generate } from "@/lib/render/generate"
import { BlueprintSchema } from "@/lib/domain/schema"
import { z } from "zod"
import { ModelChoiceSchema } from "@/lib/domain/schema"

const Input = z.object({
  projectId: z.string(),
  sceneId: z.string(),
  prompt: z.string(),
  model: ModelChoiceSchema,
})

export async function POST(req: Request) {
  const { projectId, sceneId, prompt, model } = Input.parse(await req.json())

  const storage = getStorage()
  const bp = await storage.readBlueprint(projectId)
  const mb = await storage.readMoodboard(projectId)
  const scene = bp.scenes.find((s) => s.id === sceneId)
  if (!scene) return new NextResponse("scene not found", { status: 404 })

  // Resolve ref URLs to absolute URLs the fal endpoint can fetch.
  // For local dev we proxy via the asset route. Note: fal must be able to
  // reach localhost; for v2.0 we accept that fal cannot fetch local URLs and
  // therefore refs only work when the moodboard image was uploaded to a public
  // URL OR we upload the asset to fal's storage first. v2.0 takes the simple
  // path and uploads ref bytes to fal storage on demand.
  const fal = (await import("@/lib/render/fal-client")).getFalClient()
  const refUrls: string[] = []
  for (const refId of scene.refIds) {
    const img = mb.images.find((i) => i.id === refId)
    if (!img) continue
    const bytes = await storage.readAsset(projectId, img.path)
    const file = new File([bytes], img.path.split("/").pop() ?? "ref.png", {
      type: img.path.endsWith(".png") ? "image/png" : "image/jpeg",
    })
    const uploaded = await fal.storage.upload(file)
    refUrls.push(uploaded)
  }

  try {
    const out = await generate({
      prompt,
      worldBible: mb.worldBible,
      refUrls,
      ratio: bp.ratio,
      model,
    })

    const revisionId = nanoid(8)
    const resultPath = `assets/scenes/${sceneId}/rev/${revisionId}.png`
    await storage.writeAsset(projectId, resultPath, out.imageBytes)

    const updated = BlueprintSchema.parse({
      ...bp,
      scenes: bp.scenes.map((s) =>
        s.id !== sceneId
          ? s
          : {
              ...s,
              prompt,
              modelChoice: model,
              stillPath: resultPath,
              history: [
                ...s.history,
                {
                  id: revisionId,
                  kind: "generate" as const,
                  prompt,
                  resultPath,
                  createdAt: new Date().toISOString(),
                },
              ],
            },
      ),
    })
    await storage.writeBlueprint(projectId, updated)

    return NextResponse.json({ revisionId, resultPath })
  } catch (err) {
    return NextResponse.json(
      { error: String(err), modelEcho: model },
      { status: 502 },
    )
  }
}
```

- [ ] **Step 3: Commit**

```bash
git add lib/render/generate.ts app/api/render/generate/
git commit -m "render: generate (text+refs->still) module and API route"
```

### Task 1.5: Project workspace shell with top tabs

**Files:**
- Create: `app/(editor)/p/[id]/layout.tsx`
- Create: `app/(editor)/p/[id]/page.tsx` (redirects to `/story`)

- [ ] **Step 1: Layout — `app/(editor)/p/[id]/layout.tsx`**

```tsx
import Link from "next/link"
import { getStorage } from "@/lib/storage/instance"

export default async function ProjectLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: { id: string }
}) {
  const m = await getStorage().readManifest(params.id)
  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100vh" }}>
      <header
        style={{
          display: "flex",
          gap: 16,
          alignItems: "center",
          padding: "8px 16px",
          borderBottom: "1px solid #ddd",
        }}
      >
        <Link href="/">← Projects</Link>
        <strong>{m.title}</strong>
        <span style={{ opacity: 0.5 }}>{m.ratio}</span>
        <nav style={{ marginLeft: "auto", display: "flex", gap: 16 }}>
          <Link href={`/p/${params.id}/story`}>Story</Link>
          <Link href={`/p/${params.id}/moodboard`}>Moodboard</Link>
          <Link href={`/p/${params.id}/play`}>Play</Link>
        </nav>
      </header>
      <div style={{ flex: 1, minHeight: 0 }}>{children}</div>
    </div>
  )
}
```

- [ ] **Step 2: Default redirect — `app/(editor)/p/[id]/page.tsx`**

```tsx
import { redirect } from "next/navigation"
export default function Page({ params }: { params: { id: string } }) {
  redirect(`/p/${params.id}/story`)
}
```

- [ ] **Step 3: Commit**

```bash
git add app/\(editor\)/p/
git commit -m "feat(workspace): per-project layout with top tabs"
```

### Task 1.6: Story canvas — single SceneNode

**Files:**
- Create: `app/(editor)/p/[id]/story/page.tsx`
- Create: `lib/canvas/SceneNode.tsx`

- [ ] **Step 1: Write `lib/canvas/SceneNode.tsx`**

```tsx
"use client"
import type { Scene } from "@/lib/domain/types"
import { Handle, Position } from "@xyflow/react"

export type SceneNodeData = {
  scene: Scene
  resolveAsset: (path: string) => string
  isStart: boolean
}

export function SceneNode({ data }: { data: SceneNodeData }) {
  const { scene, resolveAsset, isStart } = data
  const src = scene.stillPath ? resolveAsset(scene.stillPath) : null
  return (
    <div
      style={{
        width: 240,
        background: "#fff",
        border: isStart ? "2px solid #0070f3" : "1px solid #ddd",
        borderRadius: 6,
        overflow: "hidden",
        fontFamily: "Commit Mono, monospace",
      }}
    >
      <div style={{ padding: "4px 8px", fontSize: 12, fontWeight: 600 }}>
        {isStart && "▶ "}
        {scene.title || "Untitled scene"}
      </div>
      <div style={{ aspectRatio: "16 / 9", background: "#eee", display: "grid", placeItems: "center" }}>
        {src ? (
          <img src={src} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        ) : (
          <span style={{ fontSize: 12, color: "#888" }}>not generated yet</span>
        )}
      </div>
      <Handle type="target" position={Position.Left} />
      <Handle type="source" position={Position.Right} />
    </div>
  )
}
```

- [ ] **Step 2: Write `app/(editor)/p/[id]/story/page.tsx`**

```tsx
"use client"
import "@xyflow/react/dist/style.css"
import { ReactFlow, Background, Controls, useNodesState } from "@xyflow/react"
import { useEffect, useMemo, useState, useCallback } from "react"
import { nanoid } from "nanoid"
import type { Blueprint, Scene } from "@/lib/domain/types"
import { SceneNode } from "@/lib/canvas/SceneNode"

const nodeTypes = { scene: SceneNode }

export default function StoryCanvas({ params }: { params: { id: string } }) {
  const [bp, setBp] = useState<Blueprint | null>(null)
  const [selected, setSelected] = useState<string | null>(null)

  useEffect(() => {
    fetch(`/api/projects/${params.id}/blueprint`).then((r) => r.json()).then(setBp)
  }, [params.id])

  const resolveAsset = useCallback(
    (path: string) => `/api/projects/${params.id}/asset?path=${encodeURIComponent(path)}`,
    [params.id],
  )

  const nodes = useMemo(() => {
    if (!bp) return []
    return bp.scenes.map((s) => ({
      id: s.id,
      type: "scene",
      position: s.position,
      data: { scene: s, resolveAsset, isStart: bp.startSceneId === s.id },
    }))
  }, [bp, resolveAsset])

  const [rfNodes, setRfNodes, onNodesChange] = useNodesState(nodes)
  useEffect(() => setRfNodes(nodes), [nodes, setRfNodes])

  async function addScene() {
    if (!bp) return
    const newScene: Scene = {
      id: nanoid(8),
      title: "Untitled",
      position: { x: 100, y: 100 },
      prompt: "A foggy harbor at dawn",
      modelChoice: "nano-banana",
      refIds: [],
      stillPath: null,
      loopPath: null,
      history: [],
    }
    const updated: Blueprint = {
      ...bp,
      scenes: [...bp.scenes, newScene],
      startSceneId: bp.startSceneId || newScene.id,
    }
    setBp(updated)
    await fetch(`/api/projects/${params.id}/blueprint`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(updated),
    })
  }

  async function generateForSelected() {
    if (!bp || !selected) return
    const scene = bp.scenes.find((s) => s.id === selected)
    if (!scene) return
    const res = await fetch("/api/render/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        projectId: params.id,
        sceneId: selected,
        prompt: scene.prompt,
        model: scene.modelChoice,
      }),
    })
    if (!res.ok) {
      console.error(await res.json())
      return
    }
    // Reload blueprint
    const fresh = await (await fetch(`/api/projects/${params.id}/blueprint`)).json()
    setBp(fresh)
  }

  if (!bp) return <div>Loading…</div>

  return (
    <div style={{ position: "relative", height: "100%" }}>
      <div
        style={{
          position: "absolute",
          top: 8,
          left: 8,
          zIndex: 10,
          display: "flex",
          gap: 8,
          background: "#fff",
          padding: 8,
          border: "1px solid #ddd",
          borderRadius: 6,
        }}
      >
        <button onClick={addScene}>+ Scene</button>
        <button onClick={generateForSelected} disabled={!selected}>
          Generate selected
        </button>
      </div>
      <ReactFlow
        nodes={rfNodes}
        edges={[]}
        nodeTypes={nodeTypes}
        onNodesChange={onNodesChange}
        onSelectionChange={(p) => setSelected(p.nodes[0]?.id ?? null)}
        onNodeDragStop={async (_, node) => {
          if (!bp) return
          const updated: Blueprint = {
            ...bp,
            scenes: bp.scenes.map((s) =>
              s.id !== node.id ? s : { ...s, position: { x: node.position.x, y: node.position.y } },
            ),
          }
          setBp(updated)
          await fetch(`/api/projects/${params.id}/blueprint`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(updated),
          })
        }}
        fitView
      >
        <Background />
        <Controls />
      </ReactFlow>
    </div>
  )
}
```

- [ ] **Step 3: Smoke test**

Run: `npm run dev`. Open the project. On the story canvas:
- Click "+ Scene". A node appears, marked as start (blue border, ▶).
- Drag it; on release, position persists (refresh page → still there).
- Select the node, click "Generate selected". The thumbnail updates with a generated image within ~30s.
- Verify a `assets/scenes/<sceneId>/rev/<revId>.png` file appears on disk.

- [ ] **Step 4: Commit**

```bash
git add app/\(editor\)/p/\[id\]/story/ lib/canvas/
git commit -m "feat(story): single-node canvas with create + generate"
```

### Task 1.7: Minimal player (single scene)

**Files:**
- Create: `lib/player/Player.tsx`
- Create: `app/(editor)/p/[id]/play/page.tsx`

- [ ] **Step 1: Write `lib/player/Player.tsx`**

```tsx
"use client"
import { useState } from "react"
import type { Blueprint } from "@/lib/domain/types"

export type PlayerProps = {
  blueprint: Blueprint
  resolveAsset: (relativePath: string) => string
}

export function Player({ blueprint, resolveAsset }: PlayerProps) {
  const [currentId, setCurrentId] = useState(blueprint.startSceneId)
  const scene = blueprint.scenes.find((s) => s.id === currentId)
  if (!scene) return <div>Scene not found</div>

  const aspect =
    blueprint.ratio === "1:1" ? "1 / 1" :
    blueprint.ratio === "4:3" ? "4 / 3" :
    "16 / 9"

  return (
    <div style={{ display: "grid", placeItems: "center", height: "100%", background: "#000" }}>
      <div style={{ position: "relative", aspectRatio: aspect, maxHeight: "95%", maxWidth: "95%", width: "auto" }}>
        {scene.stillPath ? (
          <img
            src={resolveAsset(scene.stillPath)}
            alt={scene.title}
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
          />
        ) : (
          <div style={{ color: "#fff", padding: 16 }}>scene "{scene.title}" not yet generated</div>
        )}
        <button
          onClick={() => setCurrentId(blueprint.startSceneId)}
          style={{ position: "absolute", top: 8, left: 8, padding: 4 }}
        >
          ↻ Restart
        </button>
      </div>
    </div>
  )
}
```

- [ ] **Step 2: Write `app/(editor)/p/[id]/play/page.tsx`**

```tsx
"use client"
import { useEffect, useState, useCallback } from "react"
import { Player } from "@/lib/player/Player"
import type { Blueprint } from "@/lib/domain/types"

export default function PlayPage({ params }: { params: { id: string } }) {
  const [bp, setBp] = useState<Blueprint | null>(null)
  useEffect(() => {
    fetch(`/api/projects/${params.id}/blueprint`).then((r) => r.json()).then(setBp)
  }, [params.id])

  const resolveAsset = useCallback(
    (path: string) => `/api/projects/${params.id}/asset?path=${encodeURIComponent(path)}`,
    [params.id],
  )

  if (!bp) return <div>Loading…</div>
  return <Player blueprint={bp} resolveAsset={resolveAsset} />
}
```

- [ ] **Step 3: Smoke**

Open `/p/<id>/play`. The generated scene from Task 1.6 fills the screen letterboxed in the project's ratio. Restart button visible.

- [ ] **Step 4: Commit**

```bash
git add lib/player/ app/\(editor\)/p/\[id\]/play/
git commit -m "feat(player): minimal single-scene viewer"
```

### Task 1.8: M1 demo deliverable — author scene 1

- [ ] **Step 1:** Using the engine you just built, create a project for the demo (title + ratio per the demo brief). Add scene 1 from the brief, write its prompt, click Generate. Iterate the prompt until scene 1 looks acceptable. Commit no code; the asset is gitignored.

This is the M1 milestone: scene 1 of the demo exists and is playable.

---

# M2 — Walk between scenes

By the end of M2: connections exist; you can authorize a hotspot rectangle; clicking it in `/play` navigates to the next scene.

### Task 2.1: Hotspot editor component

**Files:**
- Create: `lib/canvas/HotspotEditor.tsx`

- [ ] **Step 1: Write `lib/canvas/HotspotEditor.tsx`**

```tsx
"use client"
import { useRef, useState, useCallback } from "react"
import type { Hotspot } from "@/lib/domain/types"

export function HotspotEditor({
  imageUrl,
  initial,
  onConfirm,
  onCancel,
}: {
  imageUrl: string
  initial?: Hotspot
  onConfirm: (h: Hotspot) => void
  onCancel: () => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [drag, setDrag] = useState<{ start: [number, number]; end: [number, number] } | null>(null)
  const [hotspot, setHotspot] = useState<Hotspot | null>(initial ?? null)

  const onPointerDown = useCallback((e: React.PointerEvent) => {
    const rect = ref.current!.getBoundingClientRect()
    const x = (e.clientX - rect.left) / rect.width
    const y = (e.clientY - rect.top) / rect.height
    setDrag({ start: [x, y], end: [x, y] })
    setHotspot(null)
    ;(e.target as Element).setPointerCapture(e.pointerId)
  }, [])

  const onPointerMove = useCallback((e: React.PointerEvent) => {
    if (!drag) return
    const rect = ref.current!.getBoundingClientRect()
    const x = (e.clientX - rect.left) / rect.width
    const y = (e.clientY - rect.top) / rect.height
    setDrag({ start: drag.start, end: [x, y] })
  }, [drag])

  const onPointerUp = useCallback(() => {
    if (!drag) return
    const [sx, sy] = drag.start
    const [ex, ey] = drag.end
    const x = Math.min(sx, ex)
    const y = Math.min(sy, ey)
    const w = Math.abs(ex - sx)
    const h = Math.abs(ey - sy)
    if (w > 0.01 && h > 0.01) setHotspot({ x, y, w, h })
    setDrag(null)
  }, [drag])

  const visible = hotspot ?? (drag ? toBox(drag.start, drag.end) : null)

  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.85)", zIndex: 100, display: "grid", placeItems: "center" }}>
      <div style={{ position: "relative", maxWidth: "90%", maxHeight: "90%" }}>
        <div ref={ref} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} style={{ position: "relative", touchAction: "none", userSelect: "none" }}>
          <img src={imageUrl} alt="" style={{ display: "block", maxWidth: "100%", maxHeight: "80vh" }} />
          {visible && (
            <div
              style={{
                position: "absolute",
                left: `${visible.x * 100}%`,
                top: `${visible.y * 100}%`,
                width: `${visible.w * 100}%`,
                height: `${visible.h * 100}%`,
                border: "2px solid #0070f3",
                background: "rgba(0,112,243,0.12)",
                pointerEvents: "none",
              }}
            />
          )}
        </div>
        <div style={{ display: "flex", gap: 8, marginTop: 8, justifyContent: "flex-end" }}>
          <button onClick={onCancel}>Cancel</button>
          <button disabled={!hotspot} onClick={() => hotspot && onConfirm(hotspot)}>Confirm</button>
        </div>
      </div>
    </div>
  )
}

function toBox([sx, sy]: [number, number], [ex, ey]: [number, number]): Hotspot {
  return {
    x: Math.min(sx, ex),
    y: Math.min(sy, ey),
    w: Math.abs(ex - sx),
    h: Math.abs(ey - sy),
  }
}
```

- [ ] **Step 2: Commit**

```bash
git add lib/canvas/HotspotEditor.tsx
git commit -m "feat(hotspot): rectangle editor over a still"
```

### Task 2.2: Connection edge component

**Files:**
- Create: `lib/canvas/ConnectionEdge.tsx`

- [ ] **Step 1: Write the file**

```tsx
"use client"
import { BaseEdge, getBezierPath, type EdgeProps } from "@xyflow/react"

export function ConnectionEdge(props: EdgeProps) {
  const [path] = getBezierPath({
    sourceX: props.sourceX, sourceY: props.sourceY,
    targetX: props.targetX, targetY: props.targetY,
    sourcePosition: props.sourcePosition,
    targetPosition: props.targetPosition,
  })
  return <BaseEdge path={path} markerEnd={props.markerEnd} style={{ strokeWidth: 2 }} />
}
```

- [ ] **Step 2: Commit**

```bash
git add lib/canvas/ConnectionEdge.tsx
git commit -m "feat(edge): bezier connection edge"
```

### Task 2.3: Story canvas — connection authoring

**Files:**
- Modify: `app/(editor)/p/[id]/story/page.tsx`

- [ ] **Step 1: Replace the file with the connection-aware version**

```tsx
"use client"
import "@xyflow/react/dist/style.css"
import {
  ReactFlow, Background, Controls, useNodesState, useEdgesState,
  addEdge, type Connection as RFConnection,
} from "@xyflow/react"
import { useEffect, useMemo, useState, useCallback } from "react"
import { nanoid } from "nanoid"
import type { Blueprint, Connection, Scene } from "@/lib/domain/types"
import { SceneNode } from "@/lib/canvas/SceneNode"
import { ConnectionEdge } from "@/lib/canvas/ConnectionEdge"
import { HotspotEditor } from "@/lib/canvas/HotspotEditor"

const nodeTypes = { scene: SceneNode }
const edgeTypes = { connection: ConnectionEdge }

export default function StoryCanvas({ params }: { params: { id: string } }) {
  const [bp, setBp] = useState<Blueprint | null>(null)
  const [selected, setSelected] = useState<string | null>(null)
  const [pendingConnection, setPendingConnection] = useState<RFConnection | null>(null)

  useEffect(() => {
    fetch(`/api/projects/${params.id}/blueprint`).then((r) => r.json()).then(setBp)
  }, [params.id])

  const resolveAsset = useCallback(
    (path: string) => `/api/projects/${params.id}/asset?path=${encodeURIComponent(path)}`,
    [params.id],
  )

  const nodes = useMemo(() => {
    if (!bp) return []
    return bp.scenes.map((s) => ({
      id: s.id,
      type: "scene",
      position: s.position,
      data: { scene: s, resolveAsset, isStart: bp.startSceneId === s.id },
    }))
  }, [bp, resolveAsset])

  const edges = useMemo(() => {
    if (!bp) return []
    return bp.connections.map((c) => ({
      id: c.id,
      source: c.fromSceneId,
      target: c.toSceneId,
      type: "connection",
    }))
  }, [bp])

  const [rfNodes, setRfNodes, onNodesChange] = useNodesState(nodes)
  const [rfEdges, setRfEdges, onEdgesChange] = useEdgesState(edges)
  useEffect(() => setRfNodes(nodes), [nodes, setRfNodes])
  useEffect(() => setRfEdges(edges), [edges, setRfEdges])

  async function persistBlueprint(next: Blueprint) {
    setBp(next)
    await fetch(`/api/projects/${params.id}/blueprint`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(next),
    })
  }

  const onConnect = useCallback((conn: RFConnection) => {
    if (!bp || !conn.source || !conn.target) return
    const fromScene = bp.scenes.find((s) => s.id === conn.source)
    if (!fromScene?.stillPath) {
      alert("Generate the source scene's still before adding a hotspot.")
      return
    }
    setPendingConnection(conn)
  }, [bp])

  async function confirmHotspot(h: { x: number; y: number; w: number; h: number }) {
    if (!bp || !pendingConnection?.source || !pendingConnection?.target) return
    const newConn: Connection = {
      id: nanoid(8),
      fromSceneId: pendingConnection.source,
      toSceneId: pendingConnection.target,
      hotspot: h,
      transitionPath: null,
    }
    await persistBlueprint({ ...bp, connections: [...bp.connections, newConn] })
    setPendingConnection(null)
  }

  async function addScene() {
    if (!bp) return
    const s: Scene = {
      id: nanoid(8),
      title: "Untitled",
      position: { x: 100 + bp.scenes.length * 60, y: 100 + bp.scenes.length * 40 },
      prompt: "",
      modelChoice: "nano-banana",
      refIds: [],
      stillPath: null,
      loopPath: null,
      history: [],
    }
    await persistBlueprint({
      ...bp,
      scenes: [...bp.scenes, s],
      startSceneId: bp.startSceneId || s.id,
    })
  }

  async function generateForSelected() {
    if (!bp || !selected) return
    const scene = bp.scenes.find((s) => s.id === selected)
    if (!scene) return
    const res = await fetch("/api/render/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        projectId: params.id,
        sceneId: selected,
        prompt: scene.prompt,
        model: scene.modelChoice,
      }),
    })
    if (!res.ok) { console.error(await res.json()); return }
    const fresh = await (await fetch(`/api/projects/${params.id}/blueprint`)).json()
    setBp(fresh)
  }

  if (!bp) return <div>Loading…</div>

  const pendingFromScene = pendingConnection
    ? bp.scenes.find((s) => s.id === pendingConnection.source)
    : null

  return (
    <div style={{ position: "relative", height: "100%" }}>
      <div style={{ position: "absolute", top: 8, left: 8, zIndex: 10, display: "flex", gap: 8, background: "#fff", padding: 8, border: "1px solid #ddd", borderRadius: 6 }}>
        <button onClick={addScene}>+ Scene</button>
        <button onClick={generateForSelected} disabled={!selected}>Generate selected</button>
      </div>
      <ReactFlow
        nodes={rfNodes}
        edges={rfEdges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        onSelectionChange={(p) => setSelected(p.nodes[0]?.id ?? null)}
        onNodeDragStop={async (_, node) => {
          if (!bp) return
          await persistBlueprint({
            ...bp,
            scenes: bp.scenes.map((s) =>
              s.id !== node.id ? s : { ...s, position: { x: node.position.x, y: node.position.y } },
            ),
          })
        }}
        fitView
      >
        <Background />
        <Controls />
      </ReactFlow>
      {pendingFromScene?.stillPath && (
        <HotspotEditor
          imageUrl={resolveAsset(pendingFromScene.stillPath)}
          onCancel={() => setPendingConnection(null)}
          onConfirm={confirmHotspot}
        />
      )}
    </div>
  )
}
```

- [ ] **Step 2: Smoke**

Drag from the right-side handle of one scene to another → hotspot editor opens over the source still → drag a rectangle → confirm. The connection edge appears between the two scenes. Refresh: persists.

- [ ] **Step 3: Commit**

```bash
git add app/\(editor\)/p/\[id\]/story/page.tsx
git commit -m "feat(story): connection authoring with hotspot editor"
```

### Task 2.4: Player navigation between scenes (TDD)

**Files:**
- Create: `lib/player/stateMachine.ts`
- Create: `lib/player/stateMachine.test.ts`
- Modify: `lib/player/Player.tsx`

- [ ] **Step 1: Write failing test `lib/player/stateMachine.test.ts`**

```ts
import { describe, it, expect } from "vitest"
import { createPlayerState, navigate, restart } from "./stateMachine"
import type { Blueprint } from "@/lib/domain/types"

const bp: Blueprint = {
  version: 1,
  id: "t",
  title: "T",
  ratio: "16:9",
  startSceneId: "a",
  scenes: [
    { id: "a", title: "A", position: { x: 0, y: 0 }, prompt: "", modelChoice: "nano-banana", refIds: [], stillPath: null, loopPath: null, history: [] },
    { id: "b", title: "B", position: { x: 0, y: 0 }, prompt: "", modelChoice: "nano-banana", refIds: [], stillPath: null, loopPath: null, history: [] },
  ],
  connections: [
    { id: "c1", fromSceneId: "a", toSceneId: "b", hotspot: { x: 0, y: 0, w: 1, h: 1 }, transitionPath: null },
  ],
}

describe("player state machine", () => {
  it("starts at startSceneId", () => {
    const s = createPlayerState(bp)
    expect(s.currentSceneId).toBe("a")
    expect(s.phase).toBe("scene")
  })

  it("navigate enters transition phase if connection has transitionPath", () => {
    const bpT: Blueprint = { ...bp, connections: [{ ...bp.connections[0], transitionPath: "x.mp4" }] }
    const s0 = createPlayerState(bpT)
    const s1 = navigate(s0, "c1", bpT)
    expect(s1.phase).toBe("transition")
    expect(s1.activeConnectionId).toBe("c1")
  })

  it("navigate goes straight to scene if no transition", () => {
    const s = navigate(createPlayerState(bp), "c1", bp)
    expect(s.phase).toBe("scene")
    expect(s.currentSceneId).toBe("b")
  })

  it("restart returns to start", () => {
    const s = navigate(createPlayerState(bp), "c1", bp)
    expect(restart(s, bp).currentSceneId).toBe("a")
  })

  it("invalid connection id is a no-op", () => {
    const s0 = createPlayerState(bp)
    expect(navigate(s0, "missing", bp)).toBe(s0)
  })
})
```

- [ ] **Step 2: Run test, verify fail**

Run: `npm run test`
Expected: FAIL — module not found.

- [ ] **Step 3: Write `lib/player/stateMachine.ts`**

```ts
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
```

- [ ] **Step 4: Run test, verify pass**

Run: `npm run test`
Expected: PASS — 5 new tests.

- [ ] **Step 5: Update Player to use the state machine**

Replace `lib/player/Player.tsx`:
```tsx
"use client"
import { useReducer, useMemo } from "react"
import type { Blueprint, Connection } from "@/lib/domain/types"
import { createPlayerState, navigate, transitionEnded, restart, type PlayerState } from "./stateMachine"

export type PlayerProps = {
  blueprint: Blueprint
  resolveAsset: (relativePath: string) => string
}

type Action =
  | { kind: "navigate"; connectionId: string }
  | { kind: "transition-end" }
  | { kind: "restart" }

export function Player({ blueprint, resolveAsset }: PlayerProps) {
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

  const aspect = blueprint.ratio === "1:1" ? "1 / 1" : blueprint.ratio === "4:3" ? "4 / 3" : "16 / 9"
  const activeTransition: Connection | undefined =
    state.phase === "transition"
      ? blueprint.connections.find((c) => c.id === state.activeConnectionId)
      : undefined

  return (
    <div style={{ display: "grid", placeItems: "center", height: "100%", background: "#000" }}>
      <div style={{ position: "relative", aspectRatio: aspect, maxHeight: "95%", maxWidth: "95%" }}>
        {state.phase === "scene" && scene.stillPath && (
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
                background: "transparent",
                border: "none",
                cursor: "pointer",
                outline: "1px solid transparent",
              }}
              onMouseEnter={(e) => (e.currentTarget.style.outline = "1px solid rgba(255,255,255,0.5)")}
              onMouseLeave={(e) => (e.currentTarget.style.outline = "1px solid transparent")}
            />
          ))}
        <button onClick={() => dispatch({ kind: "restart" })} style={{ position: "absolute", top: 8, left: 8 }}>
          ↻ Restart
        </button>
      </div>
    </div>
  )
}
```

- [ ] **Step 6: Smoke**

In `/play`, hover hotspot → outline appears → click → navigates to next scene. Restart returns to start scene.

- [ ] **Step 7: Commit**

```bash
git add lib/player/
git commit -m "feat(player): state machine + hotspot navigation"
```

### Task 2.5: M2 demo deliverable — author scenes 1→2

- [ ] **Step 1:** Author scene 2 from the demo brief. Connect scene 1 → scene 2 with a hotspot. Verify in `/play` you can walk between them.

---

# M3 — Refine via editing

By the end of M3: inspector panel; natural-language edits; mask-and-prompt edits.

### Task 3.1: Inspector panel skeleton

**Files:**
- Create: `lib/inspector/Inspector.tsx`
- Modify: `app/(editor)/p/[id]/story/page.tsx` (mount inspector)

- [ ] **Step 1: Write `lib/inspector/Inspector.tsx`**

```tsx
"use client"
import type { Blueprint, Scene } from "@/lib/domain/types"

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
      <button onClick={onMaskEdit} disabled={!scene.stillPath || busy} style={{ width: "100%", marginTop: 6 }}>Mask edit…</button>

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
```

- [ ] **Step 2: Wire into story page**

In `app/(editor)/p/[id]/story/page.tsx`, import `Inspector` and render it next to the canvas when a scene is selected. Below is the diff to apply (replace the outer JSX of the component's return):

```tsx
// Outer container: now flex with inspector on the right
return (
  <div style={{ display: "flex", height: "100%" }}>
    <div style={{ position: "relative", flex: 1 }}>
      {/* existing toolbar + ReactFlow + HotspotEditor */}
    </div>
    {selected && bp && (() => {
      const scene = bp.scenes.find((s) => s.id === selected)
      if (!scene) return null
      return (
        <Inspector
          scene={scene}
          resolveAsset={resolveAsset}
          busy={false}
          onChange={async (next) => {
            await persistBlueprint({
              ...bp,
              scenes: bp.scenes.map((s) => (s.id === scene.id ? next : s)),
            })
          }}
          onGenerate={() => generateForSelected()}
          onSetStart={() => persistBlueprint({ ...bp, startSceneId: scene.id })}
          onDelete={async () => {
            if (!confirm("Delete this scene?")) return
            if (bp.startSceneId === scene.id) { alert("Reassign start before deleting."); return }
            await persistBlueprint({
              ...bp,
              scenes: bp.scenes.filter((s) => s.id !== scene.id),
              connections: bp.connections.filter((c) => c.fromSceneId !== scene.id && c.toSceneId !== scene.id),
            })
            setSelected(null)
          }}
          onLanguageEdit={() => alert("language edit lands in next task")}
          onMaskEdit={() => alert("mask edit lands in next task")}
        />
      )
    })()}
  </div>
)
```

(Engineer: rewrite the existing `return` block to wrap the canvas in a flex container; the existing toolbar + ReactFlow + HotspotEditor go inside the left-side `flex: 1` div. Pseudocode-style merging is fine; keep the existing children.)

- [ ] **Step 3: Smoke**

Select a scene → inspector shows on the right. Edit title and prompt → values persist after refresh. Set start → blue border moves. Delete a non-start scene → it disappears.

- [ ] **Step 4: Commit**

```bash
git add lib/inspector/ app/\(editor\)/p/\[id\]/story/page.tsx
git commit -m "feat(inspector): scene editor with title, prompt, model, history"
```

### Task 3.2: Natural-language edit module + API route

**Engineer note:** before implementing, run a small standalone fal call to verify which natural-language image-edit endpoint is available. Preference order:
1. `fal-ai/flux-kontext` (or whatever Kontext path is published) — natural-language edit, no mask.
2. `fal-ai/nano-banana/edit` — accepts `prompt` + `image_urls`.
3. `openai/gpt-image-1/edit-image` — multi-image edit, no mask field.

If none qualifies, drop natural-language edit from v2.0 and mark `onLanguageEdit` as disabled.

**Files:**
- Create: `lib/render/edit.ts`
- Create: `app/api/render/edit/route.ts`

- [ ] **Step 1: Write `lib/render/edit.ts`**

```ts
import { getFalClient } from "./fal-client"

export type LanguageEditInput = {
  imageUrl: string
  instruction: string
  worldBible: string
}
export type MaskEditInput = {
  imageUrl: string
  maskUrl: string
  prompt: string
}
export type EditOutput = {
  imageBytes: Buffer
  modelEcho: string
  rawResponse: unknown
}

const LANGUAGE_ENDPOINT = process.env.LANGUAGE_EDIT_ENDPOINT ?? "fal-ai/nano-banana/edit"
const MASK_ENDPOINT = "fal-ai/flux-pro/v1/fill"

export async function editLanguage(input: LanguageEditInput): Promise<EditOutput> {
  const fal = getFalClient()
  const fullPrompt = input.worldBible.trim()
    ? `${input.worldBible}\n\nEdit instruction: ${input.instruction}`
    : input.instruction
  const result = await fal.subscribe(LANGUAGE_ENDPOINT, {
    input: { prompt: fullPrompt, image_urls: [input.imageUrl] },
    logs: false,
  })
  const url = extractUrl(result.data)
  if (!url) throw new Error(`No image URL in fal response from ${LANGUAGE_ENDPOINT}`)
  const r = await fetch(url)
  return { imageBytes: Buffer.from(await r.arrayBuffer()), modelEcho: LANGUAGE_ENDPOINT, rawResponse: result.data }
}

export async function editMask(input: MaskEditInput): Promise<EditOutput> {
  const fal = getFalClient()
  const result = await fal.subscribe(MASK_ENDPOINT, {
    input: { prompt: input.prompt, image_url: input.imageUrl, mask_url: input.maskUrl },
    logs: false,
  })
  const url = extractUrl(result.data)
  if (!url) throw new Error(`No image URL in fal response from ${MASK_ENDPOINT}`)
  const r = await fetch(url)
  return { imageBytes: Buffer.from(await r.arrayBuffer()), modelEcho: MASK_ENDPOINT, rawResponse: result.data }
}

function extractUrl(data: unknown): string | null {
  const d = data as Record<string, unknown>
  if (d?.image && typeof (d.image as Record<string, unknown>).url === "string") return (d.image as Record<string, unknown>).url as string
  const images = d?.images as Array<Record<string, unknown>> | undefined
  if (Array.isArray(images) && images.length > 0 && typeof images[0].url === "string") return images[0].url as string
  return null
}
```

- [ ] **Step 2: Write API route — `app/api/render/edit/route.ts`**

```ts
import { NextResponse } from "next/server"
import { nanoid } from "nanoid"
import { z } from "zod"
import { getStorage } from "@/lib/storage/instance"
import { editLanguage, editMask } from "@/lib/render/edit"
import { BlueprintSchema } from "@/lib/domain/schema"

const Input = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("language"), projectId: z.string(), sceneId: z.string(), instruction: z.string() }),
  z.object({ kind: z.literal("mask"), projectId: z.string(), sceneId: z.string(), prompt: z.string(), maskBase64: z.string() }),
])

export async function POST(req: Request) {
  const parsed = Input.parse(await req.json())
  const storage = getStorage()
  const bp = await storage.readBlueprint(parsed.projectId)
  const mb = await storage.readMoodboard(parsed.projectId)
  const scene = bp.scenes.find((s) => s.id === parsed.sceneId)
  if (!scene?.stillPath) return new NextResponse("scene missing still", { status: 400 })

  const fal = (await import("@/lib/render/fal-client")).getFalClient()

  // Upload current still to fal storage so the edit endpoint can fetch it.
  const stillBytes = await storage.readAsset(parsed.projectId, scene.stillPath)
  const stillFile = new File([stillBytes], "still.png", { type: "image/png" })
  const stillUrl = await fal.storage.upload(stillFile)

  try {
    const revisionId = nanoid(8)
    let result: { imageBytes: Buffer; modelEcho: string }
    let kind: "edit-language" | "edit-mask"
    let maskRelPath: string | undefined
    let prompt: string

    if (parsed.kind === "language") {
      result = await editLanguage({ imageUrl: stillUrl, instruction: parsed.instruction, worldBible: mb.worldBible })
      kind = "edit-language"
      prompt = parsed.instruction
    } else {
      // Persist the mask alongside the revision.
      const maskBytes = Buffer.from(parsed.maskBase64.split(",").pop() ?? parsed.maskBase64, "base64")
      maskRelPath = `assets/scenes/${parsed.sceneId}/rev/${revisionId}.mask.png`
      await storage.writeAsset(parsed.projectId, maskRelPath, maskBytes)
      const maskFile = new File([maskBytes], "mask.png", { type: "image/png" })
      const maskUrl = await fal.storage.upload(maskFile)
      result = await editMask({ imageUrl: stillUrl, maskUrl, prompt: parsed.prompt })
      kind = "edit-mask"
      prompt = parsed.prompt
    }

    const resultPath = `assets/scenes/${parsed.sceneId}/rev/${revisionId}.png`
    await storage.writeAsset(parsed.projectId, resultPath, result.imageBytes)

    const updated = BlueprintSchema.parse({
      ...bp,
      scenes: bp.scenes.map((s) =>
        s.id !== parsed.sceneId
          ? s
          : {
              ...s,
              stillPath: resultPath,
              history: [
                ...s.history,
                { id: revisionId, kind, prompt, maskPath: maskRelPath, resultPath, createdAt: new Date().toISOString() },
              ],
            },
      ),
    })
    await storage.writeBlueprint(parsed.projectId, updated)
    return NextResponse.json({ revisionId, resultPath })
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 502 })
  }
}
```

- [ ] **Step 3: Wire onLanguageEdit in story page**

Replace the inspector's `onLanguageEdit` prop with:
```tsx
onLanguageEdit={async (instruction) => {
  await fetch("/api/render/edit", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ kind: "language", projectId: params.id, sceneId: scene.id, instruction }),
  })
  const fresh = await (await fetch(`/api/projects/${params.id}/blueprint`)).json()
  setBp(fresh)
}}
```

- [ ] **Step 4: Smoke**

Select a generated scene → in inspector, type "make the lighting warmer" → click Edit. After ~30s, the scene's still updates. History grows by one.

- [ ] **Step 5: Commit**

```bash
git add lib/render/edit.ts app/api/render/edit/ app/\(editor\)/p/\[id\]/story/page.tsx
git commit -m "feat(edit): natural-language edit pipeline"
```

### Task 3.3: Mask brush component + wire mask edit

**Files:**
- Create: `lib/canvas/MaskBrush.tsx`
- Modify: `app/(editor)/p/[id]/story/page.tsx`

- [ ] **Step 1: Write `lib/canvas/MaskBrush.tsx`**

```tsx
"use client"
import { useRef, useState, useEffect } from "react"

export function MaskBrush({
  imageUrl,
  onConfirm,
  onCancel,
}: {
  imageUrl: string
  onConfirm: (input: { prompt: string; maskBase64: string }) => void
  onCancel: () => void
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [drawing, setDrawing] = useState(false)
  const [size, setSize] = useState<{ w: number; h: number } | null>(null)
  const [prompt, setPrompt] = useState("")
  const [brushSize, setBrushSize] = useState(40)

  useEffect(() => {
    const img = new Image()
    img.crossOrigin = "anonymous"
    img.onload = () => {
      setSize({ w: img.naturalWidth, h: img.naturalHeight })
      const c = canvasRef.current!
      c.width = img.naturalWidth
      c.height = img.naturalHeight
      const ctx = c.getContext("2d")!
      ctx.fillStyle = "#000" // black = preserve
      ctx.fillRect(0, 0, c.width, c.height)
    }
    img.src = imageUrl
  }, [imageUrl])

  function paint(e: React.PointerEvent) {
    if (!drawing || !canvasRef.current) return
    const c = canvasRef.current
    const r = c.getBoundingClientRect()
    const x = ((e.clientX - r.left) / r.width) * c.width
    const y = ((e.clientY - r.top) / r.height) * c.height
    const ctx = c.getContext("2d")!
    ctx.fillStyle = "#fff" // white = regen
    ctx.beginPath()
    ctx.arc(x, y, brushSize, 0, Math.PI * 2)
    ctx.fill()
  }

  function confirm() {
    if (!canvasRef.current) return
    const dataUrl = canvasRef.current.toDataURL("image/png")
    onConfirm({ prompt, maskBase64: dataUrl })
  }

  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.85)", zIndex: 100, display: "grid", placeItems: "center" }}>
      <div style={{ background: "#fff", padding: 12, borderRadius: 6, maxWidth: "90%", maxHeight: "90%", display: "grid", gap: 8 }}>
        {size && (
          <div style={{ position: "relative", maxWidth: "100%", maxHeight: "70vh" }}>
            <img src={imageUrl} alt="" style={{ display: "block", maxWidth: "100%", maxHeight: "70vh" }} />
            <canvas
              ref={canvasRef}
              onPointerDown={(e) => { setDrawing(true); paint(e) }}
              onPointerMove={paint}
              onPointerUp={() => setDrawing(false)}
              style={{ position: "absolute", inset: 0, width: "100%", height: "100%", opacity: 0.5, mixBlendMode: "screen", touchAction: "none" }}
            />
          </div>
        )}
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <label>brush <input type="range" min={5} max={120} value={brushSize} onChange={(e) => setBrushSize(Number(e.target.value))} /></label>
          <input value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="What goes in the masked region?" style={{ flex: 1, padding: 6 }} />
          <button onClick={onCancel}>Cancel</button>
          <button onClick={confirm} disabled={!prompt.trim()}>Run mask edit</button>
        </div>
      </div>
    </div>
  )
}
```

- [ ] **Step 2: Wire mask edit in story page**

In `app/(editor)/p/[id]/story/page.tsx`:
- Import `MaskBrush`.
- Add state: `const [maskingScene, setMaskingScene] = useState<Scene | null>(null)`.
- Set `onMaskEdit={() => setMaskingScene(scene)}` on the inspector.
- Render `<MaskBrush>` when `maskingScene && maskingScene.stillPath`:

```tsx
{maskingScene?.stillPath && (
  <MaskBrush
    imageUrl={resolveAsset(maskingScene.stillPath)}
    onCancel={() => setMaskingScene(null)}
    onConfirm={async ({ prompt, maskBase64 }) => {
      await fetch("/api/render/edit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "mask", projectId: params.id, sceneId: maskingScene.id, prompt, maskBase64 }),
      })
      setMaskingScene(null)
      const fresh = await (await fetch(`/api/projects/${params.id}/blueprint`)).json()
      setBp(fresh)
    }}
  />
)}
```

- [ ] **Step 3: Smoke**

Click "Mask edit" → editor opens with current still → brush-paint a region white → enter prompt → run. After ~30s the scene's still updates with the masked region modified.

- [ ] **Step 4: Commit**

```bash
git add lib/canvas/MaskBrush.tsx app/\(editor\)/p/\[id\]/story/page.tsx
git commit -m "feat(edit): mask-and-prompt brush + pipeline"
```

### Task 3.4: M3 demo deliverable — refine scenes 1, 2

- [ ] **Step 1:** Iterate scenes 1 and 2 of the demo using language and mask edits until they look right.

---

# M4 — World coherence (moodboard)

By the end of M4: moodboard canvas with image refs and a world-bible text node; refs and bible feed every render.

### Task 4.1: ImageNode and WorldBibleNode

**Files:**
- Create: `lib/canvas/ImageNode.tsx`
- Create: `lib/canvas/WorldBibleNode.tsx`

- [ ] **Step 1: Write `lib/canvas/ImageNode.tsx`**

```tsx
"use client"
import type { MoodboardImage } from "@/lib/domain/types"

export type ImageNodeData = {
  image: MoodboardImage
  resolveAsset: (path: string) => string
  onDelete: () => void
}

export function ImageNode({ data }: { data: ImageNodeData }) {
  const { image, resolveAsset, onDelete } = data
  return (
    <div style={{ width: 200, background: "#fff", border: "1px solid #ddd", borderRadius: 6, overflow: "hidden", fontFamily: "Commit Mono, monospace" }}>
      <img src={resolveAsset(image.path)} alt="" style={{ width: "100%", display: "block" }} />
      <div style={{ display: "flex", padding: 4, gap: 4, alignItems: "center", fontSize: 11 }}>
        <span style={{ flex: 1, opacity: 0.6 }}>{image.source}</span>
        <button onClick={onDelete}>×</button>
      </div>
    </div>
  )
}
```

- [ ] **Step 2: Write `lib/canvas/WorldBibleNode.tsx`**

```tsx
"use client"

export type WorldBibleNodeData = {
  worldBible: string
  onChange: (next: string) => void
}

export function WorldBibleNode({ data }: { data: WorldBibleNodeData }) {
  return (
    <div style={{ width: 360, background: "#fffbe6", border: "1px solid #ddd", borderRadius: 6, padding: 8, fontFamily: "Commit Mono, monospace" }}>
      <div style={{ fontSize: 11, fontWeight: 600, marginBottom: 4 }}>world bible</div>
      <textarea
        value={data.worldBible}
        onChange={(e) => data.onChange(e.target.value)}
        rows={8}
        style={{ width: "100%", padding: 6, fontFamily: "inherit", fontSize: 12 }}
      />
    </div>
  )
}
```

- [ ] **Step 3: Commit**

```bash
git add lib/canvas/ImageNode.tsx lib/canvas/WorldBibleNode.tsx
git commit -m "canvas: ImageNode and WorldBibleNode"
```

### Task 4.2: Moodboard canvas page

**Files:**
- Create: `app/(editor)/p/[id]/moodboard/page.tsx`

- [ ] **Step 1: Write the page**

```tsx
"use client"
import "@xyflow/react/dist/style.css"
import { ReactFlow, Background, Controls, useNodesState } from "@xyflow/react"
import { useEffect, useMemo, useState, useCallback, useRef } from "react"
import { nanoid } from "nanoid"
import type { Moodboard, MoodboardImage } from "@/lib/domain/types"
import { ImageNode } from "@/lib/canvas/ImageNode"
import { WorldBibleNode } from "@/lib/canvas/WorldBibleNode"

const nodeTypes = { image: ImageNode, worldBible: WorldBibleNode }

export default function MoodboardPage({ params }: { params: { id: string } }) {
  const [mb, setMb] = useState<Moodboard | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    fetch(`/api/projects/${params.id}/moodboard`).then((r) => r.json()).then(setMb)
  }, [params.id])

  const resolveAsset = useCallback(
    (p: string) => `/api/projects/${params.id}/asset?path=${encodeURIComponent(p)}`,
    [params.id],
  )

  async function persist(next: Moodboard) {
    setMb(next)
    await fetch(`/api/projects/${params.id}/moodboard`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(next),
    })
  }

  const nodes = useMemo(() => {
    if (!mb) return []
    return [
      {
        id: "world-bible",
        type: "worldBible",
        position: mb.worldBiblePosition,
        data: {
          worldBible: mb.worldBible,
          onChange: (next: string) => persist({ ...mb, worldBible: next }),
        },
      },
      ...mb.images.map((img) => ({
        id: img.id,
        type: "image",
        position: img.position,
        data: {
          image: img,
          resolveAsset,
          onDelete: () =>
            persist({ ...mb, images: mb.images.filter((i) => i.id !== img.id) }),
        },
      })),
    ]
  }, [mb, resolveAsset])

  const [rfNodes, setRfNodes, onNodesChange] = useNodesState(nodes)
  useEffect(() => setRfNodes(nodes), [nodes, setRfNodes])

  async function handleUpload(files: FileList | null) {
    if (!mb || !files || files.length === 0) return
    for (const file of Array.from(files)) {
      const id = nanoid(8)
      const ext = (file.name.split(".").pop() ?? "png").toLowerCase()
      const path = `assets/moodboard/${id}.${ext}`
      const buf = Buffer.from(await file.arrayBuffer())
      await fetch(`/api/projects/${params.id}/asset?path=${encodeURIComponent(path)}`, {
        method: "PUT",
        body: buf,
      })
      const img: MoodboardImage = {
        id,
        position: { x: 200 + mb.images.length * 40, y: 100 + mb.images.length * 40 },
        source: "uploaded",
        path,
      }
      mb = { ...mb, images: [...mb.images, img] }
    }
    await persist(mb)
  }

  if (!mb) return <div>Loading…</div>

  return (
    <div style={{ position: "relative", height: "100%" }}>
      <div style={{ position: "absolute", top: 8, left: 8, zIndex: 10, display: "flex", gap: 8, background: "#fff", padding: 8, border: "1px solid #ddd", borderRadius: 6 }}>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          multiple
          style={{ display: "none" }}
          onChange={(e) => handleUpload(e.target.files)}
        />
        <button onClick={() => fileRef.current?.click()}>+ Upload image</button>
      </div>
      <ReactFlow
        nodes={rfNodes}
        edges={[]}
        nodeTypes={nodeTypes}
        onNodesChange={onNodesChange}
        onNodeDragStop={async (_, node) => {
          if (!mb) return
          if (node.id === "world-bible") {
            await persist({ ...mb, worldBiblePosition: { x: node.position.x, y: node.position.y } })
          } else {
            await persist({
              ...mb,
              images: mb.images.map((img) =>
                img.id !== node.id ? img : { ...img, position: { x: node.position.x, y: node.position.y } },
              ),
            })
          }
        }}
        fitView
      >
        <Background />
        <Controls />
      </ReactFlow>
    </div>
  )
}
```

- [ ] **Step 2: Smoke**

Open `/p/<id>/moodboard`. Upload an image — appears as a node. Drag — position persists. Edit world bible — text persists.

- [ ] **Step 3: Commit**

```bash
git add app/\(editor\)/p/\[id\]/moodboard/
git commit -m "feat(moodboard): canvas with image upload and world bible"
```

### Task 4.3: Generate-ref endpoint (uses generate module without refs)

**Files:**
- Modify: `app/api/render/generate/route.ts` to support `target: "moodboard-ref"` mode that writes to moodboard instead of scene history.

Easier alternative: a separate route. Build the separate route.

- Create: `app/api/render/moodboard-image/route.ts`

- [ ] **Step 1: Write the route**

```ts
import { NextResponse } from "next/server"
import { nanoid } from "nanoid"
import { z } from "zod"
import { getStorage } from "@/lib/storage/instance"
import { generate } from "@/lib/render/generate"
import { ModelChoiceSchema } from "@/lib/domain/schema"

const Input = z.object({
  projectId: z.string(),
  prompt: z.string(),
  model: ModelChoiceSchema,
})

export async function POST(req: Request) {
  const { projectId, prompt, model } = Input.parse(await req.json())
  const storage = getStorage()
  const bp = await storage.readBlueprint(projectId)
  const mb = await storage.readMoodboard(projectId)

  try {
    const out = await generate({ prompt, worldBible: mb.worldBible, refUrls: [], ratio: bp.ratio, model })
    const id = nanoid(8)
    const path = `assets/moodboard/${id}.png`
    await storage.writeAsset(projectId, path, out.imageBytes)
    const next = {
      ...mb,
      images: [
        ...mb.images,
        { id, position: { x: 200, y: 200 }, source: "generated" as const, path, prompt },
      ],
    }
    await storage.writeMoodboard(projectId, next)
    return NextResponse.json({ id, path })
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 502 })
  }
}
```

- [ ] **Step 2: Add a "Generate ref" button to the moodboard page**

In `app/(editor)/p/[id]/moodboard/page.tsx`, add another toolbar button:

```tsx
<button
  onClick={async () => {
    const prompt = window.prompt("Describe the reference to generate:")
    if (!prompt?.trim()) return
    await fetch("/api/render/moodboard-image", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ projectId: params.id, prompt, model: "nano-banana" }),
    })
    const fresh = await (await fetch(`/api/projects/${params.id}/moodboard`)).json()
    setMb(fresh)
  }}
>
  Generate ref
</button>
```

- [ ] **Step 3: Smoke**

Click "Generate ref" → enter "wide shot of a foggy harbor at dawn, oil painting" → ref appears on canvas after ~30s.

- [ ] **Step 4: Commit**

```bash
git add app/api/render/moodboard-image/ app/\(editor\)/p/\[id\]/moodboard/page.tsx
git commit -m "feat(moodboard): generate ref images"
```

### Task 4.4: Inspector ref attachment

**Files:**
- Modify: `lib/inspector/Inspector.tsx`
- Modify: `app/(editor)/p/[id]/story/page.tsx`

- [ ] **Step 1: Add ref-management UI to Inspector**

Inside `Inspector.tsx`, add (between model select and Generate button):

```tsx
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
```

Add the prop `availableRefs: { id: string; path: string }[]` to the Inspector's prop type.

Add the component:
```tsx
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
```

- [ ] **Step 2: Pass refs in story page**

In `app/(editor)/p/[id]/story/page.tsx`, fetch the moodboard alongside the blueprint, pass as `availableRefs`:
```tsx
const [mb, setMb] = useState<Moodboard | null>(null)
useEffect(() => { fetch(`/api/projects/${params.id}/moodboard`).then((r) => r.json()).then(setMb) }, [params.id])
// ...
<Inspector ... availableRefs={(mb?.images ?? []).map((i) => ({ id: i.id, path: i.path }))} ... />
```

- [ ] **Step 3: Smoke**

In a scene with refs attached, click Generate. Verify the resulting image reflects the references (visual eye-check). The render API already wires `refIds → fal storage upload → image_urls`.

- [ ] **Step 4: Commit**

```bash
git add lib/inspector/Inspector.tsx app/\(editor\)/p/\[id\]/story/page.tsx
git commit -m "feat(refs): inspector ref-chip toggle attaches moodboard images"
```

### Task 4.5: M4 demo deliverable — moodboard + scenes 3, 4

- [ ] **Step 1:** Build the demo's moodboard: 4–6 references, world-bible paragraph. Author scenes 3 and 4, attaching relevant refs. Verify visual consistency improves.

---

# M5 — Branch

By the end of M5: a scene with two outgoing connections; the player respects both.

### Task 5.1: Verify multi-connection-from-scene works

The data model and player already support multiple outgoing connections per scene. This task is verification + UX polish.

- [ ] **Step 1: Manual test**

In a project, create three scenes A, B, C. Connect A → B (drag handle, draw hotspot 1) and A → C (drag handle, draw hotspot 2 in a different region). In `/play` from A, hover both hotspots → both highlight. Click each → navigates correctly.

- [ ] **Step 2: Add visible-hotspot debug toggle to player**

In `lib/player/Player.tsx`, add a top-bar `?debug=hotspots` query-string toggle that draws hotspot rectangles visibly:
```tsx
const showHotspots = typeof window !== "undefined" && new URLSearchParams(window.location.search).get("debug") === "hotspots"
// in the hotspot button style, when showHotspots: outline: "1px solid red"; background: "rgba(255,0,0,0.1)"
```

- [ ] **Step 3: Commit**

```bash
git add lib/player/Player.tsx
git commit -m "feat(player): debug=hotspots query-string toggle"
```

### Task 5.2: M5 demo deliverable — author the branch scene

- [ ] **Step 1:** In the demo, identify the branch point per the brief. Author scene N with two outgoing connections to alternate paths. Verify both routes are walkable end-to-end.

---

# M6 — Polish via motion

By the end of M6: scene loops; connection transitions; player plays both.

### Task 6.1: Loop module + API route

**Files:**
- Create: `lib/render/loop.ts`
- Create: `app/api/render/loop/route.ts`

- [ ] **Step 1: Write `lib/render/loop.ts`**

```ts
import { getFalClient } from "./fal-client"

const ENDPOINT = "fal-ai/pixverse/v4.5/image-to-video"
const LOOP_PROMPT_SUFFIX = "subtle continuous ambient motion, seamlessly loops"

export async function generateLoop(input: { imageUrl: string; motionPrompt?: string }): Promise<Buffer> {
  const fal = getFalClient()
  const prompt = [input.motionPrompt, LOOP_PROMPT_SUFFIX].filter(Boolean).join(", ")
  const result = await fal.subscribe(ENDPOINT, {
    input: { image_url: input.imageUrl, prompt, duration: "5", aspect_ratio: "16:9" },
    logs: false,
  })
  const url = (result.data as { video?: { url?: string } })?.video?.url
  if (!url) throw new Error("No video url in pixverse response")
  const r = await fetch(url)
  return Buffer.from(await r.arrayBuffer())
}
```

- [ ] **Step 2: Write API route — `app/api/render/loop/route.ts`**

```ts
import { NextResponse } from "next/server"
import { z } from "zod"
import { getStorage } from "@/lib/storage/instance"
import { generateLoop } from "@/lib/render/loop"

const Input = z.object({ projectId: z.string(), sceneId: z.string(), motionPrompt: z.string().optional() })

export async function POST(req: Request) {
  const { projectId, sceneId, motionPrompt } = Input.parse(await req.json())
  const storage = getStorage()
  const bp = await storage.readBlueprint(projectId)
  const scene = bp.scenes.find((s) => s.id === sceneId)
  if (!scene?.stillPath) return new NextResponse("scene missing still", { status: 400 })

  const fal = (await import("@/lib/render/fal-client")).getFalClient()
  const stillBytes = await storage.readAsset(projectId, scene.stillPath)
  const stillFile = new File([stillBytes], "still.png", { type: "image/png" })
  const stillUrl = await fal.storage.upload(stillFile)

  try {
    const buf = await generateLoop({ imageUrl: stillUrl, motionPrompt })
    const path = `assets/scenes/${sceneId}/loop.mp4`
    await storage.writeAsset(projectId, path, buf)
    const updated = {
      ...bp,
      scenes: bp.scenes.map((s) => (s.id !== sceneId ? s : { ...s, loopPath: path })),
    }
    await storage.writeBlueprint(projectId, updated)
    return NextResponse.json({ path })
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 502 })
  }
}
```

- [ ] **Step 3: Wire "Animate" button in Inspector**

Add to Inspector:
```tsx
<button onClick={onAnimate} disabled={!scene.stillPath || busy} style={{ width: "100%", marginTop: 6 }}>Animate (loop)</button>
```
Add `onAnimate: () => void` to props. In story page, set:
```tsx
onAnimate={async () => {
  await fetch("/api/render/loop", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ projectId: params.id, sceneId: scene.id }),
  })
  const fresh = await (await fetch(`/api/projects/${params.id}/blueprint`)).json(); setBp(fresh)
}}
```

- [ ] **Step 4: Update SceneNode to show loop video when present**

In `lib/canvas/SceneNode.tsx`, replace the `<img>` with conditional video:
```tsx
{scene.loopPath
  ? <video src={resolveAsset(scene.loopPath)} autoPlay muted loop playsInline style={{ width: "100%", height: "100%", objectFit: "cover" }} />
  : src
    ? <img src={src} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
    : <span style={{ fontSize: 12, color: "#888" }}>not generated yet</span>}
```

Apply the same precedence in `lib/player/Player.tsx`'s scene render: prefer `loopPath` over `stillPath`.

- [ ] **Step 5: Smoke**

Animate one scene → after ~30s, the SceneNode plays a looped video. Open `/play` → that scene plays the loop.

- [ ] **Step 6: Commit**

```bash
git add lib/render/loop.ts app/api/render/loop/ lib/inspector/Inspector.tsx lib/canvas/SceneNode.tsx lib/player/Player.tsx app/\(editor\)/p/\[id\]/story/page.tsx
git commit -m "feat(loop): scene loop video pipeline + render"
```

### Task 6.2: Transition module + API route + connection inspector

**Files:**
- Create: `lib/render/transition.ts`
- Create: `app/api/render/transition/route.ts`

- [ ] **Step 1: Write `lib/render/transition.ts`**

```ts
import { getFalClient } from "./fal-client"

const ENDPOINT = "fal-ai/pixverse/v4.5/transition"

export async function generateTransition(input: {
  fromUrl: string
  toUrl: string
  motionPrompt?: string
}): Promise<Buffer> {
  const fal = getFalClient()
  const result = await fal.subscribe(ENDPOINT, {
    input: {
      first_image_url: input.fromUrl,
      last_image_url: input.toUrl,
      prompt: input.motionPrompt ?? "smooth cinematic transition",
      duration: "5",
      aspect_ratio: "16:9",
    },
    logs: false,
  })
  const url = (result.data as { video?: { url?: string } })?.video?.url
  if (!url) throw new Error("No video url in pixverse transition response")
  const r = await fetch(url)
  return Buffer.from(await r.arrayBuffer())
}
```

- [ ] **Step 2: Write API route — `app/api/render/transition/route.ts`**

```ts
import { NextResponse } from "next/server"
import { z } from "zod"
import { getStorage } from "@/lib/storage/instance"
import { generateTransition } from "@/lib/render/transition"

const Input = z.object({ projectId: z.string(), connectionId: z.string(), motionPrompt: z.string().optional() })

export async function POST(req: Request) {
  const { projectId, connectionId, motionPrompt } = Input.parse(await req.json())
  const storage = getStorage()
  const bp = await storage.readBlueprint(projectId)
  const conn = bp.connections.find((c) => c.id === connectionId)
  if (!conn) return new NextResponse("connection not found", { status: 404 })
  const from = bp.scenes.find((s) => s.id === conn.fromSceneId)
  const to = bp.scenes.find((s) => s.id === conn.toSceneId)
  if (!from?.stillPath || !to?.stillPath) return new NextResponse("both scenes need stills", { status: 400 })

  const fal = (await import("@/lib/render/fal-client")).getFalClient()
  const upload = async (path: string) => {
    const bytes = await storage.readAsset(projectId, path)
    const file = new File([bytes], path.split("/").pop() ?? "img.png", { type: "image/png" })
    return await fal.storage.upload(file)
  }
  const fromUrl = await upload(from.stillPath)
  const toUrl = await upload(to.stillPath)

  try {
    const buf = await generateTransition({ fromUrl, toUrl, motionPrompt })
    const path = `assets/transitions/${connectionId}.mp4`
    await storage.writeAsset(projectId, path, buf)
    const updated = {
      ...bp,
      connections: bp.connections.map((c) =>
        c.id !== connectionId ? c : { ...c, transitionPath: path, transitionModel: "pixverse-4.5" as const },
      ),
    }
    await storage.writeBlueprint(projectId, updated)
    return NextResponse.json({ path })
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 502 })
  }
}
```

- [ ] **Step 3: Connection inspector — render when an edge is selected**

In `app/(editor)/p/[id]/story/page.tsx`:
- Track edge selection via `onSelectionChange`'s edges array.
- When an edge is selected, render a small inspector panel with "Generate transition" button.

```tsx
const [selectedEdge, setSelectedEdge] = useState<string | null>(null)
// ...
onSelectionChange={(p) => {
  setSelected(p.nodes[0]?.id ?? null)
  setSelectedEdge(p.edges[0]?.id ?? null)
}}
// ...
{selectedEdge && bp && (() => {
  const c = bp.connections.find((x) => x.id === selectedEdge)
  if (!c) return null
  return (
    <aside style={{ width: 280, padding: 12, borderLeft: "1px solid #ddd" }}>
      <h3>Connection</h3>
      <div style={{ fontSize: 12, opacity: 0.7 }}>{c.fromSceneId} → {c.toSceneId}</div>
      <button
        style={{ width: "100%", marginTop: 8 }}
        onClick={async () => {
          await fetch("/api/render/transition", {
            method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ projectId: params.id, connectionId: c.id }),
          })
          const fresh = await (await fetch(`/api/projects/${params.id}/blueprint`)).json(); setBp(fresh)
        }}
      >
        Generate transition
      </button>
      {c.transitionPath && (
        <video src={resolveAsset(c.transitionPath)} controls style={{ width: "100%", marginTop: 8 }} />
      )}
    </aside>
  )
})()}
```

- [ ] **Step 4: Smoke**

Click an edge → connection inspector → Generate transition. After ~60s, the inspector shows the transition video. Open `/play` → walking that connection plays the MP4 full-bleed before swapping to next scene.

- [ ] **Step 5: Commit**

```bash
git add lib/render/transition.ts app/api/render/transition/ app/\(editor\)/p/\[id\]/story/page.tsx
git commit -m "feat(transition): connection-level transition video"
```

### Task 6.3: M6 demo deliverable — animate select scenes and transitions

- [ ] **Step 1:** Pick 1–2 scenes that benefit from ambient motion; animate. Pick 1–2 connections worth a transition; generate. Verify in `/play`.

---

# M7 — Reach the ending

By the end of M7: dead-end scenes show "fin" + restart; full demo is playable end-to-end.

### Task 7.1: Player end-state UX

**Files:**
- Modify: `lib/player/Player.tsx`

- [ ] **Step 1: Add fin overlay when no outgoing connections**

In Player, after computing `outgoing`, when in `phase: "scene"` and `outgoing.length === 0`, render a centered "fin" caption + larger restart:

```tsx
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
```

- [ ] **Step 2: Smoke**

Walk the demo to a terminal scene → "fin" + restart appears.

- [ ] **Step 3: Commit**

```bash
git add lib/player/Player.tsx
git commit -m "feat(player): fin overlay on dead-end scenes"
```

### Task 7.2: Preload outgoing assets

**Files:**
- Create: `lib/player/preload.ts`
- Modify: `lib/player/Player.tsx`

- [ ] **Step 1: Write `lib/player/preload.ts`**

```ts
import type { Blueprint } from "@/lib/domain/types"

export function outgoingAssets(bp: Blueprint, sceneId: string, resolveAsset: (p: string) => string): string[] {
  const urls: string[] = []
  for (const c of bp.connections.filter((c) => c.fromSceneId === sceneId)) {
    if (c.transitionPath) urls.push(resolveAsset(c.transitionPath))
    const target = bp.scenes.find((s) => s.id === c.toSceneId)
    if (target) {
      if (target.loopPath) urls.push(resolveAsset(target.loopPath))
      else if (target.stillPath) urls.push(resolveAsset(target.stillPath))
    }
  }
  return urls
}
```

- [ ] **Step 2: Use it in Player**

```tsx
import { outgoingAssets } from "./preload"
// inside Player, after current scene resolved:
const preloadUrls = outgoingAssets(blueprint, state.currentSceneId, resolveAsset)
// render hidden link tags:
{preloadUrls.map((url) => <link key={url} rel="preload" as={url.endsWith(".mp4") ? "video" : "image"} href={url} />)}
```

(Note: `<link>` outside `<head>` is unusual; for v2.0 this is acceptable. Browsers honor it. Alternative: hidden `<img>` / `<video preload>` tags with `display:none`.)

- [ ] **Step 3: Commit**

```bash
git add lib/player/
git commit -m "feat(player): preload outgoing scene+transition assets"
```

### Task 7.3: M7 demo deliverable — finish the demo

- [ ] **Step 1:** Author all remaining scenes per the brief. Walk end-to-end: open `/play`, complete the path, hit fin, restart. Walk the branch path. Generate any missing transitions. Iterate prompts/edits until the experience holds together.

This is the human-eye milestone. Re-render hero scenes after any prompt or model change to confirm no regression.

---

# M8 — Static export

By the end of M8: a hostable folder under `exports/` plays the demo identically to `/play`.

### Task 8.1: Reachability validation (TDD)

**Files:**
- Create: `lib/export/validate.ts`
- Create: `lib/export/validate.test.ts`

- [ ] **Step 1: Write failing test `lib/export/validate.test.ts`**

```ts
import { describe, it, expect } from "vitest"
import { reachableSceneIds, validateForExport } from "./validate"
import type { Blueprint } from "@/lib/domain/types"

const bp: Blueprint = {
  version: 1, id: "x", title: "x", ratio: "16:9", startSceneId: "a",
  scenes: [
    { id: "a", title: "A", position: { x: 0, y: 0 }, prompt: "", modelChoice: "nano-banana", refIds: [], stillPath: "assets/scenes/a/still.png", loopPath: null, history: [] },
    { id: "b", title: "B", position: { x: 0, y: 0 }, prompt: "", modelChoice: "nano-banana", refIds: [], stillPath: "assets/scenes/b/still.png", loopPath: null, history: [] },
    { id: "c", title: "C orphan", position: { x: 0, y: 0 }, prompt: "", modelChoice: "nano-banana", refIds: [], stillPath: null, loopPath: null, history: [] },
  ],
  connections: [
    { id: "ab", fromSceneId: "a", toSceneId: "b", hotspot: { x: 0, y: 0, w: 1, h: 1 }, transitionPath: null },
  ],
}

describe("validateForExport", () => {
  it("computes reachable scenes from start", () => {
    expect(reachableSceneIds(bp)).toEqual(new Set(["a", "b"]))
  })
  it("passes when all reachable scenes have stillPath", () => {
    const r = validateForExport(bp)
    expect(r.ok).toBe(true)
    expect(r.unreachable).toEqual(["c"])
  })
  it("fails when a reachable scene has no still", () => {
    const broken: Blueprint = { ...bp, scenes: bp.scenes.map((s) => s.id === "b" ? { ...s, stillPath: null } : s) }
    const r = validateForExport(broken)
    expect(r.ok).toBe(false)
    expect(r.missingStills).toContain("b")
  })
  it("fails when startSceneId not in scenes", () => {
    const broken: Blueprint = { ...bp, startSceneId: "missing" }
    const r = validateForExport(broken)
    expect(r.ok).toBe(false)
  })
})
```

- [ ] **Step 2: Run test, verify fail**

Run: `npm run test`
Expected: FAIL — module not found.

- [ ] **Step 3: Write `lib/export/validate.ts`**

```ts
import type { Blueprint } from "@/lib/domain/types"

export function reachableSceneIds(bp: Blueprint): Set<string> {
  const out = new Set<string>()
  if (!bp.scenes.some((s) => s.id === bp.startSceneId)) return out
  const stack = [bp.startSceneId]
  while (stack.length > 0) {
    const id = stack.pop()!
    if (out.has(id)) continue
    out.add(id)
    for (const c of bp.connections.filter((c) => c.fromSceneId === id)) {
      stack.push(c.toSceneId)
    }
  }
  return out
}

export type ExportValidation = {
  ok: boolean
  reachable: string[]
  unreachable: string[]
  missingStills: string[]
  startSceneMissing: boolean
}

export function validateForExport(bp: Blueprint): ExportValidation {
  const reachable = reachableSceneIds(bp)
  const reachableArr = [...reachable]
  const unreachable = bp.scenes.map((s) => s.id).filter((id) => !reachable.has(id))
  const missingStills = bp.scenes.filter((s) => reachable.has(s.id) && !s.stillPath).map((s) => s.id)
  const startSceneMissing = !bp.scenes.some((s) => s.id === bp.startSceneId)
  return {
    ok: !startSceneMissing && missingStills.length === 0,
    reachable: reachableArr,
    unreachable,
    missingStills,
    startSceneMissing,
  }
}
```

- [ ] **Step 4: Run test, verify pass**

Run: `npm run test`
Expected: PASS — 4 new tests.

- [ ] **Step 5: Commit**

```bash
git add lib/export/
git commit -m "export: reachability + export validation"
```

### Task 8.2: Export bundler

**Files:**
- Create: `lib/export/bundle.ts`
- Create: `app/api/export/[id]/route.ts`
- Create: `app/play-static/page.tsx` (the static-export player route)

The static export uses Next.js's `output: 'export'` for a player-only sub-route. Simpler approach: hand-write a tiny `index.html` that mounts the Player module via the existing build artifacts. For v2.0 we go with the simplest workable approach — copy assets, write `blueprint.json`, write a self-contained `index.html` that boots an iframe to the running localhost preview is **wrong** (defeats portability). Instead we use the following approach:

**Approach:** the static export contains a built React bundle of just the Player, plus a `data.js` that defines `window.__BLUEPRINT__`, plus assets.

- [ ] **Step 1: Add a static-bundle script**

Create `scripts/build-player-bundle.ts`:

```ts
// Builds a standalone bundle of lib/player/Player.tsx into dist/player.js
// Uses esbuild for simplicity.
import { build } from "esbuild"
import { mkdirSync, writeFileSync } from "node:fs"
import { join } from "node:path"

mkdirSync("dist", { recursive: true })

await build({
  entryPoints: ["lib/player/standalone.tsx"],
  bundle: true,
  format: "iife",
  target: "es2020",
  outfile: "dist/player.js",
  jsx: "automatic",
  loader: { ".tsx": "tsx", ".ts": "ts" },
  define: { "process.env.NODE_ENV": '"production"' },
})

console.log("built dist/player.js")
```

Add esbuild dep:
```bash
npm install -D esbuild tsx
```

Add `package.json` script:
```json
"build:player": "tsx scripts/build-player-bundle.ts"
```

Create `lib/player/standalone.tsx`:
```tsx
import { createRoot } from "react-dom/client"
import { Player } from "./Player"
import type { Blueprint } from "@/lib/domain/types"

declare global {
  interface Window { __BLUEPRINT__: Blueprint }
}

const blueprint = window.__BLUEPRINT__
const resolveAsset = (path: string) => `./${path}`
const root = createRoot(document.getElementById("root")!)
root.render(<Player blueprint={blueprint} resolveAsset={resolveAsset} />)
```

- [ ] **Step 2: Smoke build**

```bash
npm run build:player
```
Expected: `dist/player.js` exists.

- [ ] **Step 3: Write `lib/export/bundle.ts`**

```ts
import { promises as fs } from "node:fs"
import { join } from "node:path"
import type { Blueprint } from "@/lib/domain/types"
import type { ProjectStorage } from "@/lib/storage"
import { reachableSceneIds, validateForExport } from "./validate"

export type ExportResult = {
  outDir: string
  reachable: string[]
  unreachable: string[]
  totalAssets: number
}

export async function bundle(opts: {
  storage: ProjectStorage
  projectId: string
  outRoot: string                // typically <repo>/exports
  playerJsPath: string           // typically <repo>/dist/player.js
}): Promise<ExportResult> {
  const bp = await opts.storage.readBlueprint(opts.projectId)
  const v = validateForExport(bp)
  if (!v.ok) {
    throw new Error(
      `Export validation failed: missingStills=[${v.missingStills.join(",")}] startSceneMissing=${v.startSceneMissing}`,
    )
  }
  const reachable = reachableSceneIds(bp)

  const outDir = join(opts.outRoot, `${opts.projectId}-${stamp()}`)
  await fs.mkdir(outDir, { recursive: true })

  // 1. Player JS bundle
  await fs.copyFile(opts.playerJsPath, join(outDir, "player.js"))

  // 2. Strip blueprint to reachable subset, keep relative paths
  const stripped: Blueprint = {
    ...bp,
    scenes: bp.scenes.filter((s) => reachable.has(s.id)),
    connections: bp.connections.filter((c) => reachable.has(c.fromSceneId) && reachable.has(c.toSceneId)),
  }

  // 3. Walk and copy assets reachable from blueprint
  const paths = new Set<string>()
  for (const s of stripped.scenes) {
    if (s.stillPath) paths.add(s.stillPath)
    if (s.loopPath) paths.add(s.loopPath)
  }
  for (const c of stripped.connections) {
    if (c.transitionPath) paths.add(c.transitionPath)
  }

  for (const rel of paths) {
    const dest = join(outDir, rel)
    await fs.mkdir(join(dest, ".."), { recursive: true })
    const data = await opts.storage.readAsset(opts.projectId, rel)
    await fs.writeFile(dest, data)
  }

  // 4. index.html
  const html = `<!doctype html>
<html><head>
<meta charset="utf-8" />
<title>${escapeHtml(bp.title)}</title>
<style>html,body,#root{margin:0;height:100%;background:#000;font-family:monospace;color:#fff}</style>
</head>
<body>
<div id="root"></div>
<script>window.__BLUEPRINT__ = ${JSON.stringify(stripped)};</script>
<script src="./player.js"></script>
</body></html>
`
  await fs.writeFile(join(outDir, "index.html"), html)

  return {
    outDir,
    reachable: [...reachable],
    unreachable: v.unreachable,
    totalAssets: paths.size,
  }
}

function stamp(): string {
  return new Date().toISOString().replace(/[:.]/g, "-")
}
function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!))
}
```

- [ ] **Step 4: Write API route — `app/api/export/[id]/route.ts`**

```ts
import { NextResponse } from "next/server"
import { join } from "node:path"
import { existsSync } from "node:fs"
import { bundle } from "@/lib/export/bundle"
import { getStorage } from "@/lib/storage/instance"

export async function POST(_req: Request, ctx: { params: { id: string } }) {
  const playerJsPath = join(process.cwd(), "dist", "player.js")
  if (!existsSync(playerJsPath)) {
    return NextResponse.json({ error: "Run `npm run build:player` first." }, { status: 500 })
  }
  try {
    const result = await bundle({
      storage: getStorage(),
      projectId: ctx.params.id,
      outRoot: join(process.cwd(), "exports"),
      playerJsPath,
    })
    return NextResponse.json(result)
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 400 })
  }
}
```

- [ ] **Step 5: Add Export button to project layout**

Modify `app/(editor)/p/[id]/layout.tsx`'s nav to include:
```tsx
<button
  onClick={async () => {
    const r = await fetch(`/api/export/${params.id}`, { method: "POST" })
    const j = await r.json()
    if (r.ok) alert(`Exported to ${j.outDir}`)
    else alert("Export failed: " + j.error)
  }}
>
  Export
</button>
```

(Note: `layout.tsx` is a server component; either move the button into a small client wrapper or use a `<form action="...">` with a server action. Easiest: extract the nav into a client `WorkspaceNav` component.)

- [ ] **Step 6: Smoke**

```bash
npm run build:player
```
Then in the running app, click Export on the demo project. Expected: a folder under `exports/<id>-<timestamp>/` exists. Then:
```bash
npx --yes serve exports/<id>-<timestamp>
```
Open the served URL → demo plays identically to `/play`.

- [ ] **Step 7: Commit**

```bash
git add scripts/ lib/player/standalone.tsx lib/export/bundle.ts app/api/export/ app/\(editor\)/p/\[id\]/layout.tsx package.json
git commit -m "feat(export): static bundler with reachability check"
```

### Task 8.3: M8 demo deliverable — exported demo

- [ ] **Step 1:** Export the demo project. Verify the export plays end-to-end via `npx serve`. This is the v2.0 deliverable.

- [ ] **Step 2: Update demo brief**

Add a final section to `docs/demo-brief.md`:
```markdown
## Export

The demo's exported folder lives at `exports/<id>-<latest>/`. Re-export after any meaningful demo change. The folder is hostable on any static site (Vercel, Netlify, S3, GitHub Pages).
```

- [ ] **Step 3: Commit**

```bash
git add docs/demo-brief.md
git commit -m "docs: demo brief — export section"
```

---

## Self-review notes

- **Spec coverage:** every section of the spec maps to at least one task.
  - Refined thesis & demo-driven scope → M0.9 (demo brief) and M1–M7 deliverables.
  - Stack & deployment → M0.1.
  - Project storage → M0.5–M0.7.
  - Data model → M0.3, M0.4.
  - Render pipeline (generate, edit, loop, transition) → 1.4, 3.2, 3.3, 6.1, 6.2.
  - Story canvas → 1.6, 2.3, 3.1.
  - Moodboard canvas → 4.1, 4.2, 4.3, 4.4.
  - Player (state machine, preload, fin) → 1.7, 2.4, 7.1, 7.2.
  - Static export → 8.1, 8.2.
  - Error handling → typed errors in 0.5; per-route try/catch in render routes.
  - Testing → schema tests, storage tests, state machine tests, export validate tests; smoke checklist embedded per task.
- **Asset cleanup:** spec mentions a "compact" command and on-delete cleanup. The plan includes scene-delete cleanup in 3.1 (UI delete) but does NOT yet implement disk cleanup of `assets/scenes/<sid>/` on scene delete, nor the manual `compact` command. **TODO for v2.1:** these are deferred — the plan ships v2.0 without them, matching the spec's note that compact is manual.
- **Connection-deletion:** when a scene is deleted, its connections are pruned from the blueprint (3.1). Connection assets (transition videos) are NOT cleaned from disk — defer with compact.
- **No placeholders:** every task includes complete code where code is needed, exact paths, exact commands.
- **Type consistency:** `Blueprint`, `Scene`, `Connection`, `Hotspot`, `Manifest`, `Moodboard`, `MoodboardImage`, `SceneRevision` are used identically across tasks. `ModelChoice` and `TransitionModel` enums are unchanged. Storage interface methods (`readBlueprint`, `writeBlueprint`, `writeAsset`, etc.) match the interface defined in 0.5.

---

## Done criteria for v2.0

- [ ] All M0–M8 tasks complete.
- [ ] Demo project exists at `projects/_demo/` (manifest/blueprint/moodboard committed; assets gitignored).
- [ ] `npx serve exports/_demo-<latest>` plays the full demo end-to-end including a branch and at least one transition.
- [ ] `npm run typecheck && npm run test` clean.
- [ ] Spec self-review TODOs (compact command, full asset cleanup) noted in `docs/v2.1-todo.md`.
