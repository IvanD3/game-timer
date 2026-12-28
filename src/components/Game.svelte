<script lang="ts">
  import { onMount } from 'svelte'
  import { keepAwake, play, unlockAudio } from '../lib/device'
  import {
    clockOf, cueBetween, formatClock, pause, reserveLeft, resume, tap, undo, WARNING_MS,
    type Game, type Side,
  } from '../lib/engine'
  import type { Texts } from '../lib/i18n'
  import { saveGame } from '../lib/storage'

  interface Props {
    t: Texts
    game: Game
    muted: boolean
    setGame: (game: Game) => void
    finish: () => void
  }
  let { t, game, muted = $bindable(), setGame, finish }: Props = $props()

  const SIDES: Side[] = [0, 1]
  let now = $state(Date.now())
  let portrait = $state(false)

  const clock = $derived(clockOf(game, game.active, now))
  const level = $derived(clock.phase === 'over' ? 'over' : clock.untilOver <= WARNING_MS ? 'warn' : 'ok')

  /** Dato pequeño de cada mitad: la reserva propia, o el banco de quien espera. */
  function sideInfo(side: Side): string {
    const { mode } = game.config
    if (mode === 'reserve' && side === game.active && clock.phase !== 'turn') return ''
    if (mode === 'reserve') return `${t.phase_reserve} ${formatClock(reserveLeft(game, side, now))}`
    if (mode === 'fixed' || game.status === 'ready' || side === game.active) return ''
    return formatClock(clockOf(game, side, now).left)
  }

  function act(change: (g: Game, now: number) => Game) {
    now = Date.now()
    const next = change(game, now)
    if (next !== game) setGame(next)
  }

  const isActive = (side: Side) => game.status !== 'ready' && game.active === side
  const press = (side: Side) => act((g, at) => tap(g, side, at))

  onMount(() => {
    let lastSave = 0
    const timer = setInterval(() => {
      const before = clock.untilOver
      now = Date.now()
      if (game.status !== 'running') return
      const cue = cueBetween(before, clock.untilOver)
      if (cue && !muted) play(cue)
      if (now - lastSave >= 1000) {
        lastSave = now
        saveGame(game, now)
      }
    }, 100)

    // En vertical no se puede jugar, así que el reloj se detiene.
    const query = matchMedia('(orientation: portrait)')
    const onOrientation = () => {
      portrait = query.matches
      if (portrait) act(pause)
    }
    const onHide = () => saveGame(game, Date.now())
    query.addEventListener('change', onOrientation)
    addEventListener('pagehide', onHide)
    onOrientation()
    const release = keepAwake()

    return () => {
      clearInterval(timer)
      query.removeEventListener('change', onOrientation)
      removeEventListener('pagehide', onHide)
      release()
    }
  })
</script>

