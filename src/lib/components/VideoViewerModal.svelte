<script lang="ts">
	/**
	 * ============================================================================
	 * [전역 동영상 플레이어 & 다운로드 모달 (src/lib/components/VideoViewerModal.svelte)]
	 * ============================================================================
	 * - HTML5 <video controls playsinline> + Nginx HTTP 206 Range 스트리밍 기반
	 * - 데스크탑 · Android · iOS · PWA(Standalone) 환경 모두에서 앱 이탈 없이 재생
	 * - PWA 하드웨어/제스처 뒤로가기(popstate) 시 앱 종료 대신 모달만 닫히도록 처리
	 */
	import { fade } from 'svelte/transition';
	import Icon from '@iconify/svelte';
	import { portal } from '$lib/actions/portal';
	import { videoViewer } from '$lib/runes/videoViewer.svelte';
	import { toast } from '$lib/runes/toast.svelte';
	import { canUseNativeFileShare, isIosDevice } from '$lib/utils/pdf';
	import { downloadVideoFile, shareVideoFile } from '$lib/utils/video';

	const PLAYBACK_RATES = [0.5, 1, 1.25, 1.5, 2];

	let videoEl = $state<HTMLVideoElement | null>(null);
	let playbackRate = $state(1);
	let isActionBusy = $state(false);
	let hasError = $state(false);
	let pushedHistoryState = false;

	const showShareButton = $derived(canUseNativeFileShare());
	const isIos = $derived(isIosDevice());

	// 모달 열림 시 상태 초기화, 배경 스크롤 잠금, PWA 뒤로가기 가드 등록
	$effect(() => {
		if (!videoViewer.isOpen || typeof window === 'undefined' || typeof document === 'undefined') return;
		hasError = false;
		playbackRate = 1;

		const prevOverflow = document.body.style.overflow;
		document.body.style.overflow = 'hidden';

		try {
			window.history.pushState({ ...(window.history.state || {}), __videoViewerModal: true }, '');
			pushedHistoryState = true;
		} catch {
			pushedHistoryState = false;
		}

		const handlePopState = () => {
			if (videoViewer.isOpen) {
				pushedHistoryState = false;
				videoViewer.close();
			}
		};
		window.addEventListener('popstate', handlePopState);

		return () => {
			document.body.style.overflow = prevOverflow;
			window.removeEventListener('popstate', handlePopState);
			if (videoEl) {
				try {
					videoEl.pause();
				} catch {
					// ignore
				}
			}
			if (pushedHistoryState) {
				pushedHistoryState = false;
				if (window.history.state?.__videoViewerModal) {
					window.history.back();
				}
			}
		};
	});

	function cyclePlaybackRate() {
		const idx = PLAYBACK_RATES.indexOf(playbackRate);
		const next = PLAYBACK_RATES[(idx + 1) % PLAYBACK_RATES.length];
		playbackRate = next;
		if (videoEl) {
			videoEl.playbackRate = next;
		}
	}

	async function handleDownload() {
		if (isActionBusy) return;
		isActionBusy = true;
		try {
			await downloadVideoFile(videoViewer.url, videoViewer.title, {
				downloadUrl: videoViewer.downloadUrl
			});
		} catch (err: any) {
			toast.error(err?.message || '동영상 다운로드 중 오류가 발생했습니다.');
		} finally {
			isActionBusy = false;
		}
	}

	async function handleShare() {
		if (isActionBusy) return;
		isActionBusy = true;
		try {
			const shared = await shareVideoFile(videoViewer.url, videoViewer.title);
			if (!shared) {
				await downloadVideoFile(videoViewer.url, videoViewer.title, {
					downloadUrl: videoViewer.downloadUrl,
					preferShareOnIos: false
				});
			}
		} catch (err: any) {
			toast.error(err?.message || '동영상 공유 중 오류가 발생했습니다.');
		} finally {
			isActionBusy = false;
		}
	}

	function handleKeydown(e: KeyboardEvent) {
		if (!videoViewer.isOpen) return;
		if (e.key === 'Escape') {
			e.preventDefault();
			videoViewer.close();
		}
	}
</script>

<svelte:window onkeydown={handleKeydown} />

