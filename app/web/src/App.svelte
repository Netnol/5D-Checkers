<script lang="ts">
  import { tick } from 'svelte'
  import AmbientStars from './features/ambient-stars/AmbientStars.svelte'
  import GameScreen from './pages/game/GameScreen.svelte'
  import MatchSetupScreen from './pages/match-setup/MatchSetupScreen.svelte'
  import { defaultMatchSettings, resolvePlayerColor } from './features/match-setup/model/settings'
  import type { MatchSettings } from './features/match-setup/model/settings'
  import MainMenu from './pages/main-menu/MainMenu.svelte'
  import { defaultReplaySettings } from './features/bot-playback/model/types'
  import type { ReplaySettings } from './features/bot-playback/model/types'
  import BotAnalysisScreen from './pages/bot-analysis/BotAnalysisScreen.svelte'

  function getScreen() {
    if (window.location.hash === '#match-setup') return 'match-setup'
    if (window.location.hash === '#game') return 'game'
    if (window.location.hash === '#bot-game') return 'bot-game'
    if (window.location.hash === '#bot-analysis') return 'bot-analysis'
    return 'menu'
  }

  let screen = $state(getScreen())
  let matchSettings = $state.raw<MatchSettings>(defaultMatchSettings())

  function launchMatch(settings: MatchSettings) {
    matchSettings = { ...settings, playerColor: resolvePlayerColor(settings.playerColor) }
    window.location.hash = 'game'
  }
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

<div class="wood-screen">
  <AmbientStars />
  {#if screen === 'game' || screen === 'bot-game'}
    {#key screen}
      <GameScreen spectating={screen === 'bot-game'} {replaySettings} {matchSettings} />
    {/key}
  {:else if screen === 'match-setup'}
    <MatchSetupScreen onLaunch={launchMatch} />
  {:else if screen === 'bot-analysis'}
    <BotAnalysisScreen onLaunch={launchBots} />
  {:else}
    <MainMenu />
  {/if}
</div>
