import { DEFAULT_CONFIG } from '@checkers5d/core'
import type { Color, Config5D } from '@checkers5d/core'
import type { BotId } from '../../bot-playback/model/types'

export interface MatchSettings {
  mode: 'local' | 'computer'
  playerColor: 'random' | Color
  bot: BotId
  depth: number
  minutes: number
  rules: Config5D
}

export const defaultMatchSettings = (): MatchSettings => ({
  mode: 'local',
  playerColor: 'w',
  bot: 'bellman5d',
  depth: 2,
  minutes: 10,
  rules: { ...DEFAULT_CONFIG, branching: { ...DEFAULT_CONFIG.branching } },
})

export function resolvePlayerColor(color: MatchSettings['playerColor']): Color {
  return color === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : color
}

const storageKey = '5d-checkers:match-settings:v1'

export function saveMatchSettings(settings: MatchSettings): boolean {
  try {
    localStorage.setItem(storageKey, JSON.stringify(settings))
    return true
  } catch {
    return false
  }
}

export function loadMatchSettings(): MatchSettings {
  const defaults = defaultMatchSettings()
  try {
    const raw = localStorage.getItem(storageKey)
    if (!raw) return defaults
    const saved = JSON.parse(raw) as Partial<MatchSettings>
    if (!saved || typeof saved !== 'object') return defaults
    const rules = saved.rules
    const validRules = rules && rules.branching &&
      (rules.branching.mode === 'charges' || rules.branching.mode === 'imbalance') &&
      Number.isInteger(rules.branching.limit) && rules.branching.limit > 0 &&
      Number.isInteger(rules.maxTimelines) && (rules.maxTimelines === 0 || rules.maxTimelines >= 2) &&
      (rules.timeCapture === 'A' || rules.timeCapture === 'B') &&
      [rules.lHop, rules.hopCapture, rules.rescue, rules.rescueWindow,
        rules.drawByAgreement, rules.drawByQuietPlies].every(value => typeof value === 'boolean')

    return {
      mode: saved.mode === 'computer' ? 'computer' : 'local',
      playerColor: saved.playerColor === 'random' || saved.playerColor === 'b' ? saved.playerColor : 'w',
      bot: saved.bot === 'random5d' ? 'random5d' : 'bellman5d',
      depth: Number.isInteger(saved.depth) && saved.depth! >= 1 && saved.depth! <= 5 ? saved.depth! : defaults.depth,
      minutes: [5, 10, 15, 30].includes(saved.minutes ?? 0) ? saved.minutes! : defaults.minutes,
      rules: validRules ? rules : defaults.rules,
    }
  } catch {
    return defaults
  }
}
