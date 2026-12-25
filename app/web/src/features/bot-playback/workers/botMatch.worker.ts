import {
  bellman5dPolicy, mulberry32, playMatch5d, random5dPolicy, startMatch,
} from '@checkers5d/core'
import type { Policy5D } from '@checkers5d/core'
import type { BotSettings, ReplaySettings, ReplayStep, WorkerReply } from '../model/types'

function policy(settings: BotSettings): Policy5D {
  return settings.id === 'bellman5d' ? bellman5dPolicy(settings.depth) : random5dPolicy
}

self.onmessage = (event: MessageEvent<ReplaySettings>) => {
  try {
    const settings = event.data
    const initial = startMatch()
    const steps: ReplayStep[] = []
    // Use the same initial graph as the recorded steps.
    const seed = crypto.getRandomValues(new Uint32Array(1))[0]
    const final = playMatch5d(policy(settings.white), policy(settings.black), mulberry32(seed),
      initial.config, 120, undefined, (move, match) => {
        if (settings.mode === 'step') steps.push({ move, match })
      })
    // playMatch5d creates its own root. Resolve the root from the recorded graph.
    if (steps.length) {
      let root = steps[0].match.heads.get(0)!
      while (root.parent) root = root.parent
      initial.heads = new Map([[0, root]])
    }
    const reply: WorkerReply = { type: 'ready', replay: { initial, steps, final } }
    self.postMessage(reply)
  } catch (error) {
    const reply: WorkerReply = { type: 'error', message: error instanceof Error ? error.message : 'Ошибка расчёта партии' }
    self.postMessage(reply)
  }
}
