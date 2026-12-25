import { bellman5dPolicy, mulberry32, random5dPolicy } from '@checkers5d/core'
import type { MatchState, SubMove } from '@checkers5d/core'
import type { BotId } from '../../bot-playback/model/types'

interface Request {
  match: MatchState
  bot: BotId
  depth: number
  seed: number
}

self.onmessage = (event: MessageEvent<Request>) => {
  const { match, bot, depth, seed } = event.data
  const policy = bot === 'bellman5d' ? bellman5dPolicy(depth) : random5dPolicy
  const move: SubMove | null = policy(match, mulberry32(seed))
  self.postMessage(move)
}
