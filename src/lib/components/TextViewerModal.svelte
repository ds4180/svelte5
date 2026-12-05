<script lang="ts">
	/**
	 * ============================================================================
	 * [전역 텍스트 파일 미리보기 & 다운로드 모달 (src/lib/components/TextViewerModal.svelte)]
	 * ============================================================================
	 * - UTF-8 및 구형 Windows CP949(EUC-KR) 자동 디코딩으로 한글 깨짐 원천 차단
	 * - 데스크탑 · 모바일 · PWA(Standalone)에서 새 창 이탈 없이 앱 내부 열람
	 * - PWA 하드웨어/제스처 뒤로가기(popstate) 시 앱 종료 대신 모달만 닫힘
	 */
	import { fade } from 'svelte/transition';
	import Icon from '@iconify/svelte';
	import { portal } from '$lib/actions/portal';
	import { textViewer } from '$lib/runes/textViewer.svelte';
	import { toast } from '$lib/runes/toast.svelte';
	import { canUseNativeFileShare, isIosDevice } from '$lib/utils/pdf';
	import {
		decodeTextBuffer,
		downloadGenericMediaFile,
		shareGenericMediaFile
	} from '$lib/utils/textFile';

	let isLoading = $state(false);
	let isActionBusy = $state(false);
	let errorMessage = $state('');
	let content = $state('');
	let detectedEncoding = $state('UTF-8');
	let wrapLines = $state(true);

	let loadSeq = 0;
	let pushedHistoryState = false;

	const showShareButton = $derived(canUseNativeFileShare());
	const isIos = $derived(isIosDevice());
	const lineCount = $derived(content ? content.split(/\r?\n/).length : 0);

	async function loadTextFile(targetUrl: string) {
		const seq = ++loadSeq;
		isLoading = true;
		errorMessage = '';
		content = '';
		detectedEncoding = 'UTF-8';

		try {
			const res = await fetch(targetUrl, { credentials: 'include' });
			if (seq !== loadSeq) return;
			if (!res.ok) {
				errorMessage =
					res.status === 403
						? '이 파일을 열람할 권한이 없습니다.'
						: res.status === 404
							? '파일을 찾을 수 없습니다.'
							: `파일을 불러올 수 없습니다 (HTTP ${res.status}).`;
				return;
			}
			const buffer = await res.arrayBuffer();
			if (seq !== loadSeq) return;
			const decoded = decodeTextBuffer(buffer);
			content = decoded.text;
			detectedEncoding = decoded.encoding;
		} catch (err: any) {
			if (seq !== loadSeq) return;
			console.error('[TextViewerModal] 로드 실패:', err);
			errorMessage = '텍스트 파일을 불러오는 중 오류가 발생했습니다.';
		} finally {
			if (seq === loadSeq) {
				isLoading = false;
			}
		}
	}

	$effect(() => {
		if (textViewer.isOpen && textViewer.url) {
			loadTextFile(textViewer.url);
		} else {
			loadSeq++;
		}
	});

	// 배경 스크롤 잠금 및 PWA 뒤로가기(popstate) 모달 닫기 가드
	$effect(() => {
		if (!textViewer.isOpen || typeof window === 'undefined' || typeof document === 'undefined') return;
		const prevOverflow = document.body.style.overflow;
		document.body.style.overflow = 'hidden';

		try {
			window.history.pushState({ ...(window.history.state || {}), __textViewerModal: true }, '');
			pushedHistoryState = true;
		} catch {
			pushedHistoryState = false;
		}

		const handlePopState = () => {
			if (textViewer.isOpen) {
				pushedHistoryState = false;
				textViewer.close();
			}
		};
		window.addEventListener('popstate', handlePopState);

		return () => {
			document.body.style.overflow = prevOverflow;
			window.removeEventListener('popstate', handlePopState);
			if (pushedHistoryState) {
				pushedHistoryState = false;
				if (window.history.state?.__textViewerModal) {
					window.history.back();
				}
			}
		};
	});

	async function handleCopy() {
		if (!content) return;
		try {
			await navigator.clipboard.writeText(content);
			toast.success('텍스트 내용이 클립보드에 복사되었습니다.');
		} catch {
			toast.error('클립보드 복사에 실패했습니다.');
		}
	}

	async function handleDownload() {
		if (isActionBusy) return;
		isActionBusy = true;
		try {
			await downloadGenericMediaFile(textViewer.url, textViewer.title, {
				downloadUrl: textViewer.downloadUrl
			});
		} catch (err: any) {
			toast.error(err?.message || '파일 다운로드 중 오류가 발생했습니다.');
		} finally {
			isActionBusy = false;
		}
	}

	async function handleShare() {
		if (isActionBusy) return;
		isActionBusy = true;
		try {
			const shared = await shareGenericMediaFile(textViewer.url, textViewer.title);
			if (!shared) {
				await downloadGenericMediaFile(textViewer.url, textViewer.title, {
					downloadUrl: textViewer.downloadUrl,
					preferShareOnIos: false
				});
			}
		} catch (err: any) {
			toast.error(err?.message || '파일 공유 중 오류가 발생했습니다.');
		} finally {
			isActionBusy = false;
		}
	}

	function handleKeydown(e: KeyboardEvent) {
		if (!textViewer.isOpen) return;
		if (e.key === 'Escape') {
			e.preventDefault();
			textViewer.close();
		}
	}
