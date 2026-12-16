<script lang="ts">
  import boardArtwork from '../../assets/game-board.png'
  import BoardLinks from './BoardLinks.svelte'
  import type { BoardLink } from './arrowPath'

  let { rearranged }: { rearranged: boolean } = $props()
  let sceneWidth = $state(0)
  let sceneHeight = $state(0)

  const boardRatio = 1100 / 1024
  const gap = 48
  const links: readonly BoardLink[] = [
    { from: 'root', to: 'first' },
    { from: 'root', to: 'second' },
  ]

  const boards = $derived.by(() => {
    const width = Math.min(240, (sceneWidth - gap * 2) / 2, (sceneHeight - gap * 2) * boardRatio / 2)
    if (width <= 0) return []

    const height = width / boardRatio
    const x = (sceneWidth - width * 2 - gap) / 2
    const y = (sceneHeight - height * 2 - gap) / 2
    const right = x + width + gap
    const bottom = y + height + gap

    return [
      { id: 'root', label: 'Исходная доска', x: rearranged ? right : x, y: rearranged ? bottom : y, width, height },
      { id: 'first', label: 'Первая ветка', x: rearranged ? x : right, y: rearranged ? bottom - height / 3 : y + height / 4, width, height },
      { id: 'second', label: 'Вторая ветка', x: rearranged ? right - width / 3 : x + width / 4, y: rearranged ? y : bottom, width, height },
    ]
  })

  const bounds = $derived(new Map(boards.map(board => [board.id, board])))
</script>

<div class="scene" bind:clientWidth={sceneWidth} bind:clientHeight={sceneHeight}>
  {#each boards as board (board.id)}
    <img
      class="board"
      src={boardArtwork}
      alt={board.label}
      draggable="false"
      style:left={`${board.x}px`}
      style:top={`${board.y}px`}
      style:width={`${board.width}px`}
      style:height={`${board.height}px`}
    />
  {/each}
  <BoardLinks boards={bounds} {links} />
</div>

<style>
  .scene {
    position: absolute;
    inset: 0;
    pointer-events: none;
  }

  .board {
    position: absolute;
    display: block;
    object-fit: cover;
  }
</style>
