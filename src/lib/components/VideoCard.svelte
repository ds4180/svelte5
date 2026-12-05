<script lang="ts">
	/**
	 * ============================================================================
	 * [Gmail 스타일 동영상 본문 썸네일 카드 (src/lib/components/VideoCard.svelte)]
	 * ============================================================================
	 * - <video preload="metadata" playsinline muted>로 첫 프레임 썸네일과 재생 시간을 가볍게 표시
	 * - 카드 클릭 시 데스크탑 · 모바일 · PWA 공통 VideoViewerModal 오픈
	 * - 다운로드 버튼은 PWA 안전 다운로드(iOS 공유 시트 / Android Blob 다운로드) 사용
	 */
	import Icon from '@iconify/svelte';
	import { videoViewer } from '$lib/runes/videoViewer.svelte';
	import { toast } from '$lib/runes/toast.svelte';
	import { buildVideoDownloadUrl, downloadVideoFile, extractVideoTitle } from '$lib/utils/video';

	let {
		url,
		title = '',
		downloadUrl = '',
		subtitle = '동영상'
	}: {
		url: string;
		title?: string;
		downloadUrl?: string;
		subtitle?: string;
	} = $props();

	let durationSec = $state<number>(0);
	let previewReady = $state(false);
	let downloading = $state(false);

	const displayTitle = $derived(extractVideoTitle(url, title));
	const resolvedDownloadUrl = $derived(downloadUrl || buildVideoDownloadUrl(url));

	// iOS Safari/Chrome에서 첫 프레임 썸네일을 유도하기 위해 #t=0.1 부여
	const posterSrc = $derived(url.includes('#') ? url : `${url}#t=0.1`);

	function formatDuration(sec: number): string {
		if (!Number.isFinite(sec) || sec <= 0) return '';
		const total = Math.floor(sec);
		const hours = Math.floor(total / 3600);
		const mins = Math.floor((total % 3600) / 60);
		const secs = total % 60;
		const pad = (n: number) => String(n).padStart(2, '0');
		return hours > 0 ? `${hours}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
	}

	const durationText = $derived(formatDuration(durationSec));

	function handleLoadedMetadata(e: Event) {
		const el = e.currentTarget as HTMLVideoElement;
		if (el && Number.isFinite(el.duration)) {
			durationSec = el.duration;
		}
		previewReady = true;
	}

	function handlePlay() {
		videoViewer.open({
			url,
			title: displayTitle,
			downloadUrl: resolvedDownloadUrl
		});
	}

	async function handleDownload(e: MouseEvent) {
		e.stopPropagation();
		if (downloading) return;
		downloading = true;
		try {
			await downloadVideoFile(url, displayTitle, { downloadUrl: resolvedDownloadUrl });
		} catch (err: any) {
			toast.error(err?.message || '동영상 다운로드에 실패했습니다.');
		} finally {
			downloading = false;
		}
	}
</script>

<div
	class="not-prose group w-full shrink-0 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs transition hover:border-indigo-300 hover:shadow-md sm:w-[300px]"
>
	<!-- 상단: 16:9 동영상 첫 프레임 썸네일 & 재생 오버레이 -->
	<button
		type="button"
		onclick={handlePlay}
		class="relative block aspect-video w-full cursor-pointer overflow-hidden bg-slate-900 text-left focus:outline-none"
		aria-label="{displayTitle} 재생"
		title="클릭하여 동영상 재생"
	>
		<!-- svelte-ignore a11y_media_has_caption -->
		<video
			src={posterSrc}
			preload="metadata"
			playsinline
			muted
			onloadedmetadata={handleLoadedMetadata}
			class="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03] {previewReady
				? 'opacity-90'
				: 'opacity-40'}"
		></video>

		<!-- 중앙 재생 버튼 -->
		<div class="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/20 transition group-hover:bg-black/35">
			<span
				class="flex h-12 w-12 items-center justify-center rounded-full bg-white/90 text-slate-900 shadow-lg transition-transform duration-200 group-hover:scale-110"
			>
				<Icon icon="ph:play-fill" class="ml-0.5 h-6 w-6" />
			</span>
		</div>

		<!-- 좌상단 VIDEO 배지 -->
		<span
			class="pointer-events-none absolute top-2.5 left-2.5 inline-flex items-center gap-1 rounded-md bg-indigo-600/90 px-2 py-0.5 text-[10px] font-black tracking-wider text-white shadow-xs backdrop-blur-xs"
		>
			VIDEO
		</span>

		<!-- 우하단 재생 시간 배지 -->
		{#if durationText}
			<span
				class="pointer-events-none absolute right-2.5 bottom-2.5 rounded-md bg-slate-950/80 px-2 py-0.5 font-mono text-[10px] font-bold text-white backdrop-blur-xs"
			>
				{durationText}
			</span>
		{/if}
	</button>

	<!-- 하단: 파일명 + 재생/다운로드 액션 바 -->
	<div class="flex items-center justify-between gap-2 border-t border-slate-100 bg-white px-3 py-2.5">
		<button
			type="button"
			onclick={handlePlay}
			class="flex min-w-0 flex-1 items-center gap-2 text-left"
			title={displayTitle}
		>
			<span class="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
				<Icon icon="ph:video-camera-bold" class="h-4 w-4" />
			</span>
			<div class="min-w-0">
				<div class="truncate text-xs font-black text-slate-800">{displayTitle}</div>
				<div class="text-[10px] font-semibold text-slate-400">
					{durationText ? `${subtitle} · ${durationText}` : subtitle}
				</div>
			</div>
		</button>

		<div class="flex shrink-0 items-center gap-1">
			<button
				type="button"
				onclick={handlePlay}
				class="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-indigo-600"
				title="재생"
				aria-label="{displayTitle} 재생"
			>
				<Icon icon="ph:play-bold" class="h-4 w-4" />
			</button>
			<button
				type="button"
				onclick={handleDownload}
				disabled={downloading}
				class="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 disabled:opacity-40"
				title="다운로드"
				aria-label="{displayTitle} 다운로드"
			>
				<Icon icon="ph:download-simple-bold" class="h-4 w-4" />
			</button>
		</div>
	</div>
</div>
