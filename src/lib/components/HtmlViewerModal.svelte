<script lang="ts">
	/**
	 * ============================================================================
	 * [전역 HTML 문서 미리보기 & 다운로드 모달 (src/lib/components/HtmlViewerModal.svelte)]
	 * ============================================================================
	 * - UTF-8 및 구형 Windows CP949(EUC-KR) 자동 디코딩 후 sandboxed iframe(srcdoc)으로 안전 렌더링
	 * - 데스크탑 · 모바일 · PWA(Standalone)에서 새 창 이탈 없이 앱 내부 열람
	 * - PWA 하드웨어/제스처 뒤로가기(popstate) 시 앱 종료 대신 모달만 닫힘
	 */
	import { fade } from 'svelte/transition';
	import Icon from '@iconify/svelte';
	import { portal } from '$lib/actions/portal';
	import { htmlViewer } from '$lib/runes/htmlViewer.svelte';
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
	let htmlDoc = $state('');
	let detectedEncoding = $state('UTF-8');

	let loadSeq = 0;
	let pushedHistoryState = false;

	const showShareButton = $derived(canUseNativeFileShare());
	const isIos = $derived(isIosDevice());

	async function loadHtmlFile(targetUrl: string) {
		const seq = ++loadSeq;
		isLoading = true;
		errorMessage = '';
		htmlDoc = '';
		detectedEncoding = 'UTF-8';

		try {
			const res = await fetch(targetUrl, { credentials: 'include' });
			if (seq !== loadSeq) return;
			if (!res.ok) {
				errorMessage =
					res.status === 403
						? '이 HTML 문서를 열람할 권한이 없습니다.'
						: res.status === 404
							? 'HTML 파일을 찾을 수 없습니다.'
							: `HTML 파일을 불러올 수 없습니다 (HTTP ${res.status}).`;
				return;
			}
			const buffer = await res.arrayBuffer();
			if (seq !== loadSeq) return;
			const decoded = decodeTextBuffer(buffer);
			htmlDoc = decoded.text;
			detectedEncoding = decoded.encoding;
		} catch (err: any) {
			if (seq !== loadSeq) return;
			console.error('[HtmlViewerModal] 로드 실패:', err);
			errorMessage = 'HTML 문서를 불러오는 중 오류가 발생했습니다.';
		} finally {
			if (seq === loadSeq) {
				isLoading = false;
			}
		}
	}

	$effect(() => {
		if (htmlViewer.isOpen && htmlViewer.url) {
			loadHtmlFile(htmlViewer.url);
		} else {
			loadSeq++;
		}
	});

	// 배경 스크롤 잠금 및 PWA 뒤로가기(popstate) 모달 닫기 가드
	$effect(() => {
		if (!htmlViewer.isOpen || typeof window === 'undefined' || typeof document === 'undefined') return;
		const prevOverflow = document.body.style.overflow;
		document.body.style.overflow = 'hidden';

		try {
			window.history.pushState({ ...(window.history.state || {}), __htmlViewerModal: true }, '');
			pushedHistoryState = true;
		} catch {
			pushedHistoryState = false;
		}

		const handlePopState = () => {
			if (htmlViewer.isOpen) {
				pushedHistoryState = false;
				htmlViewer.close();
			}
		};
		const handleKeyDown = (e: KeyboardEvent) => {
			if (e.key === 'Escape' && htmlViewer.isOpen) {
				closeModal();
			}
		};

		window.addEventListener('popstate', handlePopState);
		window.addEventListener('keydown', handleKeyDown);

		return () => {
			document.body.style.overflow = prevOverflow;
			window.removeEventListener('popstate', handlePopState);
			window.removeEventListener('keydown', handleKeyDown);
			if (pushedHistoryState) {
				pushedHistoryState = false;
				try {
					window.history.back();
				} catch {
					// ignore
				}
			}
		};
	});

	function closeModal() {
		htmlViewer.close();
	}

	async function handleDownload() {
		if (isActionBusy || !htmlViewer.url) return;
		isActionBusy = true;
		try {
			await downloadGenericMediaFile(htmlViewer.url, htmlViewer.title, {
				downloadUrl: htmlViewer.downloadUrl
			});
		} catch (err: any) {
			toast.error(err?.message || '다운로드 중 오류가 발생했습니다.');
		} finally {
			isActionBusy = false;
		}
	}

	async function handleShare() {
		if (isActionBusy || !htmlViewer.url) return;
		isActionBusy = true;
		try {
			await shareGenericMediaFile(htmlViewer.url, htmlViewer.title);
		} catch (err: any) {
			if (err?.name !== 'AbortError') {
				toast.error(err?.message || '공유 중 오류가 발생했습니다.');
			}
		} finally {
			isActionBusy = false;
		}
	}
