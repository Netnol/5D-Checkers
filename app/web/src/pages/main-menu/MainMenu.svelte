<script lang="ts">
  import { sineInOut } from 'svelte/easing'
  import { prefersReducedMotion } from 'svelte/motion'
  import { fade, fly } from 'svelte/transition'
  import boardArtwork from '../../assets/menu-board.webp'
  import logo from '../../assets/menu-logo.webp'

  function slideArtwork(node: Element, { direction }: { direction: 'up' | 'down' }) {
    const artwork = node.getBoundingClientRect()
    const page = node.closest('main')!.getBoundingClientRect()
    const y = direction === 'up' ? page.top - artwork.bottom : page.bottom - artwork.top

    return fly(node, {
      y,
      duration: prefersReducedMotion.current ? 0 : 600,
      easing: sineInOut,
      opacity: 1,
    })
  }
</script>

<main
  id="menu"
  class="screen-content menu-page"
  tabindex="-1"
  aria-labelledby="menu-title"
>
  <div class="menu-layout">
    <h1 id="menu-title" class="menu-title">
      <img
        src={logo}
        alt="Шашки 5D"
        width="1774"
        height="887"
        transition:slideArtwork|global={{ direction: 'up' }}
      />
    </h1>

    <nav
      class="menu-actions"
      aria-label="Главное меню"
      transition:fade|global={{ duration: prefersReducedMotion.current ? 0 : 150 }}
    >
      <a class="menu-button menu-button--play" href="#game">
        <svg viewBox="0 0 48 48" aria-hidden="true">
          <path d="M10 5 41 24 10 43Z" fill="currentColor" stroke-linejoin="round" />
        </svg>
        <span>Играть</span>
      </a>
      <button class="menu-button" type="button" disabled>
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="m9.7 2-.7 2.3-2 .9-2.2-1.1-2.1 2.1 1.1 2.2-.9 2L.6 11v2l2.3.7.9 2-1.1 2.2 2.1 2.1L7 18.9l2 .9.7 2.3h3.1l.7-2.3 2-.9 2.2 1.1 2.1-2.1-1.1-2.2.9-2 2.3-.7v-2l-2.3-.7-.9-2 1.1-2.2-2.1-2.1-2.2 1.1-2-.9-.7-2.3Z" />
          <circle cx="11.25" cy="12" r="3.5" />
        </svg>
        <span>Настройки</span>
      </button>
      <button class="menu-button" type="button" disabled>
        <svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
          <circle cx="24" cy="24" r="21" />
          <path d="M24 21v14m0-23v1" stroke-linecap="round" />
        </svg>
        <span>Инфо</span>
      </button>
      <a class="menu-button" href="#bot-analysis">
        <svg class="analysis-icon" viewBox="0 0 48 48" aria-hidden="true">
          <path d="M4 23h10v18H4zM19 5h10v36H19zM34 17h10v24H34z" fill="currentColor" stroke="none" />
        </svg>
        <span>Анализ ботов</span>
      </a>
    </nav>
  </div>

  <img
    class="board-artwork"
    src={boardArtwork}
    alt=""
    width="1774"
    height="887"
    transition:slideArtwork|global={{ direction: 'down' }}
  />
</main>