</script>

<svelte:window onkeydown={handleKeydown} />

{#if textViewer.isOpen}
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<!-- svelte-ignore a11y_click_events_have_key_events -->
	<div
		use:portal
		transition:fade={{ duration: 150 }}
		class="fixed inset-0 z-[10000] flex flex-col bg-slate-950/95 text-white backdrop-blur-md"
		role="dialog"
		aria-modal="true"
		aria-label="텍스트 미리보기: {textViewer.title}"
	>
		<!-- 상단 툴바 -->
		<header
			class="flex shrink-0 items-center justify-between gap-2 border-b border-white/10 bg-slate-900/95 px-3 py-2.5 sm:px-5"
		>
			<div class="flex min-w-0 items-center gap-2.5">
				<span
					class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/20 text-emerald-400"
				>
					<Icon icon="ph:file-text-bold" class="h-5 w-5" />
				</span>
				<div class="min-w-0">
					<h2 class="truncate text-xs font-black text-white sm:text-sm" title={textViewer.title}>
						{textViewer.title}
					</h2>
					<p class="text-[11px] font-semibold text-slate-400">
						{detectedEncoding}{#if lineCount > 0} · {lineCount.toLocaleString()}줄{/if}
					</p>
				</div>
			</div>

			<div class="flex shrink-0 items-center gap-1.5 sm:gap-2">
				<!-- 줄바꿈 토글 -->
				{#if content}
					<button
						type="button"
						onclick={() => (wrapLines = !wrapLines)}
						class="hidden h-9 items-center gap-1 rounded-xl border border-white/15 px-2.5 text-xs font-bold transition sm:inline-flex {wrapLines
							? 'bg-white/20 text-white'
							: 'bg-white/5 text-slate-300 hover:bg-white/15'}"
						title="자동 줄바꿈 전환"
					>
						<span>줄바꿈</span>
					</button>

					<!-- 복사 버튼 -->
					<button
						type="button"
						onclick={handleCopy}
						class="inline-flex h-9 items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-2.5 text-xs font-bold text-white transition hover:bg-white/20 sm:px-3"
						title="전체 텍스트 복사"
					>
						<Icon icon="ph:copy-bold" class="h-4 w-4" />
						<span class="hidden sm:inline">복사</span>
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
					title="파일 다운로드"
				>
					<Icon icon="ph:download-simple-bold" class="h-4 w-4" />
					<span class="hidden sm:inline">다운로드</span>
				</button>

				<!-- 닫기 버튼 -->
				<button
					type="button"
					onclick={() => textViewer.close()}
					class="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-white transition hover:bg-rose-600"
					title="닫기 (ESC)"
					aria-label="닫기"
				>
					<Icon icon="ph:x-bold" class="h-4 w-4" />
				</button>
			</div>
		</header>

		<!-- 텍스트 본문 뷰포트 -->
		<div class="flex-1 overflow-auto bg-slate-900/70 p-3 sm:p-6">
			{#if isLoading}
				<div class="flex h-full min-h-[240px] flex-col items-center justify-center gap-3 text-slate-300">
					<span class="loading loading-spinner loading-lg text-emerald-400"></span>
					<p class="text-sm font-bold">텍스트 파일을 불러오는 중...</p>
				</div>
			{:else if errorMessage}
				<div class="flex h-full min-h-[240px] flex-col items-center justify-center gap-4 px-4 text-center">
					<div class="flex h-16 w-16 items-center justify-center rounded-2xl bg-rose-500/20 text-rose-400">
						<Icon icon="ph:warning-circle-bold" class="h-9 w-9" />
					</div>
					<p class="max-w-md text-sm font-bold text-slate-200">{errorMessage}</p>
					<button
						type="button"
						onclick={handleDownload}
						class="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-black text-white transition hover:bg-blue-500"
					>
						<Icon icon="ph:download-simple-bold" class="h-4 w-4" />
						<span>파일 직접 다운로드</span>
					</button>
				</div>
			{:else}
				<div class="mx-auto max-w-4xl rounded-2xl border border-slate-200/15 bg-white p-4 text-slate-800 shadow-2xl sm:p-6">
					<pre
						class="font-mono text-xs leading-relaxed text-slate-800 sm:text-sm {wrapLines
							? 'break-words whitespace-pre-wrap'
							: 'overflow-x-auto whitespace-pre'}"
					>{content}</pre>
				</div>
			{/if}
		</div>
	</div>
{/if}
