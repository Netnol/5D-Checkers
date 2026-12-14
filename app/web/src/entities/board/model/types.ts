import type { Color } from '@checkers5d/core'

export interface Piece {
  readonly color: Color
  readonly kind: 'man' | 'king'
}

export interface SquareCoord {
  readonly x: number
  readonly y: number
}

export interface Square extends SquareCoord {
  readonly playable: boolean
  readonly piece: Piece | null
}

export interface BoardView {
  readonly squares: readonly Square[]
}
