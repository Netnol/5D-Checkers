import type { SquareCoord } from './types'

export function sameSquare(a: SquareCoord | undefined, b: SquareCoord): boolean {
  return a?.x === b.x && a.y === b.y
}
