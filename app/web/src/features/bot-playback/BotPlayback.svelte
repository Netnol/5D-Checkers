<script lang="ts">
  interface Props {
    speed?: number
    paused?: boolean
    currentStep?: number
    totalSteps?: number
    onToggle?: () => void
    finished?: boolean
    busy?: boolean
    onPrevious?: () => void
    onNext?: () => void
  }

  let {
    speed = $bindable(1),
    paused = $bindable(false),
    currentStep = 0,
    totalSteps = 0,
    onToggle,
    finished = false,
    busy = false,
    onPrevious,
    onNext,
  }: Props = $props()
</script>

<section class="bot-playback" aria-label="Управление партией ботов">
  <div class="playback-panel speed-panel">
    <div class="speed-settings">
      <label for="playback-speed">
        Скорость <output for="playback-speed">{speed}×</output>
      </label>
      <input id="playback-speed" type="range" min="1" max="5" step="0.01" bind:value={speed} />
    </div>

    <button
      class="wood-button wood-button--primary pause-button"
      type="button"
      aria-label={paused ? 'Продолжить воспроизведение' : 'Поставить на паузу'}
      disabled={busy && paused}
      onclick={() => onToggle ? onToggle() : paused = !paused}
    >
      <span class="playback-icon" class:play={paused} aria-hidden="true"></span>
      {paused ? (finished ? 'Повторить' : 'Пуск') : 'Пауза'}
    </button>
  </div>

  <div class="playback-panel step-panel">
    <button
      class="wood-button step-button"
      type="button"
      aria-label="Предыдущий ход"
      disabled={currentStep === 0 || !onPrevious}
      onclick={onPrevious}
    >
      <span class="chevron previous" aria-hidden="true"></span>
    </button>

    <output class="step-number" aria-live="polite">Ход {currentStep} / {totalSteps}</output>

    <button
      class="wood-button step-button"
      type="button"
      aria-label="Следующий ход"
      disabled={currentStep >= totalSteps || !onNext}
      onclick={onNext}
    >
      <span class="chevron" aria-hidden="true"></span>
    </button>
  </div>
</section>

<style>
  .bot-playback {
    display: grid;
    gap: 0.4em;
    width: 100%;
    color: #492b19;
    font-family: 'Helvetica Neue', Arial, sans-serif;
    font-size: clamp(0.85rem, 1.25vw, 1.3rem);
    font-weight: 500;
    font-variant-numeric: tabular-nums;
    pointer-events: auto;
    user-select: none;
  }

  .playback-panel {
    box-sizing: border-box;
    border: 1.5px solid #503321;
    border-radius: 0.65em;
    background: linear-gradient(#fff3e6, #f3e2cf);
    box-shadow: inset 0 1px 2px #fffaf0, 0 2px 3px #482b2026;
  }

  .speed-panel {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 4.2em;
    align-items: stretch;
    gap: 0.45em;
    padding: 0.3em 0.4em;
  }

  .speed-settings {
    display: grid;
    align-content: center;
    gap: 0.12em;
    min-width: 0;
    padding: 0.12em 0.45em;
  }

  .speed-settings label {
    display: flex;
    align-items: center;
    gap: 0.75em;
    white-space: nowrap;
  }

  .speed-settings input {
    appearance: none;
    width: 100%;
    min-width: 0;
    height: 1.65em;
    margin: 0;
    background: transparent;
    cursor: pointer;
    font-size: inherit;
  }

  .speed-settings input::-webkit-slider-runnable-track {
    height: 0.5em;
    border-radius: 999px;
    background: #754020;
  }

  .speed-settings input::-webkit-slider-thumb {
    appearance: none;
    width: 1.4em;
    height: 1.4em;
    margin-top: -0.45em;
    border: 1.5px solid #503321;
    border-radius: 50%;
    background: linear-gradient(#93603a, #60351d);
    box-shadow: inset 0 1px 2px #c38d5e66;
  }

  .speed-settings input::-moz-range-track {
    height: 0.5em;
    border-radius: 999px;
    background: #754020;
  }

  .speed-settings input::-moz-range-thumb {
    width: 1.3em;
    height: 1.3em;
    border: 1.5px solid #503321;
    border-radius: 50%;
    background: linear-gradient(#93603a, #60351d);
  }

  .speed-settings input:focus-visible {
    outline: 2px solid #855b39;
    outline-offset: 3px;
    border-radius: 4px;
  }

  .pause-button {
    display: grid;
    place-content: center;
    justify-items: center;
    gap: 0.15em;
    min-height: 3.25em;
    padding: 0.3em 0.2em;
    border-radius: 0.5em;
    font-size: 0.85em;
    font-weight: 500;
    cursor: pointer;
  }

  .playback-icon {
    position: relative;
    width: 1.7em;
    height: 1.4em;
  }

  .playback-icon::before,
  .playback-icon::after {
    position: absolute;
    top: 0;
    width: 0.32em;
    height: 100%;
    border-radius: 0.14em;
    background: currentColor;
    content: '';
  }

  .playback-icon::before {
    left: 0.35em;
  }

  .playback-icon::after {
    right: 0.35em;
  }

  .playback-icon.play::before {
    inset: 0;
    width: 100%;
    clip-path: polygon(20% 0, 95% 50%, 20% 100%);
    border-radius: 0;
  }

  .playback-icon.play::after {
    display: none;
  }

  .step-panel {
    display: grid;
    grid-template-columns: 2.9em minmax(0, 1fr) 2.9em;
    align-items: center;
    gap: 0.35em;
    padding: 0.3em 0.55em;
  }

  .step-button {
    display: grid;
    place-items: center;
    min-height: 2em;
    padding: 0;
    border-radius: 0.45em;
    font-size: inherit;
    color: inherit;
    cursor: pointer;
  }

  .step-button:disabled {
    cursor: default;
  }

  .chevron {
    width: 0.55em;
    height: 0.55em;
    border-right: 0.2em solid currentColor;
    border-top: 0.2em solid currentColor;
    border-radius: 0.08em;
    transform: translateX(-0.1em) rotate(45deg);
  }

  .chevron.previous {
    transform: translateX(0.1em) rotate(-135deg);
  }

  .step-number {
    text-align: center;
    white-space: nowrap;
  }
</style>