{#if videoViewer.isOpen}
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<!-- svelte-ignore a11y_click_events_have_key_events -->
	<div
		use:portal
		transition:fade={{ duration: 150 }}
		class="fixed inset-0 z-[10000] flex flex-col bg-slate-950/95 text-white backdrop-blur-md"
		role="dialog"
		aria-modal="true"
		aria-label="동영상 재생: {videoViewer.title}"
	>
		<!-- 상단 툴바 -->
		<header
			class="flex shrink-0 items-center justify-between gap-2 border-b border-white/10 bg-slate-900/95 px-3 py-2.5 sm:px-5"
		>
			<div class="flex min-w-0 items-center gap-2.5">
				<span
					class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-500/20 text-indigo-400"
				>
					<Icon icon="ph:video-camera-bold" class="h-5 w-5" />
				</span>
				<div class="min-w-0">
					<h2 class="truncate text-xs font-black text-white sm:text-sm" title={videoViewer.title}>
						{videoViewer.title}
					</h2>
					<p class="text-[11px] font-semibold text-slate-400">동영상 플레이어</p>
				</div>
			</div>

			<div class="flex shrink-0 items-center gap-1.5 sm:gap-2">
				<!-- 재생 속도 토글 -->
				{#if !hasError}
					<button
						type="button"
						onclick={cyclePlaybackRate}
						class="inline-flex h-9 items-center rounded-xl border border-white/15 bg-white/10 px-2.5 font-mono text-xs font-bold text-slate-100 transition hover:bg-white/20"
						title="재생 속도 변경"
					>
						{playbackRate}x
					</button>
				{/if}

				<!-- 모바일/PWA 공유·저장 버튼 -->
				{#if showShareButton}
					<button
						type="button"
						onclick={handleShare}
						disabled={isActionBusy}
						class="inline-flex h-9 items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-2.5 text-xs font-bold text-white transition hover:bg-white/20 disabled:opacity-50 sm:px-3"
						title={isIos ? '공유 / 파일에 저장' : '공유하기'}
					>
						<Icon icon="ph:share-network-bold" class="h-4 w-4" />
						<span class="hidden sm:inline">{isIos ? '저장/공유' : '공유'}</span>
					</button>
				{/if}

				<!-- 다운로드 버튼 -->
				<button
					type="button"
					onclick={handleDownload}
					disabled={isActionBusy}
					class="inline-flex h-9 items-center gap-1.5 rounded-xl bg-blue-600 px-3 text-xs font-bold text-white shadow-sm transition hover:bg-blue-500 disabled:opacity-50"
					title="동영상 다운로드"
				>
					<Icon icon="ph:download-simple-bold" class="h-4 w-4" />
					<span class="hidden sm:inline">다운로드</span>
				</button>

				<!-- 닫기 버튼 -->
				<button
					type="button"
					onclick={() => videoViewer.close()}
					class="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-white transition hover:bg-rose-600"
					title="닫기 (ESC)"
					aria-label="닫기"
				>
					<Icon icon="ph:x-bold" class="h-4 w-4" />
				</button>
			</div>
		</header>

		<!-- 중앙 비디오 재생 스테이지 -->
		<div
			class="relative flex flex-1 items-center justify-center overflow-hidden p-3 sm:p-6"
			onclick={(e) => {
				if (e.target === e.currentTarget) videoViewer.close();
			}}
		>
			{#if hasError}
				<div class="flex flex-col items-center justify-center gap-4 px-4 text-center">
					<div class="flex h-16 w-16 items-center justify-center rounded-2xl bg-rose-500/20 text-rose-400">
						<Icon icon="ph:warning-circle-bold" class="h-9 w-9" />
					</div>
					<p class="max-w-md text-sm font-bold text-slate-200">
						이 브라우저에서 바로 재생할 수 없는 동영상 형식입니다. 다운로드하여 확인해 주세요.
					</p>
					<button
						type="button"
						onclick={handleDownload}
						class="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-black text-white transition hover:bg-blue-500"
					>
						<Icon icon="ph:download-simple-bold" class="h-4 w-4" />
						<span>동영상 직접 다운로드</span>
					</button>
				</div>
			{:else}
				{#key videoViewer.url}
					<!-- svelte-ignore a11y_media_has_caption -->
					<video
						bind:this={videoEl}
						src={videoViewer.url}
						controls
						playsinline
						autoplay
						preload="metadata"
						onerror={() => (hasError = true)}
						class="max-h-full max-w-full rounded-xl bg-black shadow-2xl outline-none"
					></video>
				{/key}
			{/if}
		</div>
	</div>
{/if}
