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
