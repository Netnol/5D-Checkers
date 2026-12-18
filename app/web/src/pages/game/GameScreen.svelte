<script lang="ts">
  import {
    applySubMove, idx, legalSubMoves, nodeAtPly, pendingBoards, present, sqX, sqY,
    startMatch, timelineHistory, timelineIds,
  } from '@checkers5d/core'
  import type { BoardNode, SubMove } from '@checkers5d/core'
  import { onDestroy } from 'svelte'
  import { prefersReducedMotion } from 'svelte/motion'
  import { toBoardView } from '../../entities/board'
  import type { SquareCoord } from '../../entities/board'
  import Board from '../../entities/board/ui/Board.svelte'
  import { previewCapture } from '../../entities/game/model/boardMove'
  import { startTimeJumpDemo } from '../../entities/game/model/timeJumpDemo'
  import BoardLinksPreview from '../../features/board-links/BoardLinksPreview.svelte'
  import TimelineRow from '../../features/board-links/TimelineRow.svelte'
  import BoardViewport from '../../features/movement/BoardViewport.svelte'
  import PresentLine from '../../features/present-line/PresentLine.svelte'

  type TravelMove = Extract<SubMove, { kind: 'timeJump' | 'hop' }>
  type LocalMove = Extract<SubMove, { kind: 'board' }>

  interface Selection {
    node: BoardNode
    path: readonly number[]
  }

  interface MoveAnimation {
    node: BoardNode
    phase: 'arrow' | 'result' | 'slide'
  }

  const demo = import.meta.env.DEV ? new URLSearchParams(window.location.search).get('timeJump') : null

  function createMatch() {
    if (demo === 'white') return startTimeJumpDemo('w')
    if (demo === 'black') return startTimeJumpDemo('b')
    return startMatch()
  }

  const initialMatch = createMatch()
  let match = $state.raw(initialMatch)
  let focusedBoard = $state.raw(initialMatch.heads.get(0)!)
  let selection = $state.raw<Selection | null>(null)
  let jump = $state.raw<{ from: BoardNode; to: BoardNode; square: number }>()
  let animation = $state.raw<MoveAnimation | null>(null)
  let busy = $state(false)
  let gameId = $state(0)
  let timelineRow = $state.raw<ReturnType<typeof TimelineRow>>()
  let boardViewport = $state.raw<ReturnType<typeof BoardViewport>>()
  let mode = $state<'local' | 'computer'>('local')
  let showLinks = $state(false)
  let rearranged = $state(false)

  const currentPresent = $derived(present(match))
  const presentOffset = $derived(timelineRow?.getPresentOffset() ?? 0)
  const focusOffset = $derived(timelineRow?.getFocusOffset())
  const computerTurn = $derived(mode === 'computer' && match.turn === 'b' && match.result === 'ongoing')
  const interactive = $derived(match.result === 'ongoing' && !computerTurn && !busy)
  const timelines = $derived(timelineIds(match))
  const pending = $derived(pendingBoards(match))
  const movesByTimeline = $derived(new Map(timelines.map(id => [id, legalSubMoves(match, id)])))
  const rows = $derived(timelines.map(id => {
    const nodes = timelineHistory(match.heads.get(id)!).filter(node => node.timeline === id)
    if (animation?.phase === 'slide' && animation.node.timeline === id) nodes.push(animation.node)
    return { id, nodes }
  }))

  function coord(square: number): SquareCoord {
    return { x: sqX(square), y: sqY(square) }
  }

  function origin(move: SubMove): number | undefined {
    if (move.kind === 'board') return move.move.path[0]
    if (move.kind === 'pass') return undefined
    return move.square
  }

  const matchingMoves = $derived.by(() => {
    const chosen = selection
    if (!chosen) return []
    return (movesByTimeline.get(chosen.node.timeline) ?? []).filter((move): move is LocalMove =>
      move.kind === 'board' && chosen.path.every((square, i) => move.move.path[i] === square),
    )
  })
  const destinations = $derived.by(() => {
    const length = selection?.path.length ?? 0
    return matchingMoves.map(move => coord(move.move.path[length]))
  })
  const preview = $derived(selection && selection.path.length > 1 && matchingMoves[0]
    ? previewCapture(selection.node, selection.path.map(coord), {
        path: matchingMoves[0].move.path.map(coord), captured: matchingMoves[0].move.captured.map(coord),
      })
    : null)

  const travelTargets = $derived.by(() => {
    const targets = new Map<BoardNode, TravelMove>()
    if (!interactive || !selection || selection.path.length !== 1) return targets

    const { node, path } = selection
    for (const move of movesByTimeline.get(node.timeline) ?? []) {
      if ((move.kind !== 'timeJump' && move.kind !== 'hop') || move.square !== path[0]) continue
      const target = move.kind === 'timeJump' ? nodeAtPly(node, move.toPly) : match.heads.get(move.toTimeline)
      if (target) targets.set(target, move)
    }
    return targets
  })

  const statusText = $derived.by(() => {
    if (match.result === 'w') return 'Белые победили'
    if (match.result === 'b') return 'Чёрные победили'
    if (match.result === 'draw') return 'Ничья'
    if (computerTurn) return 'Ход компьютера'
    if (!busy && selection && selection.path.length > 1) return 'Продолжите взятие'
    const turn = match.turn === 'w' ? 'Ход белых' : 'Ход чёрных'
    const moves = movesByTimeline.get(selection?.node.timeline ?? pending[0]) ?? []
    if (moves.some(move => move.kind === 'board' && move.move.captured.length > 0)) return `${turn} · Взятие обязательно`
    return travelTargets.size > 0 ? `${turn} · Можно выбрать подсвеченную клетку для прыжка` : turn
  })

  async function commitMove(move: SubMove) {
    if (busy || !timelineRow || !boardViewport) return

    const row = timelineRow
    const viewport = boardViewport
    const currentGameId = gameId
    const source = match.heads.get(move.timeline)!
    const presentBeforeMove = currentPresent
    const next = applySubMove(match, move)
    const nextHead = next.heads.get(move.timeline)!
    let focusAfterMove = nextHead
    busy = true

    if (move.kind === 'timeJump' || move.kind === 'hop') {
      const target = move.kind === 'timeJump'
        ? nodeAtPly(source, move.toPly)!
        : match.heads.get(move.toTimeline)!
      const destinationTimeline = move.kind === 'timeJump'
        ? timelineIds(next).find(id => !match.heads.has(id))!
        : move.toTimeline
      focusAfterMove = next.heads.get(destinationTimeline)!
      jump = { from: source, to: target, square: move.square }
      selection = null
      match = next
      await Promise.all([row.focusOn(focusAfterMove), viewport.centerOnFocus()])
      if (gameId !== currentGameId) return
    } else {
      await Promise.all([row.focusOn(source), viewport.centerOnFocus()])
      if (gameId !== currentGameId) return

      animation = { node: nextHead, phase: 'arrow' }
      await row.extendFrom(source)
      if (gameId !== currentGameId) return

      animation = { node: nextHead, phase: 'result' }
      selection = null
      if (!prefersReducedMotion.current) {
        await new Promise<void>(resolve => window.setTimeout(resolve, 140))
        if (gameId !== currentGameId) return
      }

      animation = { node: nextHead, phase: 'slide' }
      await row.slideIn(nextHead.ply)
      if (gameId !== currentGameId) return
    }

    const nextPresent = present(next)
    if (nextPresent !== presentBeforeMove) {
      await row.movePresentTo(nextPresent)
      if (gameId !== currentGameId) return
    }

    row.finishSlide()
    focusedBoard = focusAfterMove
    match = next
    animation = null
    busy = false
  }

  function selectSquare(node: BoardNode, square: SquareCoord) {
    if (!interactive) return

    const index = idx(square.x, square.y)
    const travel = travelTargets.get(node)
    if (travel?.square === index) {
      void commitMove(travel)
      return
    }
    if (match.heads.get(node.timeline) !== node) return

    if (selection?.node === node) {
      const chosen = selection
      const continuations = matchingMoves.filter(move => move.move.path[chosen.path.length] === index)
      if (continuations.length > 0) {
        const path = [...chosen.path, index]
        const complete = continuations.find(move => move.move.path.length === path.length)
        if (complete) void commitMove(complete)
        else selection = { node, path }
        return
      }
    }

    if (selection && selection.path.length > 1) return
    const canSelect = movesByTimeline.get(node.timeline)?.some(move => origin(move) === index)
    const alreadySelected = selection?.node === node && selection.path[0] === index
    selection = canSelect && !alreadySelected ? { node, path: [index] } : null
  }

  function restart() {
    gameId += 1
    match = createMatch()
    focusedBoard = match.heads.get(0)!
    selection = null
    jump = undefined
    animation = null
    busy = false
  }

  function changeMode(event: Event & { currentTarget: HTMLSelectElement }) {
    mode = event.currentTarget.value === 'computer' ? 'computer' : 'local'
    restart()
  }

  $effect(() => {
    if (showLinks || busy || match.result !== 'ongoing') return

    const moves = pending.flatMap(id => movesByTimeline.get(id) ?? [])
    const move = computerTurn
      ? moves[Math.floor(Math.random() * moves.length)]
      : moves.every(candidate => candidate.kind === 'pass') ? moves[0] : undefined
    if (!move) return

    const timer = window.setTimeout(() => void commitMove(move), 350)
    return () => window.clearTimeout(timer)
  })

  onDestroy(() => { gameId += 1 })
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
      {#key gameId}
        <BoardViewport
          initialScale={demo === 'white' || demo === 'black' ? 0.24 : undefined}
          focus={focusOffset}
          following={busy}
          bind:this={boardViewport}
        >
          {#snippet background(offsetX: number, scale: number)}
            <PresentLine
              x={`calc(50% + ${offsetX + presentOffset * scale}px)`}
              tone={match.turn === 'w' ? 'light' : 'dark'}
              {scale}
            />
          {/snippet}

          {#snippet children(leftFromCenter: number)}
            <TimelineRow {leftFromCenter} {rows} presentPly={currentPresent} {focusedBoard} {jump} bind:this={timelineRow}>
              {#snippet board(node: BoardNode)}
                {@const shown = animation?.node.parent === node ? animation : null}
                {@const arriving = animation?.node === node}
                {@const head = match.heads.get(node.timeline) === node && shown?.phase !== 'slide'}
                {@const moves = head && interactive ? movesByTimeline.get(node.timeline) ?? [] : []}
                {@const path = selection?.node === node ? selection.path : undefined}
                {@const target = travelTargets.get(node)}
                {@const latestJumpSquare = jump && (jump.from === node || jump.to === node) ? jump.square : undefined}
                {@const markedSquare = path?.at(-1) ?? latestJumpSquare}
                {@const snapshot = shown?.phase === 'result' ? shown.node.board : node.board}
                {@const previewHere = path && path.length > 1 ? preview : null}
                {@const turn = arriving ? match.turn : node.turn}
                {@const frame = head || arriving ? (match.result === 'ongoing' ? (turn === 'w' ? 'player' : 'opponent') : undefined) : 'history'}

                <Board
                  board={previewHere?.board ?? toBoardView(snapshot)}
                  origins={(selection?.path.length ?? 0) < 2 ? moves.flatMap(move => {
                    const square = origin(move)
                    return square === undefined ? [] : [coord(square)]
                  }) : []}
                  destinations={target ? [coord(target.square)] : path && interactive ? destinations : []}
                  captured={previewHere?.captured ?? []}
                  selected={markedSquare === undefined ? undefined : coord(markedSquare)}
                  interactive={moves.length > 0 || target !== undefined}
                  turnFrame={frame}
                  onSelect={square => selectSquare(node, square)}
                />
              {/snippet}
            </TimelineRow>
          {/snippet}
        </BoardViewport>
      {/key}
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
      <button class="wood-button" type="button" disabled={busy} onclick={() => showLinks = true}>Схема досок</button>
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
