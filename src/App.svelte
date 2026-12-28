<script lang="ts">
  import Game from './components/Game.svelte'
  import Menu from './components/Menu.svelte'
  import Setup from './components/Setup.svelte'
  import Summary from './components/Summary.svelte'
  import { enterLandscape, leaveLandscape, unlockAudio } from './lib/device'
  import { newGame, pause, type Config, type Game as GameState, type Mode } from './lib/engine'
  import { texts } from './lib/i18n'
  import { clearGame, loadGame, loadSettings, saveGame, saveSettings } from './lib/storage'

  const settings = $state(loadSettings())
  let game = $state.raw<GameState | null>(loadGame())
  let screen = $state<'menu' | 'setup' | 'game' | 'summary'>('menu')
  let mode = $state<Mode>('fixed')
  const t = $derived(texts[settings.lang])

  // Si había una partida a medias, se abre directamente en pausa.
  if (loadGame()) screen = 'game'

  $effect(() => saveSettings($state.snapshot(settings)))
  $effect(() => {
    document.documentElement.lang = settings.lang
  })

  function setGame(next: GameState) {
    game = next
    saveGame(next, Date.now())
  }

  function start(config: Config) {
    unlockAudio()
    void enterLandscape()
    setGame(newGame(config))
    screen = 'game'
  }

  function finish() {
    if (!game) return
    leaveLandscape()
    if (game.status === 'ready') return toMenu()
    setGame(pause(game, Date.now()))
    screen = 'summary'
  }

  function toMenu() {
    clearGame()
    game = null
    screen = 'menu'
  }
</script>

{#if screen === 'game' && game}
  <Game {t} {game} {setGame} {finish} bind:muted={settings.muted} />
{:else if screen === 'summary' && game}
  <Summary
    {t}
    {game}
    again={() => game && start(game.config)}
    resumeGame={() => {
      void enterLandscape()
      screen = 'game'
    }}
    {toMenu}
  />
{:else if screen === 'setup'}
  <Setup {t} bind:config={settings.configs[mode]} bind:presets={settings.presets} {start} back={() => (screen = 'menu')} />
{:else}
  <Menu
    {t}
    {settings}
    choose={(m) => {
      mode = m
      screen = 'setup'
    }}
    {start}
  />
{/if}
