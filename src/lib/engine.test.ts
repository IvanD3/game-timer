import { describe, expect, it } from 'vitest'
import {
  clockOf, cueBetween, elapsedAt, formatClock, newGame, pause, reserveLeft, resume, statsOf, storeOf, tap, undo,
  type Config, type Mode,
} from './engine'

const config = (mode: Mode): Config => ({
  mode, turnMs: 60_000, reserveMs: 30_000, bankMs: 100_000, incrementMs: 5_000,
})

describe('turnos', () => {
  it('empieza quien toca primero', () => {
    const g = tap(newGame(config('fixed')), 1, 1000)
    expect(g).toMatchObject({ status: 'running', active: 1 })
    expect(elapsedAt(g, 3000)).toBe(2000)
  })
  it('ignora la mitad inactiva y pasa turno con la activa', () => {
    const g = tap(newGame(config('fixed')), 0, 0)
    expect(tap(g, 1, 500)).toBe(g)
    const next = tap(g, 0, 7000)
    expect(next).toMatchObject({ active: 1, history: [{ side: 0, ms: 7000 }] })
    expect(tap(next, 0, 7100)).toBe(next)
  })
  it('la pausa detiene el tiempo y bloquea los toques', () => {
    const p = pause(tap(newGame(config('fixed')), 0, 0), 4000)
    expect(elapsedAt(p, 99_000)).toBe(4000)
    expect(tap(p, 0, 99_000)).toBe(p)
    expect(elapsedAt(resume(p, 100_000), 101_000)).toBe(5000)
  })
  it('un reloj del sistema que retrocede no regala tiempo', () => {
    expect(elapsedAt(tap(newGame(config('fixed')), 0, 5000), 1000)).toBe(0)
  })
})

describe('modos', () => {
  it('fijo: cada turno empieza de cero y cuenta el exceso', () => {
    let g = tap(newGame(config('fixed')), 0, 0)
    expect(clockOf(g, 0, 20_000)).toEqual({ phase: 'turn', left: 40_000, untilOver: 40_000 })
    expect(clockOf(g, 0, 65_000)).toMatchObject({ phase: 'over', left: -5000 })
    g = tap(tap(g, 0, 65_000), 1, 66_000)
    expect(clockOf(g, 0, 66_000)).toMatchObject({ phase: 'turn', left: 60_000 })
  })
  it('reserva: se gasta tras el turno, no se recupera y no baja de cero', () => {
    let g = tap(newGame(config('reserve')), 0, 0)
    expect(clockOf(g, 0, 10_000)).toEqual({ phase: 'turn', left: 50_000, untilOver: 80_000 })
    expect(clockOf(g, 0, 70_000)).toEqual({ phase: 'reserve', left: 20_000, untilOver: 20_000 })
    expect(reserveLeft(g, 0, 70_000)).toBe(20_000)
    g = tap(tap(g, 0, 70_000), 1, 71_000)
    expect(storeOf(g, 0)).toBe(20_000)
    expect(storeOf(g, 1)).toBe(30_000)
    expect(clockOf(g, 0, 71_000 + 85_000)).toMatchObject({ phase: 'over', left: -5000 })
    g = tap(g, 0, 71_000 + 85_000)
    expect(storeOf(g, 0)).toBe(0)
  })
  it('banco: solo baja en el turno propio y arrastra el exceso', () => {
    let g = tap(tap(newGame(config('bank')), 0, 0), 0, 40_000)
    expect(clockOf(g, 0, 70_000).left).toBe(60_000)
    expect(clockOf(g, 1, 70_000).left).toBe(70_000)
    g = tap(g, 1, 70_000)
    g = tap(g, 0, 135_000)
    expect(clockOf(g, 0, 135_000)).toMatchObject({ phase: 'over', left: -5000 })
  })
  it('incremento: suma al terminar el turno', () => {
    const g = tap(tap(newGame(config('fischer')), 0, 0), 0, 40_000)
    expect(clockOf(g, 0, 40_000).left).toBe(65_000)
    expect(clockOf(g, 1, 40_000).left).toBe(100_000)
  })
})

describe('deshacer', () => {
  it('devuelve el turno con su tiempo y retira el incremento', () => {
    const g = undo(tap(tap(newGame(config('fischer')), 0, 0), 0, 40_000), 45_000)
    expect(g).toMatchObject({ status: 'running', active: 0, history: [] })
    expect(clockOf(g, 0, 46_000).left).toBe(59_000)
    expect(clockOf(g, 1, 46_000).left).toBe(100_000)
  })
  it('en pausa sigue en pausa, y en el primer turno vuelve al inicio', () => {
    const paused = undo(pause(tap(tap(newGame(config('fixed')), 0, 0), 0, 5000), 6000), 9000)
    expect(paused).toMatchObject({ status: 'paused', since: null, elapsed: 5000 })
    expect(undo(paused, 9000).status).toBe('ready')
  })
})

describe('resumen', () => {
  it('incluye el turno en curso y calcula media y exceso', () => {
    let g = tap(tap(newGame(config('fixed')), 0, 0), 0, 70_000)
    g = pause(tap(g, 1, 80_000), 100_000)
    expect(statsOf(g, 0, 0)).toEqual({ turns: 2, totalMs: 90_000, averageMs: 45_000, overMs: 10_000 })
    expect(statsOf(g, 1, 0)).toEqual({ turns: 1, totalMs: 10_000, averageMs: 10_000, overMs: 0 })
  })
  it('no cuenta dos veces el exceso arrastrado del banco', () => {
    let g = tap(tap(newGame(config('bank')), 0, 0), 0, 105_000)
    g = tap(tap(g, 1, 106_000), 0, 109_000)
    expect(statsOf(g, 0, 109_000).overMs).toBe(8000)
  })
  it('sin turnos no divide entre cero', () => {
    expect(statsOf(newGame(config('bank')), 0, 0)).toEqual({ turns: 0, totalMs: 0, averageMs: 0, overMs: 0 })
  })
})

describe('avisos y formato', () => {
  it('pita una vez por segundo en los últimos diez y avisa al llegar a cero', () => {
    expect(cueBetween(10_050, 9_950)).toBe('tick')
    expect(cueBetween(9_950, 9_850)).toBe(null)
    expect(cueBetween(20_000, 19_000)).toBe(null)
    expect(cueBetween(50, -50)).toBe('alarm')
    expect(cueBetween(-50, -150)).toBe(null)
  })
  it('formatea tiempo restante y exceso', () => {
    expect([60_000, 59_001, 1, 0, -999, -1000, -65_000, 6_000_000].map(formatClock)).toEqual([
      '01:00', '01:00', '00:01', '00:00', '00:00', '−00:01', '−01:05', '100:00',
    ])
  })
})
