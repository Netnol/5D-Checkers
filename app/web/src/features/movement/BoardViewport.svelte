<script lang="ts">
  import type { Snippet } from 'svelte'

  interface Drag {
    pointerId: number
    startX: number
    startY: number
    offsetX: number
    offsetY: number
  }

  let { children }: { children: Snippet } = $props()
  let world: HTMLDivElement
  let offset = $state({ x: 0, y: 0 })
  let drag = $state.raw<Drag | null>(null)

  function startDrag(event: PointerEvent & { currentTarget: HTMLDivElement }) {
    const viewport = event.currentTarget
    if (drag || !event.isPrimary || event.button !== 0) return
    if (event.target !== viewport && event.target !== world) return

    viewport.setPointerCapture(event.pointerId)
    drag = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      offsetX: offset.x,
      offsetY: offset.y,
    }
  }

  function moveDrag(event: PointerEvent) {
    if (!drag || drag.pointerId !== event.pointerId) return

    offset = {
      x: drag.offsetX + event.clientX - drag.startX,
      y: drag.offsetY + event.clientY - drag.startY,
    }
  }

  function endDrag(event: PointerEvent) {
    if (drag?.pointerId === event.pointerId) drag = null
  }
</script>

<div
  class="viewport"
  class:dragging={drag !== null}
  role="group"
  aria-label="Игровое поле"
  onpointerdown={startDrag}
  onpointermove={moveDrag}
  onpointerup={endDrag}
  onpointercancel={endDrag}
  onlostpointercapture={endDrag}
>
  <div class="world" bind:this={world} style:transform={`translate(${offset.x}px, ${offset.y}px)`}>
    {@render children()}
  </div>
</div>

<style>
  .viewport {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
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
  }

  .world > :global(*) {
    cursor: auto;
  }

  .dragging .world {
    pointer-events: none;
  }
</style>
