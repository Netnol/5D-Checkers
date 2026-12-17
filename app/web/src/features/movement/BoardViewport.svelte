<script lang="ts">
  import { onMount } from 'svelte'
  import type { Snippet } from 'svelte'

  interface Drag {
    pointerId: number
    lastX: number
    lastY: number
  }

  interface Props {
    children: Snippet<[leftFromCenter: number]>
    background?: Snippet<[offsetX: number, scale: number]>
  }

  const minScale = 0.05
  const maxScale = 1

  let { children, background }: Props = $props()
  let viewport: HTMLDivElement
  let world: HTMLDivElement
  let viewportWidth = $state(0)
  let camera = $state.raw({ x: 0, y: 0, scale: maxScale })
  let drag = $state.raw<Drag | null>(null)

  // Project the viewport's left edge back into the unscaled world.
  const leftFromCenter = $derived((-viewportWidth / 2 - camera.x) / camera.scale)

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

    camera = {
      x: camera.x + event.clientX - drag.lastX,
      y: camera.y + event.clientY - drag.lastY,
      scale: camera.scale,
    }
    drag = { pointerId: event.pointerId, lastX: event.clientX, lastY: event.clientY }
  }

  function endDrag(event: PointerEvent) {
    if (drag?.pointerId === event.pointerId) drag = null
  }

  function zoom(factor: number, clientX?: number, clientY?: number) {
    const scale = Math.max(minScale, Math.min(maxScale, camera.scale * factor))
    if (scale === camera.scale) return

    const bounds = viewport.getBoundingClientRect()
    const pivotX = clientX === undefined ? 0 : clientX - bounds.left - bounds.width / 2
    const pivotY = clientY === undefined ? 0 : clientY - bounds.top - bounds.height / 2
    const ratio = scale / camera.scale

    // Keep the scene point under the cursor in the same place on screen.
    camera = {
      x: pivotX + (camera.x - pivotX) * ratio,
      y: pivotY + (camera.y - pivotY) * ratio,
      scale,
    }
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
  {@render background?.(camera.x, camera.scale)}
  <div class="world" bind:this={world} style:transform={`translate(${camera.x}px, ${camera.y}px) scale(${camera.scale})`}>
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
