<script lang="ts">
  import { t, type Lang } from '../i18n.ts';
  import { MOCK_USED_CODE } from '../api/mock/scenarios.ts';

  let { lang, scenarioName }: { lang: Lang; scenarioName: string } = $props();
</script>

<p class="pos-mock-banner" role="status">
  {t(lang, 'mock.banner', { name: scenarioName, code: MOCK_USED_CODE })}
</p>