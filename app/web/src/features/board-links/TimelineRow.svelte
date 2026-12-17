<script lang="ts">
  import { untrack } from 'svelte'
  import type { Snippet } from 'svelte'
  import { cubicOut } from 'svelte/easing'
  import { prefersReducedMotion, Tween } from 'svelte/motion'
  import TimelineArrow from './TimelineArrow.svelte'

  interface Props {
    board: Snippet<[column: number]>
    boardCount: number
    leftFromCenter: number
  }

  let { board, boardCount, leftFromCenter }: Props = $props()
  let columnBounds = $state<DOMRectReadOnly>()
  let height = $state(0)
  let movingColumn = $state(-1)

  const boardGap = 350
  const arrowOverhang = 400
  const initialColumn = untrack(() => boardCount - 1)
  const arrowColumn = new Tween(initialColumn, { easing: cubicOut })
  const boardOffset = new Tween(0, { easing: cubicOut })
  const presentColumn = new Tween(initialColumn, { easing: cubicOut })
  const columnWidth = $derived(columnBounds?.width ?? 0)
  const columnStep = $derived(columnWidth + boardGap)
  const startX = $derived(Math.min(0, leftFromCenter + columnWidth / 2))

  export function extendTo(column: number) {
    return arrowColumn.set(column, { duration: prefersReducedMotion.current ? 0 : 240 })
  }

  export function slideIn(column: number) {
    movingColumn = column
    void boardOffset.set(-1, { duration: 0 })
    return boardOffset.set(0, { duration: prefersReducedMotion.current ? 0 : 320 })
  }

  export function movePresentTo(column: number) {
    return presentColumn.set(column, { duration: prefersReducedMotion.current ? 0 : 280 })
  }

  export function getPresentOffset() {
    return presentColumn.current * columnStep
  }
</script>

<div class="timeline-row" bind:contentRect={columnBounds}>
  {#if columnWidth > 0 && height > 0}
    <TimelineArrow
      start={{ x: startX, y: height / 2 }}
      tipX={arrowColumn.current * columnStep + columnWidth + arrowOverhang}
    />
  {/if}

  <div class="boards" bind:clientHeight={height} style:gap={`${boardGap}px`}>
    {#each { length: boardCount } as _, column (column)}
      <div
        class="board-slot"
        style:transform={column === movingColumn && boardOffset.current !== 0
          ? `translateX(${boardOffset.current * columnStep}px)`
          : undefined}
      >
        {@render board(column)}
      </div>
    {/each}
  </div>
</div>

<style>
  .timeline-row {
    position: relative;
    container-type: inline-size;
    width: min(calc(100% - 1.5rem), 40rem, 72dvh);
    pointer-events: none;
  }

  .boards {
    position: relative;
    display: flex;
    align-items: center;
    width: max-content;
  }

  .board-slot {
    --board-width: 100%;
    width: 100cqw;
    flex: none;
  }

  .board-slot > :global(*) {
    pointer-events: auto;
  }
</style>
