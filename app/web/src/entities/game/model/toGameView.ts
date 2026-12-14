import { legalMoves, sqX, sqY, status } from '@checkers5d/core'
import type { Position } from '@checkers5d/core'
import { toBoardView } from '../../board'
import type { SquareCoord } from '../../board'
import type { GameView } from './types'

function toSquareCoord(index: number): SquareCoord {
  return { x: sqX(index), y: sqY(index) }
}

export function toGameView(position: Position): GameView {
  const gameStatus = status(position)

  return {
    board: toBoardView(position.board),
    turn: position.turn,
    ply: position.ply,
    status: gameStatus,
    legalMoves: gameStatus === 'ongoing'
      ? legalMoves(position).map(({ path, captured }) => ({
          path: path.map(toSquareCoord),
          captured: captured.map(toSquareCoord),
        }))
      : [],
  }
}
