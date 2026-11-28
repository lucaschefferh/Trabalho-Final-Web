/// <reference types="vite/client" />
import type { ComponentType } from 'react'
import { flushSync } from 'react-dom'
import { createRoot, type Root } from 'react-dom/client'

// Contrato do `mount` do Playwright: window.mount({ story: 'arquivo/Exportacao', props }).
const stories = import.meta.glob<Record<string, ComponentType<object>>>('../stories/*.story.tsx', { eager: true })
let root: Root | undefined

declare global {
  interface Window {
    mount: (p: { story: string; props?: object }) => Promise<void>
    unmount: () => Promise<void>
  }
}

window.mount = async ({ story, props }) => {
  const [file, name] = story.split('/')
  const Story = stories[`../stories/${file}.story.tsx`]?.[name]
  if (!Story) throw new Error(`Story não encontrada: ${story}`)
  root ??= createRoot(document.getElementById('root')!)
  flushSync(() => root!.render(<Story {...props} />))
}
window.unmount = async () => {
  root?.unmount()
  root = undefined
}
