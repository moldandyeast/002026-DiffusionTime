import { z } from "zod"

export const RatioSchema = z.enum(["1:1", "4:3", "16:9"])

export const ModelChoiceSchema = z.enum(["nano-banana", "flux-2-pro-edit", "gpt-image-2", "flux-pro", "flux-ultra"])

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
  kind: z.enum(["generate", "edit-language", "edit-mask", "import"]),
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
  // Default keeps blueprints written before this field existed loadable.
  sceneRefIds: z.array(z.string()).default([]),
  stillPath: z.string().nullable(),
  loopPath: z.string().nullable(),
  loopModel: TransitionModelSchema.default("pixverse-4.5"),
  loopPrompt: z.string().default(""),
  history: z.array(SceneRevisionSchema),
})

export const TransitionRevisionSchema = z.object({
  id: z.string(),
  model: TransitionModelSchema,
  motionPrompt: z.string(),
  resultPath: z.string(),
  createdAt: z.string(),
})

export const ConnectionSchema = z.object({
  id: z.string(),
  fromSceneId: z.string(),
  toSceneId: z.string(),
  hotspot: HotspotSchema,
  label: z.string().optional(),
  transitionPath: z.string().nullable(),
  transitionModel: TransitionModelSchema.optional(),
  // Default keeps blueprints written before this field existed loadable.
  motionPrompt: z.string().default(""),
  labelOffset: PositionSchema.default({ x: 0, y: 0 }),
  transitionHistory: z.array(TransitionRevisionSchema).default([]),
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
