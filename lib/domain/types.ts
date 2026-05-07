export type Ratio = "1:1" | "4:3" | "16:9"

export type ModelChoice = "nano-banana" | "flux-2-pro-edit" | "gpt-image-2" | "flux-pro" | "flux-ultra"

export type TransitionModel = "pixverse-4.5" | "kling-1.6-pro" | "seedance-pro" | "vidu-q1"

export type Position = { x: number; y: number }

export type Hotspot = { x: number; y: number; w: number; h: number }

export type SceneRevisionKind = "generate" | "edit-language" | "edit-mask" | "import"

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
  // Moodboard image ids attached as refs at generate time.
  refIds: string[]
  // Other scene ids whose current stills attach as refs at generate time —
  // lets a scene visually inherit from another (character/location consistency).
  sceneRefIds: string[]
  stillPath: string | null
  loopPath: string | null
  // Which video model the "Animate (loop)" action uses for this scene.
  loopModel: TransitionModel
  // Optional motion description sent to the i2v model when generating
  // the loop. The system always appends a "seamless loop" hint.
  loopPrompt: string
  history: SceneRevision[]
}

export type TransitionRevision = {
  id: string
  model: TransitionModel
  motionPrompt: string
  resultPath: string
  createdAt: string
}

export type Connection = {
  id: string
  fromSceneId: string
  toSceneId: string
  hotspot: Hotspot
  label?: string
  // Path to the current transition video; equals the most recent
  // transitionHistory entry's resultPath after a regeneration.
  transitionPath: string | null
  transitionModel?: TransitionModel
  // Optional motion description sent to the i2v model when generating
  // the transition video, e.g. "camera pushes forward, soft fade".
  motionPrompt: string
  // Drag-offset for the edge label / preview chip relative to the curve's
  // geometric midpoint, in flow-space pixels. Lets the author shift labels
  // off cluttered intersections.
  labelOffset: { x: number; y: number }
  // Append-only revision history of generated transitions. Each entry is
  // its own MP4 under assets/transitions/<connectionId>/<revId>.mp4.
  transitionHistory: TransitionRevision[]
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
