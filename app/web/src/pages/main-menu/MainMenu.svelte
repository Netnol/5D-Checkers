<script lang="ts">
  import { sineInOut } from 'svelte/easing'
  import { prefersReducedMotion } from 'svelte/motion'
  import { fade, fly } from 'svelte/transition'
  import boardArtwork from '../../assets/menu-board.png'
  import logo from '../../assets/menu-logo.png'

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
        alt="Шашки 4D"
        width="1536"
        height="1024"
        transition:slideArtwork|global={{ direction: 'up' }}
      />
    </h1>

    <nav
      class="menu-actions"
      aria-label="Главное меню"
      transition:fade|global={{ duration: prefersReducedMotion.current ? 0 : 150 }}
    >
      <a class="wood-button menu-button menu-button--play" href="#game">Играть</a>
      <button class="wood-button menu-button" type="button" disabled>Правила</button>
    </nav>
  </div>

  <div
    class="menu-tools"
    role="group"
    aria-label="Настройки и информация"
    transition:fade|global={{ duration: prefersReducedMotion.current ? 0 : 150 }}
  >
    <button class="wood-button tool-button" type="button" aria-label="Настройки" disabled>
      <span class="settings-icon" aria-hidden="true">⚙︎</span>
    </button>
    <button class="wood-button tool-button" type="button" aria-label="Информация" disabled>
      <span class="info-icon" aria-hidden="true">i</span>
    </button>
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
    position: relative;
    z-index: 1;
    isolation: isolate;
    display: grid;
    grid-template-rows: 1fr auto;
    pointer-events: none;
  }

  .menu-actions,
  .menu-tools {
    pointer-events: auto;
  }

  .menu-layout {
    display: grid;
    grid-template: 'actions logo' / minmax(0, 0.85fr) minmax(0, 1.4fr);
    align-items: center;
    gap: clamp(1.5rem, 5vw, 6rem);
    width: min(100%, 94rem);
    box-sizing: border-box;
    margin-inline: auto;
    padding-inline: clamp(1.5rem, 5vw, 6rem);
  }

  .menu-title {
    grid-area: logo;
    width: min(100%, 49rem);
    margin: 0;
    justify-self: center;
    transform: translateY(-8%);
  }

  .menu-title img {
    display: block;
    width: 100%;
    height: auto;
  }

  .menu-actions {
    grid-area: actions;
    display: grid;
    gap: clamp(0.9rem, 2vh, 1.4rem);
    width: min(100%, 24rem);
  }

  .menu-button {
    min-height: clamp(3.7rem, 8vh, 5.2rem);
    padding: 0.55rem 1.25rem 0.7rem;
    border-radius: clamp(1.1rem, 2vw, 1.65rem);
    font-size: clamp(1.55rem, 3.2vw, 2.85rem);
    font-weight: 900;
    line-height: 1.1;
  }

  .menu-button--play {
    --wood-top: #cb7732;
    --wood-bottom: #9e4918;
    display: grid;
    place-items: center;
  }

  .menu-tools {
    display: flex;
    gap: clamp(0.7rem, 1.1vw, 1.1rem);
    justify-self: start;
    align-self: end;
  }

  .tool-button {
    display: grid;
    place-items: center;
    width: clamp(2.85rem, 5vw, 4.25rem);
    aspect-ratio: 1;
    border-radius: 28%;
    padding: 0;
  }

  .settings-icon {
    font-size: clamp(1.55rem, 2.85vw, 2.4rem);
    line-height: 1;
  }

  .info-icon {
    display: grid;
    place-items: center;
    box-sizing: border-box;
    width: 55%;
    aspect-ratio: 1;
    border: 2px solid currentColor;
    border-radius: 50%;
    font-size: clamp(0.95rem, 1.7vw, 1.5rem);
    font-weight: 900;
    line-height: 1;
  }

  .board-artwork {
    position: absolute;
    inset: auto 0 0 auto;
    z-index: -1;
    display: block;
    width: min(69%, 82rem);
    height: auto;
    pointer-events: none;
  }

  @media (max-width: 42rem) {
    .menu-layout {
      grid-template: 'logo' 'actions' / minmax(0, 1fr);
      align-content: center;
      gap: 1.2rem;
      padding: 1rem 0 2.5rem;
    }

    .menu-title {
      width: min(100%, 28rem);
      transform: none;
    }

    .menu-actions {
      justify-self: center;
      width: min(80%, 22rem);
    }

    .board-artwork {
      width: min(92%, 36rem);
    }
  }
</style>
