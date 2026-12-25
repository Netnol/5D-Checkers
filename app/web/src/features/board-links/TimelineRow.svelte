<script lang="ts">
  import type { BoardNode } from '@checkers5d/core'
  import { untrack } from 'svelte'
  import type { Snippet } from 'svelte'
  import { cubicOut } from 'svelte/easing'
  import { prefersReducedMotion, Tween } from 'svelte/motion'
  import BoardLinks from './BoardLinks.svelte'
  import TimelineArrow from './TimelineArrow.svelte'

  interface Props {
    board: Snippet<[node: BoardNode]>
    rows: readonly { id: number; nodes: readonly BoardNode[]; inactive: boolean }[]
    presentPly: number
    leftFromCenter: number
    focusedBoard: BoardNode
    jump?: { from: BoardNode; to: BoardNode }
  }

  let { board, rows, presentPly, leftFromCenter, focusedBoard, jump }: Props = $props()
  let columnBounds = $state<DOMRectReadOnly>()
  let movingTimeline = $state<number>()
  let movingColumn = $state(-1)
  let followingSlide = $state(false)

  const boardGap = 350
  const arrowOverhang = 400
  const arrowColumn = new Tween(0, { easing: cubicOut })
  const boardOffset = new Tween(0, { easing: cubicOut })
  const presentColumn = new Tween(untrack(() => presentPly), { easing: cubicOut })
  const focus = new Tween(untrack(() => ({ ply: focusedBoard.ply, timeline: focusedBoard.timeline })), { easing: cubicOut })
  const columnWidth = $derived(columnBounds?.width ?? 0)
  const height = $derived(columnBounds?.height ?? 0)
  const columnStep = $derived(columnWidth + boardGap)
  const rowStep = $derived(height + boardGap)
  const startX = $derived(Math.min(0, leftFromCenter + columnWidth / 2))

  export function extendFrom(node: BoardNode, speed = 1) {
    movingTimeline = node.timeline
    void arrowColumn.set(node.ply, { duration: 0 })
    return arrowColumn.set(node.ply + 1, { duration: prefersReducedMotion.current ? 0 : 240 / speed })
  }

  export function slideIn(column: number, speed = 1) {
    movingColumn = column
    void boardOffset.set(-1, { duration: 0 })
    followingSlide = true
    return boardOffset.set(0, { duration: prefersReducedMotion.current ? 0 : 320 / speed })
  }

  export function slideOut(node: BoardNode, speed = 1) {
    movingTimeline = node.timeline
    movingColumn = node.ply
    void arrowColumn.set(node.ply, { duration: 0 })
    void boardOffset.set(0, { duration: 0 })
    followingSlide = true
    return boardOffset.set(-1, { duration: prefersReducedMotion.current ? 0 : 320 / speed })
  }

  export function retractFrom(node: BoardNode, speed = 1) {
    movingTimeline = node.timeline
    void arrowColumn.set(node.ply + 1, { duration: 0 })
    return arrowColumn.set(node.ply, { duration: prefersReducedMotion.current ? 0 : 240 / speed })
  }

  export function focusOn(node: BoardNode, speed = 1) {
    if (focus.current.ply === node.ply && focus.current.timeline === node.timeline) {
      void focus.set({ ply: node.ply, timeline: node.timeline }, { duration: 0 })
      return Promise.resolve()
    }
    return focus.set({ ply: node.ply, timeline: node.timeline }, { duration: prefersReducedMotion.current ? 0 : 320 / speed })
  }

  export function getFocusOffset() {
    // The moving board and the camera use the same animation progress.
    const ply = followingSlide ? movingColumn + boardOffset.current : focus.current.ply
    const timeline = followingSlide ? movingTimeline! : focus.current.timeline
    return { x: ply * columnStep, y: -timeline * rowStep }
  }

  export function movePresentTo(column: number, speed = 1) {
    return presentColumn.set(column, { duration: prefersReducedMotion.current ? 0 : 280 / speed })
  }

  export function getPresentOffset() {
    return presentColumn.current * columnStep
  }

  export function finishSlide(target?: BoardNode) {
    if (followingSlide) {
      void focus.set(target ? { ply: target.ply, timeline: target.timeline } : { ply: movingColumn, timeline: movingTimeline! }, { duration: 0 })
      followingSlide = false
    }
    movingTimeline = undefined
  }

  function bounds(node: BoardNode) {
    return { x: node.ply * columnStep, y: -node.timeline * rowStep, width: columnWidth, height }
  }
</script>

<div class="timeline-row" bind:contentRect={columnBounds}>
  {#if columnWidth > 0 && height > 0}
    {#each rows as { id, nodes, inactive } (id)}
      {@const parent = nodes[0].parent}
      {@const y = height / 2 - id * rowStep}
      {@const column = movingTimeline === id ? arrowColumn.current : nodes[nodes.length - 1].ply}
      <TimelineArrow
        {inactive}
        start={parent
          ? { x: parent.ply * columnStep + columnWidth / 2, y: height / 2 - parent.timeline * rowStep }
          : { x: startX, y }}
        bend={parent ? { x: (parent.ply + 1) * columnStep - boardGap / 2, y } : undefined}
        tipX={column * columnStep + columnWidth + arrowOverhang}
      />
    {/each}
  {/if}

  {#each rows as { id, nodes } (id)}
    <div
      class="boards"
      class:branch={id !== 0}
      style:gap={`${boardGap}px`}
      style:left={`${nodes[0].ply * columnStep}px`}
      style:top={`${-id * rowStep}px`}
    >
      {#each nodes as node (node.ply)}
        <div
          class="board-slot"
          style:transform={id === movingTimeline && node.ply === movingColumn && boardOffset.current !== 0
            ? `translateX(${boardOffset.current * columnStep}px)`
            : undefined}
        >
          {@render board(node)}
        </div>
      {/each}
    </div>
  {/each}

  {#if jump && columnWidth > 0 && height > 0}
    <BoardLinks boards={new Map([['from', bounds(jump.from)], ['to', bounds(jump.to)]])} links={[{ from: 'from', to: 'to' }]} />
  {/if}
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

  .branch {
    position: absolute;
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
