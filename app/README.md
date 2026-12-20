# Приложение 5D Checkers

## Установка
Node.js ≥ 22.12, npm. Из папки `app`: `npm install` (workspaces: core, web, cli; версии зафиксированы в package-lock.json).

## Запуск
| Команда | Действие |
|---|---|
| `npm test` | модульные тесты ядра (vitest) |
| `npm run dev` | веб-интерфейс (Vite, localhost:5173) |
| `npm run tune -- --seed=42 --steps=200 --matches=16 --depth=1` | SA-настройка весов |

Параметры CLI: `--seed`, `--steps`, `--matches`, `--depth`, `--oppdepth`,
`--opponent=random|bellman|both`, `--maxplies`.

## Формат данных

**Классическая партия `GameRecord`:**
{ version: 1, setup: SetupRequest|null, meta: {white, black, createdAt?, note?},
  plies: [{ move: {path: number[], captured: number[]},
            info?: {value, depth, nodes, timeMs} }] }

**5D-партия `Match5DRecord`:**
{ version: 1, config: Config5D, moves: SubMove[], meta?: {seed, createdAt, note} }

`SubMove` = { kind:'board', timeline, move } | { kind:'pass', timeline }
          | { kind:'timeJump', timeline, square, toPly, capture }
          | { kind:'hop', timeline, square, toTimeline }

**Выход CLI:** `data/tune-s{seed}-d{depth}-o{oppMode}{oppDepth}-m{matches}.json`
{ seed, params, opponents, baselineFitness, baselineWeights,
  holdout: {baseline, best}, bestWeights, bestFitness, iterations, timeMs,
  trace: [{iter, T, fitness, accepted, weights}] }

**Ошибки валидации:** понятные русские сообщения с номером полухода/подхода
(«Подход 3: Недопустимый прыжок во времени»), координаты вне доски, светлая клетка,
две фигуры на клетке, >12 фигур, простая на последнем ряду, нет легальных ходов.

**Конверт сохранения (localStorage):** ключ `checkers5d:save:{kind}:{id}`,
где `kind` = `classic` или `5d`, `id` — короткий случайный идентификатор.

    { kind: 'classic' | '5d', id: string, createdAt: ISO-строка,
      moves: number,            // число полуходов (классика) или подходов (5D)
      result: 'ongoing' | 'w' | 'b' | 'draw',
      label: string,            // готовая подпись для меню
      record: GameRecord | Match5DRecord }

Список для меню читает только конверты (`listSaves`), партии не реплеит.
`loadSave` возвращает готовое к игре состояние: `LoadedSave` с полем `position`
(классика) или `state` (5D). Битые записи пропускаются, посторонние ключи
игнорируются. Хранилище подставляется снаружи: в браузере это `localStorage`,
в тестах — реализация на `Map`.

## Модули

### Ядро правил и состояния (`app/core/src/`)

| Файл | Назначение | Ключевые экспорты |
|---|---|---|
| `board.ts` | битборды: 32 игровые клетки = одна int32-маска | `Board`, `bit`, `idx`, `sqX/sqY`, `initial`, `put`, `popcount`, `bits`, `isKing`, `colorAt` |
| `moves.ts` | ходы по русским правилам: обязательное взятие, полная серия, летающая дамка, турецкий удар, превращение в бою | `BoardMove`, `generateMoves`, `applyMove`, `quietMobility` |
| `game.ts` | классическая партия: очередь, победа/поражение, ничьи, счётчик съеденных | `Position`, `Status`, `start`, `legalMoves`, `play`, `playUnsafe`, `status`, `sameMove`, `key`, `emptyCaptured`, `DRAW_QUIET_PLIES` |
| `setup.ts` | задание произвольной позиции с валидацией | `SetupRequest`, `SetupResult`, `validateSetup`, `createPosition` |
| `state.ts` | **5D**: DAG таймлайнов, present, заряды, прыжки, перескоки, динамические очки, порог победы | `MatchState`, `BoardNode`, `SubMove`, `Config5D`, `startMatch`, `legalSubMoves`, `applySubMove`, `present`, `scores`, `isEliminated`, `pendingBoards`, `playableSubMoves`, `timelineHistory`, `activeTimelines`, `isActive`, `offerDraw/acceptDraw`, `validateConfig` |
| `notation.ts` | запись/реплей/отмотка классической партии | `GameRecord`, `newRecord`, `appendPly`, `positionAt`, `positions`, `truncate`, `toJSON/fromJSON`, `moveToString`, `recordToString`, `validateRecord` |
| `notation5d.ts` | то же для 5D-матча | `Match5DRecord`, `newMatchRecord`, `appendSubMove`, `stateAt`, `statesOf`, `truncateMatch`, `matchToJSON/matchFromJSON`, `subMoveToString` |
| `saves.ts` | сохранения партий без привязки к браузеру: хранилище подставляется снаружи | `KVStorage`, `saveClassic`, `saveMatch`, `listSaves`, `loadSave`, `deleteSave`, `newSaveId`, `SaveSummary`, `LoadedSave` |
| `rng.ts` | seed-PRNG для воспроизводимости | `RNG`, `mulberry32` |
| `types.ts` | единый интерфейс методов | `Optimizer<P, R>` |
| `index.ts` | публичный API пакета `@checkers5d/core` | реэкспорт всего перечисленного |

