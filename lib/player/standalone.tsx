import { createRoot } from "react-dom/client"
import { Player } from "./Player"
import type { Blueprint } from "@/lib/domain/types"

declare global {
  interface Window { __BLUEPRINT__: Blueprint }
}

const blueprint = window.__BLUEPRINT__
const resolveAsset = (path: string) => `./${path}`
const root = createRoot(document.getElementById("root")!)
root.render(<Player blueprint={blueprint} resolveAsset={resolveAsset} />)
