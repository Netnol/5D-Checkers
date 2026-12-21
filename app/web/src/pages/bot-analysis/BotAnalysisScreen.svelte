<script lang="ts">
  import type { ReplaySettings } from '../../features/bot-playback/model/types'

  let { onLaunch }: { onLaunch: (settings: ReplaySettings) => void } = $props()
  import whiteChecker from '../../assets/bot-analysis-checker-white.png'
  import blackChecker from '../../assets/bot-analysis-checker-black.png'

  const bots = {
    bellman5d: { name: 'Bellman 5D', description: 'Поиск ходов', depth: 2, depthOptions: [1, 2, 3, 4, 5] },
    random5d: { name: 'Random 5D', description: 'Случайные ходы', depth: 0, depthOptions: [] as number[] },
  }

  const sides = [
    { id: 'black', label: 'чёрные', image: blackChecker },
    { id: 'white', label: 'белые', image: whiteChecker },
  ] as const

  type BotId = keyof typeof bots
  type SideId = typeof sides[number]['id']

  let selectedBots = $state<Record<SideId, BotId>>({
    white: 'bellman5d',
    black: 'random5d',
  })
  let selectedDepths = $state<Record<SideId, number>>({
    white: bots.bellman5d.depth,
    black: bots.bellman5d.depth,
  })
  let mode = $state<'step' | 'quick'>('step')

  function launch() {
    onLaunch({
      white: { id: selectedBots.white, depth: selectedBots.white === 'bellman5d' ? selectedDepths.white : 0 },
      black: { id: selectedBots.black, depth: selectedBots.black === 'bellman5d' ? selectedDepths.black : 0 },
      mode,
    })
  }

  function scrollDepth(select: HTMLSelectElement, side: SideId) {
    function onWheel(event: WheelEvent) {
      if (document.activeElement !== select || event.ctrlKey || event.deltaY === 0) return

      const options = bots[selectedBots[side]].depthOptions
      if (!options.length) return

      event.preventDefault()
      const current = options.indexOf(selectedDepths[side])
      const next = Math.max(0, Math.min(options.length - 1, current + Math.sign(event.deltaY)))
      selectedDepths[side] = options[next]
    }

    select.addEventListener('wheel', onWheel, { passive: false })
    return { destroy: () => select.removeEventListener('wheel', onWheel) }
  }
</script>

