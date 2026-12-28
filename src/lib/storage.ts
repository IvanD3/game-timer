import { MODES, pause, type Config, type Game, type Mode } from './engine'

export type Lang = 'es' | 'en'

export interface Preset {
  id: string
  name: string
  config: Config
}

export interface Settings {
  lang: Lang
  muted: boolean
  /** Últimos tiempos usados en cada modo. */
  configs: Record<Mode, Config>
  presets: Preset[]
}

const SETTINGS_KEY = 'gametimer:settings:v1'
const GAME_KEY = 'gametimer:game:v1'

export function defaultConfig(mode: Mode): Config {
  return {
    mode,
    turnMs: 60_000,
    reserveMs: 5 * 60_000,
    bankMs: mode === 'fischer' ? 10 * 60_000 : 15 * 60_000,
    incrementMs: 10_000,
  }
}

function defaults(): Settings {
  return {
    lang: navigator.language.toLowerCase().startsWith('es') ? 'es' : 'en',
    muted: false,
    configs: Object.fromEntries(MODES.map((m) => [m, defaultConfig(m)])) as Record<Mode, Config>,
    presets: [],
  }
}

function isConfig(c: unknown): c is Config {
  const v = c as Config | null
  return (
    !!v && MODES.includes(v.mode) &&
    [v.turnMs, v.reserveMs, v.bankMs, v.incrementMs].every((n) => Number.isFinite(n) && n >= 0)
  )
}

function isGame(g: unknown): g is Game {
  const v = g as Game | null
  return (
    !!v && isConfig(v.config) && v.status === 'paused' && (v.active === 0 || v.active === 1) &&
    Number.isFinite(v.elapsed) && v.since === null && Array.isArray(v.history) &&
    v.history.every((t) => (t?.side === 0 || t?.side === 1) && Number.isFinite(t.ms))
  )
}

function read(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null')
  } catch {
    return null
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Sin almacenamiento (modo privado o lleno) la aplicación sigue funcionando, solo que no recuerda.
  }
}

export function loadSettings(): Settings {
  const base = defaults()
  const saved = read(SETTINGS_KEY) as Partial<Settings> | null
  if (!saved) return base
  for (const mode of MODES) {
    const c = saved.configs?.[mode]
    if (isConfig(c) && c.mode === mode) base.configs[mode] = c
  }
  if (saved.lang === 'es' || saved.lang === 'en') base.lang = saved.lang
  base.muted = saved.muted === true
  if (Array.isArray(saved.presets)) {
    base.presets = saved.presets.filter((p) => typeof p?.id === 'string' && typeof p.name === 'string' && isConfig(p.config))
  }
  return base
}

export function saveSettings(settings: Settings) {
  write(SETTINGS_KEY, settings)
}

export function loadGame(): Game | null {
  const saved = read(GAME_KEY)
  return isGame(saved) ? saved : null
}

/** Se guarda siempre en pausa: al recargar, la partida espera a que alguien la reanude. */
export function saveGame(game: Game, now: number) {
  if (game.status === 'ready') clearGame()
  else write(GAME_KEY, pause(game, now))
}

export function clearGame() {
  try {
    localStorage.removeItem(GAME_KEY)
  } catch {
    // Igual que en write().
  }
}
