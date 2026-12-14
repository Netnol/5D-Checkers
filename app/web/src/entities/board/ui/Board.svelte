<script lang="ts">
  import boardArtwork from '../../../assets/game-board.png'
  import blackKing from '../../../assets/king-black.png'
  import whiteKing from '../../../assets/king-white.png'
  import blackPiece from '../../../assets/piece-black.png'
  import whitePiece from '../../../assets/piece-white.png'
  import { sameSquare } from '../model/sameSquare'
  import type { BoardView, Square, SquareCoord } from '../model/types'

  interface Props {
    board: BoardView
    origins: readonly SquareCoord[]
    destinations: readonly SquareCoord[]
    captured: readonly SquareCoord[]
    selected: SquareCoord | undefined
    interactive: boolean
    onSelect: (square: SquareCoord) => void
  }

  let { board, origins, destinations, captured, selected, interactive, onSelect }: Props = $props()

  const artwork = {
    w: { man: whitePiece, king: whiteKing },
    b: { man: blackPiece, king: blackKing },
  }

  function squareLabel({ x, y, piece }: Square, destination: boolean): string {
    const name = `${'abcdefgh'[x]}${y + 1}`
    if (destination) return `${name}, сюда можно пойти`
    if (!piece) return name

    const color = piece.color === 'w' ? 'белая' : 'чёрная'
    const kind = piece.kind === 'king' ? 'дамка' : 'шашка'
    return `${name}, ${color} ${kind}`
  }
</script>

<div class="board" role="group" aria-label="Шашечная доска 8 на 8">
  <img class="board-artwork" src={boardArtwork} alt="" width="1536" height="1024" draggable="false" />

  <div class="squares">
    {#each board.squares as square (`${square.x},${square.y}`)}
      {#if square.playable}
        {@const origin = origins.some(coord => sameSquare(coord, square))}
        {@const destination = destinations.some(coord => sameSquare(coord, square))}
        {@const active = sameSquare(selected, square)}
        <button
          class="square"
          class:origin
          class:destination
          class:active
          class:captured={captured.some(coord => sameSquare(coord, square))}
          style:grid-column={square.x + 1}
          style:grid-row={8 - square.y}
          type="button"
          disabled={!interactive}
          tabindex={origin || destination || active ? 0 : -1}
          aria-label={squareLabel(square, destination)}
          aria-pressed={active}
          onclick={() => onSelect(square)}
        >
          {#if square.piece}
            <img class="piece" src={artwork[square.piece.color][square.piece.kind]} alt="" draggable="false" />
          {/if}
        </button>
      {/if}
    {/each}
  </div>
</div>

<style>
  .board {
    position: relative;
    width: min(100%, 40rem, 72dvh);
    aspect-ratio: 1100 / 1024;
  }

  .board-artwork {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  .squares {
    position: absolute;
    /* Original playfield bounds mapped to the 1100px-wide center crop. */
    inset: 10.55% 14.55% 12.99% 14.45%;
    display: grid;
    grid-template: repeat(8, minmax(0, 1fr)) / repeat(8, minmax(0, 1fr));
  }

  .square {
    position: relative;
    display: grid;
    place-items: center;
    min-width: 0;
    min-height: 0;
    border: 0;
    padding: 0;
    background: transparent;
  }

  .piece {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: contain;
    pointer-events: none;
  }

  .captured .piece {
    opacity: 0.35;
  }

  .origin:enabled,
  .destination:enabled {
    cursor: pointer;
  }

  .active,
  .origin:enabled:hover,
  .destination:enabled:hover {
    background: #ffce5755;
    box-shadow: inset 0 0 0 2px #ffd983;
  }

  .square:focus-visible {
    z-index: 1;
    outline: 2px solid #fff0bd;
    outline-offset: -2px;
  }

  .destination::after {
    content: '';
    position: absolute;
    width: 28%;
    aspect-ratio: 1;
    border-radius: 50%;
    background: #ffe091;
    box-shadow: 0 0 8px #f4a949b3;
    pointer-events: none;
  }
</style>
