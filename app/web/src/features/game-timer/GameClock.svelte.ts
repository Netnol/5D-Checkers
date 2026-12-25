import type { Color } from '@checkers5d/core'

const defaultTime = 10 * 60 * 1000

export class GameClock {
  private initialTime: number
  remaining = $state<Record<Color, number>>({ w: defaultTime, b: defaultTime })

  constructor(initialTime = defaultTime) {
    this.initialTime = initialTime
    this.remaining = { w: initialTime, b: initialTime }
  }
  expired = $state<Color | null>(null)

  private active: Color | null = null
  private lastTick = 0
  private interval: number | undefined

  start(side: Color) {
    if (this.active === side || this.expired) return
    this.pause()
    if (this.expired) return

    this.active = side
    this.lastTick = performance.now()
    this.interval = window.setInterval(() => this.tick(), 100)
  }

  pause() {
    this.tick()
    this.stop()
  }

  reset() {
    this.stop()
    this.remaining = { w: this.initialTime, b: this.initialTime }
    this.expired = null
  }

  private tick() {
    const side = this.active
    if (!side) return

    const now = performance.now()
    this.remaining[side] = Math.max(0, this.remaining[side] - (now - this.lastTick))
    this.lastTick = now

    if (this.remaining[side] === 0) {
      this.expired = side
      this.stop()
    }
  }

  private stop() {
    window.clearInterval(this.interval)
    this.interval = undefined
    this.active = null
  }
}
