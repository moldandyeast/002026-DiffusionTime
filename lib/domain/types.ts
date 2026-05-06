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
