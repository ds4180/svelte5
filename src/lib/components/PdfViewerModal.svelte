<script lang="ts">
	/**
	 * ============================================================================
	 * [전역 PDF 미리보기 & 다운로드 모달 (src/lib/components/PdfViewerModal.svelte)]
	 * ============================================================================
	 * - Mozilla pdfjs-dist 기반 Canvas 렌더링으로 데스크탑 · Android · iOS · PWA 모두 지원
	 * - 동적 import()로 초기 번들 영향 0, 로컬 워커(/pdf.worker.min.mjs) 사용
	 * - HttpOnly 쿠키 인증(withCredentials: true) 및 Nginx Range 스트리밍 자동 지원
	 * - iOS PWA Standalone 환경에서도 앱 이탈/갇힘 없이 모달 내 열람 + 공유 시트 저장 지원
	 */
	import { onDestroy, tick } from 'svelte';
	import { fade } from 'svelte/transition';
	import Icon from '@iconify/svelte';
	import { portal } from '$lib/actions/portal';
	import { pdfViewer } from '$lib/runes/pdfViewer.svelte';
	import { toast } from '$lib/runes/toast.svelte';
	import {
		canUseNativeFileShare,
		downloadPdfFile,
		isIosDevice,
		sharePdfFile
	} from '$lib/utils/pdf';

	let stageEl = $state<HTMLDivElement | null>(null);
	let canvasEl = $state<HTMLCanvasElement | null>(null);

	let isLoading = $state(false);
	let isRendering = $state(false);
	let isActionBusy = $state(false);
	let errorMessage = $state('');

	let currentPage = $state(1);
	let totalPages = $state(0);
	let zoomRatio = $state(1); // 1 = 화면 너비 맞춤(fit-width)
	let pageInput = $state('1');

	// 비반응형 PDF.js 내부 인스턴스
	let pdfDoc: any = null;
	let activeLoadTask: any = null;
	let activeRenderTask: any = null;
	let loadSeq = 0;
	let pushedHistoryState = false;

	// 모바일 스와이프 페이지 넘김용
	let touchStartX = 0;
	let touchStartY = 0;

	const showShareButton = $derived(canUseNativeFileShare());
	const isIos = $derived(isIosDevice());

	async function cleanupDocument() {
		if (activeRenderTask) {
			try {
				activeRenderTask.cancel();
			} catch {
				// ignore
			}
			activeRenderTask = null;
		}
		if (activeLoadTask) {
			try {
				await activeLoadTask.destroy();
			} catch {
				// ignore
			}
			activeLoadTask = null;
		}
		if (pdfDoc) {
			try {
				await pdfDoc.destroy();
			} catch {
				// ignore
			}
			pdfDoc = null;
		}
	}

	async function renderPage(pageNum: number) {
		if (!pdfDoc || !canvasEl || !stageEl) return;
		const safePage = Math.max(1, Math.min(pageNum, totalPages || 1));

		if (activeRenderTask) {
			try {
				activeRenderTask.cancel();
			} catch {
				// ignore
			}
			activeRenderTask = null;
		}

		isRendering = true;
		try {
			const page = await pdfDoc.getPage(safePage);
			const baseViewport = page.getViewport({ scale: 1 });

			// 컨테이너 너비에 맞춘 기본 배율 계산 (좌우 여백 고려)
			const availableWidth = Math.max(280, stageEl.clientWidth - 24);
			const fitScale = Math.min(2.2, availableWidth / baseViewport.width);
			const effectiveScale = Math.max(0.4, fitScale * zoomRatio);

			const viewport = page.getViewport({ scale: effectiveScale });
			// iOS Safari/PWA OOM 방지를 위해 DPR 최대 2배로 제한
			const dpr = Math.min(window.devicePixelRatio || 1, 2);

			const ctx = canvasEl.getContext('2d', { alpha: false });
			if (!ctx) return;

			canvasEl.width = Math.floor(viewport.width * dpr);
			canvasEl.height = Math.floor(viewport.height * dpr);
			canvasEl.style.width = `${Math.floor(viewport.width)}px`;
			canvasEl.style.height = `${Math.floor(viewport.height)}px`;

			// pdfjs-dist 공식 HiDPI 렌더링 방식: ctx.setTransform 대신 transform 옵션 전달
			// (모바일 dpr=2~3 환경에서 캔버스 일부만 잘려 그려지는 현상 방지)
			ctx.setTransform(1, 0, 0, 1, 0, 0);
			ctx.fillStyle = '#ffffff';
			ctx.fillRect(0, 0, canvasEl.width, canvasEl.height);

			const renderTask = page.render({
				canvasContext: ctx,
				viewport,
				transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : undefined
			});
			activeRenderTask = renderTask;
			await renderTask.promise;
			activeRenderTask = null;

			currentPage = safePage;
			pageInput = String(safePage);
			stageEl.scrollTop = 0;
		} catch (err: any) {
			if (err?.name !== 'RenderingCancelledException') {
				console.error('[PdfViewerModal] 페이지 렌더링 오류:', err);
				errorMessage = 'PDF 페이지를 렌더링하는 중 오류가 발생했습니다.';
			}
		} finally {
			isRendering = false;
		}
	}

	async function loadPdf(targetUrl: string) {
		const seq = ++loadSeq;
		errorMessage = '';
		isLoading = true;
		totalPages = 0;
		currentPage = 1;
		pageInput = '1';
		zoomRatio = 1;

		await cleanupDocument();
		if (seq !== loadSeq) return;

		try {
			const pdfjsLib = await import('pdfjs-dist');
			pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';

			const loadingTask = pdfjsLib.getDocument({
				url: targetUrl,
				withCredentials: true,
				cMapUrl: '/pdfjs/cmaps/',
				cMapPacked: true,
				standardFontDataUrl: '/pdfjs/standard_fonts/',
				wasmUrl: '/pdfjs/wasm/'
			});
			activeLoadTask = loadingTask;

			const doc = await loadingTask.promise;
			if (seq !== loadSeq) {
				await doc.destroy();
				return;
			}

			pdfDoc = doc;
			totalPages = doc.numPages;
			isLoading = false;

			await tick();
			await renderPage(1);
		} catch (err: any) {
			if (seq !== loadSeq) return;
			console.error('[PdfViewerModal] PDF 로드 실패:', err);
			isLoading = false;
			errorMessage =
				err?.status === 403
					? '이 PDF 파일을 열람할 권한이 없습니다.'
					: err?.status === 404
						? 'PDF 파일을 찾을 수 없습니다.'
						: 'PDF 파일을 불러올 수 없습니다. 아래 다운로드 버튼으로 저장해 확인해 주세요.';
		}
	}

	// 모달 열림/URL 변경 감지
	$effect(() => {
		if (pdfViewer.isOpen && pdfViewer.url) {
			const targetUrl = pdfViewer.url;
			loadPdf(targetUrl);
		} else {
			loadSeq++;
			cleanupDocument();
		}
	});

	// 배경 스크롤 잠금 및 PWA 뒤로가기(popstate) 모달 닫기 가드
	$effect(() => {
		if (!pdfViewer.isOpen || typeof window === 'undefined' || typeof document === 'undefined') return;
		const prevOverflow = document.body.style.overflow;
		document.body.style.overflow = 'hidden';

		// PWA/모바일에서 하드웨어·제스처 뒤로가기 시 앱 종료 대신 PDF 모달만 닫히도록 히스토리 상태 추가
		try {
			window.history.pushState({ ...(window.history.state || {}), __pdfViewerModal: true }, '');
			pushedHistoryState = true;
		} catch {
			pushedHistoryState = false;
		}

		const handlePopState = () => {
			if (pdfViewer.isOpen) {
				pushedHistoryState = false;
				pdfViewer.close();
			}
		};
		window.addEventListener('popstate', handlePopState);

		return () => {
			document.body.style.overflow = prevOverflow;
			window.removeEventListener('popstate', handlePopState);
			// X 버튼 / ESC로 닫은 경우 추가했던 더미 히스토리 상태를 정리
			if (pushedHistoryState) {
				pushedHistoryState = false;
				if (window.history.state?.__pdfViewerModal) {
					window.history.back();
				}
			}
		};
	});

	onDestroy(() => {
		loadSeq++;
		cleanupDocument();
	});

	function goPrev() {
		if (currentPage > 1) renderPage(currentPage - 1);
	}

	function goNext() {
		if (currentPage < totalPages) renderPage(currentPage + 1);
	}

	function handlePageSubmit(e: SubmitEvent) {
		e.preventDefault();
		const parsed = parseInt(pageInput, 10);
		if (!Number.isNaN(parsed) && parsed >= 1 && parsed <= totalPages) {
			renderPage(parsed);
		} else {
			pageInput = String(currentPage);
		}
	}

	function zoomIn() {
		zoomRatio = Math.min(2.5, Number((zoomRatio + 0.25).toFixed(2)));
		renderPage(currentPage);
	}

	function zoomOut() {
		zoomRatio = Math.max(0.5, Number((zoomRatio - 0.25).toFixed(2)));
		renderPage(currentPage);
	}

	function zoomReset() {
		zoomRatio = 1;
		renderPage(currentPage);
	}

	async function handleDownload() {
		if (isActionBusy) return;
		isActionBusy = true;
		try {
			await downloadPdfFile(pdfViewer.url, pdfViewer.title, {
				downloadUrl: pdfViewer.downloadUrl
			});
		} catch (err: any) {
			toast.error(err?.message || 'PDF 다운로드 중 오류가 발생했습니다.');
		} finally {
			isActionBusy = false;
		}
	}

	async function handleShare() {
		if (isActionBusy) return;
		isActionBusy = true;
		try {
			const shared = await sharePdfFile(pdfViewer.url, pdfViewer.title);
			if (!shared) {
				await downloadPdfFile(pdfViewer.url, pdfViewer.title, {
					downloadUrl: pdfViewer.downloadUrl,
					preferShareOnIos: false
				});
			}
		} catch (err: any) {
			toast.error(err?.message || 'PDF 공유 중 오류가 발생했습니다.');
		} finally {
			isActionBusy = false;
		}
	}

	function handleKeydown(e: KeyboardEvent) {
		if (!pdfViewer.isOpen) return;
		if ((e.target as HTMLElement)?.tagName === 'INPUT') return;

		if (e.key === 'Escape') {
			e.preventDefault();
			pdfViewer.close();
		} else if (e.key === 'ArrowLeft') {
			e.preventDefault();
			goPrev();
		} else if (e.key === 'ArrowRight') {
			e.preventDefault();
			goNext();
		} else if (e.key === '+' || e.key === '=') {
			e.preventDefault();
			zoomIn();
		} else if (e.key === '-' || e.key === '_') {
			e.preventDefault();
			zoomOut();
		} else if (e.key === '0') {
			e.preventDefault();
			zoomReset();
		}
	}

	function handleTouchStart(e: TouchEvent) {
		if (e.touches.length !== 1) return;
		touchStartX = e.touches[0].clientX;
		touchStartY = e.touches[0].clientY;
	}

	function handleTouchEnd(e: TouchEvent) {
		if (zoomRatio > 1.05 || e.changedTouches.length !== 1) return;
		const dx = e.changedTouches[0].clientX - touchStartX;
		const dy = e.changedTouches[0].clientY - touchStartY;
		if (Math.abs(dx) > 65 && Math.abs(dx) > Math.abs(dy) * 1.5) {
			if (dx < 0) goNext();
			else goPrev();
		}
	}
