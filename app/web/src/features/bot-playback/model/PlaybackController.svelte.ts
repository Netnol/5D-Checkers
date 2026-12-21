import type { BotReplay, ReplaySettings, WorkerReply } from './types'

export class PlaybackController {
  speed = $state(1)
  paused = $state(false)
  step = $state(0)
  replay = $state.raw<BotReplay | null>(null)
  loading = $state(false)
  error = $state<string | null>(null)
  private worker: Worker | null = null

  prepare(settings: ReplaySettings, onReady: (replay: BotReplay) => void) {
    this.dispose()
    this.step = 0
    this.speed = 1
    this.paused = false
    this.replay = null
    this.error = null
    this.loading = true

    const worker = new Worker(new URL('../workers/botMatch.worker.ts', import.meta.url), { type: 'module' })
    this.worker = worker
    worker.onmessage = (event: MessageEvent<WorkerReply>) => {
      if (this.worker !== worker) return
      this.loading = false
      if (event.data.type === 'error') {
        this.error = event.data.message
        this.paused = true
      } else {
        this.replay = event.data.replay
        this.step = settings.mode === 'quick' ? event.data.replay.steps.length : 0
        if (settings.mode === 'quick') this.paused = true
        onReady(event.data.replay)
      }
      this.dispose()
    }
    worker.onerror = () => {
      if (this.worker !== worker) return
      this.loading = false
      this.paused = true
      this.error = 'Не удалось рассчитать партию'
      this.dispose()
    }
    worker.postMessage(settings)
  }

  dispose() {
    this.worker?.terminate()
    this.worker = null
  }
}
