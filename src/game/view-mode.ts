export type ViewMode = '2d' | '3d'
/** What a menu needs to offer the switch. */
export interface ViewOption { current: ViewMode; onChange(view: ViewMode): void }

export const otherView = (view: ViewMode): ViewMode => (view === '3d' ? '2d' : '3d')
export const switchLabel = (current: ViewMode) => `Switch to ${otherView(current).toUpperCase()}`

const STORAGE_KEY = 'view'
/** The choice made on this visit, for when storage is blocked. */
let current: ViewMode | null = null

function stored(): string | null {
  try { return localStorage.getItem(STORAGE_KEY) } catch { return current }
}

/** What the player picked in the menu, or 2D when the page was opened with `?2d`; 3D by default. */
export function chosenView(): ViewMode {
  return new URLSearchParams(location.search).has('2d') || stored() === '2d' ? '2d' : '3d'
}

/** Remembers the player's pick, which also replaces a `?2d` in the URL. */
export function chooseView(view: ViewMode): void {
  current = view
  try { localStorage.setItem(STORAGE_KEY, view) } catch { /* kept for this visit only */ }
  const query = new URLSearchParams(location.search)
  if (!query.has('2d')) return
  query.delete('2d')
  history.replaceState(null, '', location.pathname + (query.size ? `?${query}` : '') + location.hash)
}

/** The view that can be drawn: 3D needs WebGL. */
export const viewMode = (chosen: ViewMode, webgl: boolean): ViewMode => (webgl ? chosen : '2d')

/** Whether the browser offers WebGL at all, so the menu doesn't offer a view that can't work. */
export function hasWebGL(): boolean {
  const gl = document.createElement('canvas').getContext('webgl')
  gl?.getExtension('WEBGL_lose_context')?.loseContext() // browsers keep only a few contexts
  return gl !== null
}
