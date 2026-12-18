import { applyMove, idx, play } from '@checkers5d/core'
import type { Position } from '@checkers5d/core'
import { toBoardView } from '../../board'
import type { SquareCoord } from '../../board'
import type { BoardMoveView } from './types'

function toIndex({ x, y }: SquareCoord): number {
  return idx(x, y)
}

function isBetween(square: SquareCoord, from: SquareCoord, to: SquareCoord): boolean {
  const steps = (square.x - from.x) * Math.sign(to.x - from.x)
  return steps > 0 && steps < Math.abs(to.x - from.x)
    && square.y === from.y + steps * Math.sign(to.y - from.y)
}

export function playBoardMove(position: Position, move: BoardMoveView): Position {
  return play(position, {
    path: move.path.map(toIndex),
    captured: move.captured.map(toIndex),
  })
}

export function previewCapture(position: Pick<Position, 'board' | 'turn'>, path: readonly SquareCoord[], move: BoardMoveView) {
  const board = applyMove(position.board, { path: path.map(toIndex), captured: [] }, position.turn)
  const landings = path.slice(1)
  const captured = move.captured.filter(square => landings.some((to, i) => isBetween(square, path[i], to)))

  return { board: toBoardView(board), captured }
}