### Оценка позиции

| Файл | Назначение | Ключевые экспорты |
|---|---|---|
| `eval.ts` | линейная оценка классической позиции `V = w·φ(s)`, 5 признаков | `EvalWeights`, `DEFAULT_WEIGHTS`, `features`, `evaluate`, `barPercent`, `WIN_SCORE` |
| `eval5d.ts` | оценка 5D: счёт, близость к порогу, материал, дамки, заряды | `Eval5DWeights`, `DEFAULT_5D_WEIGHTS`, `features5d`, `evaluate5d`, `bar5dPercent`, `WIN_5D` |

### Методы оптимизации (`app/core/src/optimizers/`)

Все реализации следуют `Optimizer<P, R>` — новый метод подключается без правки существующих.

| Файл | Метод / роль | Ключевые экспорты |
|---|---|---|
| `bellman.ts` | **схема Беллмана**: минимакс с α-β по классической позиции | `bellman`, `SearchResult`, `compareWithBest` |
| `bellman5d.ts` | схема Беллмана **по подходам** в мультивселенной | `bellman5d`, `Search5DResult` |
| `random.ts` | baseline: равномерный случайный ход | `randomBot` |
| `random5d.ts` | baseline для 5D | `random5d` |
| `sa.ts` | **имитация отжига**: подбор весов оценки под максимум винрейта | `sa`, `winRate`, `TuningProblem`, `TuningResult`, `WEIGHT_KEYS`, `WEIGHT_RANGES` |
| `expectimax.ts` | ожидание по модели соперника (классика): uniform / softmax | `expectimax`, `ExpectimaxResult`, `OpponentModel` |
| `expectimax5d.ts` | то же для 5D; потолок глубины 3, отсечения неприменимы | `expectimax5d` |
| `sa5d.ts` | имитация отжига для весов 5D-оценки | `sa5d`, `winRate5d`, `WEIGHT5D_KEYS`, `WEIGHT5D_RANGES`, `Tuning5DProblem`, `Tuning5DResult` |
| `match.ts` | прогон партии бот-против-бота (fitness для SA и режим «Настройщик») | `Policy`, `bellmanPolicy`, `expectimaxPolicy`, `randomPolicy`, `playMatch` |
| `match5d.ts` | прогон 5D-хода и 5D-матча | `Policy5D`, `bellman5dPolicy`, `expectimax5dPolicy`, `random5dPolicy`, `playTurn5d`, `playMatch5d` |
| `bellman5d.ts` | схема Беллмана по подходам + `bellman5dAnytime` (итеративное углубление с бюджетом) | `bellman5d`, `bellman5dAnytime`, `Search5DResult`, `compareWithBest5d` |

Лестница сложности одним движком: `randomBot` → `bellman` depth 1 (greedy) → depth 2 → depth 3.

### Паритет возможностей классики и 5D

| Возможность | Классика | 5D |
|---|---|---|
| Минимакс + альфа-бета | `bellman` | `bellman5d` |
| Итеративное углубление с бюджетом | `bellmanAnytime` | `bellman5dAnytime` |
| Expectimax (uniform / softmax) | `expectimax` | `expectimax5d` |
| Случайный baseline | `randomBot` | `random5d` |
| Разбор хода | `compareWithBest` | `compareWithBest5d` |
| Настройка весов SA | `sa` | `sa5d` |
| Runner партий | `playMatch` | `playMatch5d`, `playTurn5d` |
| Запись / реплей / отмотка | `notation` | `notation5d` |
| Задание позиции | `createPosition` | `createMatch` |
| Шкала анализа | `barPercent` | `bar5dPercent` |
| Настроенные веса | `TUNED_WEIGHTS` | `TUNED_5D_WEIGHTS` |

