<script lang="ts">
  import { tick } from 'svelte'
  import GameScreen from './pages/game/GameScreen.svelte'
  import MainMenu from './pages/main-menu/MainMenu.svelte'
  import { defaultReplaySettings } from './features/bot-playback/model/types'
  import type { ReplaySettings } from './features/bot-playback/model/types'
  import BotAnalysisScreen from './pages/bot-analysis/BotAnalysisScreen.svelte'

  function getScreen() {
    if (window.location.hash === '#game') return 'game'
    if (window.location.hash === '#bot-game') return 'bot-game'
    if (window.location.hash === '#bot-analysis') return 'bot-analysis'
    return 'menu'
  }

  let screen = $state(getScreen())
  let replaySettings = $state.raw<ReplaySettings>(defaultReplaySettings)

  function launchBots(settings: ReplaySettings) {
    replaySettings = settings
    window.location.hash = 'bot-game'
  }

  async function updateScreen() {
    const nextScreen = getScreen()
    if (screen === nextScreen) return

    screen = nextScreen
    await tick()
    document.getElementById(screen)?.focus()
  }
</script>

<svelte:window onhashchange={updateScreen} />

<div class="wood-screen" class:menu-active={screen !== 'game' && screen !== 'bot-game'}>
  {#if screen === 'game' || screen === 'bot-game'}
    {#key screen}
      <GameScreen spectating={screen === 'bot-game'} {replaySettings} />
    {/key}
  {:else if screen === 'bot-analysis'}
    <BotAnalysisScreen onLaunch={launchBots} />
  {:else}
    <MainMenu />
  {/if}
</div>
