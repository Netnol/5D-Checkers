import type { BoardNode } from '@checkers5d/core'

export type CameraDirection = 'left' | 'right' | 'up' | 'down'
export interface BoardRow {
  id: number
  nodes: readonly BoardNode[]
}

export function neighboringBoard(rows: readonly BoardRow[], current: BoardNode, direction: CameraDirection): BoardNode | undefined {
  const row = rows.find(row => row.id === current.timeline)
  if (!row) return

  if (direction === 'left' || direction === 'right') {
    const index = row.nodes.findIndex(node => node.ply === current.ply)
    if (index < 0) return
    if (direction === 'right') return row.nodes[index + 1]
    return row.nodes[index - 1] ?? current.parent ?? undefined
  }

  // Higher timeline IDs are drawn above the current row.
  const nextRow = rows
    .filter(candidate => candidate.nodes.length > 0 && (direction === 'up' ? candidate.id > row.id : candidate.id < row.id))
    .sort((a, b) => Math.abs(a.id - row.id) - Math.abs(b.id - row.id))[0]
  return nextRow?.nodes.reduce((closest, node) =>
    Math.abs(node.ply - current.ply) < Math.abs(closest.ply - current.ply) ? node : closest,
  )
}
