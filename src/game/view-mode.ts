/** The dungeon is drawn in 3D unless WebGL is missing or the page was opened with `?2d`. */
export function viewMode(search: string, webgl: boolean): '2d' | '3d' {
  return webgl && !new URLSearchParams(search).has('2d') ? '3d' : '2d'
}
