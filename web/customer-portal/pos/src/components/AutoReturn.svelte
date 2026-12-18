<script lang="ts">
  import { t, type Lang } from '../i18n.ts';

  let { lang, secondsLeft }: { lang: Lang; secondsLeft: number } = $props();

  const s = $derived(Math.max(0, Math.ceil(secondsLeft)));
</script>

<p class="pos-auto-return">{t(lang, 'common.autoReturn', { s: String(s) })}</p>