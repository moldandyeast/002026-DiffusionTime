import { NextResponse } from "next/server"
import { getStorage } from "@/lib/storage/instance"

function mimeFor(path: string): string {
  const ext = path.split(".").pop()?.toLowerCase()
  if (ext === "png") return "image/png"
  if (ext === "jpg" || ext === "jpeg") return "image/jpeg"
  if (ext === "webp") return "image/webp"
  if (ext === "mp4") return "video/mp4"
  if (ext === "webm") return "video/webm"
  return "application/octet-stream"
}

export async function GET(req: Request, ctx: { params: { id: string } }) {
  const url = new URL(req.url)
  const path = url.searchParams.get("path")
  if (!path) return new NextResponse("missing path", { status: 400 })
  const data = await getStorage().readAsset(ctx.params.id, path)
  const mime = mimeFor(path)
  const total = data.length
  const range = req.headers.get("range")

  // Range support — required by <video> for streaming/seeking and improves
  // initial-frame responsiveness even when the client doesn't request a range.
  if (range) {
    const m = range.match(/bytes=(\d*)-(\d*)/)
    if (m) {
      const start = m[1] === "" ? 0 : parseInt(m[1], 10)
      const end = m[2] === "" ? total - 1 : Math.min(parseInt(m[2], 10), total - 1)
      if (Number.isFinite(start) && Number.isFinite(end) && start <= end && start < total) {
        const slice = data.subarray(start, end + 1)
        return new NextResponse(new Uint8Array(slice), {
          status: 206,
          headers: {
            "Content-Type": mime,
            "Content-Length": String(slice.length),
            "Content-Range": `bytes ${start}-${end}/${total}`,
            "Accept-Ranges": "bytes",
            "Cache-Control": "private, max-age=3600",
          },
        })
      }
    }
    // Malformed range — fall through to full body.
  }

  return new NextResponse(new Uint8Array(data), {
    headers: {
      "Content-Type": mime,
      "Content-Length": String(total),
      "Accept-Ranges": "bytes",
      "Cache-Control": "private, max-age=3600",
    },
  })
}

export async function PUT(req: Request, ctx: { params: { id: string } }) {
  const url = new URL(req.url)
  const path = url.searchParams.get("path")
  if (!path) return new NextResponse("missing path", { status: 400 })
  const buf = Buffer.from(await req.arrayBuffer())
  await getStorage().writeAsset(ctx.params.id, path, buf)
  return new NextResponse(null, { status: 204 })
}
