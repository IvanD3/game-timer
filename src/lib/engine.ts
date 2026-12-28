// Lógica del reloj. Funciones puras: el instante actual siempre llega como parámetro.
// Los bancos y reservas se calculan a partir del historial, así deshacer es quitar el último turno.

export type Mode = 'fixed' | 'reserve' | 'bank' | 'fischer'
export type Side = 0 | 1
export type Status = 'ready' | 'running' | 'paused'
export type Phase = 'turn' | 'reserve' | 'bank' | 'over'

export const MODES: Mode[] = ['fixed', 'reserve', 'bank', 'fischer']

export interface Config {
  mode: Mode
  turnMs: number
  reserveMs: number
  bankMs: number
  incrementMs: number
}

export interface Turn {
  side: Side
  ms: number
}

export interface Game {
  config: Config
  status: Status
  active: Side
  history: Turn[]
  /** Tiempo del turno en curso acumulado antes de `since`. */
  elapsed: number
  /** Instante en que el reloj empezó a correr; null si está parado. */
  since: number | null
}

export interface Clock {
  phase: Phase
  /** Tiempo que se muestra; negativo durante el exceso. */
  left: number
  /** Tiempo hasta entrar en exceso, contando turno y reserva. */
  untilOver: number
}

export interface Stats {
  turns: number
  totalMs: number
  averageMs: number
  overMs: number
}

export function newGame(config: Config): Game {
  return { config: { ...config }, status: 'ready', active: 0, history: [], elapsed: 0, since: null }
}

export function elapsedAt(game: Game, now: number): number {
  return game.elapsed + (game.since === null ? 0 : Math.max(0, now - game.since))
}

function initialStore(c: Config): number {
  if (c.mode === 'reserve') return c.reserveMs
  return c.mode === 'fixed' ? 0 : c.bankMs
}

function storeAfter(c: Config, store: number, ms: number): number {
  switch (c.mode) {
    case 'fixed':
      return 0
    case 'reserve':
      return Math.max(0, store - Math.max(0, ms - c.turnMs))
    case 'bank':
      return store - ms
    case 'fischer':
      return store - ms + c.incrementMs
  }
}

/** Tiempo disponible en un turno antes de entrar en exceso. */
function available(c: Config, store: number): number {
  return c.mode === 'fixed' || c.mode === 'reserve' ? c.turnMs + store : store
}

/** Banco o reserva de un jugador al empezar el turno en curso. */
export function storeOf(game: Game, side: Side): number {
  return game.history
    .filter((t) => t.side === side)
    .reduce((store, t) => storeAfter(game.config, store, t.ms), initialStore(game.config))
}

export function clockOf(game: Game, side: Side, now: number): Clock {
  const c = game.config
  const store = storeOf(game, side)
  const elapsed = game.active === side ? elapsedAt(game, now) : 0
  const untilOver = available(c, store) - elapsed
  if (untilOver <= 0) return { phase: 'over', left: untilOver, untilOver }
  if (c.mode === 'bank' || c.mode === 'fischer') return { phase: 'bank', left: untilOver, untilOver }
  const turnLeft = c.turnMs - elapsed
  return turnLeft > 0
    ? { phase: 'turn', left: turnLeft, untilOver }
    : { phase: 'reserve', left: untilOver, untilOver }
}

/** Reserva que le queda a un jugador, incluido lo gastado en el turno en curso. */
export function reserveLeft(game: Game, side: Side, now: number): number {
  const elapsed = game.active === side ? elapsedAt(game, now) : 0
  return storeAfter(game.config, storeOf(game, side), elapsed)
}

/** Toque en una mitad: inicia la partida o termina el turno de quien juega. */
export function tap(game: Game, side: Side, now: number): Game {
  if (game.status === 'ready') return { ...game, status: 'running', active: side, elapsed: 0, since: now }
  if (game.status !== 'running' || side !== game.active) return game
  return {
    ...game,
    history: [...game.history, { side, ms: elapsedAt(game, now) }],
    active: side === 0 ? 1 : 0,
    elapsed: 0,
    since: now,
  }
}

export function pause(game: Game, now: number): Game {
  if (game.status !== 'running') return game
  return { ...game, status: 'paused', elapsed: elapsedAt(game, now), since: null }
}

export function resume(game: Game, now: number): Game {
  return game.status === 'paused' ? { ...game, status: 'running', since: now } : game
}

/** Devuelve el turno al jugador anterior con el tiempo que llevaba. En el primer turno, vuelve al inicio. */
export function undo(game: Game, now: number): Game {
  if (game.status === 'ready') return game
  const last = game.history.at(-1)
  if (!last) return newGame(game.config)
  return {
    ...game,
    history: game.history.slice(0, -1),
    active: last.side,
    elapsed: last.ms,
    since: game.status === 'running' ? now : null,
  }
}

export function statsOf(game: Game, side: Side, now: number): Stats {
  const current = elapsedAt(game, now)
  const turns = game.history.filter((t) => t.side === side)
  if (game.active === side && current > 0) turns.push({ side, ms: current })
  let store = initialStore(game.config)
  let totalMs = 0
  let overMs = 0
  for (const { ms } of turns) {
    totalMs += ms
    overMs += Math.max(0, ms - Math.max(0, available(game.config, store)))
    store = storeAfter(game.config, store, ms)
  }
  return { turns: turns.length, totalMs, averageMs: turns.length ? totalMs / turns.length : 0, overMs }
}

export type Cue = 'tick' | 'alarm' | null
export const WARNING_MS = 10_000

/** Sonido que toca al pasar de un tiempo restante a otro. */
export function cueBetween(before: number, after: number): Cue {
  if (before > 0 && after <= 0) return 'alarm'
  if (after <= 0 || after > WARNING_MS) return null
  return Math.ceil(before / 1000) > Math.ceil(after / 1000) ? 'tick' : null
}

/** Segundos hacia arriba mientras queda tiempo; hacia abajo en el exceso, con signo. */
export function formatClock(ms: number): string {
  const s = ms > 0 ? Math.ceil(ms / 1000) : Math.floor(-ms / 1000)
  const text = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
  return ms <= -1000 ? `−${text}` : text
}
