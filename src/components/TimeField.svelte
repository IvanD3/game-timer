<script lang="ts">
  import type { Texts } from '../lib/i18n'

  interface Props {
    t: Texts
    label: string
    ms: number
    /** Lo que suman y restan los botones, en segundos. */
    step: number
    min?: number
  }
  let { t, label, ms = $bindable(), step, min = 1 }: Props = $props()

  const MAX = 180 * 60
  const total = $derived(Math.round(ms / 1000))

  function set(seconds: number) {
    ms = Math.min(MAX, Math.max(min, Math.round(seconds) || 0)) * 1000
  }
  function edit(e: Event & { currentTarget: HTMLInputElement }, part: 'min' | 'sec') {
    const value = Math.max(0, Number(e.currentTarget.value) || 0)
    set(part === 'min' ? value * 60 + (total % 60) : Math.floor(total / 60) * 60 + value)
    // Si el valor se corrige al mismo que había, Svelte no repinta el campo.
    e.currentTarget.value = String(part === 'min' ? Math.floor(total / 60) : total % 60)
  }
</script>

<fieldset>
  <legend>{label}</legend>
  <button aria-label={`${t.less}: ${label}`} disabled={total <= min} onclick={() => set(total - step)}>−</button>
  <label>
    <input type="number" inputmode="numeric" min="0" max="180" value={Math.floor(total / 60)} onchange={(e) => edit(e, 'min')} />
    {t.minutes}
  </label>
  <label>
    <input type="number" inputmode="numeric" min="0" max="59" value={total % 60} onchange={(e) => edit(e, 'sec')} />
    {t.seconds}
  </label>
  <button aria-label={`${t.more}: ${label}`} disabled={total >= MAX} onclick={() => set(total + step)}>+</button>
</fieldset>

<style>
  fieldset { display: flex; align-items: center; gap: 0.6rem; margin: 0; padding: 0; border: 0; min-width: 0; }
  legend { padding: 0; margin-bottom: 0.4rem; font-weight: 600; }
  button { width: 48px; padding: 0; font-size: 1.5rem; flex: none; }
  label { display: flex; align-items: center; gap: 0.3rem; color: var(--soft); }
  input {
    width: 3.6rem; height: 48px; padding: 0; text-align: center; font-size: 1.4rem; font-weight: 700;
    color: var(--paper); background: transparent; border: 1px solid var(--line); border-radius: 10px;
    appearance: textfield; -moz-appearance: textfield;
  }
  input::-webkit-inner-spin-button { appearance: none; }
</style>
