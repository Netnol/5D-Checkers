import { empty, idx, put, startMatch, stateKey } from '@checkers5d/core'
import type { BoardNode, Color, MatchState } from '@checkers5d/core'

export function startTimeJumpDemo(turn: Color): MatchState {
  const match = startMatch()
  const opponent = turn === 'w' ? 'b' : 'w'
  const opponentSquare = turn === 'w' ? idx(6, 4) : idx(1, 3)
  const kingBefore = turn === 'w' ? idx(0, 0) : idx(7, 7)
  const kingNow = turn === 'w' ? idx(2, 2) : idx(5, 5)
  const opponentBoard = put(empty(), opponentSquare, opponent, true)
  const past: BoardNode = {
    ...match.heads.get(0)!, board: put(opponentBoard, kingBefore, turn, true), turn: opponent,
  }
  const head: BoardNode = {
    ...past, board: put(opponentBoard, kingNow, turn, true), turn, ply: 1, parent: past,
  }
  const demo = { ...match, turn, heads: new Map([[0, head]]) }
  return { ...demo, history: [stateKey(demo)] }
}
