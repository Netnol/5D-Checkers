<script lang="ts">
  import { tick } from 'svelte'
  import GameScreen from './pages/game/GameScreen.svelte'
  import MainMenu from './pages/main-menu/MainMenu.svelte'
  import BotAnalysisScreen from './pages/bot-analysis/BotAnalysisScreen.svelte'

  function getScreen() {
    if (window.location.hash === '#game') return 'game'
    if (window.location.hash === '#bot-analysis') return 'bot-analysis'
    return 'menu'
  }

  let screen = $state(getScreen())

  async function updateScreen() {
    const nextScreen = getScreen()
    if (screen === nextScreen) return

    screen = nextScreen
    await tick()
    document.getElementById(screen)?.focus()
  }
</script>

<svelte:window onhashchange={updateScreen} />

<div class="wood-screen" class:menu-active={screen === 'menu'}>
  {#if screen === 'game'}
    <GameScreen />
  {:else if screen === 'bot-analysis'}
    <BotAnalysisScreen />
  {:else}
    <MainMenu />
  {/if}
</div>
