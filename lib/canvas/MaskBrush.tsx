"use client"
import { useRef, useState, useEffect } from "react"

export function MaskBrush({
  imageUrl,
  onConfirm,
  onCancel,
}: {
  imageUrl: string
  onConfirm: (input: { prompt: string; maskBase64: string }) => void
  onCancel: () => void
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [drawing, setDrawing] = useState(false)
  const [size, setSize] = useState<{ w: number; h: number } | null>(null)
  const [prompt, setPrompt] = useState("")
  const [brushSize, setBrushSize] = useState(40)

  useEffect(() => {
    const img = new Image()
    img.crossOrigin = "anonymous"
    img.onload = () => {
      setSize({ w: img.naturalWidth, h: img.naturalHeight })
      const c = canvasRef.current!
      c.width = img.naturalWidth
      c.height = img.naturalHeight
      const ctx = c.getContext("2d")!
      ctx.fillStyle = "#000" // black = preserve
      ctx.fillRect(0, 0, c.width, c.height)
    }
    img.src = imageUrl
  }, [imageUrl])

  function paint(e: React.PointerEvent) {
    if (!drawing || !canvasRef.current) return
    const c = canvasRef.current
    const r = c.getBoundingClientRect()
    const x = ((e.clientX - r.left) / r.width) * c.width
    const y = ((e.clientY - r.top) / r.height) * c.height
    const ctx = c.getContext("2d")!
    ctx.fillStyle = "#fff" // white = regen
    ctx.beginPath()
    ctx.arc(x, y, brushSize, 0, Math.PI * 2)
    ctx.fill()
  }

  function confirm() {
    if (!canvasRef.current) return
    const dataUrl = canvasRef.current.toDataURL("image/png")
    onConfirm({ prompt, maskBase64: dataUrl })
  }

  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(10,10,11,0.92)", backdropFilter: "blur(2px)", zIndex: 100, display: "grid", placeItems: "center" }}>
      <div style={{ background: "var(--surface-2)", padding: 12, borderRadius: 6, border: "1px solid var(--line)", maxWidth: "90%", maxHeight: "90%", display: "grid", gap: 8 }}>
        {size && (
          <div style={{ position: "relative", maxWidth: "100%", maxHeight: "70vh" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={imageUrl} alt="" style={{ display: "block", maxWidth: "100%", maxHeight: "70vh" }} />
            <canvas
              ref={canvasRef}
              onPointerDown={(e) => { setDrawing(true); paint(e) }}
              onPointerMove={paint}
              onPointerUp={() => setDrawing(false)}
              style={{ position: "absolute", inset: 0, width: "100%", height: "100%", opacity: 0.5, mixBlendMode: "screen", touchAction: "none" }}
            />
          </div>
        )}
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <label className="ff-faded" style={{ fontSize: 11, display: "flex", gap: 6, alignItems: "center" }}>
            brush
            <input type="range" min={5} max={120} value={brushSize} onChange={(e) => setBrushSize(Number(e.target.value))} />
          </label>
          <input
            className="ff-input"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="what goes in the masked region?"
            style={{ flex: 1 }}
          />
          <button className="ff-button" onClick={onCancel}>cancel</button>
          <button className="ff-button ff-button-primary" onClick={confirm} disabled={!prompt.trim()}>run mask edit</button>
        </div>
      </div>
    </div>
  )
}
