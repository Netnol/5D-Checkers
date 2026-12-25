<script lang="ts">
  import {
    applySubMove, idx, legalSubMoves, nodeAtPly, pendingBoards, present, sqX, sqY,
    inactiveTimelines, startMatch, timelineHistory, timelineIds,
  } from '@checkers5d/core'
  import type { BoardNode, SubMove } from '@checkers5d/core'
  import { onDestroy, onMount, untrack } from 'svelte'
  import { prefersReducedMotion } from 'svelte/motion'
  import { toBoardView } from '../../entities/board'
  import type { SquareCoord } from '../../entities/board'
  import Board from '../../entities/board/ui/Board.svelte'
  import { previewCapture } from '../../entities/game/model/boardMove'
  import { countCapturedPieces } from '../../entities/game/model/capturedPieces'
  import { startTimeJumpDemo } from '../../entities/game/model/timeJumpDemo'
  import BoardLinksPreview from '../../features/board-links/BoardLinksPreview.svelte'
  import TimelineRow from '../../features/board-links/TimelineRow.svelte'
  import BotPlayback from '../../features/bot-playback/BotPlayback.svelte'
  import { PlaybackController } from '../../features/bot-playback/model/PlaybackController.svelte'
  import { defaultReplaySettings } from '../../features/bot-playback/model/types'
  import type { ReplaySettings } from '../../features/bot-playback/model/types'
  import { defaultMatchSettings, resolvePlayerColor } from '../../features/match-setup/model/settings'
  import type { MatchSettings } from '../../features/match-setup/model/settings'
  import ChargesPanel from '../../features/charges-panel/ChargesPanel.svelte'
  import CapturedBoxes from '../../features/captured-boxes/CapturedBoxes.svelte'
  import { GameClock } from '../../features/game-timer/GameClock.svelte'
  import GameTimer from '../../features/game-timer/GameTimer.svelte'
  import BoardViewport from '../../features/movement/BoardViewport.svelte'
  import { neighboringBoard } from '../../features/movement/model/boardNavigation'
  import type { CameraDirection } from '../../features/movement/model/boardNavigation'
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

  let { spectating = false, replaySettings = defaultReplaySettings, matchSettings = defaultMatchSettings() }: {
    spectating?: boolean
    replaySettings?: ReplaySettings
    matchSettings?: MatchSettings
  } = $props()
  const playback = new PlaybackController()
  const playerSide = resolvePlayerColor(matchSettings.playerColor)

  const demo = import.meta.env.DEV ? new URLSearchParams(window.location.search).get('timeJump') : null

  function createMatch() {
    if (!spectating && demo === 'white') return startTimeJumpDemo('w')
    if (!spectating && demo === 'black') return startTimeJumpDemo('b')
    return startMatch(spectating ? undefined : matchSettings.rules)
  }

  const initialMatch = createMatch()
  let match = $state.raw(initialMatch)
  let focusedBoard = $state.raw(initialMatch.heads.get(0)!)
  let cameraBoard = $state.raw(initialMatch.heads.get(0)!)
  let selection = $state.raw<Selection | null>(null)
  let jump = $state.raw<{ from: BoardNode; to: BoardNode; square: number }>()
  let animation = $state.raw<MoveAnimation | null>(null)
  let busy = $state(false)
  let gameId = $state(0)
  let timelineRow = $state.raw<ReturnType<typeof TimelineRow>>()
  let boardViewport = $state.raw<ReturnType<typeof BoardViewport>>()
  let showLinks = $state(false)
  let rearranged = $state(false)
  const clock = new GameClock((spectating ? 10 : matchSettings.minutes) * 60 * 1000)

  const currentPresent = $derived(present(match))
  const presentOffset = $derived(timelineRow?.getPresentOffset() ?? 0)
  const focusOffset = $derived(timelineRow?.getFocusOffset())
  const gameOver = $derived(match.result !== 'ongoing' || clock.expired !== null)
  const computerTurn = $derived(!spectating && matchSettings.mode === 'computer' && match.turn !== playerSide && !gameOver)
  const interactive = $derived(!spectating && !gameOver && !computerTurn && !busy)
  const timelines = $derived(timelineIds(match))
  const inactiveIds = $derived(new Set(inactiveTimelines(match)))
  const pending = $derived(pendingBoards(match))
  const capturedPieces = $derived(countCapturedPieces(match))
  const movesByTimeline = $derived(new Map(timelines.map(id => [id, legalSubMoves(match, id)])))
  const rows = $derived(timelines.map(id => {
    const nodes = timelineHistory(match.heads.get(id)!).filter(node => node.timeline === id)
    if (animation?.phase === 'slide' && animation.node.timeline === id) nodes.push(animation.node)
    return { id, nodes, inactive: inactiveIds.has(id) }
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
    if (clock.expired === 'w') return 'Время белых истекло · Чёрные победили'
    if (clock.expired === 'b') return 'Время чёрных истекло · Белые победили'
    if (computerTurn) return 'Ход компьютера'
    if (!busy && selection && selection.path.length > 1) return 'Продолжите взятие'
    const turn = match.turn === 'w' ? 'Ход белых' : 'Ход чёрных'
    const moves = movesByTimeline.get(selection?.node.timeline ?? pending[0]) ?? []
    if (moves.some(move => move.kind === 'board' && move.move.captured.length > 0)) return `${turn} · Взятие обязательно`
    return travelTargets.size > 0 ? `${turn} · Можно выбрать подсвеченную клетку для прыжка` : turn
  })

  async function commitMove(move: SubMove, recordedMatch?: typeof match, speed = 1) {
    if (busy || gameOver || showLinks || !timelineRow || !boardViewport) return

    clock.pause()
    if (clock.expired) return

    const row = timelineRow
    const viewport = boardViewport
    const currentGameId = gameId
    const source = match.heads.get(move.timeline)!
    const presentBeforeMove = currentPresent
    const next = recordedMatch ?? applySubMove(match, move)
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
      await Promise.all([row.focusOn(focusAfterMove, speed), viewport.centerOnFocus(speed, spectating)])
      if (gameId !== currentGameId) return
    } else {
      await Promise.all([row.focusOn(source, speed), viewport.centerOnFocus(speed, spectating)])
      if (gameId !== currentGameId) return

      animation = { node: nextHead, phase: 'arrow' }
      await row.extendFrom(source, speed)
      if (gameId !== currentGameId) return

      animation = { node: nextHead, phase: 'result' }
      selection = null
      if (!prefersReducedMotion.current) {
        await new Promise<void>(resolve => window.setTimeout(resolve, 140 / speed))
        if (gameId !== currentGameId) return
      }

      animation = { node: nextHead, phase: 'slide' }
      await row.slideIn(nextHead.ply, speed)
      if (gameId !== currentGameId) return
    }

    const nextPresent = present(next)
    if (nextPresent !== presentBeforeMove) {
      await row.movePresentTo(nextPresent, speed)
      if (gameId !== currentGameId) return
    }

    row.finishSlide()
    focusedBoard = focusAfterMove
    cameraBoard = focusAfterMove
    match = next
    animation = null
    busy = false
  }

  function preparePlayback() {
    playback.prepare(replaySettings, replay => {
      gameId += 1
      match = replaySettings.mode === 'quick' ? replay.final : replay.initial
      focusedBoard = replaySettings.mode === 'quick'
        ? [...match.heads.values()].reduce((latest, node) => node.ply > latest.ply ? node : latest)
        : match.heads.get(0)!
      cameraBoard = focusedBoard
      selection = null
      jump = undefined
      animation = null
      busy = false
    })
  }

  async function nextStep() {
    const replay = playback.replay
    const index = playback.step
    if (!spectating || busy || showLinks || !replay || index >= replay.steps.length) return
    const step = replay.steps[index]
    const currentGameId = gameId
    await commitMove(step.move, step.match, playback.speed)
    if (gameId === currentGameId && match === step.match) {
      playback.step = index + 1
      if (playback.step === replay.steps.length) playback.paused = true
    }
  }

  async function previousStep() {
    const replay = playback.replay
    if (!spectating || !playback.paused || busy || showLinks || !replay || playback.step === 0) return

    const index = playback.step
    const step = replay.steps[index - 1]
    const previous = index === 1 ? replay.initial : replay.steps[index - 2].match
    const row = timelineRow
    const viewport = boardViewport
    if (!row || !viewport) return

    const currentGameId = gameId
    const speed = playback.speed
    const source = previous.heads.get(step.move.timeline)!
    const removed = match.heads.get(step.move.timeline)
    const previousPresent = present(previous)
    const oldPresent = currentPresent
    busy = true
    selection = null
    jump = undefined

    if (step.move.kind === 'board' || step.move.kind === 'pass') {
      if (removed) {
        await row.slideOut(removed, speed)
        if (gameId !== currentGameId) return
      }
      match = previous
      animation = null
      await row.retractFrom(source, speed)
      if (gameId !== currentGameId) return
      row.finishSlide(source)
    } else {
      match = previous
      animation = null
      await Promise.all([row.focusOn(source, speed), viewport.centerOnFocus(speed, spectating)])
      if (gameId !== currentGameId) return
      row.finishSlide()
    }

    if (previousPresent !== oldPresent) {
      await row.movePresentTo(previousPresent, speed)
      if (gameId !== currentGameId) return
    }
    focusedBoard = source
    cameraBoard = source
    playback.step = index - 1
    busy = false
  }

  function togglePlayback() {
    const replay = playback.replay
    if (!replay || (busy && playback.paused)) return
    if (playback.paused && playback.step >= replay.steps.length && replay.steps.length > 0) {
      gameId += 1
      match = replay.initial
      focusedBoard = match.heads.get(0)!
      cameraBoard = focusedBoard
      selection = null
      jump = undefined
      animation = null
      playback.step = 0
    }
    playback.paused = !playback.paused
  }

  function activeCameraBoard(): BoardNode {
    const currentHead = match.heads.get(focusedBoard.timeline)
    if (currentHead === focusedBoard && pending.includes(focusedBoard.timeline)) return focusedBoard
    return match.heads.get(pending[0]) ?? currentHead ?? match.heads.get(0)!
  }

  function focusCamera(node: BoardNode) {
    if (!timelineRow || !boardViewport) return
    cameraBoard = node
    void timelineRow.focusOn(node)
    void boardViewport.centerOnFocus()
  }

  function cameraKey(event: KeyboardEvent) {
    if (busy || showLinks || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
    const target = event.target
    if (target instanceof HTMLElement && (target.isContentEditable ||
        ['INPUT', 'SELECT', 'TEXTAREA'].includes(target.tagName))) return

    const viewport = boardViewport
    if (!viewport || !timelineRow) return
    if (event.code === 'Space') {
      if (target instanceof HTMLElement && target.closest('button:not(.square), a, summary')) return
      event.preventDefault()
      if (event.repeat) return
      focusCamera(activeCameraBoard())
      void viewport.zoomToFocus()
      return
    }

    const directions: Record<string, CameraDirection> = {
      ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down',
    }
    const direction = directions[event.code]
    if (!direction) return
    event.preventDefault()

    // After a manual pan, the first arrow returns to the board that needs a move.
    if (viewport.isPanned()) {
      focusCamera(activeCameraBoard())
      return
    }
    const next = neighboringBoard(rows, cameraBoard, direction)
    if (next) focusCamera(next)
  }

  function playbackKey(event: KeyboardEvent) {
    if (!spectating || !playback.paused || busy || event.altKey || event.ctrlKey || event.metaKey || event.repeat) return
    const target = event.target
    if (target instanceof HTMLElement && (target.isContentEditable || target.tagName === 'SELECT')) return
    if (target instanceof HTMLInputElement && (target.type !== 'range' || event.code.startsWith('Arrow'))) return
    if (event.code === 'KeyA') {
      event.preventDefault()
      void previousStep()
    } else if (event.code === 'KeyD') {
      event.preventDefault()
      void nextStep()
    }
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
    clock.reset()
    match = createMatch()
    focusedBoard = match.heads.get(0)!
    cameraBoard = focusedBoard
    selection = null
    jump = undefined
    animation = null
    busy = false
    if (spectating) preparePlayback()
  }

  $effect(() => {
    const running = !spectating && !gameOver && !busy && !showLinks
    const turn = match.turn
    if (clock.expired) selection = null

    untrack(() => {
      if (running) clock.start(turn)
      else clock.pause()
    })
  })

  $effect(() => {
    if (spectating || showLinks || busy || gameOver) return

    const moves = pending.flatMap(id => movesByTimeline.get(id) ?? [])
    if (computerTurn && moves.length) {
      let worker: Worker | undefined
      let cancelled = false
      const timer = window.setTimeout(() => {
        worker = new Worker(new URL('../../features/match-setup/workers/computerMove.worker.ts', import.meta.url), { type: 'module' })
        worker.onmessage = (event: MessageEvent<SubMove | null>) => {
          if (!cancelled && event.data) void commitMove(event.data)
        }
        worker.onerror = () => {
          if (!cancelled) void commitMove(moves[Math.floor(Math.random() * moves.length)])
        }
        worker.postMessage({ match, bot: matchSettings.bot, depth: matchSettings.depth, seed: Math.floor(Math.random() * 0x100000000) })
      }, 350)
      return () => {
        cancelled = true
        window.clearTimeout(timer)
        worker?.terminate()
      }
    }

    const move = moves.every(candidate => candidate.kind === 'pass') ? moves[0] : undefined
    if (!move) return
    const timer = window.setTimeout(() => void commitMove(move), 350)
    return () => window.clearTimeout(timer)
  })

  onMount(() => {
    if (spectating) preparePlayback()
  })

  $effect(() => {
    const replay = playback.replay
    if (!spectating || !replay || playback.loading || playback.paused || busy || showLinks ||
        replaySettings.mode !== 'step' || playback.step >= replay.steps.length) return

    const timer = window.setTimeout(() => void nextStep(), 250 / playback.speed)
    return () => window.clearTimeout(timer)
  })

  onDestroy(() => {
    gameId += 1
    playback.dispose()
    clock.pause()
  })
</script>

<svelte:window onkeydown={event => {
  cameraKey(event)
  playbackKey(event)
}} />

<main
  id={spectating ? 'bot-game' : 'game'}
  class="screen-content game-screen"
  tabindex="-1"
  aria-label={spectating ? 'Просмотр партии ботов' : 'Игровой экран'}
>
  <header class="game-header">
    <a class="wood-button back-button" href="#menu">
      <span aria-hidden="true">←</span>
      В главное меню
    </a>
    <div class="game-info">
      <GameTimer turn={match.turn} remaining={clock.remaining} />
      <ChargesPanel charges={match.charges} />
      <p class="game-status" class:black-turn={match.turn === 'b'} role="status">{statusText}</p>
    </div>
  </header>

  <div class="game-map">
    {#if showLinks}
      <BoardViewport>
        <BoardLinksPreview {rearranged} />
      </BoardViewport>
    {:else}
      {#key gameId}
        <BoardViewport
          initialScale={!spectating && (demo === 'white' || demo === 'black') ? 0.24 : undefined}
          focus={focusOffset}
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
                {@const frame = inactiveIds.has(node.timeline) ? 'inactive' : head || arriving
                  ? (!gameOver ? (turn === 'w' ? 'player' : 'opponent') : undefined)
                  : (node.turn === 'w' ? 'history' : 'history-black')}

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

  <footer class="game-footer" class:spectating>
    {#if !showLinks}
      <CapturedBoxes captured={capturedPieces} />
    {/if}

    <div class="game-controls">
      {#if showLinks}
        <button class="wood-button" type="button" onclick={() => rearranged = !rearranged}>Переставить доски</button>
        <button class="wood-button wood-button--primary" type="button" onclick={() => showLinks = false}>К партии</button>
      {:else}
        <button class="wood-button wood-button--primary" type="button" onclick={restart}>Новая партия</button>
        {#if !spectating}
          <button class="wood-button" type="button" disabled={busy} onclick={() => showLinks = true}>Схема досок</button>
        {/if}
      {/if}
    </div>

    {#if spectating}
      <div class="playback-controls">
        {#if playback.loading}
          <p role="status">Расчёт партии…</p>
        {:else if playback.error}
          <p role="alert">{playback.error}</p>
        {:else if replaySettings.mode === 'step'}
          <BotPlayback
            bind:speed={playback.speed}
            paused={playback.paused}
            onToggle={togglePlayback}
            finished={playback.step > 0 && playback.step === (playback.replay?.steps.length ?? 0)}
            busy={busy}
            currentStep={playback.step}
            totalSteps={playback.replay?.steps.length ?? 0}
            onPrevious={playback.paused && !busy ? () => void previousStep() : undefined}
            onNext={playback.paused && !busy ? () => void nextStep() : undefined}
          />
        {/if}
      </div>
    {/if}
  </footer>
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
    align-items: flex-start;
  }

  .game-info {
    --game-timer-width: clamp(12rem, 19.6vw, 22rem);
    --timer-edge-inset: calc(var(--game-timer-width) * 0.025);
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 0.35rem;
    margin-left: auto;
    min-width: 0;
    max-width: 100%;
  }

  .game-footer {
    position: relative;
    z-index: 1;
    display: grid;
    grid-template-columns: minmax(0, 1fr) max-content minmax(0, 1fr);
    align-items: end;
    gap: 1rem;
    pointer-events: none;
  }

  .game-controls {
    grid-column: 2;
    flex-wrap: nowrap;
    justify-content: center;
    gap: clamp(0.55rem, 1.15vw, 1.25rem);
  }

  .playback-controls {
    grid-column: 3;
    justify-self: end;
    width: min(100%, clamp(14rem, 22.6vw, 24rem));
    min-width: 0;
  }

  @media (max-width: 62rem) {
    .game-footer {
      grid-template-columns: minmax(0, 1fr);
    }

    .game-controls {
      grid-column: 1;
      flex-wrap: wrap;
    }

    .game-footer.spectating {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 0.6rem;
    }

    .game-footer.spectating .game-controls {
      grid-column: 1 / -1;
      grid-row: 2;
    }

    .playback-controls {
      grid-column: 2;
      grid-row: 1;
    }
  }

  @media (max-width: 32rem) {
    .game-footer.spectating {
      grid-template-columns: minmax(0, 1fr);
    }

    .game-footer.spectating .game-controls {
      grid-column: 1;
      grid-row: 2;
    }

    .playback-controls {
      grid-column: 1;
      grid-row: 3;
    }
  }

  .game-status {
    margin: 0;
    margin-inline-end: var(--timer-edge-inset);
    box-sizing: border-box;
    width: max-content;
    min-width: clamp(7.25rem, 8vw, 9rem);
    max-width: calc(100% - var(--timer-edge-inset));
    padding: 0.5rem 0.8rem;
    border-radius: 0.65rem;
    background: #f5e5ce;
    color: #492b19;
    font-family: 'Helvetica Neue', Arial, sans-serif;
    font-size: clamp(0.85rem, 1.15vw, 1.2rem);
    font-weight: 500;
    text-align: center;
    transition: background-color 280ms ease-in-out, color 280ms ease-in-out;
  }

  .game-status.black-turn {
    background: #492b19;
    color: #f5e5ce;
  }

  @media (prefers-reduced-motion: reduce) {
    .game-status {
      transition: none;
    }
  }

  .back-button,
  .game-controls .wood-button {
    display: inline-flex;
    align-items: center;
    gap: 0.55em;
    min-height: clamp(2.75rem, 5.5dvh, 3.5rem);
    padding: 0.45em 0.9em;
    border-radius: clamp(5px, 0.58vw, 10px);
    font-family: 'Helvetica Neue', Arial, sans-serif;
    font-size: clamp(1rem, min(1.43vw, 2.55dvh), 1.625rem);
    font-weight: 400;
    line-height: 1.2;
    cursor: pointer;
    pointer-events: auto;
  }

  .game-controls button {
    justify-content: center;
    min-width: min(100%, 8.5em);
  }

  .game-controls .wood-button--primary {
    min-width: min(100%, 9.5em);
    font-weight: 500;
  }

  .game-controls select {
    appearance: none;
    field-sizing: content;
    min-width: min(100%, 9.85em);
    max-width: 100%;
    padding-right: 2.25em;
    background-image:
      url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16' fill='none'%3E%3Cpath d='m3 6 5 5 5-5' stroke='%23382317' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E"),
      linear-gradient(var(--wood-top), var(--wood-bottom));
    background-repeat: no-repeat;
    background-position: right 0.8em center, center;
    background-size: 0.85em, cover;
  }

  .back-button span {
    font-size: 1.25em;
  }

  .game-controls option {
    color: #382317;
    background: #fff3e6;
  }

  .game-controls .wood-button:disabled {
    cursor: default;
  }
</style>