</script>

<svelte:window onkeydown={handleKeydown} />

{#if pdfViewer.isOpen}
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<!-- svelte-ignore a11y_click_events_have_key_events -->
	<div
		use:portal
		transition:fade={{ duration: 150 }}
		class="fixed inset-0 z-[10000] flex flex-col bg-slate-950/95 text-white backdrop-blur-md"
		role="dialog"
		aria-modal="true"
		aria-label="PDF 미리보기: {pdfViewer.title}"
	>
		<!-- 상단 툴바 -->
		<header
			class="flex shrink-0 items-center justify-between gap-2 border-b border-white/10 bg-slate-900/95 px-3 py-2.5 sm:px-5"
		>
			<div class="flex min-w-0 items-center gap-2.5">
				<span
					class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-rose-500/20 text-rose-400"
				>
					<Icon icon="ph:file-pdf-bold" class="h-5 w-5" />
				</span>
				<div class="min-w-0">
					<h2 class="truncate text-xs font-black text-white sm:text-sm" title={pdfViewer.title}>
						{pdfViewer.title}
					</h2>
					{#if totalPages > 0}
						<p class="text-[11px] font-semibold text-slate-400">
							{currentPage} / {totalPages} 페이지 · {Math.round(zoomRatio * 100)}%
						</p>
					{/if}
				</div>
			</div>

			<div class="flex shrink-0 items-center gap-1.5 sm:gap-2">
				<!-- 줌 컨트롤 (데스크탑/태블릿 우선, 모바일도 컴팩트 표시) -->
				{#if totalPages > 0}
					<div class="hidden items-center rounded-xl border border-white/10 bg-white/5 p-0.5 sm:flex">
						<button
							type="button"
							onclick={zoomOut}
							disabled={zoomRatio <= 0.5 || isRendering}
							class="flex h-8 w-8 items-center justify-center rounded-lg text-slate-200 transition hover:bg-white/10 disabled:opacity-40"
							title="축소 (-)"
							aria-label="축소"
						>
							<Icon icon="ph:magnifying-glass-minus-bold" class="h-4 w-4" />
						</button>
						<button
							type="button"
							onclick={zoomReset}
							class="px-2 text-xs font-bold text-slate-200 transition hover:text-white"
							title="화면 맞춤 (0)"
						>
							{Math.round(zoomRatio * 100)}%
						</button>
						<button
							type="button"
							onclick={zoomIn}
							disabled={zoomRatio >= 2.5 || isRendering}
							class="flex h-8 w-8 items-center justify-center rounded-lg text-slate-200 transition hover:bg-white/10 disabled:opacity-40"
							title="확대 (+)"
							aria-label="확대"
						>
							<Icon icon="ph:magnifying-glass-plus-bold" class="h-4 w-4" />
						</button>
					</div>
				{/if}

				<!-- 모바일/PWA 공유·파일에 저장 버튼 -->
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
					title="PDF 다운로드"
				>
					<Icon icon="ph:download-simple-bold" class="h-4 w-4" />
					<span class="hidden sm:inline">다운로드</span>
				</button>

				<!-- 닫기 버튼 -->
				<button
					type="button"
					onclick={() => pdfViewer.close()}
					class="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-white transition hover:bg-rose-600"
					title="닫기 (ESC)"
					aria-label="닫기"
				>
					<Icon icon="ph:x-bold" class="h-4 w-4" />
				</button>
			</div>
		</header>

		<!-- PDF 캔버스 뷰포트 -->
		<div
			bind:this={stageEl}
			ontouchstart={handleTouchStart}
			ontouchend={handleTouchEnd}
			class="relative flex-1 overflow-auto bg-slate-900/60 p-3 sm:p-5"
		>
			{#if isLoading}
				<div class="flex h-full min-h-[260px] flex-col items-center justify-center gap-3 text-slate-300">
					<span class="loading loading-spinner loading-lg text-blue-400"></span>
					<p class="text-sm font-bold">PDF 문서를 불러오는 중...</p>
				</div>
			{:else if errorMessage}
				<div class="flex h-full min-h-[260px] flex-col items-center justify-center gap-4 px-4 text-center">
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
				<div class="mx-auto w-fit py-1">
					<div class="relative rounded-lg bg-white shadow-2xl">
						<canvas bind:this={canvasEl} class="block rounded-lg"></canvas>
						{#if isRendering}
							<div
								class="absolute inset-0 flex items-center justify-center rounded-lg bg-slate-950/20 backdrop-blur-[1px]"
							>
								<span class="loading loading-spinner loading-md text-blue-600"></span>
							</div>
						{/if}
					</div>
				</div>
			{/if}
		</div>

		<!-- 하단 페이지 네비게이션 바 -->
		{#if totalPages > 0}
			<footer
				class="flex shrink-0 items-center justify-between gap-2 border-t border-white/10 bg-slate-900/95 px-3 py-2.5 sm:justify-center sm:gap-4"
			>
				<!-- 모바일 줌 버튼 -->
				<div class="flex items-center gap-1 sm:hidden">
					<button
						type="button"
						onclick={zoomOut}
						disabled={zoomRatio <= 0.5 || isRendering}
						class="flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 text-white disabled:opacity-40"
						aria-label="축소"
					>
						<Icon icon="ph:minus-bold" class="h-3.5 w-3.5" />
					</button>
					<button
						type="button"
						onclick={zoomIn}
						disabled={zoomRatio >= 2.5 || isRendering}
						class="flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 text-white disabled:opacity-40"
						aria-label="확대"
					>
						<Icon icon="ph:plus-bold" class="h-3.5 w-3.5" />
					</button>
				</div>

				<!-- 페이지 이동 -->
				<div class="flex items-center gap-2">
					<button
						type="button"
						onclick={goPrev}
						disabled={currentPage <= 1 || isRendering}
						class="inline-flex h-9 items-center gap-1 rounded-xl bg-white/10 px-3 text-xs font-bold text-white transition hover:bg-white/20 disabled:opacity-35"
						aria-label="이전 페이지"
					>
						<Icon icon="ph:caret-left-bold" class="h-4 w-4" />
						<span class="hidden sm:inline">이전</span>
					</button>

					<form onsubmit={handlePageSubmit} class="flex items-center gap-1.5 text-xs font-bold">
						<input
							type="number"
							min="1"
							max={totalPages}
							bind:value={pageInput}
							class="h-8 w-14 rounded-lg border border-white/15 bg-white/10 px-2 text-center font-mono text-xs font-bold text-white focus:border-blue-400 focus:outline-none"
							aria-label="페이지 번호"
						/>
						<span class="text-slate-400">/ {totalPages}</span>
					</form>

					<button
						type="button"
						onclick={goNext}
						disabled={currentPage >= totalPages || isRendering}
						class="inline-flex h-9 items-center gap-1 rounded-xl bg-white/10 px-3 text-xs font-bold text-white transition hover:bg-white/20 disabled:opacity-35"
						aria-label="다음 페이지"
					>
						<span class="hidden sm:inline">다음</span>
						<Icon icon="ph:caret-right-bold" class="h-4 w-4" />
					</button>
				</div>

				<div class="w-16 sm:hidden"></div>
			</footer>
		{/if}
	</div>
{/if}