<main class={['board', level]}>
  <div class="halves" inert={game.status === 'paused' || portrait}>
    {#each SIDES as side (side)}
      <!-- pointerdown responde al instante; el clic sin puntero (detail 0) viene de teclado o lector de pantalla. -->
      <button
        class={['half', { active: isActive(side), ready: game.status === 'ready' }]}
        aria-disabled={game.status !== 'ready' && !isActive(side)}
        onpointerdown={(e) => e.button === 0 && press(side)}
        onclick={(e) => {
          unlockAudio()
          if (e.detail === 0) press(side)
        }}
        oncontextmenu={(e) => e.preventDefault()}
      >
        <span class="name">{side === 0 ? t.left : t.right}</span>
        <span class="info">{sideInfo(side)}</span>
        <span class="hint">{game.status === 'ready' ? t.tapToStart : isActive(side) ? t.tapToEnd : t.waiting}</span>
      </button>
    {/each}
  </div>

  <div class={['plate', { long: formatClock(clock.left).length > 5 }]} role="timer">
    <span class="phase">{t[`phase_${clock.phase}`]}</span>
    <span class="time">{formatClock(clock.left)}</span>
  </div>

  <div class="controls" inert={game.status === 'paused' || portrait}>
    {#if game.status === 'ready'}
      <button onclick={finish}>{t.exit}</button>
    {:else}
      <button onclick={() => act(undo)}>{t.undo}</button>
      <button onclick={() => act(pause)}>{t.pause}</button>
    {/if}
    <button onclick={() => (muted = !muted)}>{muted ? t.unmute : t.mute}</button>
  </div>

  {#if portrait}
    <div class="overlay">
      <h2>{t.rotate}</h2>
      <button onclick={finish}>{game.status === 'ready' ? t.exit : t.finish}</button>
    </div>
  {:else if game.status === 'paused'}
    <div class="overlay">
      <h2>{t.paused}</h2>
      <p>{game.active === 0 ? t.left : t.right}, {formatClock(clock.left)}</p>
      <button
        class="primary"
        onclick={() => {
          unlockAudio()
          act(resume)
        }}
      >
        {t.resume}
      </button>
      <div class="row">
        <button onclick={() => act(undo)}>{t.undo}</button>
        <button onclick={() => (muted = !muted)}>{muted ? t.unmute : t.mute}</button>
        <button onclick={finish}>{t.finish}</button>
      </div>
    </div>
  {/if}
</main>

<style>
  .board { --state: var(--lit); --on-state: var(--felt); position: fixed; inset: 0; overflow: hidden; user-select: none; -webkit-user-select: none; }
  .warn { --state: var(--warn); }
  .over { --state: var(--over); --on-state: #fff; }

  .halves { display: grid; grid-template-columns: 1fr 1fr; height: 100%; }
  .half {
    display: flex; flex-direction: column; justify-content: space-between;
    height: 100%; border: 0; border-radius: 0; background: var(--felt); color: var(--soft);
    padding: max(1rem, env(safe-area-inset-top)) max(1.25rem, env(safe-area-inset-right))
      max(1rem, env(safe-area-inset-bottom)) max(1.25rem, env(safe-area-inset-left));
    text-align: left; touch-action: none; transition: background-color 0.12s;
  }
  .half:last-child { text-align: right; border-left: 1px solid var(--line); }
  .half.active { background: var(--state); color: var(--on-state); }
  .half.ready { background: var(--felt-2); color: var(--paper); }
  .half:focus-visible { outline-offset: -6px; }
  .hint { align-self: flex-start; }
  .half:last-child .hint { align-self: flex-end; }
  .name { font-size: 1.25rem; font-weight: 700; }
  /* La mitad que espera muestra su dato en el margen que deja libre el contador. */
  .info { font-size: clamp(1.1rem, 3vw, 1.75rem); font-weight: 700; font-variant-numeric: tabular-nums; position: absolute; top: calc(max(1rem, env(safe-area-inset-top)) + 1.8rem); }
  .half:last-child .info { right: max(1.25rem, env(safe-area-inset-right)); }

  .plate {
    position: absolute; left: 50%; top: 46%; transform: translate(-50%, -50%);
    display: grid; justify-items: center; padding: 0.5rem 2rem 0.75rem;
    background: var(--paper); color: var(--felt); border-radius: 20px; pointer-events: none;
    box-shadow: 0 4px 24px rgb(0 0 0 / 0.35);
  }
  .over .plate { background: #fff; color: #a5132a; }
  .phase { font-size: 1.1rem; font-weight: 700; }
  .time { font-size: min(21vw, 42vh); line-height: 0.95; font-weight: 800; font-variant-numeric: tabular-nums; letter-spacing: -0.03em; white-space: nowrap; }
  .long .time { font-size: min(17vw, 42vh); }

  .controls {
    position: absolute; left: 50%; bottom: max(0.6rem, env(safe-area-inset-bottom)); transform: translateX(-50%);
    display: flex; gap: 0.5rem; padding: 0.4rem; border-radius: 14px; background: var(--felt);
  }
  .controls button { white-space: nowrap; }

  .overlay {
    position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center;
    gap: 0.9rem; padding: 1rem; text-align: center; background: var(--felt);
  }
  .overlay h2 { font-size: 1.75rem; }
  .overlay p { font-size: 1.25rem; font-variant-numeric: tabular-nums; }
  .overlay .primary { min-height: 56px; padding: 0 2.5rem; font-size: 1.25rem; }
  .row { display: flex; flex-wrap: wrap; justify-content: center; gap: 0.5rem; }

  @media (prefers-reduced-motion: reduce) { .half { transition: none; } }
</style>
