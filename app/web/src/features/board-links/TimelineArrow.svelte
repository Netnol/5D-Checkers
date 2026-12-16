<script lang="ts">
  import { cubicOut } from 'svelte/easing'
  import { prefersReducedMotion, Tween } from 'svelte/motion'

  interface Point {
    x: number
    y: number
  }

  interface Props {
    start: Point
    tipX: number
    // The X of the vertical segment and the Y of the new row.
    bend?: Point
  }

  let { start, tipX, bend }: Props = $props()

  const shaftWidth = 22
  const outlineWidth = 2
  const headLength = 34
  const headHalfHeight = 24
  const cornerRadius = 24
  const animatedTip = Tween.of(() => tipX, {
    duration: () => prefersReducedMotion.current ? 0 : 240,
    easing: cubicOut,
  })

  const endY = $derived(bend?.y ?? start.y)
  const endX = $derived(Math.max(animatedTip.current, start.x + headLength, (bend?.x ?? start.x) + headLength))
  const headBase = $derived(endX - headLength)
  const head = $derived(`M ${headBase} ${endY - headHalfHeight} L ${endX} ${endY} L ${headBase} ${endY + headHalfHeight} Z`)

  const shaft = $derived.by(() => {
    // Overlap the base so the two layers form a continuous outlined silhouette.
    const shaftEnd = headBase + outlineWidth * 2
    const origin = `M ${start.x} ${start.y}`
    if (!bend || endY === start.y) return `${origin} H ${shaftEnd}`

    const direction = Math.sign(endY - start.y)
    const radius = Math.max(0, Math.min(
      cornerRadius, bend.x - start.x, Math.abs(endY - start.y) / 2, headBase - bend.x,
    ))

    return [
      origin,
      `H ${bend.x - radius}`,
      `Q ${bend.x} ${start.y} ${bend.x} ${start.y + direction * radius}`,
      `V ${endY - direction * radius}`,
      `Q ${bend.x} ${endY} ${bend.x + radius} ${endY}`,
      `H ${shaftEnd}`,
    ].join(' ')
  })
</script>

<svg class="timeline-arrow" aria-hidden="true">
  <path class="shaft outline" d={shaft} stroke-width={shaftWidth + outlineWidth * 2} />
  <path class="head-outline" d={head} stroke-width={outlineWidth * 2} />
  <path class="shaft fill" d={shaft} stroke-width={shaftWidth} />
  <path class="head-fill" d={head} />
</svg>

<style>
  .timeline-arrow {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    overflow: visible;
    pointer-events: none;
    --arrow-fill: #09657d;
    --arrow-outline: #142e48;
  }

  .shaft {
    fill: none;
    stroke-linejoin: round;
  }

  .outline,
  .head-outline {
    stroke: var(--arrow-outline);
  }

  .head-outline {
    fill: var(--arrow-outline);
    stroke-linejoin: round;
  }

  .fill {
    stroke: var(--arrow-fill);
  }

  .head-fill {
    fill: var(--arrow-fill);
  }
</style>
