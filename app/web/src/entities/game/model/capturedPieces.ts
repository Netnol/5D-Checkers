import { emptyCaptured } from '@checkers5d/core'
import type { BoardNode, Captured, MatchState } from '@checkers5d/core'

export function countCapturedPieces(match: MatchState): Captured {
  const total = emptyCaptured()
  const visited = new Set<BoardNode>()

  for (const head of match.heads.values()) {
    let node: BoardNode | null = head

    // A branch inherits its ancestor's counters. Count each capture only on the edge where it happened.
    while (node && !visited.has(node)) {
      visited.add(node)
      for (const color of ['w', 'b'] as const) {
        const previous = node.parent?.captured[color]
        total[color].men += node.captured[color].men - (previous?.men ?? 0)
        total[color].kings += node.captured[color].kings - (previous?.kings ?? 0)
      }
      node = node.parent
    }
  }

  return total
}
