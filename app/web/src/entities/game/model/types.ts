import type { Color, Status } from '@checkers5d/core'
import type { BoardView, SquareCoord } from '../../board'

export interface BoardMoveView {
  /** Исходная клетка, затем все приземления по порядку. */
  readonly path: readonly SquareCoord[]
  /** Координаты взятых фигур в порядке индексов ядра. */
  readonly captured: readonly SquareCoord[]
}

export interface GameView {
  readonly board: BoardView
  readonly turn: Color
  readonly ply: number
  readonly status: Status
  readonly legalMoves: readonly BoardMoveView[]
}
