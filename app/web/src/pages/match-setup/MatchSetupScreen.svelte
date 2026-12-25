<script lang="ts">
  import { defaultMatchSettings, loadMatchSettings, saveMatchSettings } from '../../features/match-setup/model/settings'
  import type { MatchSettings } from '../../features/match-setup/model/settings'
  import type { Config5D } from '@checkers5d/core'

  let { onLaunch }: { onLaunch: (settings: MatchSettings) => void } = $props()
  let settings = $state(loadMatchSettings())
  let notice = $state('')
  let form: HTMLFormElement
  let expanded = $state(false)
  const standard = () => defaultMatchSettings().rules

  function preset(name: string): Config5D {
    const rules = standard()
    if (name === 'past' || name === 'both') rules.timeCapture = 'A'
    if (name === 'hop' || name === 'both') rules.hopCapture = true
    return rules
  }

  const rulePreset = $derived.by(() => {
    const r = settings.rules
    const name = r.timeCapture === 'A' ? (r.hopCapture ? 'both' : 'past') : (r.hopCapture ? 'hop' : 'standard')
    const p = preset(name)
    return r.branching.mode === p.branching.mode && r.branching.limit === p.branching.limit &&
      r.maxTimelines === p.maxTimelines && r.lHop === p.lHop && r.rescue === p.rescue &&
      r.rescueWindow === p.rescueWindow && r.drawByAgreement === p.drawByAgreement &&
      r.drawByQuietPlies === p.drawByQuietPlies ? name : 'custom'
  })

  function changePreset(event: Event & { currentTarget: HTMLSelectElement }) {
    if (event.currentTarget.value !== 'custom') settings.rules = preset(event.currentTarget.value)
  }

  function reset() {
    const mode = settings.mode
    settings = { ...defaultMatchSettings(), mode }
    expanded = false
    notice = 'Настройки сброшены'
  }

  function validSettings() {
    if (!form.reportValidity()) return false
    if (settings.rules.maxTimelines === 1) {
      expanded = true
      notice = 'Предел веток должен быть 0 или не меньше 2'
      return false
    }
    return true
  }

  function save() {
    if (!validSettings()) return
    notice = saveMatchSettings($state.snapshot(settings))
      ? 'Настройки сохранены' : 'Не удалось сохранить настройки'
  }

  function launch(event: SubmitEvent) {
    event.preventDefault()
    if (!validSettings()) return
    onLaunch($state.snapshot(settings))
  }
</script>