</script>

{#if htmlViewer.isOpen}
	<div
		use:portal
		transition:fade={{ duration: 150 }}
		class="fixed inset-0 z-[10000] flex flex-col bg-slate-950/90 backdrop-blur-xs"
		role="dialog"
		aria-modal="true"
		aria-label="HTML 문서 미리보기"
	>
		<!-- 상단 툴바 -->
		<header
			class="flex shrink-0 items-center justify-between gap-2 border-b border-slate-800 bg-slate-900 px-3 py-2.5 text-white sm:px-5"
		>
			<div class="flex min-w-0 items-center gap-2.5">
				<div class="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-orange-500 text-white">
					<Icon icon="ph:file-html-bold" class="h-4 w-4" />
				</div>
				<div class="min-w-0">
					<h2 class="truncate text-xs font-black text-white sm:text-sm">{htmlViewer.title}</h2>
					<p class="text-[10px] font-bold text-slate-400">
						HTML 샌드박스 뷰어 · {detectedEncoding}
					</p>
				</div>
			</div>

			<div class="flex shrink-0 items-center gap-1.5">
				{#if showShareButton}
					<button
						type="button"
						onclick={handleShare}
						disabled={isActionBusy}
						class="inline-flex items-center gap-1 rounded-xl bg-slate-800 px-2.5 py-1.5 text-xs font-bold text-slate-200 hover:bg-slate-700 disabled:opacity-50"
					>
						<Icon icon="ph:share-network-bold" class="h-4 w-4" />
						<span class="hidden sm:inline">{isIos ? '공유/저장' : '공유'}</span>
					</button>
				{/if}

				<button
					type="button"
					onclick={handleDownload}
					disabled={isActionBusy}
					class="inline-flex items-center gap-1 rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-black text-white hover:bg-blue-500 disabled:opacity-50"
				>
					<Icon icon="ph:download-simple-bold" class="h-4 w-4" />
					<span class="hidden sm:inline">다운로드</span>
				</button>

				<button
					type="button"
					onclick={closeModal}
					aria-label="닫기"
					class="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-800 text-slate-300 hover:bg-rose-600 hover:text-white"
				>
					<Icon icon="ph:x-bold" class="h-4 w-4" />
				</button>
			</div>
		</header>

		<!-- 본문 iframe 영역 -->
		<div class="relative flex-1 overflow-hidden bg-white">
			{#if isLoading}
				<div class="flex h-full flex-col items-center justify-center gap-3 bg-slate-50">
					<span class="loading loading-md loading-spinner text-orange-500"></span>
					<p class="text-xs font-bold text-slate-500">HTML 문서를 불러오는 중...</p>
				</div>
			{:else if errorMessage}
				<div class="flex h-full flex-col items-center justify-center gap-3 bg-slate-50 p-6 text-center">
					<Icon icon="ph:warning-circle-bold" class="h-10 w-10 text-rose-500" />
					<p class="text-sm font-black text-slate-800">{errorMessage}</p>
					<button
						type="button"
						onclick={handleDownload}
						class="rounded-xl bg-slate-900 px-4 py-2 text-xs font-black text-white hover:bg-slate-700"
					>
						원본 파일 다운로드
					</button>
				</div>
			{:else}
				<iframe
					title={htmlViewer.title}
					srcdoc={htmlDoc}
					sandbox="allow-scripts allow-forms allow-popups allow-modals"
					class="h-full w-full border-0 bg-white"
				></iframe>
			{/if}
		</div>
	</div>
{/if}
