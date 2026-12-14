import { colorAt, idx, isKing } from '@checkers5d/core'
import type { Board } from '@checkers5d/core'
import type { BoardView, Square } from './types'

const BOARD_SIZE = 8

export function toBoardView(board: Board): BoardView {
  const squares = Array.from({ length: BOARD_SIZE * BOARD_SIZE }, (_, offset): Square => {
    const x = offset % BOARD_SIZE
    const y = Math.floor(offset / BOARD_SIZE)

    if ((x + y) % 2 !== 0) {
      return { x, y, playable: false, piece: null }
    }

    const index = idx(x, y)
    const color = colorAt(board, index)

    return {
      x,
      y,
      playable: true,
      piece: color === null ? null : { color, kind: isKing(board, index) ? 'king' : 'man' },
    }
  })

  return { squares }
}
