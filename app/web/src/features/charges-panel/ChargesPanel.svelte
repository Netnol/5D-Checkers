<script lang="ts">
  import panel from '../../assets/charges-panel.webp'
  import type { Color } from '@checkers5d/core'

  let { charges }: { charges: Readonly<Record<Color, number>> } = $props()
  const maxVisible = 8
  const sides = [
    { color: 'b', label: 'Чёрные' },
    { color: 'w', label: 'Белые' },
  ] as const

  function label(value: number) {
    return Number.isFinite(value) ? String(value) : 'без лимита'
  }
</script>

<div class="charges-panel" role="group" aria-label="Заряды">
  <img src={panel} alt="" draggable="false" />
  <div class="charge-values">
    {#each sides as side (side.color)}
      {@const value = charges[side.color]}
      <div class="charge-side" class:white={side.color === 'w'} style:--slots={Math.max(1, Math.min(value, maxVisible))}
        aria-label={side.label + ': ' + label(value)}>
        {#if !Number.isFinite(value)}
          <span class="count" aria-hidden="true">∞</span>
        {:else if value === 0}
          <span class="count" aria-hidden="true">0</span>
        {:else if value > maxVisible}
          <span class="count" aria-hidden="true">{value}</span>
        {:else}
          {#each Array.from({ length: value }) as _, i (i)}
            <span class="diamond" aria-hidden="true"></span>
          {/each}
        {/if}
      </div>
    {/each}
  </div>
</div>

<style>
  .charges-panel {
    position: relative;
    container-type: inline-size;
    width: var(--game-timer-width, clamp(12rem, 19.6vw, 22rem));
    max-width: 100%;
    aspect-ratio: 1870 / 426;
    overflow: hidden;
    pointer-events: none;
    user-select: none;
  }

  .charges-panel img {
    position: absolute;
    width: 109.52%;
    height: auto;
    max-width: none;
    left: -4.81%;
    top: -27.23%;
  }

  .charge-values {
    position: absolute;
    inset: 42% 3.1% 10.5%;
    display: grid;
    grid-template-columns: 1fr 1fr;
    overflow: hidden;
    border-radius: 2% / 18%;
    background: linear-gradient(#f7e2cc, #ecd0b4);
  }

  .charge-side {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: min(3.8cqi, calc(10cqi / var(--slots)));
    min-width: 0;
  }

  .charge-side + .charge-side {
    border-left: max(1px, 0.5cqi) solid #553019;
  }

  .diamond {
    box-sizing: border-box;
    width: min(5.4cqi, calc(34cqi / var(--slots)));
    aspect-ratio: 1;
    flex: none;
    border: 0.35cqi solid #38190c;
    border-radius: 0.65cqi;
    transform: rotate(45deg);
    background: linear-gradient(135deg, #a5592b 0%, #723313 48%, #542209 49%, #6f3011 100%);
    box-shadow: inset 0.35cqi 0.35cqi 0.3cqi #d28a5666, 0.2cqi 0.2cqi 0.2cqi #48240c55;
  }

  .white .diamond {
    border-color: #582b0e;
    background: linear-gradient(135deg, #ffe08b 0%, #ffad2a 48%, #ed8205 49%, #ff9a10 100%);
    box-shadow: inset 0.35cqi 0.35cqi 0.3cqi #fff0a5b3, 0.2cqi 0.2cqi 0.2cqi #48240c55;
  }

  .count {
    color: #57331b;
    font: 600 6cqi / 1 'Helvetica Neue', Arial, sans-serif;
  }
</style>
