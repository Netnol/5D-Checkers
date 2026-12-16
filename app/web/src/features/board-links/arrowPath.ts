export interface BoardBounds {
  x: number
  y: number
  width: number
  height: number
}

export interface BoardLink {
  from: string
  to: string
}

export function arrowPath(from: BoardBounds, to: BoardBounds): string | null {
  const start = { x: from.x + from.width / 2, y: from.y + from.height / 2 }
  const end = { x: to.x + to.width / 2, y: to.y + to.height / 2 }
  const dx = end.x - start.x
  const dy = end.y - start.y
  const gapX = Math.abs(dx) - (from.width + to.width) / 2
  const gapY = Math.abs(dy) - (from.height + to.height) / 2

  // Overlapping boards have no open gap for a connection between facing edges.
  if (gapX <= 0 && gapY <= 0) return null

  if (gapX >= gapY) {
    const direction = Math.sign(dx)
    const startX = start.x + direction * from.width / 2
    const endX = end.x - direction * to.width / 2
    const middleX = (startX + endX) / 2

    return `M ${startX} ${start.y} C ${middleX} ${start.y} ${middleX} ${end.y} ${endX} ${end.y}`
  }

  const direction = Math.sign(dy)
  const startY = start.y + direction * from.height / 2
  const endY = end.y - direction * to.height / 2
  const middleY = (startY + endY) / 2

  return `M ${start.x} ${startY} C ${start.x} ${middleY} ${end.x} ${middleY} ${end.x} ${endY}`
}
