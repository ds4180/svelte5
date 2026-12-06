<script lang="ts">
	/**
	 * @file (app)/v1/custom/page/[slug]/+page.svelte
	 * @description [CUSTOM 앱] DB CMS 페이지 개별 본문 열람·편집 뷰어 (PageEngine 단일화 SSOT)
	 */
	import PageEngine from '$lib/engines/PageEngine.svelte';

	let { data } = $props();
	let pageData = $derived(data.pageData);
</script>

<svelte:head>
	<title>{pageData?.title ? `${pageData.title} | Jeju.live` : '페이지 뷰어'}</title>
</svelte:head>

<PageEngine data={{ page: pageData, canEditPage: data.canEditPage }} />
