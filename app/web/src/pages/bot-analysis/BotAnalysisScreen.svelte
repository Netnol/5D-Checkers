<script lang="ts">
  import whiteChecker from '../../assets/bot-analysis-checker-white.png'
  import blackChecker from '../../assets/bot-analysis-checker-black.png'

  const bots = {
    bellman5d: { name: 'Bellman 5D', description: 'Поиск ходов', depth: 2 },
    random5d: { name: 'Random 5D', description: 'Случайные ходы', depth: 0 },
  }

  const sides = [
    { id: 'white', label: 'Белые', image: whiteChecker },
    { id: 'black', label: 'Чёрные', image: blackChecker },
  ] as const

  type BotId = keyof typeof bots

  let selectedBots = $state<Record<'white' | 'black', BotId>>({
    white: 'bellman5d',
    black: 'random5d',
  })
  let mode = $state<'step' | 'quick'>('step')
</script>

<main id="bot-analysis" class="screen-content" tabindex="-1" aria-label="Анализ ботов">
  <a class="back-button glass" href="#menu">
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M20 12H4m8-8-8 8 8 8" />
    </svg>
    Назад в меню
  </a>

  <header class="screen-heading">
    <h1>
      <span class="heading-star" aria-hidden="true">✧</span>
      Анализ ботов
      <span class="heading-star" aria-hidden="true">✧</span>
    </h1>
    <p>Выберите ботов, режим анализа и запустите партию</p>
  </header>

  <div class="analysis-layout">
    <div class="bot-cards">
      {#each sides as side (side.id)}
        <section class="bot-card glass" aria-labelledby={'bot-title-' + side.id}>
          <img class="checker" src={side.image} alt="" draggable="false" />
          <h2 id={'bot-title-' + side.id}>Бот ({side.label})</h2>

          <div class="bot-select glass">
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
            <svg viewBox="0 0 28 28" fill="none" aria-hidden="true">
              <circle cx="14" cy="14" r="11.5" />
              <path d="M14 13v7m0-12v1" />
            </svg>
            <span>{bots[selectedBots[side.id]].description}</span>
            <span class="detail-divider" aria-hidden="true"></span>
            <span>Глубина: {bots[selectedBots[side.id]].depth}</span>
          </div>
        </section>
      {/each}
    </div>

    <section class="mode-panel glass" aria-labelledby="mode-title">
      <h2 id="mode-title">Режим партии</h2>
      <div class="mode-options" role="radiogroup" aria-labelledby="mode-title">
        <label class="mode-option glass" class:active={mode === 'step'}>
          <input type="radio" name="analysis-mode" value="step" bind:group={mode} />
          <svg viewBox="0 0 36 36" fill="none" aria-hidden="true">
            <path d="M7 4v28l25-14L7 4Z" />
          </svg>
          <span>
            <strong>Пошаговый просмотр</strong>
            <small>Отображение всех ходов ботов</small>
          </span>
        </label>
        <label class="mode-option glass" class:active={mode === 'quick'}>
          <input type="radio" name="analysis-mode" value="quick" bind:group={mode} />
          <svg viewBox="0 0 36 36" fill="none" aria-hidden="true">
            <path d="M3 5v26l16-13L3 5Zm16 0v26l16-13L19 5Z" />
          </svg>
          <span>
            <strong>Быстрый результат</strong>
            <small>Только итог партии</small>
          </span>
        </label>
      </div>
    </section>

    <button class="start-button" type="button" disabled title="Запуск партии будет подключён позже">
      <svg viewBox="0 0 36 36" fill="none" aria-hidden="true">
        <path d="M7 4v28l25-14L7 4Z" />
      </svg>
      Запустить партию
    </button>
  </div>
</main>

<style>
  #bot-analysis {
    --unit: clamp(.72px, min(.05981vw, .10627dvh), 1.17px);
    --ink: #211b19;
    --light-border: rgba(255, 255, 255, .63);
    --dark-glass: linear-gradient(170deg, #716965, #49413e 52%, #2f2927);
    display: flex;
    flex-direction: column;
    align-items: center;
    position: relative;
    min-height: 100dvh;
    padding: calc(44 * var(--unit)) clamp(20px, 3vw, 56px) calc(55 * var(--unit));
    color: var(--ink);
    font-family: 'Helvetica Neue', Arial, sans-serif;
  }

  .glass {
    background: linear-gradient(150deg, rgba(255, 255, 255, .28), rgba(255, 255, 255, .12) 56%, rgba(255, 255, 255, .25));
    border: calc(2 * var(--unit)) solid var(--light-border);
    box-shadow: inset 0 calc(-5 * var(--unit)) calc(20 * var(--unit)) rgba(255, 255, 255, .12), 0 calc(10 * var(--unit)) calc(24 * var(--unit)) rgba(70, 53, 48, .07);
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
    top: max(calc(32 * var(--unit)), env(safe-area-inset-top));
    left: max(calc(51 * var(--unit)), env(safe-area-inset-left));
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: calc(17 * var(--unit));
    min-height: 44px;
    box-sizing: border-box;
    padding: calc(15 * var(--unit)) calc(27 * var(--unit));
    border-radius: 999px;
    font-size: max(14px, calc(20 * var(--unit)));
    font-weight: 500;
    text-decoration: none;
    color: inherit;
    transition: transform 160ms ease, background 160ms ease;
  }

  .back-button svg {
    font-size: calc(28 * var(--unit));
  }

  .screen-heading {
    text-align: center;
  }

  h1, h2, p {
    margin: 0;
  }

  .screen-heading h1 {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: calc(30 * var(--unit));
    font-size: calc(57 * var(--unit));
    font-weight: 400;
    letter-spacing: .115em;
    line-height: 1.18;
    text-transform: uppercase;
  }

  .heading-star {
    font-size: .88em;
    line-height: 1;
    letter-spacing: 0;
  }

  .screen-heading p {
    margin-top: calc(20 * var(--unit));
    font-size: max(15px, calc(23 * var(--unit)));
    line-height: 1.35;
    color: #4b423f;
  }

  .analysis-layout {
    width: min(100%, calc(1346 * var(--unit)));
    display: flex;
    flex-direction: column;
    align-items: center;
    margin-top: calc(80 * var(--unit));
    gap: calc(45 * var(--unit));
  }

  .bot-cards {
    width: 100%;
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: calc(174 * var(--unit));
  }

  .bot-card {
    position: relative;
    box-sizing: border-box;
    min-width: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    min-height: calc(290 * var(--unit));
    padding: calc(73 * var(--unit)) calc(48 * var(--unit)) calc(34 * var(--unit));
    border-radius: calc(60 * var(--unit));
    backdrop-filter: blur(calc(9 * var(--unit)));
    background: radial-gradient(ellipse at 50% 89%, rgba(255, 255, 255, .22), transparent 80%), linear-gradient(140deg, rgba(255, 255, 255, .23), rgba(255, 255, 255, .13));
  }

  .checker {
    position: absolute;
    left: 50%;
    top: calc(-87 * var(--unit));
    width: calc(178 * var(--unit));
    height: auto;
    transform: translateX(-50%);
    filter: drop-shadow(0 calc(11 * var(--unit)) calc(7 * var(--unit)) rgba(42, 31, 28, .29));
    pointer-events: none;
  }

  h2 {
    font-size: max(17px, calc(25 * var(--unit)));
    font-weight: 500;
    letter-spacing: .14em;
    line-height: 1.3;
    text-transform: uppercase;
  }

  .bot-select {
    position: relative;
    box-sizing: border-box;
    width: 100%;
    border-radius: 999px;
    margin-top: calc(18 * var(--unit));
    transition: background 160ms ease, box-shadow 160ms ease;
  }

  .bot-select select {
    appearance: none;
    display: block;
    box-sizing: border-box;
    width: 100%;
    min-height: max(44px, calc(66 * var(--unit)));
    padding: calc(16 * var(--unit)) calc(60 * var(--unit)) calc(16 * var(--unit)) calc(32 * var(--unit));
    background: transparent;
    border: 0;
    border-radius: inherit;
    font: inherit;
    font-size: max(18px, calc(28 * var(--unit)));
    font-weight: 500;
    color: inherit;
    cursor: pointer;
  }

  .bot-select svg {
    position: absolute;
    right: calc(25 * var(--unit));
    top: 50%;
    transform: translateY(-50%);
    font-size: calc(25 * var(--unit));
    pointer-events: none;
  }

  .bot-details {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: center;
    gap: calc(16 * var(--unit));
    margin-top: calc(22 * var(--unit));
    font-size: max(14px, calc(20 * var(--unit)));
    font-weight: 500;
    line-height: 1.3;
  }

  .bot-details svg {
    font-size: calc(32 * var(--unit));
  }

  .detail-divider {
    width: 1px;
    height: 1.15em;
    background: currentColor;
    opacity: .8;
  }

  .mode-panel {
    backdrop-filter: blur(calc(9 * var(--unit)));
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 2.75fr);
    align-items: center;
    gap: calc(38 * var(--unit));
    width: 100%;
    min-height: calc(170 * var(--unit));
    box-sizing: border-box;
    padding: calc(31 * var(--unit)) calc(31 * var(--unit)) calc(31 * var(--unit)) calc(55 * var(--unit));
    border-radius: calc(46 * var(--unit));
  }

  .mode-panel h2 {
    display: flex;
    align-items: center;
    min-height: 100%;
    border-right: 1px solid rgba(255, 255, 255, .32);
  }

  .mode-options {
    display: grid;
    grid-template-columns: minmax(0, 1.07fr) minmax(0, 1fr);
    gap: calc(30 * var(--unit));
  }

  .mode-option {
    position: relative;
    box-sizing: border-box;
    min-height: calc(100 * var(--unit));
    display: flex;
    align-items: center;
    justify-content: center;
    gap: calc(22 * var(--unit));
    padding: calc(17 * var(--unit));
    border-radius: calc(33 * var(--unit));
    background-color: rgba(255, 255, 255, .17);
    cursor: pointer;
    transition: transform 160ms ease, background-color 160ms ease, box-shadow 160ms ease;
  }

  .mode-option input {
    position: absolute;
    width: 1px;
    height: 1px;
    opacity: 0;
  }

  .mode-option.active, .start-button {
    color: #fffaf7;
    background: var(--dark-glass);
    border-color: rgba(255, 255, 255, .92);
    box-shadow: inset 0 0 calc(16 * var(--unit)) rgba(255, 255, 255, .13), 0 calc(5 * var(--unit)) calc(9 * var(--unit)) rgba(67, 47, 42, .17);
  }

  .mode-option svg, .start-button svg {
    font-size: calc(37 * var(--unit));
    stroke-width: 2.4;
  }

  .mode-option strong, .mode-option small {
    display: block;
  }

  .mode-option strong {
    font-size: max(16px, calc(24 * var(--unit)));
    font-weight: 500;
    line-height: 1.2;
  }

  .mode-option small {
    font-size: max(13px, calc(18 * var(--unit)));
    line-height: 1.35;
    margin-top: calc(5 * var(--unit));
  }

  .start-button {
    display: flex;
    justify-content: center;
    align-items: center;
    gap: calc(24 * var(--unit));
    min-height: calc(94 * var(--unit));
    width: min(100%, calc(560 * var(--unit)));
    padding: calc(20 * var(--unit)) calc(35 * var(--unit));
    box-sizing: border-box;
    border-width: calc(2 * var(--unit));
    border-style: solid;
    border-radius: calc(40 * var(--unit));
    font: inherit;
    font-size: max(18px, calc(26 * var(--unit)));
    text-transform: uppercase;
    letter-spacing: .05em;
    font-weight: 500;
    box-shadow: inset 0 0 calc(19 * var(--unit)) rgba(255, 255, 255, .15), 0 calc(12 * var(--unit)) calc(20 * var(--unit)) rgba(54, 35, 29, .22);
  }

  .start-button:disabled {
    cursor: not-allowed;
    opacity: 1;
  }

  .back-button:focus-visible, .bot-select select:focus-visible, .mode-option:has(input:focus-visible) {
    outline: 2px solid #55423b;
    outline-offset: 4px;
  }

  @media (hover: hover) {
    .back-button:hover, .mode-option:hover {
      transform: scale(1.025);
      box-shadow: 0 4px 18px rgba(255, 255, 255, .24);
    }

    .back-button:hover, .bot-select:hover, .mode-option:not(.active):hover {
      background-color: rgba(255, 255, 255, .23);
    }
  }

  @media (max-width: 900px) {
    #bot-analysis {
      --unit: .86px;
      padding-top: max(20px, env(safe-area-inset-top));
      padding-bottom: max(32px, env(safe-area-inset-bottom));
    }

    .back-button {
      position: static;
      align-self: flex-start;
      margin-bottom: 24px;
    }

    .screen-heading h1 {
      font-size: clamp(24px, 5vw, 44px);
      gap: .45em;
    }

    .bot-cards {
      gap: 24px;
    }

    .bot-card {
      padding-inline: 24px;
    }

    .mode-panel {
      grid-template-columns: minmax(0, 1fr);
      gap: 20px;
      padding: 24px;
    }

    .mode-panel h2 {
      border-right: 0;
      justify-content: center;
    }
  }

  @media (max-width: 600px) {
    #bot-analysis {
      padding-inline: 16px;
    }

    .bot-cards {
      grid-template-columns: minmax(0, 1fr);
      gap: 78px;
    }

    .mode-options {
      grid-template-columns: minmax(0, 1fr);
      gap: 12px;
    }

    .mode-option {
      justify-content: flex-start;
      padding-inline: 20px;
    }

    .mode-panel {
      padding: 18px;
    }

    .start-button {
      gap: 12px;
      padding-inline: 16px;
      font-size: 18px;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .back-button, .bot-select, .mode-option {
      transition: none;
    }

    .back-button:hover, .mode-option:hover {
      transform: none;
    }
  }
</style>
