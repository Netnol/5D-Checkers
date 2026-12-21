# Контракт анализа: шкала, углубление, отмена

## Что отдаёт ядро

| Функция | Режим | Когда использовать |
|---|---|---|
| `bellman.solve` / `bellman5d.solve` | синхронный, фиксированная глубина | тесты, реплеи, турниры |
| `bellmanAnytime.solve` / `bellman5dAnytime.solve` | синхронный, бюджет времени/узлов | CLI, быстрый анализ |
| `runProgressive(...)` | асинхронный, шаг = один проход | интерфейс: шкала уточняется, отмена |

Поля результата: `value`, `completedDepth`, `stoppedBy`, `iterations[]`, `nodes`, `timeMs`,
`rootScores`. Шкала: `barPercent(value)` для классики, `bar5dPercent(value)` для 5D.

## Правило: расчёт никогда не держит интерфейс

Расчёт идёт в Web Worker. Один шаг драйвера ограничен бюджетом узлов, между шагами
драйвер уступает событийному циклу — поэтому сообщение отмены обрабатывается,
а уже досчитанная глубина не теряется.

## Протокол сообщений

UI → worker:

    { id, type: 'analyze', record: GameRecord | Match5DRecord, ply: number,
      maxDepth: number, nodesPerStep: number, weights?: EvalWeights | Eval5DWeights }
    { id, type: 'cancel' }

worker → UI:

    { id, type: 'step', depth, value, percent, nodes, timeMs, move }
    { id, type: 'done', completedDepth, stoppedBy, value, percent }
    { id, type: 'cancelled', completedDepth, value, percent }
    { id, type: 'error', message }

**Передаём запись, а не состояние.** `MatchState` содержит `Map` и цепочку `parent`;
пересылать её дорого. Воркер восстанавливает позицию сам:
`positionAt(record, ply)` для классики, `stateAt(record, ply)` для 5D.
Запись — плоский JSON, стоимость не зависит от глубины истории.

## Отмена

Воркер держит `Set<number>` отменённых id. Обработчик `cancel` добавляет id в набор;
драйвер проверяет `isCancelled` перед каждым шагом и после уступки цикла.
`worker.terminate()` не нужен — он бы потерял частичный результат.

## Настроенные веса

`TUNED_WEIGHTS` (классика) и `TUNED_5D_WEIGHTS` (5D) экспортируются ядром.
Классические подобраны отжигом и подтверждены на holdout; 5D остаются ручными,
поскольку настройка прироста не дала. Передавай их в `weights`, а не подставляй
числа в код интерфейса.

##Skeleton воркера

    import { runProgressive, bellmanAnytime, bellman5dAnytime,
             positionAt, stateAt, barPercent, bar5dPercent,
             TUNED_WEIGHTS, TUNED_5D_WEIGHTS, mulberry32 } from '@checkers5d/core';

    const cancelled = new Set<number>();
    self.onmessage = async (e) => {
      const m = e.data;
      if (m.type === 'cancel') { cancelled.add(m.id); return; }
      if (m.type !== 'analyze') return;
      const is5d = 'config' in m.record;
      const problem = is5d ? stateAt(m.record, m.ply) : positionAt(m.record, m.ply);
      const optimizer = is5d ? bellman5dAnytime : bellmanAnytime;
      const percent = is5d ? bar5dPercent : barPercent;
      const weights = m.weights ?? (is5d ? TUNED_5D_WEIGHTS : TUNED_WEIGHTS);
      try {
        const r = await runProgressive(optimizer, problem, { weights },
          mulberry32(1000 + m.ply), (x) => x.completedDepth ?? x.depth, {
            maxDepth: m.maxDepth, nodesPerStep: m.nodesPerStep,
            isCancelled: () => cancelled.has(m.id),
            onStep: (res, depth) => postMessage({ id: m.id, type: 'step', depth,
              value: res.value, percent: percent(res.value),
              nodes: res.nodes, timeMs: res.timeMs, move: res.move }),
          });
        postMessage(r
          ? { id: m.id, type: cancelled.has(m.id) ? 'cancelled' : 'done',
              completedDepth: r.completedDepth ?? r.depth, stoppedBy: r.stoppedBy,
              value: r.value, percent: percent(r.value) }
          : { id: m.id, type: 'cancelled', completedDepth: 0 });
      } catch (err) {
        postMessage({ id: m.id, type: 'error', message: (err as Error).message });
      } finally { cancelled.delete(m.id); }
    };

Файл положить в `app/web/src/features/analysis/analysis.worker.ts`.
Создание: `new Worker(new URL('./analysis.worker.ts', import.meta.url), { type: 'module' })`.
При смене позиции или размонтировании — отправить `cancel` и только затем,
если нужно, `terminate()`.

## Что показывать

- шкала: `percent` последнего шага;
- подпись: «глубина N» по `completedDepth`, при `stoppedBy = 'nodes' | 'time'` —
  «глубже не успели»;
- кнопка «Отменить» активна, пока идёт расчёт;
- при `stoppedBy = 'win'` — «найдена победа», углубление прекращено.

## Ход бота через воркер

UI → worker:
    { id, type: 'botMove', record: Match5DRecord | GameRecord, ply: number,
      maxDepth: number, nodesPerStep: number, weights? }

worker → UI:
    { id, type: 'botMove', move: SubMove | BoardMove, value, completedDepth }

Воркер считает ОДИН подход и возвращает его. UI применяет подход сам
(`applySubMove` / `play`) и, если `pendingBoards(s)` не пуст, запрашивает следующий.
Так ход бота состоит из коротких запросов, между которыми интерфейс свободен,
а прогресс виден по доскам. `playTurn5d` остаётся для CLI и турниров.