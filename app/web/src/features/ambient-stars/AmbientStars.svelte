<script lang="ts">
  const stars = [
    [7, 18, 3, 5.2, -1.4], [16, 68, 2, 6.7, -4.1], [23, 31, 3, 7.3, -2.2],
    [31, 85, 2, 5.8, -3.4], [38, 12, 2, 6.2, -1.8], [45, 54, 3, 8.1, -5.2],
    [52, 26, 2, 5.6, -2.7], [58, 91, 3, 7.5, -4.8], [64, 42, 2, 6.8, -1.1],
    [71, 16, 3, 8.4, -3.7], [77, 73, 2, 5.9, -2.1], [83, 35, 3, 7.1, -4.5],
    [91, 57, 2, 6.4, -1.6], [95, 10, 3, 8.2, -5.4], [11, 94, 2, 7.6, -3.2],
    [3, 46, 2, 7.1, -4.6], [13, 37, 3, 8.3, -2.9], [20, 81, 2, 6.3, -1.7],
    [28, 12, 2, 7.8, -5.1], [34, 57, 3, 6.6, -2.4], [42, 75, 2, 8.5, -4.2],
    [49, 8, 2, 5.9, -3.1], [55, 39, 3, 7.4, -1.9], [62, 69, 2, 6.1, -4.9],
    [69, 87, 2, 8.0, -2.6], [75, 48, 3, 7.0, -3.8], [81, 9, 2, 6.5, -1.3],
    [88, 82, 2, 7.7, -5.3], [97, 39, 3, 8.6, -3.5],
  ]
</script>

<div class="ambient-stars" aria-hidden="true">
  {#each stars as [x, y, size, duration, delay]}
    <span style:left={x + '%'} style:top={y + '%'}
      style:--size={size + 'px'} style:--duration={duration + 's'} style:--delay={delay + 's'}></span>
  {/each}
</div>

<style>
  .ambient-stars {
    position: fixed;
    inset: 0;
    z-index: 0;
    overflow: hidden;
    pointer-events: none;
  }

  span {
    position: absolute;
    width: var(--size);
    height: var(--size);
    background: #fff5df;
    border-radius: 50%;
    box-shadow: 0 0 5px 1px #fff0d6a6;
    opacity: .18;
    animation: twinkle var(--duration) ease-in-out var(--delay) infinite;
  }

  @keyframes twinkle {
    0%, 100% { opacity: .12; transform: scale(.8); }
    45% { opacity: .22; transform: scale(.95); }
    58% { opacity: .85; transform: scale(1.35); }
    72% { opacity: .2; transform: scale(.9); }
  }

  @media (prefers-reduced-motion: reduce) {
    span { animation: none; opacity: .25; }
  }
</style>
