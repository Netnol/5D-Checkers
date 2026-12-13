# Приложение 5D Checkers

## Установка
Node.js ≥ 22.12, npm. Из папки `app`: `npm install` (workspaces: core, web, cli; версии зафиксированы в package-lock.json).

## Запуск
| Команда | Действие |
|---|---|
| `npm test` | модульные тесты ядра (vitest) |
| `npm run dev` | веб-интерфейс (Vite, localhost:5173) |
| `npm run tune -- --seed 42 --iters 200` | SA-настройка весов, лог в `data/` (в разработке, шаг 7) |

## Формат данных
**Нотация партии (JSON):** матч = массив ходов; ход = массив подходов; подход:
`{ "kind": "quiet|capture|timeJump|hop|pass", "at"/"from"/"to": {x,y,t,l}, "path": [...], "captured": [...] }`.
Ветвление фиксируется событием `branch(l, fromT)`. Реплей детерминирован: запись + seed. Отмотка в живой партии запрещена (анти-чит), в режиме анализа свободна.

**Вход CLI (`data/tuning.json`):** `{ "seed": int ≥ 0, "iterations": int 1..10000, "weights0": number[k], "opponents": ["greedy","minimax-1"] }`.
**Выход (`data/tune-<seed>.json`):** `{ "bestWeights", "bestFitness", "history": [{iter, weights, fitness, accepted}], "timeMs", "seed" }` — журнал расчёта.
**Ошибки валидации:** неизвестный kind, координаты вне диапазона, нехватка зарядов, ход не в свою очередь — понятное сообщение с кодом.

## Модули
- `core/src/board.ts` — битборды (32 клетки = int32), индексация, расстановка.
- `core/src/moves.ts` — генератор ходов по русским правилам (обязательное взятие, летающая дамка, превращение).
- `core/src/rng.ts` — seed-PRNG (воспроизводимость).
- `core/src/types.ts` — типы мультивселенной, единый интерфейс `Optimizer<P,R>`.
- далее: `state.ts` (DAG таймлайнов), `notation.ts`, `optimizers/` (Bellman, SA, BrokenLine).

## Пример
```bash
npm test -- core/tests/moves.test.ts