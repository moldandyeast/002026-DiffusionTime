import { NextResponse } from "next/server"
import { join } from "node:path"
import { existsSync } from "node:fs"
import { bundle } from "@/lib/export/bundle"
import { getStorage } from "@/lib/storage/instance"

export async function POST(_req: Request, ctx: { params: { id: string } }) {
  const playerJsPath = join(process.cwd(), "dist", "player.js")
  if (!existsSync(playerJsPath)) {
    return NextResponse.json({ error: "Run `npm run build:player` first." }, { status: 500 })
  }
  try {
    const result = await bundle({
      storage: getStorage(),
      projectId: ctx.params.id,
      outRoot: join(process.cwd(), "exports"),
      playerJsPath,
    })
    return NextResponse.json(result)
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 400 })
  }
}
