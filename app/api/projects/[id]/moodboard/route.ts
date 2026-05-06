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
