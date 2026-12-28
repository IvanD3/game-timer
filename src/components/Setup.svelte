<script lang="ts">
  import type { Config } from '../lib/engine'
  import type { Texts } from '../lib/i18n'
  import type { Preset } from '../lib/storage'
  import TimeField from './TimeField.svelte'

  interface Props {
    t: Texts
    config: Config
    presets: Preset[]
    start: (config: Config) => void
    back: () => void
  }
  let { t, config = $bindable(), presets = $bindable(), start, back }: Props = $props()

  let name = $state('')
  let saved = $state(false)

  function save(e: SubmitEvent) {
    e.preventDefault()
    presets = [...presets, { id: `${Date.now()}`, name: name.trim(), config: $state.snapshot(config) }]
    name = ''
    saved = true
  }
</script>

<main class="page">
  <header class="bar">
    <button onclick={back}>{t.back}</button>
    <h1>{t[config.mode]}</h1>
    <button class="primary" onclick={() => start($state.snapshot(config))}>{t.start}</button>
  </header>

  <div class="fields">
    {#if config.mode === 'fixed' || config.mode === 'reserve'}
      <TimeField {t} label={t.turnTime} bind:ms={config.turnMs} step={5} />
    {/if}
    {#if config.mode === 'reserve'}
      <TimeField {t} label={t.reserveTime} bind:ms={config.reserveMs} step={30} />
    {/if}
    {#if config.mode === 'bank' || config.mode === 'fischer'}
      <TimeField {t} label={t.bankTime} bind:ms={config.bankMs} step={60} />
    {/if}
    {#if config.mode === 'fischer'}
      <TimeField {t} label={t.increment} bind:ms={config.incrementMs} step={1} />
    {/if}
  </div>

  <form onsubmit={save}>
    <input type="text" maxlength="40" placeholder={t.presetName} aria-label={t.presetName} bind:value={name} oninput={() => (saved = false)} />
    <button>{t.save}</button>
    <span role="status">{saved ? t.savedOk : ''}</span>
  </form>
</main>

<style>
  h1 { text-align: center; }
  .fields { display: flex; flex-wrap: wrap; gap: 1.5rem 3rem; margin: 1.5rem 0 2rem; }
  form { display: flex; flex-wrap: wrap; align-items: center; gap: 0.6rem; }
  input { flex: 0 1 20rem; min-width: 0; height: 44px; padding: 0 0.8rem; background: transparent; border: 1px solid var(--line); border-radius: 10px; }
  input::placeholder { color: var(--soft); }
</style>
