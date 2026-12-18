<script lang="ts">
  import Button from './Button.svelte';
  import { t, type Lang } from '../i18n.ts';

  let {
    lang,
    warnSecondsLeft,
    onStay,
  }: {
    lang: Lang;
    warnSecondsLeft: number;
    onStay: () => void;
  } = $props();
</script>

<div class="pos-overlay" role="dialog" aria-modal="true" aria-labelledby="idle-warn-title">
  <div class="pos-overlay__card">
    <h2 id="idle-warn-title" class="pos-title">
      {t(lang, 'idleWarn.title')}
    </h2>
    <p class="pos-lead">
      {t(lang, 'idleWarn.body', { s: String(Math.max(0, Math.ceil(warnSecondsLeft))) })}
    </p>
    <Button block onclick={onStay}>
      {t(lang, 'idleWarn.stay')}
    </Button>
  </div>
</div>