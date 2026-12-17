<script lang="ts">
  import darkStrip from './assets/present-dark.webp'
  import lightStrip from './assets/present-light.webp'

  interface Props {
    x: string
    tone: 'light' | 'dark'
    scale: number
  }

  let { x, tone, scale }: Props = $props()
</script>

<div class="present-line" class:dark={tone === 'dark'} style:left={x} style:--present-scale={scale} aria-hidden="true">
  <!-- Stretch a strip below the baked-in label to fill the viewport height. -->
  <svg class="surface" viewBox="0 1024 256 8" preserveAspectRatio="none">
    <image class="light-strip" href={lightStrip} width="256" height="2048" />
    <image class="dark-strip" href={darkStrip} width="256" height="2048" />
  </svg>

  <span class="label">Present</span>
</div>

<style>
  .present-line {
    position: absolute;
    inset-block: 0;
    width: calc(var(--present-line-width, 35rem) * var(--present-scale));
    transform: translateX(-50%);
    pointer-events: none;
  }

  .surface {
    display: block;
    width: 100%;
    height: 100%;
    filter: drop-shadow(calc(-40px * var(--present-scale)) 0 0 hsla(0, 18%, 7%, 0.949));
  }

  .light-strip,
  .dark-strip {
    transition: opacity 280ms linear;
    mix-blend-mode: plus-lighter;
  }

  .dark-strip,
  .dark .light-strip {
    opacity: 0;
  }

  .dark .dark-strip {
    opacity: 1;
  }

  .label {
    position: absolute;
    top: calc(1rem * var(--present-scale));
    left: 50%;
    transform: translateX(-50%);
    writing-mode: vertical-rl;
    color: #242424;
    font: calc(clamp(1.125rem, 20.0vmin, 35rem) * var(--present-scale)) / 1 Georgia, 'Times New Roman', serif;
    transition: color 0s 140ms;
  }

  .dark .label {
    color: #f7f5ef;
  }

  @media (prefers-reduced-motion: reduce) {
    .light-strip,
    .dark-strip,
    .label {
      transition: none;
    }
  }
</style>
