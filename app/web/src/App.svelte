<script lang="ts">
  import { tick } from 'svelte'
  import GameScreen from './pages/game/GameScreen.svelte'
  import MainMenu from './pages/main-menu/MainMenu.svelte'

  function getScreen() {
    return window.location.hash === '#game' ? 'game' : 'menu'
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

<div class="wood-screen">
  {#if screen === 'game'}
    <GameScreen />
  {:else}
    <MainMenu />
  {/if}
</div>
