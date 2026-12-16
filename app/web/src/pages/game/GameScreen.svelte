<script lang="ts">
  import { start } from '@checkers5d/core'
  import { sameSquare } from '../../entities/board'
  import type { SquareCoord } from '../../entities/board'
  import Board from '../../entities/board/ui/Board.svelte'
  import { toGameView } from '../../entities/game'
  import { playBoardMove, previewCapture } from '../../entities/game/model/boardMove'
  import type { BoardMoveView } from '../../entities/game/model/types'
  import BoardLinksPreview from '../../features/board-links/BoardLinksPreview.svelte'
  import BoardViewport from '../../features/movement/BoardViewport.svelte'

  let position = $state.raw(start())
  let mode = $state<'local' | 'computer'>('local')
  let path = $state.raw<SquareCoord[]>([])
  let showLinks = $state(false)
  let rearranged = $state(false)

  const game = $derived(toGameView(position))
  const turnFrame = $derived(game.status === 'ongoing' ? (game.turn === 'w' ? 'player' : 'opponent') : undefined)
  const computerTurn = $derived(mode === 'computer' && game.turn === 'b' && game.status === 'ongoing')
  const interactive = $derived(game.status === 'ongoing' && !computerTurn)
  const matchingMoves = $derived(path.length === 0 ? [] : game.legalMoves.filter(move =>
    path.every((square, i) => sameSquare(move.path[i], square)),
  ))
  const origins = $derived(interactive && path.length < 2 ? game.legalMoves.map(move => move.path[0]) : [])
  const destinations = $derived(matchingMoves.map(move => move.path[path.length]))
  const preview = $derived(path.length > 1 && matchingMoves[0]
    ? previewCapture(position, path, matchingMoves[0])
    : null)
  const statusText = $derived.by(() => {
    if (game.status === 'white') return 'Белые победили'
    if (game.status === 'black') return 'Чёрные победили'
    if (game.status === 'draw') return 'Ничья'
    if (computerTurn) return 'Ход компьютера'
    if (path.length > 1) return 'Продолжите взятие'

    const turn = game.turn === 'w' ? 'Ход белых' : 'Ход чёрных'
    return game.legalMoves.some(move => move.captured.length > 0) ? `${turn} · Взятие обязательно` : turn
  })

  function commitMove(move: BoardMoveView) {
    position = playBoardMove(position, move)
    path = []
  }

  function selectSquare(square: SquareCoord) {
    if (!interactive) return

    const continuations = matchingMoves.filter(move => sameSquare(move.path[path.length], square))
    if (continuations.length > 0) {
      const nextPath = [...path, square]
      const complete = continuations.find(move => move.path.length === nextPath.length)
      if (complete) commitMove(complete)
      else path = nextPath
      return
    }

    if (path.length > 1) return
    path = origins.some(origin => sameSquare(origin, square)) && !sameSquare(path[0], square) ? [square] : []
  }

  function restart() {
    position = start()
    path = []
  }

  function changeMode(event: Event & { currentTarget: HTMLSelectElement }) {
    mode = event.currentTarget.value === 'computer' ? 'computer' : 'local'
    restart()
  }

  $effect(() => {
    if (showLinks || !computerTurn) return

    const moves = game.legalMoves
    const computerMove = moves[Math.floor(Math.random() * moves.length)]
    const timer = window.setTimeout(() => commitMove(computerMove), 350)
    return () => window.clearTimeout(timer)
  })
</script>

<main id="game" class="screen-content game-screen" tabindex="-1" aria-label="Игровой экран">
  <header class="game-header">
    <a class="wood-button back-button" href="#menu">
      <span aria-hidden="true">←</span>
      В главное меню
    </a>
    <p class="game-status" role="status">{statusText}</p>
  </header>

  <div class="game-map">
    {#if showLinks}
      <BoardViewport>
        <BoardLinksPreview {rearranged} />
      </BoardViewport>
    {:else}
      <BoardViewport>
        <Board
          board={preview?.board ?? game.board}
          {origins}
          {destinations}
          captured={preview?.captured ?? []}
          selected={path.at(-1)}
          {interactive}
          {turnFrame}
          onSelect={selectSquare}
        />
      </BoardViewport>
    {/if}
  </div>

  <div class="game-controls">
    {#if showLinks}
      <button class="wood-button" type="button" onclick={() => rearranged = !rearranged}>Переставить доски</button>
      <button class="wood-button" type="button" onclick={() => showLinks = false}>К партии</button>
    {:else}
      <select class="wood-button" aria-label="Режим игры" value={mode} onchange={changeMode}>
        <option value="local">На двоих</option>
        <option value="computer">Против компьютера</option>
      </select>
      <button class="wood-button" type="button" onclick={restart}>Новая партия</button>
      <button class="wood-button" type="button" onclick={() => showLinks = true}>Схема досок</button>
    {/if}
  </div>
</main>

<style>
  .game-screen {
    display: grid;
    isolation: isolate;
    grid-template-columns: minmax(0, 1fr);
    align-content: space-between;
    gap: clamp(0.75rem, 2vh, 1.25rem);
  }

  .game-map {
    position: fixed;
    inset: 0;
    display: grid;
    grid-template: minmax(0, 1fr) / minmax(0, 1fr);
  }

  .game-header,
  .game-controls {
    position: relative;
    z-index: 1;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.75rem 1rem;
    pointer-events: none;
  }

  .game-header {
    justify-content: space-between;
  }

  .game-controls {
    justify-content: center;
  }

  .game-status {
    margin: 0;
    padding: 0.5rem 0.8rem;
    border-radius: 0.65rem;
    background: #49200de8;
    color: #ffe2a1;
    font-weight: 800;
  }

  .back-button,
  .game-controls .wood-button {
    display: inline-flex;
    align-items: center;
    gap: 0.55rem;
    min-height: 2.75rem;
    padding: 0.45rem 0.9rem 0.55rem;
    border-radius: 0.85rem;
    font-size: clamp(0.95rem, 2vw, 1.15rem);
    font-weight: 800;
    line-height: 1.2;
    cursor: pointer;
    pointer-events: auto;
  }

  .back-button span {
    font-size: 1.25em;
  }

  .game-controls option {
    color: #ffe2a1;
    background: #71320f;
  }
</style>
