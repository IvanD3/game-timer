<script lang="ts">
  import { formatClock, statsOf, type Game } from '../lib/engine'
  import type { Texts } from '../lib/i18n'

  interface Props {
    t: Texts
    game: Game
    again: () => void
    resumeGame: () => void
    toMenu: () => void
  }
  let { t, game, again, resumeGame, toMenu }: Props = $props()

  // La partida está en pausa: el instante no influye.
  const stats = $derived([statsOf(game, 0, 0), statsOf(game, 1, 0)])
  const time = (ms: number) => formatClock(Math.round(ms / 1000) * 1000)
</script>

<main class="page">
  <header class="bar">
    <h1>{t.summary}</h1>
    <button onclick={resumeGame}>{t.backToGame}</button>
  </header>

  <table>
    <thead>
      <tr><td></td><th scope="col">{t.left}</th><th scope="col">{t.right}</th></tr>
    </thead>
    <tbody>
      <tr><th scope="row">{t.total}</th>{#each stats as s}<td>{time(s.totalMs)}</td>{/each}</tr>
      <tr><th scope="row">{t.average}</th>{#each stats as s}<td>{time(s.averageMs)}</td>{/each}</tr>
      <tr><th scope="row">{t.over}</th>{#each stats as s}<td class={{ bad: s.overMs >= 500 }}>{time(s.overMs)}</td>{/each}</tr>
      <tr><th scope="row">{t.turns}</th>{#each stats as s}<td>{s.turns}</td>{/each}</tr>
    </tbody>
  </table>

  <div class="actions">
    <button class="primary" onclick={again}>{t.again}</button>
    <button onclick={toMenu}>{t.menu}</button>
  </div>
</main>

<style>
  table { width: 100%; border-collapse: collapse; margin-bottom: 1.25rem; font-variant-numeric: tabular-nums; }
  th, td { padding: 0.5rem 0.25rem; text-align: right; border-bottom: 1px solid var(--line); }
  tbody th { text-align: left; font-weight: 400; color: var(--soft); }
  tbody td { font-size: 1.25rem; font-weight: 700; }
  .bad { color: #ff9a8a; }
  .actions { display: flex; gap: 0.75rem; }
</style>
