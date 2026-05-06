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
