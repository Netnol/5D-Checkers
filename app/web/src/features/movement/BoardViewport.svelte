<script lang="ts">
  import { onMount, untrack } from 'svelte'
  import type { Snippet } from 'svelte'
  import { cubicOut } from 'svelte/easing'
  import { prefersReducedMotion, Tween } from 'svelte/motion'

  interface Drag {
    pointerId: number
    lastX: number
    lastY: number
  }

  interface Props {
    children: Snippet<[leftFromCenter: number]>
    background?: Snippet<[offsetX: number, scale: number]>
    initialScale?: number
    focus?: { x: number; y: number }
  }

  const minScale = 0.05
  const maxScale = 1

  let { children, background, initialScale = maxScale, focus }: Props = $props()
  let viewport: HTMLDivElement
  let world: HTMLDivElement
  let viewportWidth = $state(0)
  const scale = new Tween(untrack(() => initialScale), { easing: cubicOut })
  let manualOffset = $state({ x: 0, y: 0 })
  const centeringOffset = new Tween({ x: 0, y: 0 }, { easing: cubicOut })
  let drag = $state.raw<Drag | null>(null)

  const offsetX = $derived(manualOffset.x + centeringOffset.current.x - (focus?.x ?? 0) * scale.current)
  const offsetY = $derived(manualOffset.y + centeringOffset.current.y - (focus?.y ?? 0) * scale.current)
  // Project the viewport's left edge back into the unscaled world.
  const leftFromCenter = $derived((-viewportWidth / 2 - offsetX) / scale.current)

  export function isPanned() {
    return drag !== null || manualOffset.x !== 0 || manualOffset.y !== 0
  }

  export function zoomToFocus() {
    void centerOnFocus()
    return scale.set(maxScale, { duration: prefersReducedMotion.current ? 0 : 320 })
  }

  export function centerOnFocus(speed = 1, preserveManual = false) {
    // Playback follows the board while retaining the user's camera offset.
    if (preserveManual || drag) return Promise.resolve()
    if (manualOffset.x === 0 && manualOffset.y === 0) return Promise.resolve()

    const offset = {
      x: centeringOffset.current.x + manualOffset.x,
      y: centeringOffset.current.y + manualOffset.y,
    }
    void centeringOffset.set(offset, { duration: 0 })
    manualOffset = { x: 0, y: 0 }
    return centeringOffset.set({ x: 0, y: 0 }, { duration: prefersReducedMotion.current ? 0 : 280 / speed })
  }

  function startDrag(event: PointerEvent & { currentTarget: HTMLDivElement }) {
    if (drag || !event.isPrimary || event.button !== 0) return
    if (event.target !== viewport && event.target !== world) return

    viewport.setPointerCapture(event.pointerId)
    drag = {
      pointerId: event.pointerId,
      lastX: event.clientX,
      lastY: event.clientY,
    }
  }

  function moveDrag(event: PointerEvent) {
    if (!drag || drag.pointerId !== event.pointerId) return

    manualOffset = {
      x: manualOffset.x + event.clientX - drag.lastX,
      y: manualOffset.y + event.clientY - drag.lastY,
    }
    drag = { pointerId: event.pointerId, lastX: event.clientX, lastY: event.clientY }
  }

  function endDrag(event: PointerEvent) {
    if (drag?.pointerId === event.pointerId) drag = null
  }

  function zoom(factor: number, clientX?: number, clientY?: number) {
    const nextScale = Math.max(minScale, Math.min(maxScale, scale.current * factor))
    if (nextScale === scale.current) return

    const bounds = viewport.getBoundingClientRect()
    const pivotX = clientX === undefined ? 0 : clientX - bounds.left - bounds.width / 2
    const pivotY = clientY === undefined ? 0 : clientY - bounds.top - bounds.height / 2
    const ratio = nextScale / scale.current

    // Keep the scene point under the cursor in the same place on screen.
    manualOffset = {
      x: pivotX + (manualOffset.x + centeringOffset.current.x - pivotX) * ratio - centeringOffset.current.x,
      y: pivotY + (manualOffset.y + centeringOffset.current.y - pivotY) * ratio - centeringOffset.current.y,
    }
    void scale.set(nextScale, { duration: 0 })
  }

  onMount(() => {
    const controller = new AbortController()
    const options = { passive: false, signal: controller.signal }
    let gestureScale: number | undefined

    viewport.addEventListener('wheel', (event) => {
      if (!event.ctrlKey) return
      event.preventDefault()
      if (gestureScale !== undefined) return

      const unit = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16
        : event.deltaMode === WheelEvent.DOM_DELTA_PAGE ? viewport.clientHeight : 1
      zoom(Math.exp(-event.deltaY * unit * 0.01), event.clientX, event.clientY)
    }, options)

    // Safari exposes trackpad pinch through native gesture events.
    viewport.addEventListener('gesturestart', (event) => {
      event.preventDefault()
      gestureScale = 1
    }, options)

    viewport.addEventListener('gesturechange', (event) => {
      const gesture = event as Event & { scale: number; clientX?: number; clientY?: number }
      event.preventDefault()
      if (gestureScale === undefined || !Number.isFinite(gesture.scale) || gesture.scale <= 0) return

      zoom(gesture.scale / gestureScale, gesture.clientX, gesture.clientY)
      gestureScale = gesture.scale
    }, options)

    viewport.addEventListener('gestureend', (event) => {
      event.preventDefault()
      gestureScale = undefined
    }, options)

    return () => controller.abort()
  })
</script>

<div
  class="viewport"
  class:dragging={drag !== null}
  bind:this={viewport}
  bind:clientWidth={viewportWidth}
  role="group"
  aria-label="Игровое поле"
  onpointerdown={startDrag}
  onpointermove={moveDrag}
  onpointerup={endDrag}
  onpointercancel={endDrag}
  onlostpointercapture={endDrag}
>
  {@render background?.(offsetX, scale.current)}
  <div class="world" bind:this={world} style:transform={`translate(${offsetX}px, ${offsetY}px) scale(${scale.current})`}>
    {@render children(leftFromCenter)}
  </div>
</div>

<style>
  .viewport {
    position: relative;
    display: grid;
    grid-template: minmax(0, 1fr) / minmax(0, 1fr);
    overflow: clip;
    cursor: grab;
    touch-action: none;
    user-select: none;
  }

  .dragging {
    cursor: grabbing;
  }

  .world {
    display: grid;
    place-items: center;
    transform-origin: center;
  }

  .world > :global(*) {
    cursor: auto;
  }

  .dragging .world {
    pointer-events: none;
  }
</style>
