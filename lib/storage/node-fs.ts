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
