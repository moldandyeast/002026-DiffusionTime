import { NextResponse } from "next/server"
import { getStorage } from "@/lib/storage/instance"
import { RatioSchema } from "@/lib/domain/schema"
import { z } from "zod"

const CreateInput = z.object({
  title: z.string().min(1),
  ratio: RatioSchema,
})

export async function GET() {
  const storage = getStorage()
  const list = await storage.list()
  return NextResponse.json(list)
}

export async function POST(req: Request) {
  const body = await req.json()
  const input = CreateInput.parse(body)
  const storage = getStorage()
  const m = await storage.create(input)
  return NextResponse.json(m, { status: 201 })
}
