<script lang="ts">
  import { formatClock, MODES, type Config, type Mode } from '../lib/engine'
  import type { Texts } from '../lib/i18n'
  import { installWay, promptInstall } from '../lib/install.svelte'
  import type { Settings } from '../lib/storage'

  interface Props {
    t: Texts
    settings: Settings
    choose: (mode: Mode) => void
    start: (config: Config) => void
  }
  let { t, settings, choose, start }: Props = $props()

  let help: HTMLDialogElement
  const way = $derived(installWay())

  function times(c: Config): string {
    if (c.mode === 'fixed') return formatClock(c.turnMs)
    if (c.mode === 'reserve') return `${formatClock(c.turnMs)} + ${formatClock(c.reserveMs)}`
    if (c.mode === 'bank') return formatClock(c.bankMs)
    return `${formatClock(c.bankMs)} + ${c.incrementMs / 1000} s`
  }
</script>

<main class="page">
  <header class="bar">
    <div>
      <h1>Gametimer</h1>
      <p class="soft">{t.tagline}</p>
    </div>
    <div class="tools">
      {#if way}
        <button class="primary" onclick={() => (way === 'prompt' ? promptInstall() : help.showModal())}>{t.install}</button>
      {/if}
      <button lang={settings.lang === 'es' ? 'en' : 'es'} onclick={() => (settings.lang = settings.lang === 'es' ? 'en' : 'es')}>
        {settings.lang === 'es' ? 'English' : 'Español'}
      </button>
    </div>
  </header>

  <h2>{t.chooseMode}</h2>
  <div class="grid">
    {#each MODES as mode (mode)}
      <button class="mode" onclick={() => choose(mode)}>
        <strong>{t[mode]}</strong>
        <span class="soft">{t[`${mode}Help`]}</span>
      </button>
    {/each}
  </div>

  {#if settings.presets.length}
    <h2>{t.saved}</h2>
    <ul>
      {#each settings.presets as preset (preset.id)}
        <li>
          <button class="preset" onclick={() => start($state.snapshot(preset.config))}>
            <strong>{preset.name || t[preset.config.mode]}</strong>
            <span class="soft">{preset.name ? `${t[preset.config.mode]}, ` : ''}{times(preset.config)}</span>
          </button>
          <button
            aria-label={`${t.remove}: ${preset.name || t[preset.config.mode]}`}
            onclick={() => (settings.presets = settings.presets.filter((p) => p.id !== preset.id))}
          >
            {t.remove}
          </button>
        </li>
      {/each}
    </ul>
  {/if}

  <dialog bind:this={help} aria-labelledby="install-title">
    <h2 id="install-title">{t.installTitle}</h2>
    <ol>
      {#each way === 'ios' ? t.installIos : t.installAndroid as step (step)}
        <li>{step}</li>
      {/each}
    </ol>
    <p class="soft">{t.installNote}</p>
    <button onclick={() => help.close()}>{t.close}</button>
  </dialog>
</main>

<style>
  h2 { font-size: 1rem; margin: 0 0 0.6rem; }
  .soft { color: var(--soft); font-size: 0.95rem; }
  .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(320px, 100%), 1fr)); gap: 0.75rem; margin-bottom: 1.5rem; }
  .mode { display: grid; gap: 0.2rem; align-content: center; min-height: 88px; padding: 0.75rem 1rem; text-align: left; }
  .mode strong { font-size: 1.15rem; }
  header { flex-wrap: wrap; }
  .tools { display: flex; flex: none; gap: 0.5rem; }
  dialog { width: min(26rem, calc(100vw - 2rem)); padding: 1.25rem; border: 1px solid var(--line); border-radius: 16px; background: var(--felt-2); color: var(--paper); }
  dialog::backdrop { background: rgb(0 0 0 / 0.6); }
  dialog h2 { font-size: 1.25rem; }
  dialog button { margin-top: 1rem; }
  ol { margin: 0 0 0.75rem; padding-left: 1.4rem; line-height: 1.6; }
  ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.5rem; }
  ul li { display: flex; gap: 0.5rem; }
  .preset { flex: 1; min-width: 0; display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 0.75rem; padding: 0.6rem 1rem; text-align: left; overflow-wrap: anywhere; }
</style>
