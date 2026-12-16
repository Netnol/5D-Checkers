<script lang="ts">
  import { arrowPath } from './arrowPath'
  import type { BoardBounds, BoardLink } from './arrowPath'

  interface Props {
    boards: ReadonlyMap<string, BoardBounds>
    links: readonly BoardLink[]
  }

  let { boards, links }: Props = $props()
  const markerId = $props.id()
</script>

<svg class="board-links" aria-hidden="true">
  <defs>
    <marker id={markerId} viewBox="0 0 10 10" refX="10" refY="5" markerWidth="4" markerHeight="4" orient="auto">
      <path d="M 0 0 L 10 5 L 0 10 Z" fill="currentColor" />
    </marker>
  </defs>

  {#each links as { from, to } (JSON.stringify([from, to]))}
    {@const source = boards.get(from)}
    {@const target = boards.get(to)}
    {@const path = source && target ? arrowPath(source, target) : null}
    {#if path}
      <path class="connection" d={path} marker-end={`url(#${markerId})`} />
    {/if}
  {/each}
</svg>

<style>
  .board-links {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    overflow: visible;
    pointer-events: none;
    color: #ffda84;
    filter: drop-shadow(0 1px 2px #351708);
  }

  .connection {
    fill: none;
    stroke: currentColor;
    stroke-width: 3;
    stroke-linecap: round;
  }
</style>