Единственная асимметрия: CLI `compare` сравнивает минимакс и expectimax в классике,
а `compare5d` — только глубины минимакса. Сравнение принципов в 5D делается
турниром (`--mode=5d --emdepths=...`).

### CLI (`app/cli/src/`)

| Файл | Назначение |
|---|---|
| `tune.ts` | прогон SA для классики, разбивка по эталонам, holdout, журнал в `app/data/` |
| `tune5d.ts` | прогон SA для 5D-весов; эталон зеркальный, ослабленный или более глубокий |
| `compare.ts` | сравнение минимакса и expectimax при разных tau (классика) |
| `compare5d.ts` | сравнение глубин 5D с диагностикой прыжков и сценариями |
| `tournament.ts` | круговой турнир по конфигурациям, статистика по цветам, самоигра-контроль |

### Веб-интерфейс (`app/web/src/`, Feature-Sliced Design)

| Слой / срез | Назначение |
|---|---|
| `entities/board` | модель представления доски (`toBoardView`, `sameSquare`), компонент `Board.svelte` |
| `entities/game` | обёртки над ядром (`toGameView`, `playBoardMove`, `previewCapture`) |
| `features/board-links` | лента таймлайнов (`TimelineRow`), стрелки ветвления |
| `features/movement` | `BoardViewport` — камера: панорамирование и зум |
| `features/present-line` | вертикальная линия «настоящего» |
| `pages/game` | игровой экран, анимация хода, режимы «на двоих» / «против компьютера» |
| `pages/main-menu` | главное меню |

### Тесты (`app/core/tests/`)

`moves`, `game`, `setup`, `notation`, `notation5d`, `eval`, `bellman`, `bellman5d`, `sa`, `state` —
модульные тесты, включая known-answer примеры (дебют = 7 ходов, позиция-ловушка
на ответное взятие, турецкий удар, зеркальный матч = 0.5) и матрицу конфигураций 5D.

Текущие тесты:
```bash
cd app && npm test

 ✓ core/tests/game.test.ts (8 tests) 7ms
 ✓ core/tests/notation5d.test.ts (5 tests) 12ms
 ✓ core/tests/state.test.ts (35 tests) 18ms
 ✓ core/tests/notation.test.ts (7 tests) 11ms
 ✓ core/tests/bellman.test.ts (5 tests) 4ms
 ✓ core/tests/moves.test.ts (7 tests) 5ms
 ✓ core/tests/setup.test.ts (8 tests) 4ms
 ✓ core/tests/eval.test.ts (2 tests) 2ms
 ✓ core/tests/bellman5d.test.ts (17 tests) 52ms
 ✓ core/tests/sa.test.ts (6 tests) 140ms

 Test Files  10 passed (10)
      Tests  100 passed (100)
   Start at  16:13:34
   Duration  642ms (transform 584ms, setup 0ms, import 860ms, tests 257ms, environment 1ms)
```

| Файл | Тестов | Что проверяет |
|---|---|---|
| `core/tests/moves.test.ts` | 7 | русские шашки: дебют, обязательное взятие, бой назад, летающая дамка, превращение в бою, турецкий удар |
| `core/tests/game.test.ts` | 8 | классическая партия: очередь, победа/поражение, ничьи, счётчик съеденных |
| `core/tests/setup.test.ts` | 8 | задание позиции и валидация (светлая клетка, дубли, >12, нет ходов) |
| `core/tests/eval.test.ts` | 2 | симметрия стартовой позиции, материальный перевес |
| `core/tests/bellman.test.ts` | 5 | поиск: ответное взятие, воспроизводимость, терминал, разбор хода |
| `core/tests/sa.test.ts` | 6 | runner партий, детерминизм, границы весов, зеркальный матч |
| `core/tests/state.test.ts` | 35 | 5D: ветвление, заряды, present, пас, очки, застой, неактивные ветки |
| `core/tests/bellman5d.test.ts` | 17 | 5D-бот: легальность, терминал, seed, разбавление порога, матрица конфигураций |
| `core/tests/notation.test.ts` | 7 | запись/реплей/отмотка классической партии |
| `core/tests/notation5d.test.ts` | 5 | то же для 5D-матча |
| **Итого** | **100** | 10 файлов, полный прогон 642 мс |

Среди тестов есть проверки на малых примерах с известным ответом: дебют даёт ровно
7 ходов, летающая дамка — 4 поля приземления, позиция-ловушка различает глубину 1 и 2,
зеркальный матч при парном дизайне даёт ровно 0.5.

## Пример
```bash
npm test -- core/tests/moves.test.ts