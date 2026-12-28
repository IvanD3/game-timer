import type { Cue } from './engine'

let audio: AudioContext | undefined

/** Los navegadores solo permiten sonido tras un gesto: hay que llamarlo desde un clic. */
export function unlockAudio() {
  try {
    audio ??= new AudioContext()
    if (audio.state !== 'running') void audio.resume().catch(() => {})
  } catch {
    // Sin sonido quedan los avisos de color.
  }
}

function beep(freq: number, delay: number, duration: number, volume: number) {
  if (!audio) return
  const at = audio.currentTime + delay
  const osc = audio.createOscillator()
  const gain = audio.createGain()
  osc.type = 'square'
  osc.frequency.value = freq
  gain.gain.setValueAtTime(volume, at)
  gain.gain.exponentialRampToValueAtTime(0.001, at + duration)
  osc.connect(gain).connect(audio.destination)
  osc.start(at)
  osc.stop(at + duration)
}

export function play(cue: Cue) {
  if (cue === 'tick') beep(880, 0, 0.08, 0.15)
  if (cue === 'alarm') {
    for (const delay of [0, 0.25, 0.5]) beep(520, delay, 0.22, 0.4)
    navigator.vibrate?.([200, 80, 200, 80, 200])
  }
}

/** Mantiene la pantalla encendida. Devuelve la función que la libera. */
export function keepAwake(): () => void {
  let lock: WakeLockSentinel | undefined
  let released = false
  const request = async () => {
    if (document.visibilityState !== 'visible' || !navigator.wakeLock) return
    try {
      const next = await navigator.wakeLock.request('screen')
      if (released) void next.release()
      else lock = next
    } catch {
      // Batería baja o permiso denegado: la partida sigue igual.
    }
  }
  // El navegador lo suelta al ocultar la página, así que se pide de nuevo al volver.
  document.addEventListener('visibilitychange', request)
  void request()
  return () => {
    released = true
    document.removeEventListener('visibilitychange', request)
    void lock?.release().catch(() => {})
  }
}

type LockableOrientation = ScreenOrientation & { lock?: (o: 'landscape') => Promise<void> }

/** Pantalla completa en horizontal donde se pueda. iPhone no lo admite y ve el aviso de girar. */
export async function enterLandscape() {
  if (!matchMedia('(pointer: coarse)').matches) return
  try {
    if (!document.fullscreenElement) await document.documentElement.requestFullscreen?.()
    await (screen.orientation as LockableOrientation).lock?.('landscape')
  } catch {
    // No admitido.
  }
}

export function leaveLandscape() {
  try {
    screen.orientation?.unlock?.()
  } catch {
    // No admitido.
  }
  if (document.fullscreenElement) void document.exitFullscreen().catch(() => {})
}
