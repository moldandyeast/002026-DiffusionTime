import { NextResponse } from "next/server"
import { getStorage } from "@/lib/storage/instance"

export async function GET(req: Request, ctx: { params: { id: string } }) {
  const url = new URL(req.url)
  const path = url.searchParams.get("path")
  if (!path) return new NextResponse("missing path", { status: 400 })
  const data = await getStorage().readAsset(ctx.params.id, path)
  const ext = path.split(".").pop()?.toLowerCase()
  const mime =
    ext === "png" ? "image/png" :
    ext === "jpg" || ext === "jpeg" ? "image/jpeg" :
    ext === "mp4" ? "video/mp4" :
    "application/octet-stream"
  return new NextResponse(data.buffer as ArrayBuffer, { headers: { "Content-Type": mime } })
}

export async function PUT(req: Request, ctx: { params: { id: string } }) {
  const url = new URL(req.url)
  const path = url.searchParams.get("path")
  if (!path) return new NextResponse("missing path", { status: 400 })
  const buf = Buffer.from(await req.arrayBuffer())
  await getStorage().writeAsset(ctx.params.id, path, buf)
  return new NextResponse(null, { status: 204 })
}
