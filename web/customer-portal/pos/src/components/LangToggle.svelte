<script lang="ts">
  import { t, type Lang } from '../i18n.ts';

  let { lang, onToggle }: { lang: Lang; onToggle: () => void } = $props();
</script>

<button type="button" class="roomio-display-link pos-btn--lang" onclick={onToggle}>
  {t(lang, 'lang.switch')}
</button>