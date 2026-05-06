import { NextResponse } from "next/server"
import { getStorage } from "@/lib/storage/instance"

export async function GET(_req: Request, ctx: { params: { id: string } }) {
  const m = await getStorage().readManifest(ctx.params.id)
  return NextResponse.json(m)
}

export async function DELETE(_req: Request, ctx: { params: { id: string } }) {
  await getStorage().delete(ctx.params.id)
  return new NextResponse(null, { status: 204 })
}
