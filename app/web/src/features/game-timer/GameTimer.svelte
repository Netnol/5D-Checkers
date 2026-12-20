<script lang="ts">
  import type { Color } from '@checkers5d/core'
  import whiteTurn from './assets/timer-brown-white.webp'
  import blackTurn from './assets/timer-white-brown.webp'

  interface Props {
    turn: Color
    remaining: Readonly<Record<Color, number>>
  }

  let { turn, remaining }: Props = $props()

  function formatTime(milliseconds: number) {
    const seconds = Math.ceil(milliseconds / 1000)
    const minutes = Math.floor(seconds / 60)
    return `${String(minutes).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
  }
</script>

<div class="game-timer" class:black-turn={turn === 'b'} role="group" aria-label="Игровые часы">
  <img class="timer-face" src={whiteTurn} alt="" width="920" height="360" draggable="false" />
  <img class="timer-face black-face" src={blackTurn} alt="" width="920" height="360" draggable="false" />
  <span class="timer-time black-time" role="timer" aria-label="Время чёрных">{formatTime(remaining.b)}</span>
  <span class="timer-time white-time" role="timer" aria-label="Время белых">{formatTime(remaining.w)}</span>
</div>

<style>
  .game-timer {
    position: relative;
    container-type: inline-size;
    width: var(--game-timer-width, clamp(12rem, 19.6vw, 22rem));
    max-width: 100%;
    aspect-ratio: 920 / 360;
    flex: none;
    pointer-events: none;
    user-select: none;
  }

  .timer-face {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }

  .black-face {
    opacity: 0;
    transition: opacity 280ms ease-in-out;
  }

  .black-turn .black-face {
    opacity: 1;
  }

  .timer-time {
    position: absolute;
    top: 59.5%;
    transform: translate(-50%, -50%);
    font-family: 'Helvetica Neue', Arial, sans-serif;
    font-size: 11.6cqi;
    font-weight: 500;
    font-variant-numeric: tabular-nums;
    line-height: 1;
    white-space: nowrap;
    transition: color 280ms ease-in-out;
  }

  .black-time {
    left: 28.9%;
    color: #f5e5ce;
  }

  .white-time {
    left: 71.4%;
    color: #492b19;
  }

  .black-turn .black-time {
    color: #492b19;
  }

  .black-turn .white-time {
    color: #f5e5ce;
  }

  @media (prefers-reduced-motion: reduce) {
    .black-face, .timer-time {
      transition: none;
    }
  }
</style>
