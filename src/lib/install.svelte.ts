// Instalación en la pantalla de inicio. Se importa al arrancar para no perder el evento del navegador.

interface InstallPromptEvent extends Event {
  prompt: () => Promise<unknown>
}

export type InstallWay = 'prompt' | 'ios' | 'android' | null

const ua = navigator.userAgent
// iPadOS se presenta como un Mac, pero con pantalla táctil.
const isIos = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)
const isAndroid = /Android/.test(ua)

let promptEvent = $state.raw<InstallPromptEvent | null>(null)
let installed = $state(
  matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true,
)

addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault()
  promptEvent = e as InstallPromptEvent
})
addEventListener('appinstalled', () => {
  installed = true
  promptEvent = null
})

/** Cómo se puede instalar aquí: con el aviso del navegador, siguiendo unos pasos o de ninguna forma. */
export function installWay(): InstallWay {
  if (installed) return null
  if (promptEvent) return 'prompt'
  return isIos ? 'ios' : isAndroid ? 'android' : null
}

export async function promptInstall() {
  const event = promptEvent
  // Cada evento sirve para un solo aviso; si se rechaza, el navegador puede enviar otro más adelante.
  promptEvent = null
  await event?.prompt()
}
