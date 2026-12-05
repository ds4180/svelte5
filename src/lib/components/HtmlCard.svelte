<script lang="ts">
	/**
	 * ============================================================================
	 * [Gmail 스타일 HTML 첨부 문서 카드 (src/lib/components/HtmlCard.svelte)]
	 * ============================================================================
	 * - PdfCard / VideoCard와 동일한 크기·트레이 규격으로 나란히 배치
	 * - 클릭 시 데스크탑 · 모바일 · PWA 공통 HtmlViewerModal 오픈
	 */
	import Icon from '@iconify/svelte';
	import { htmlViewer } from '$lib/runes/htmlViewer.svelte';
	import { toast } from '$lib/runes/toast.svelte';
	import { downloadGenericMediaFile, extractGenericFileTitle } from '$lib/utils/textFile';

	let {
		url = '',
		title = '',
		downloadUrl = '',
		subtitle = 'HTML 문서'
	}: {
		url: string;
		title?: string;
		downloadUrl?: string;
		subtitle?: string;
	} = $props();

	let downloading = $state(false);
	const displayTitle = $derived(extractGenericFileTitle(url, title || 'document.html'));

	function handleOpenPreview() {
		if (!url) return;
		htmlViewer.open({
			url,
			title: displayTitle,
			downloadUrl: downloadUrl || url
		});
	}

	async function handleDownload(e: MouseEvent) {
		e.stopPropagation();
		if (downloading || !url) return;
		downloading = true;
		try {
			await downloadGenericMediaFile(url, displayTitle, {
				downloadUrl: downloadUrl || url
			});
		} catch (err: any) {
			toast.error(err?.message || 'HTML 파일 다운로드 중 오류가 발생했습니다.');
		} finally {
			downloading = false;
		}
	}
</script>

<!-- svelte-ignore a11y_click_events_have_key_events -->
<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
	onclick={handleOpenPreview}
	class="not-prose group flex w-full cursor-pointer flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs transition hover:-translate-y-0.5 hover:border-orange-300 hover:shadow-md sm:w-[220px]"
	title="클릭하여 HTML 문서 미리보기"
>
	<!-- 상단 미리보기 썸네일 영역 (16:10) -->
	<div
		class="relative flex h-[128px] w-full flex-col items-center justify-center bg-gradient-to-br from-orange-50 via-amber-50/70 to-slate-50 px-4"
	>
		<div
			class="flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-500 text-white shadow-sm transition group-hover:scale-105"
		>
			<Icon icon="ph:file-html-bold" class="h-7 w-7" />
		</div>
		<span
			class="mt-2 rounded-full bg-white/90 px-2.5 py-0.5 text-[10px] font-black tracking-wide text-orange-700 ring-1 ring-orange-200"
		>
			HTML 인터랙티브 문서
		</span>
		<span
			class="absolute right-2.5 top-2.5 rounded-md bg-slate-900/75 px-1.5 py-0.5 text-[9px] font-black text-white opacity-0 transition group-hover:opacity-100"
		>
			미리보기
		</span>
	</div>

	<!-- 하단 파일명 및 다운로드 액션 -->
	<div class="flex items-center justify-between gap-2 border-t border-slate-100 bg-white px-3 py-2.5">
		<div class="min-w-0 flex-1">
			<p class="truncate text-xs font-black text-slate-800 group-hover:text-orange-600">
				{displayTitle}
			</p>
			<p class="mt-0.5 text-[10px] font-bold text-slate-400">{subtitle}</p>
		</div>
		<button
			type="button"
			onclick={handleDownload}
			disabled={downloading}
			title="다운로드"
			aria-label="HTML 파일 다운로드"
			class="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-600 transition hover:border-orange-300 hover:bg-orange-50 hover:text-orange-600 disabled:opacity-50"
		>
			<Icon icon="ph:download-simple-bold" class="h-3.5 w-3.5" />
		</button>
	</div>
</div>
