import { join } from "node:path"
import { NodeFsProjectStorage } from "./node-fs"
import type { ProjectStorage } from "./index"

const ROOT = join(process.cwd(), "projects")

let instance: ProjectStorage | null = null

export function getStorage(): ProjectStorage {
  if (!instance) instance = new NodeFsProjectStorage(ROOT)
  return instance
}
