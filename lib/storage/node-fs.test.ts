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
