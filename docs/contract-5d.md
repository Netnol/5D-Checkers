# Контракт ядра 5D для интерфейса

Всё импортируется из `@checkers5d/core`. Ядро не знает про DOM, про то, кто
человек, про таймеры и сохранения. Классический режим не изменился.

## Типы

    Config5D { branching: { mode: 'charges'|'imbalance', limit: number>0 },
               maxTimelines: number (0 = без предела),
               timeCapture: 'A'|'B', lHop, rescue, rescueWindow,
               drawByAgreement, drawByQuietPlies }

    BoardNode { board, turn, parent, ply, timeline, captured, quietPlies }

    MatchState { heads: Map<number, BoardNode>, charges, turn, config,
                 history, pendingWin, drawOffer, result, created, owners, order }

    SubMove = { kind:'board', timeline, move }
            | { kind:'pass', timeline }
            | { kind:'timeJump', timeline, square, toPly, capture }
            | { kind:'hop', timeline, square, toTimeline }

## Функции

| Функция | Назначение |
|---|---|
| `startMatch(config?)` | новый матч |
| `timelineIds(s)` | порядок колонок |
| `timelineHistory(head)` | доски от корня к голове; индекс колонки равен ply |
| `present(s)` | колонка линии настоящего |
| `pendingBoards(s)` | доски, где надо ещё походить |
| `isActive(s, l)` | активна ли ветка (приглушать неактивные) |
| `legalSubMoves(s, l)` | все легальные действия на таймлайне |
| `playableSubMoves(s)` | только продвигающие ход (для бота) |
| `timeTargets(s, l, sq)` | цели t-прыжка: прошлые доски |
| `hopTargets(s, l, sq)` | соседние таймлайны для перескока |
| `canPass(s, l)` | доступен ли пас |
| `applySubMove(s, mv)` | применить подход, получить новое состояние |
| `scores(s)` | { w, b, possible } |
| `isEliminated(s, l, color)` | маркер выбитой доски |
| `quietPliesMin(s)` | до ничьей по застою |
| `offerDraw / acceptDraw / declineDraw` | ничья по соглашению |
| `bellman5d.solve(s, {depth, weights}, rng)` | ход бота + value + rootScores |
| `playTurn5d(s, policy, rng)` | прокрутить ход бота целиком |
| `bar5dPercent(v)` | шкала 0..100 |
| `newMatchRecord / appendSubMove / stateAt / matchToJSON / matchFromJSON` | запись и реплей |

## Сохранения

Ядро не знает про `localStorage`: хранилище передаётся снаружи.

    saveMatch(localStorage, record, s.result);   // автосейв после подхода
    saveClassic(localStorage, record, status);   // то же для классики
    listSaves(localStorage);                     // меню: label, finished, createdAt
    deleteSave(localStorage, id);

    const loaded = loadSave(localStorage, id);
    if (loaded?.kind === '5d')      position = loaded.state;
    if (loaded?.kind === 'classic') position = loaded.position;

`loadSave` сам реплеит запись и отдаёт готовое состояние — вызывать `stateAt`
или `positionAt` дополнительно не нужно. Ключ и формат конверта описаны
в `app/README.md`, раздел «Формат данных».

## Сценарий взаимодействия

1. Клик по своей фигуре на голове таймлайна l, где `heads.get(l).turn === s.turn`.
2. Подсветить по `legalSubMoves(s, l)`: цели ходов на этой доске, прошлые доски
   на `toPly` для прыжка, соседние таймлайны для перескока.
3. Клик по цели — собрать `SubMove`, вызвать `applySubMove`.
4. Повторять, пока `pendingBoards(s)` не пуст. Ядро само переключает очередь.
5. При `s.result !== 'ongoing'` заблокировать ввод и показать результат.

## Что важно не забыть

- Колонка = ply: `timelineHistory` включает общих предков, поэтому линия
  настоящего на колонке `present(s)` корректна для всех рядов сразу.
- `present` может уехать **назад** после t-прыжка — не привязывать линию
  к «следующей колонке».
- С неактивной ветки путешествия запрещены: кнопки прыжка и перескока блокировать.
- Исторические доски кликабельны только как цели прыжка.
- Состояние содержит `Map` — использовать `$state.raw`, мутаций нет.
- Ошибки — `Error` с готовым русским текстом, показывать `e.message` как есть.