<style>
  .menu-page {
    --unit: clamp(.42px, min(.05118vw, .09074dvh), 1.25px);
    position: relative;
    z-index: 1;
    isolation: isolate;
    display: grid;
    min-height: 100dvh;
    padding: 0;
    pointer-events: none;
    color: #38281f;
    font-family: 'Helvetica Neue', Arial, sans-serif;
  }

  .menu-layout {
    display: grid;
    grid-template-columns: minmax(0, 28%) minmax(0, 1fr);
    align-items: start;
    box-sizing: border-box;
    padding-inline: max(5.7vw, env(safe-area-inset-left)) max(5.7vw, env(safe-area-inset-right));
  }

  .menu-page:focus {
    outline: none;
  }

  .menu-title {
    grid-area: 1 / 2;
    justify-self: center;
    width: min(100%, calc(940 * var(--unit)));
    margin: calc(150 * var(--unit)) 0 0;
  }

  .menu-title img {
    display: block;
    width: 100%;
    height: auto;
  }

  .menu-actions {
    grid-area: 1 / 1;
    display: grid;
    gap: calc(24 * var(--unit));
    width: min(100%, calc(464 * var(--unit)));
    margin-top: calc(454 * var(--unit));
    padding-bottom: max(20px, env(safe-area-inset-bottom));
    pointer-events: auto;
  }

  .menu-button {
    display: grid;
    grid-template-columns: calc(50 * var(--unit)) minmax(0, 1fr);
    align-items: center;
    gap: calc(52 * var(--unit));
    box-sizing: border-box;
    min-height: max(44px, calc(94 * var(--unit)));
    width: 100%;
    padding: calc(12 * var(--unit)) calc(30 * var(--unit)) calc(12 * var(--unit)) calc(51 * var(--unit));
    border: max(1px, calc(2.2 * var(--unit))) solid #4d3e32;
    border-radius: calc(12 * var(--unit));
    background: rgba(253, 246, 235, .09);
    color: inherit;
    font: inherit;
    font-size: max(16px, calc(39 * var(--unit)));
    font-weight: 400;
    line-height: 1.15;
    text-decoration: none;
    text-align: left;
    cursor: pointer;
    transition: transform 160ms ease, background-color 160ms ease, box-shadow 160ms ease;
  }

  .menu-button:disabled {
    opacity: 1;
    cursor: default;
  }

  .menu-button svg {
    display: block;
    width: 100%;
    aspect-ratio: 1;
    stroke: currentColor;
    stroke-width: 1.7;
    stroke-linejoin: round;
  }

  .menu-button svg[viewBox='0 0 48 48'] {
    stroke-width: 2.6;
  }

  .analysis-icon {
    color: #734b2e;
  }

  .menu-button--play {
    min-height: max(48px, calc(106 * var(--unit)));
    border-color: #966c4c;
    background: linear-gradient(100deg, #442816a3, #57361f80), url('../../assets/menu-board.webp') 46% 100% / 1600% auto no-repeat, #57381f;
    color: #fff7ec;
    font-size: max(18px, calc(43 * var(--unit)));
    font-weight: 500;
    box-shadow: inset 0 1px 2px #e8ba8d5c;
  }

  .menu-button:focus-visible {
    outline: 2px solid #794e2e;
    outline-offset: 4px;
  }

  .board-artwork {
    position: absolute;
    inset: auto 0 0 auto;
    z-index: -1;
    display: block;
    width: min(80%, calc(1554 * var(--unit)));
    height: auto;
    pointer-events: none;
  }

  @media (hover: hover) {
    .menu-button:not(:disabled):hover {
      transform: scale(1.025);
      background-color: #f8ece0;
      box-shadow: 0 4px 12px #50352124;
    }

    .menu-button--play:hover {
      box-shadow: inset 0 0 20px #f4c18c45, 0 4px 12px #50352124;
    }
  }

  @media (max-width: 54rem), (max-aspect-ratio: 5/4) {
    .menu-page {
      --unit: .72px;
    }

    .menu-layout {
      grid-template-columns: minmax(0, 1fr);
      align-content: start;
      justify-items: center;
      gap: clamp(24px, 5vh, 60px);
      padding: max(24px, env(safe-area-inset-top)) max(20px, env(safe-area-inset-right)) max(24px, 26vw, env(safe-area-inset-bottom)) max(20px, env(safe-area-inset-left));
    }

    .menu-title {
      grid-area: auto;
      margin: 0;
      width: min(100%, 38rem);
    }

    .menu-actions {
      grid-area: auto;
      width: min(100%, 25rem);
      margin: 0;
      padding: 0;
      gap: 12px;
    }

    .menu-button {
      grid-template-columns: 30px minmax(0, 1fr);
      gap: 24px;
      min-height: 58px;
      padding: 12px 24px;
      font-size: 23px;
      background-color: #eee5dbb8;
    }

    .menu-button--play {
      min-height: 64px;
      font-size: 26px;
    }

    .board-artwork {
      width: min(100%, 52rem);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .menu-button {
      transition: none;
    }

    .menu-button:not(:disabled):hover {
      transform: none;
    }
  }
</style>