<main id="bot-analysis" class="screen-content" tabindex="-1" aria-label="Анализ ботов">
  <a class="back-button outlined" href="#menu">
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M20 12H4m8-8-8 8 8 8" />
    </svg>
    Назад в меню
  </a>

  <h1>Анализ ботов</h1>

  <div class="analysis-layout">
    <div class="bot-cards">
      {#each sides as side (side.id)}
        {@const bot = bots[selectedBots[side.id]]}
        <section class="bot-card outlined" aria-labelledby={'bot-title-' + side.id}>
          <img class="checker" src={side.image} alt="" draggable="false" />

          <div class="bot-config">
            <h2 id={'bot-title-' + side.id}>Бот ({side.label})</h2>
            <div class="bot-select outlined">
              <select aria-label={'Бот: ' + side.label} bind:value={selectedBots[side.id]}>
                {#each Object.entries(bots) as [id, bot] (id)}
                  <option value={id}>{bot.name}</option>
                {/each}
              </select>
              <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="m5 9 7 7 7-7" />
              </svg>
            </div>
            <div class="bot-details">
              <span>{bot.description}</span>
              <span class="detail-divider" aria-hidden="true"></span>
              <div class="depth-setting">
                <span>Глубина:</span>
                {#if bot.depthOptions.length}
                  <div class="depth-select outlined">
                    <select
                      aria-label={'Глубина бота: ' + side.label}
                      bind:value={selectedDepths[side.id]}
                      use:scrollDepth={side.id}
                    >
                      {#each bot.depthOptions as depth (depth)}
                        <option value={depth}>{depth}</option>
                      {/each}
                    </select>
                    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <path d="m5 9 7 7 7-7" />
                    </svg>
                  </div>
                {:else}
                  <span>{bot.depth}</span>
                {/if}
              </div>
            </div>
          </div>
        </section>
      {/each}
    </div>

    <section class="mode-panel" aria-labelledby="mode-title">
      <h2 id="mode-title">Режим партии</h2>
      <div class="mode-options" role="radiogroup" aria-labelledby="mode-title">
        <label class="mode-option outlined" class:active={mode === 'step'}>
          <input type="radio" name="analysis-mode" value="step" bind:group={mode} />
          <span class="mode-icon">
            <svg viewBox="0 0 36 36" fill="none" aria-hidden="true">
              <path d="M7 4v28l25-14L7 4Z" />
            </svg>
          </span>
          <span class="mode-copy">
            <strong>Пошаговый просмотр</strong>
            <small>Отображение всех ходов ботов</small>
          </span>
        </label>
        <label class="mode-option outlined" class:active={mode === 'quick'}>
          <input type="radio" name="analysis-mode" value="quick" bind:group={mode} />
          <span class="mode-icon">
            <svg viewBox="0 0 36 36" fill="none" aria-hidden="true">
              <path d="M3 5v26l16-13L3 5Zm16 0v26l16-13L19 5Z" />
            </svg>
          </span>
          <span class="mode-copy">
            <strong>Быстрый результат</strong>
            <small>Только итог партии</small>
          </span>
        </label>
      </div>

      <button class="start-button" type="button" onclick={launch}>
        <svg viewBox="0 0 36 36" fill="currentColor" aria-hidden="true">
          <path d="M7 4v28l25-14L7 4Z" />
        </svg>
        Запустить партию
      </button>
    </section>
  </div>
</main>

<style>
  #bot-analysis {
    --unit: clamp(.55px, min(.05981vw, .10627dvh), 1.25px);
    --ink: #38281f;
    --line: #6b503d;
    --selected: #52321e;
    --cream: #fff7ec;
    display: flex;
    flex-direction: column;
    align-items: center;
    position: relative;
    min-height: 100dvh;
    padding: calc(96 * var(--unit)) clamp(20px, 4vw, 80px) calc(80 * var(--unit));
    color: var(--ink);
    font-family: 'Helvetica Neue', Arial, sans-serif;
  }

  #bot-analysis:focus {
    outline: none;
  }

  .outlined {
    box-sizing: border-box;
    border: max(1px, calc(1.7 * var(--unit))) solid var(--line);
    background: rgba(253, 246, 235, .09);
  }

  svg {
    width: 1em;
    height: 1em;
    flex-shrink: 0;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  .back-button {
    position: absolute;
    top: max(calc(52 * var(--unit)), env(safe-area-inset-top));
    left: max(calc(46 * var(--unit)), env(safe-area-inset-left));
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: calc(17 * var(--unit));
    min-height: max(44px, calc(67 * var(--unit)));
    padding: calc(12 * var(--unit)) calc(25 * var(--unit));
    border-radius: calc(12 * var(--unit));
    font-size: max(14px, calc(26 * var(--unit)));
    font-weight: 500;
    text-decoration: none;
    color: inherit;
    transition: transform 160ms ease, background-color 160ms ease;
  }

  .back-button svg {
    font-size: calc(34 * var(--unit));
  }

  h1, h2 {
    margin: 0;
  }

  h1 {
    text-align: center;
    font-size: calc(76 * var(--unit));
    font-weight: 600;
    line-height: 1.15;
  }

  h2 {
    font-size: max(22px, calc(41 * var(--unit)));
    font-weight: 600;
    line-height: 1.2;
  }

  .analysis-layout {
    width: min(100%, calc(1540 * var(--unit)));
    display: grid;
    grid-template-columns: minmax(0, 1.18fr) minmax(0, 1fr);
    align-items: start;
    gap: calc(66 * var(--unit));
    margin-top: calc(74 * var(--unit));
  }

  .bot-cards {
    display: grid;
    gap: calc(32 * var(--unit));
  }

  .bot-card {
    display: grid;
    grid-template-columns: minmax(0, calc(244 * var(--unit))) minmax(0, 1fr);
    align-items: center;
    gap: calc(28 * var(--unit));
    min-height: calc(284 * var(--unit));
    padding: calc(31 * var(--unit)) calc(38 * var(--unit));
    border-radius: calc(20 * var(--unit));
  }

  .checker {
    display: block;
    justify-self: center;
    width: calc(260 * var(--unit));
    max-width: 110%;
    height: auto;
    margin-block: calc(-20 * var(--unit));
    filter: drop-shadow(0 calc(10 * var(--unit)) calc(7 * var(--unit)) rgba(42, 31, 28, .23));
    pointer-events: none;
    user-select: none;
  }

  .bot-config {
    min-width: 0;
  }

  .bot-select {
    position: relative;
    width: 100%;
    border-radius: calc(12 * var(--unit));
    margin-top: calc(29 * var(--unit));
    transition: background-color 160ms ease;
  }

  .bot-select select {
    appearance: none;
    display: block;
    box-sizing: border-box;
    width: 100%;
    min-height: max(44px, calc(67 * var(--unit)));
    padding: calc(10 * var(--unit)) calc(54 * var(--unit)) calc(10 * var(--unit)) calc(25 * var(--unit));
    background: transparent;
    border: 0;
    border-radius: inherit;
    font: inherit;
    font-size: max(17px, calc(34 * var(--unit)));
    font-weight: 500;
    color: inherit;
    cursor: pointer;
  }

  .bot-select svg {
    position: absolute;
    right: calc(22 * var(--unit));
    top: 50%;
    transform: translateY(-50%);
    font-size: calc(30 * var(--unit));
    pointer-events: none;
  }

  .bot-details {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: calc(23 * var(--unit));
    margin-top: calc(21 * var(--unit));
    min-height: max(36px, calc(43 * var(--unit)));
    font-size: max(14px, calc(26 * var(--unit)));
    line-height: 1.3;
  }

  .detail-divider {
    width: 1px;
    height: 1.1em;
    background: currentColor;
  }

  .depth-setting {
    display: inline-flex;
    align-items: center;
    gap: 0.35em;
  }

  .depth-select {
    position: relative;
    border-radius: calc(8 * var(--unit));
    transition: background-color 160ms ease;
  }

  .depth-select select {
    appearance: none;
    display: block;
    box-sizing: border-box;
    min-width: max(48px, calc(64 * var(--unit)));
    min-height: max(34px, calc(42 * var(--unit)));
    padding: 0.15em 1.15em 0.15em 0.45em;
    border: 0;
    border-radius: inherit;
    background: transparent;
    color: inherit;
    font: inherit;
    font-variant-numeric: tabular-nums;
    cursor: pointer;
  }

  .depth-select svg {
    position: absolute;
    top: 50%;
    right: 0.35em;
    transform: translateY(-50%);
    font-size: .75em;
    pointer-events: none;
  }

  .mode-panel {
    display: grid;
    align-content: start;
    min-width: 0;
  }

  .mode-panel h2 {
    margin: calc(-10 * var(--unit)) 0 calc(34 * var(--unit)) calc(8 * var(--unit));
    font-size: max(23px, calc(44 * var(--unit)));
  }

  .mode-options {
    display: grid;
    gap: calc(19 * var(--unit));
  }

  .mode-option {
    position: relative;
    display: grid;
    grid-template-columns: calc(94 * var(--unit)) minmax(0, 1fr);
    align-items: center;
    gap: calc(30 * var(--unit));
    min-height: calc(137 * var(--unit));
    padding: calc(24 * var(--unit)) calc(38 * var(--unit));
    border-radius: calc(18 * var(--unit));
    cursor: pointer;
    transition: transform 160ms ease, color 180ms ease, background-color 180ms ease;
  }

  .mode-option input {
    position: absolute;
    width: 1px;
    height: 1px;
    opacity: 0;
  }

  .mode-option.active {
    background-color: var(--selected);
    color: var(--cream);
    border-color: #825a3c;
  }

  .mode-icon {
    display: grid;
    place-items: center;
    min-height: calc(76 * var(--unit));
    padding-right: calc(20 * var(--unit));
    border-right: 1px solid currentColor;
  }

  .mode-icon svg, .start-button svg {
    font-size: calc(52 * var(--unit));
    stroke-width: 2.2;
  }

  .mode-copy strong, .mode-copy small {
    display: block;
  }

  .mode-copy strong {
    font-size: max(17px, calc(34 * var(--unit)));
    font-weight: 600;
    line-height: 1.2;
  }

  .mode-copy small {
    font-size: max(14px, calc(26 * var(--unit)));
    line-height: 1.3;
    margin-top: calc(8 * var(--unit));
  }

  .start-button {
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    gap: calc(30 * var(--unit));
    width: 100%;
    min-height: calc(130 * var(--unit));
    margin-top: calc(64 * var(--unit));
    padding: calc(20 * var(--unit));
    box-sizing: border-box;
    border: max(1px, calc(1.7 * var(--unit))) solid #966c4c;
    border-radius: calc(19 * var(--unit));
    background: linear-gradient(100deg, #442816a3, #57361f80), url('../../assets/menu-board.webp') 46% 100% / 1600% auto no-repeat, #57381f;
    color: var(--cream);
    font: inherit;
    font-size: max(21px, calc(42 * var(--unit)));
    font-weight: 500;
    text-decoration: none;
    box-shadow: inset 0 1px 2px #e8ba8d5c;
    transition: transform 160ms ease, filter 160ms ease;
  }

  .back-button:focus-visible, .start-button:focus-visible, .bot-select select:focus-visible, .depth-select select:focus-visible, .mode-option:has(input:focus-visible) {
    outline: 2px solid #794e2e;
    outline-offset: 4px;
  }

  @media (hover: hover) {
    .back-button:hover, .start-button:hover, .mode-option:hover {
      transform: scale(1.02);
    }

    .start-button:hover {
      filter: brightness(1.08);
    }

    .back-button:hover, .bot-select:hover, .depth-select:hover, .mode-option:not(.active):hover {
      background-color: rgba(253, 246, 235, .4);
    }

    .mode-option.active:hover {
      background-color: #62402a;
    }
  }

  @media (max-width: 860px), (max-aspect-ratio: 5/4) {
    #bot-analysis {
      --unit: .82px;
      padding: max(20px, env(safe-area-inset-top)) max(16px, env(safe-area-inset-right)) max(32px, env(safe-area-inset-bottom)) max(16px, env(safe-area-inset-left));
    }

    .back-button {
      position: static;
      align-self: flex-start;
      margin-bottom: 26px;
    }

    h1 {
      font-size: clamp(32px, 6vw, 52px);
    }

    .analysis-layout {
      grid-template-columns: minmax(0, 1fr);
      width: min(100%, 48rem);
      gap: 30px;
      margin-top: 30px;
    }

    .mode-panel h2 {
      margin: 0 0 18px;
    }

    .start-button {
      margin-top: 28px;
      min-height: 76px;
    }
  }

  @media (max-width: 520px) {
    .bot-cards {
      gap: 16px;
    }

    .bot-card {
      grid-template-columns: minmax(0, 1fr) minmax(0, 2.15fr);
      gap: 12px;
      min-height: 156px;
      padding: 18px 14px;
    }

    .checker {
      width: 100%;
      margin-block: 0;
    }

    .bot-config h2 {
      font-size: 22px;
    }

    .bot-select {
      margin-top: 12px;
    }

    .bot-select select {
      padding-left: 12px;
      padding-right: 36px;
      font-size: 18px;
    }

    .bot-select svg {
      right: 12px;
      font-size: 20px;
    }

    .bot-details {
      gap: 5px 12px;
      margin-top: 10px;
      font-size: 14px;
    }

    .detail-divider {
      display: none;
    }

    .mode-option {
      grid-template-columns: 52px minmax(0, 1fr);
      gap: 14px;
      min-height: 96px;
      padding: 14px;
    }

    .mode-icon {
      min-height: 52px;
      padding-right: 10px;
    }

    .mode-icon svg, .start-button svg {
      font-size: 30px;
    }

    .mode-copy strong {
      font-size: 20px;
    }

    .mode-copy small {
      font-size: 15px;
    }

    .start-button {
      gap: 12px;
      font-size: 23px;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .back-button, .start-button, .bot-select, .depth-select, .mode-option {
      transition: none;
    }

    .back-button:hover, .start-button:hover, .mode-option:hover {
      transform: none;
    }
  }
</style>
