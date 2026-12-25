<script lang="ts">
  import boardArtwork from '../../../assets/game-board-flat.webp'
  import blackKing from '../../../assets/king-black.png'
  import whiteKing from '../../../assets/king-white.png'
  import blackPiece from '../../../assets/piece-black.png'
  import whitePiece from '../../../assets/piece-white.png'
  import { sameSquare } from '../model/sameSquare'
  import type { BoardView, Square, SquareCoord } from '../model/types'

  interface Props {
    board: BoardView
    origins?: readonly SquareCoord[]
    destinations?: readonly SquareCoord[]
    captured?: readonly SquareCoord[]
    selected?: SquareCoord
    interactive?: boolean
    turnFrame?: 'player' | 'opponent' | 'history' | 'history-black' | 'inactive'
    onSelect?: (square: SquareCoord) => void
  }

  let {
    board, origins = [], destinations = [], captured = [], selected,
    interactive = false, turnFrame, onSelect,
  }: Props = $props()

  const files = 'abcdefgh'
  const artwork = {
    w: { man: whitePiece, king: whiteKing },
    b: { man: blackPiece, king: blackKing },
  }

  function squareLabel({ x, y, piece }: Square, destination: boolean): string {
    const name = `${files[x]}${y + 1}`
    if (destination) return `${name}, сюда можно пойти`
    if (!piece) return name

    const color = piece.color === 'w' ? 'белая' : 'чёрная'
    const kind = piece.kind === 'king' ? 'дамка' : 'шашка'
    return `${name}, ${color} ${kind}`
  }
</script>

<div
  class="board"
  class:player-turn={turnFrame === 'player'}
  class:opponent-turn={turnFrame === 'opponent'}
  class:history-frame={turnFrame === 'history' || turnFrame === 'history-black'}
  class:history-black={turnFrame === 'history-black'}
  class:inactive-frame={turnFrame === 'inactive'}
  role="group"
  aria-label="Шашечная доска 8 на 8"
>
  <img class="board-artwork" src={boardArtwork} alt="" width="1293" height="1216" draggable="false" />

  <div class="playfield">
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
            onclick={() => onSelect?.(square)}
          >
            {#if square.piece}
              <img class="piece" src={artwork[square.piece.color][square.piece.kind]} alt="" draggable="false" />
            {/if}
          </button>
        {/if}
      {/each}
    </div>
  </div>

  {#if turnFrame}
    <div class="turn-frame" aria-hidden="true"></div>
  {/if}
</div>

<style>
  .board {
    /* Track widths and heights measured from the artwork, in source pixels. */
    --board-columns: 152fr 145fr 144fr 145fr 144fr 148fr 144fr 150fr;
    --board-rows: 151fr 142fr 139fr 135fr 131fr 130fr 131fr 137fr;
    /* The visible board starts at (11, 9) and ends at (1282, 1202). */
    --artwork-inset: calc(100% * 9 / 1216) calc(100% * 11 / 1293) calc(100% * 14 / 1216) calc(100% * 11 / 1293);
    --board-radius: calc(100% * 36 / 1271) / calc(100% * 36 / 1193);
    position: relative;
    width: var(--board-width, min(calc(100% - 1.5rem), 40rem, 72dvh));
    filter: drop-shadow(-40px 40px 0 hsla(0, 18%, 7%, 0.949));
  }

  .board-artwork {
    display: block;
    width: 100%;
    height: auto;
    clip-path: inset(var(--artwork-inset) round var(--board-radius));
  }

  .playfield {
    position: absolute;
    /* Fit the playable part of the artwork inside the printed coordinates. */
    inset: calc(100% * 16 / 1216) calc(100% * 18 / 1293) calc(100% * 104 / 1216) calc(100% * 103 / 1293);
  }

  .player-turn {
    --frame-color: #589851;
    --frame-edge: #254e29;
  }

  .opponent-turn {
    --frame-color: #797d7e;
    --frame-edge: #343a3c;
  }

  .history-frame {
    --frame-color: #fff;
    --frame-edge: #fff;
  }

  .history-black {
    --frame-color: #b0b0b0;
    --frame-edge: #b0b0b0;
  }

  .inactive-frame {
    --frame-color: #782b30;
    --frame-edge: #41191e;
  }

  .turn-frame {
    position: absolute;
    inset: var(--artwork-inset);
    border-radius: var(--board-radius);
    box-shadow: 0 0 0 15px var(--frame-edge), 0 0 0 70px var(--frame-color), 0 0 0 75px var(--frame-edge);
    pointer-events: none;
    transition: box-shadow 280ms ease-in-out;
  }

  @media (prefers-reduced-motion: reduce) {
    .turn-frame {
      transition: none;
    }
  }

  .squares {
    position: absolute;
    inset: 0;
    display: grid;
    grid-template: var(--board-rows) / var(--board-columns);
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
