import type { MatchState, SubMove } from '@checkers5d/core'

export type BotId = 'bellman5d' | 'random5d'
export interface BotSettings {
  id: BotId
  depth: number
}
export interface ReplaySettings {
  white: BotSettings
  black: BotSettings
  mode: 'step' | 'quick'
}
export interface ReplayStep {
  move: SubMove
  match: MatchState
}
export interface BotReplay {
  initial: MatchState
  steps: ReplayStep[]
  final: MatchState
}
export const defaultReplaySettings: ReplaySettings = {
  white: { id: 'bellman5d', depth: 2 },
  black: { id: 'random5d', depth: 0 },
  mode: 'step',
}
export type WorkerReply =
  | { type: 'ready'; replay: BotReplay }
  | { type: 'error'; message: string }