<main id="match-setup" class="setup-screen" tabindex="-1">
  <div class="setup-content">
    <a class="back" href="#menu"><span aria-hidden="true">←</span> В меню</a>
    <h1>Настройка матча</h1>

    <form class="setup-panel" bind:this={form} onsubmit={launch}>
      <div class="mode-tabs" role="group" aria-label="Режим игры">
        <button type="button" class:active={settings.mode === 'local'} aria-pressed={settings.mode === 'local'}
          onclick={() => settings.mode = 'local'}>На двоих</button>
        <button type="button" class:active={settings.mode === 'computer'} aria-pressed={settings.mode === 'computer'}
          onclick={() => settings.mode = 'computer'}>Против бота</button>
      </div>

      <div class="setup-columns">
        <section class="opponent">
          <h2>{settings.mode === 'computer' ? 'Соперник' : 'Игроки'}</h2>
          {#if settings.mode === 'computer'}
            <div class="field">
              <span id="color-label">Цвет игрока</span>
              <div class="colors" role="group" aria-labelledby="color-label">
                {#each [{ id: 'random', label: 'Случайный' }, { id: 'w', label: 'Белые' }, { id: 'b', label: 'Чёрные' }] as color}
                  <button type="button" class:active={settings.playerColor === color.id}
                    aria-pressed={settings.playerColor === color.id}
                    onclick={() => settings.playerColor = color.id as MatchSettings['playerColor']}>{color.label}</button>
                {/each}
              </div>
            </div>
            <div class="field">
              <label for="bot">Алгоритм бота</label>
              <select id="bot" bind:value={settings.bot}>
                <option value="bellman5d">Bellman</option>
                <option value="random5d">Random</option>
              </select>
            </div>
            {#if settings.bot === 'bellman5d'}
              <div class="field depth-field">
                <label for="depth">Глубина поиска</label>
                <input id="depth" type="number" min="1" max="5" step="1" required bind:value={settings.depth} />
              </div>
            {/if}
          {:else}
            <p class="hint">Два игрока по очереди ходят на одном компьютере.</p>
          {/if}
        </section>

        <section class="parameters">
          <h2>Параметры матча</h2>
          <div class="field">
            <label for="time">Контроль времени</label>
            <select id="time" bind:value={settings.minutes}>
              {#each [5, 10, 15, 30] as minutes}
                <option value={minutes}>{minutes} минут</option>
              {/each}
            </select>
          </div>
          <div class="field">
            <label for="rules">Правила</label>
            <select id="rules" value={rulePreset} onchange={changePreset}>
              <option value="standard">Стандартные</option>
              <option value="past">Взятие в прошлом</option>
              <option value="hop">Взятие между ветками</option>
              <option value="both">Оба взятия</option>
              <option value="custom" disabled>Свои</option>
            </select>
          </div>
          <details bind:open={expanded}>
            <summary>Расширенные правила</summary>
            <div class="advanced">
              <label>Лимит ветвления
                <input type="number" min="1" max="100" step="1" required bind:value={settings.rules.branching.limit} />
              </label>
              <label>Режим ветвления
                <select bind:value={settings.rules.branching.mode}>
                  <option value="charges">Заряды</option>
                  <option value="imbalance">Дисбаланс</option>
                </select>
              </label>
              <label>Предел веток (0 — без предела)
                <input type="number" min="0" max="100" step="1" required bind:value={settings.rules.maxTimelines} />
              </label>
              <label><input type="checkbox" checked={settings.rules.timeCapture === 'A'}
                onchange={e => settings.rules.timeCapture = e.currentTarget.checked ? 'A' : 'B'} /> Взятие в прошлом</label>
              <label><input type="checkbox" bind:checked={settings.rules.lHop} /> Перескок между ветками</label>
              <label><input type="checkbox" bind:checked={settings.rules.hopCapture} /> Взятие при перескоке</label>
              <label><input type="checkbox" bind:checked={settings.rules.rescue} /> Спасение доски</label>
              <label><input type="checkbox" bind:checked={settings.rules.rescueWindow} /> Окно спасения</label>
              <label><input type="checkbox" bind:checked={settings.rules.drawByAgreement} /> Ничья по соглашению</label>
              <label><input type="checkbox" bind:checked={settings.rules.drawByQuietPlies} /> Ничья при застое</label>
            </div>
          </details>
        </section>
      </div>

      <div class="actions">
        <span class="notice" role="status">{notice}</span>
        <button type="button" onclick={save}>Сохранить</button>
        <button type="button" onclick={reset}>Сбросить</button>
        <button type="submit" class="active">Начать матч</button>
      </div>
    </form>
  </div>
</main>

<style>
  .setup-screen {
    box-sizing: border-box;
    min-height: 100dvh;
    padding: max(1.5rem, env(safe-area-inset-top)) max(2.4vw, env(safe-area-inset-right)) max(2.5rem, env(safe-area-inset-bottom)) max(2.4vw, env(safe-area-inset-left));
    position: relative;
    z-index: 1;
    background: transparent;
    color: #372316;
    font-family: 'Helvetica Neue', Arial, sans-serif;
  }
  .setup-screen:focus { outline: none; }
  .setup-content { max-width: 112rem; margin: 0 auto; }
  .back { display: inline-flex; gap: .55em; align-items: center; margin-left: .35em; color: inherit; text-decoration: none; font-size: clamp(1.15rem, 2.2vw, 2.4rem); font-weight: 600; }
  h1 { font-size: clamp(2.4rem, 5.3vw, 5.7rem); margin: .28em .14em .27em; line-height: 1.12; }
  .setup-panel { border: 1.5px solid #fff3e1; border-radius: clamp(10px, 0.9vw, 16px); padding: clamp(16px, 2vw, 38px); background: #eee1d12b; box-shadow: inset 0 0 0 1px #8e75624d; }
  button, select, input[type=number] { box-sizing: border-box; font: inherit; color: inherit; border: 1px solid #8b705a; border-radius: clamp(10px, 0.9vw, 16px); background: #efe3d5; box-shadow: inset 0 1px 2px #fff8ed, 0 1px 2px #533c2626; }
  button { cursor: pointer; }
  button, select, input[type=number], .back {
    transition: transform 160ms ease, background-color 180ms ease, filter 160ms ease;
  }
  button:focus-visible, select:focus-visible, input:focus-visible, summary:focus-visible, .back:focus-visible { outline: 2px solid #70462d; outline-offset: 3px; }
  .active {
    background: linear-gradient(100deg, #46281585, #59391f70), url('../../assets/menu-board.webp') 46% 100% / 1600% auto no-repeat, #57381f;
    color: #fff3df;
    border-color: #f7e6cb;
    box-shadow: inset 0 0 0 1px #9f7652, 0 1px 3px #50331e45;
  }
  .mode-tabs { display: grid; grid-template-columns: 1fr 1fr; gap: 5px; }
  .mode-tabs button { min-height: clamp(48px, 5.2vw, 90px); font-size: clamp(1.2rem, 2.5vw, 2.8rem); font-weight: 600; border-radius: clamp(10px, 0.9vw, 16px); }
  .setup-columns { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); margin: clamp(20px, 2.7vw, 48px) 0 clamp(20px, 2vw, 38px); }
  section { min-width: 0; }
  .opponent { padding-right: clamp(16px, 2.5vw, 44px); border-right: 1px solid #f5e8d7; }
  .parameters { padding-left: clamp(16px, 2.7vw, 48px); }
  h2 { font-size: clamp(1.45rem, 2.7vw, 3rem); margin: 0 0 .75em; padding-bottom: .35em; border-bottom: 1px solid #f4e8d7; }
  .field { display: grid; grid-template-columns: minmax(0, .8fr) minmax(0, 1.45fr); align-items: center; gap: .65em; margin-bottom: clamp(12px, 1.7vw, 30px); font-size: clamp(1rem, 1.9vw, 2rem); }
  .parameters .field { grid-template-columns: minmax(0, 1fr) minmax(0, 1.35fr); }
  select, input[type=number] { width: 100%; min-width: 0; padding: .38em .6em; min-height: 44px; }
  select { cursor: pointer; }
  .colors { display: grid; grid-template-columns: 1.2fr 1fr 1fr; }
  .colors button { min-width: 0; padding: .4em .2em; font-size: .85em; border-radius: 0; }
  .colors button:first-child { border-radius: clamp(10px, 0.9vw, 16px) 0 0 clamp(10px, 0.9vw, 16px); }
  .colors button:last-child { border-radius: 0 clamp(10px, 0.9vw, 16px) clamp(10px, 0.9vw, 16px) 0; }
  .depth-field { grid-template-columns: minmax(0, .8fr) minmax(4rem, .65fr) minmax(0, .8fr); }
  .hint, details { font-size: clamp(1rem, 1.8vw, 1.9rem); }
  details { border-top: 1px solid #f4e8d7; padding-top: .55em; }
  summary { cursor: pointer; }
  .advanced { display: grid; gap: .5em; margin-top: .8em; font-size: .8em; }
  .advanced label { display: flex; align-items: center; gap: .5em; }
  .advanced input[type=number], .advanced select { width: auto; margin-left: auto; }
  .actions { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: clamp(12px, 2vw, 36px); border-top: 1px solid #f4e8d7; padding-top: clamp(16px, 1.7vw, 32px); }
  .notice { align-self: center; margin-right: auto; font-size: clamp(1rem, 1.4vw, 1.4rem); }
  .actions button { padding: .45em 1.25em; font-size: clamp(1.2rem, 2.4vw, 2.7rem); }
  .actions .active { font-weight: 600; }
  @media (hover: hover) {
    button:hover, .back:hover { transform: scale(1.02); }
    button:not(.active):hover, select:hover, input[type=number]:hover {
      background-color: #fff3e5;
    }
    button.active:hover { filter: brightness(1.08); }
    .back:hover { color: #70462d; }
  }
  @media (prefers-reduced-motion: reduce) {
    button, select, input[type=number], .back { transition: none; }
    button:hover, .back:hover { transform: none; }
  }
  @media (max-width: 850px) {
    .setup-columns { grid-template-columns: 1fr; gap: 20px; }
    .opponent { border: 0; padding: 0; }
    .parameters { padding: 0; }
    .field, .parameters .field { grid-template-columns: minmax(0, 1fr) minmax(0, 1.5fr); }
    .depth-field input { max-width: 8rem; }
  }
  @media (max-width: 480px) {
    .field, .parameters .field { grid-template-columns: 1fr; gap: 6px; }
    .actions button { flex: 1; }
  }
</style>
