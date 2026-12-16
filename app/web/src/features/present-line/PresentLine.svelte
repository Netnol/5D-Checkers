<script lang="ts">
  import darkStrip from './assets/present-dark.webp'
  import lightStrip from './assets/present-light.webp'

  interface Props {
    x: number
    tone: 'light' | 'dark'
  }

  let { x, tone }: Props = $props()
</script>

<div class="present-line" class:dark={tone === 'dark'} style:left={`${x}px`} aria-hidden="true">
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
    width: var(--present-line-width, 3.75rem);
    transform: translateX(-50%);
    pointer-events: none;
  }

  .surface {
    display: block;
    width: 100%;
    height: 100%;
    filter: drop-shadow(-4px 0 0 #5c5c5c);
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
    top: 1rem;
    left: 50%;
    transform: translateX(-50%);
    writing-mode: vertical-rl;
    color: #242424;
    font: clamp(1.125rem, 2.4vmin, 1.5rem) / 1 Georgia, 'Times New Roman', serif;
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
