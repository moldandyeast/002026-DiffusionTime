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
