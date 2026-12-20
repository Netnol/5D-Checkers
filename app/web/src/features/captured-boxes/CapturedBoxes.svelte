<script lang="ts">
  import type { Captured } from '@checkers5d/core'
  import { onMount } from 'svelte'
  import { prefersReducedMotion } from 'svelte/motion'
  import { fade } from 'svelte/transition'
  import firstSheet from './assets/boxes-1-3.webp'
  import secondSheet from './assets/boxes-4-6.webp'
  import emptyBox from './assets/box-empty.webp'

  let { captured }: { captured: Captured } = $props()

  const sides = [
    { color: 'b', label: 'чёрных', row: '93.5%' },
    { color: 'w', label: 'белых', row: '12.3%' },
  ] as const

  onMount(() => {
    for (const sheet of [emptyBox, firstSheet, secondSheet]) {
      const image = new Image()
      image.src = sheet
    }
  })
</script>

<section class="captured-boxes" aria-label="Взятые фигуры">
  {#each sides as side (side.color)}
    {@const count = captured[side.color]}
    {@const total = count.men + count.kings}
    {@const frame = Math.min(total, 6)}
    {@const column = (Math.max(frame, 1) - 1) % 3}
    {@const sheet = frame === 0 ? emptyBox : frame <= 3 ? firstSheet : secondSheet}

    <div class="captured-box">
      <div class="box-artwork" aria-hidden="true">
        {#key frame}
          <div
            class="box-frame"
            class:empty-frame={frame === 0}
            style:background-image={`url('${sheet}')`}
            style:background-position={frame === 0 ? '50% 40%' : `${column * 50}% ${side.row}`}
            transition:fade={{ duration: prefersReducedMotion.current ? 0 : 240 }}
          ></div>
        {/key}
      </div>
      <div class="box-count" class:black={side.color === 'b'} aria-live="polite">
        <p>Взято {side.label}: {total}</p>
        <p>Из них дамок: {count.kings}</p>
      </div>
    </div>
  {/each}
</section>

<style>
  .captured-boxes {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    width: min(100%, clamp(12rem, 19.1vw, 21rem));
    gap: clamp(0.5rem, 1vw, 1rem);
    font-family: 'Helvetica Neue', Arial, sans-serif;
    font-size: clamp(0.75rem, 1.05vw, 1.125rem);
    font-weight: 500;
    font-variant-numeric: tabular-nums;
    pointer-events: none;
    user-select: none;
  }

  .captured-box {
    display: grid;
    grid-template-rows: auto 1fr;
    gap: 0.3rem;
    min-width: 0;
  }

  .box-artwork {
    position: relative;
    width: 100%;
    aspect-ratio: 591.333 / 365;
    overflow: hidden;
  }

  .box-frame {
    position: absolute;
    inset: 0;
    background-repeat: no-repeat;
    background-size: 300% auto;
  }

  .empty-frame {
    background-size: 143% 135%;
  }

  .box-count {
    display: grid;
    align-content: center;
    gap: 0.2em;
    padding: 0.4em 0.25em;
    border-radius: 0.65rem;
    background: #f5e5ce;
    color: #492b19;
    line-height: 1.25;
    text-align: center;
  }

  .box-count.black {
    background: #492b19;
    color: #f5e5ce;
  }

  .box-count p {
    margin: 0;
  }
</style>
