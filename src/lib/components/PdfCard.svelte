<script lang="ts">
	/**
	 * ============================================================================
	 * [Gmail 스타일 PDF 본문 썸네일 카드 (src/lib/components/PdfCard.svelte)]
	 * ============================================================================
	 * - 화면에 진입할 때만(IntersectionObserver) pdfjs-dist로 1페이지만 가볍게 렌더링 후 즉시 메모리 해제
	 * - 카드 클릭 시 데스크탑 · 모바일 · PWA 공통 PdfViewerModal 오픈
	 * - 다운로드 버튼은 PWA 안전 다운로드(iOS 공유 시트 / Android Blob 다운로드) 사용
	 */
	import { onDestroy, onMount } from 'svelte';
	import Icon from '@iconify/svelte';
	import { pdfViewer } from '$lib/runes/pdfViewer.svelte';
	import { toast } from '$lib/runes/toast.svelte';
	import { buildPdfDownloadUrl, downloadPdfFile, extractPdfTitle } from '$lib/utils/pdf';

	let {
		url,
		title = '',
		downloadUrl = '',
		subtitle = 'PDF 문서'
	}: {
		url: string;
		title?: string;
		downloadUrl?: string;
		subtitle?: string;
	} = $props();

	let cardEl = $state<HTMLDivElement | null>(null);
	let canvasEl = $state<HTMLCanvasElement | null>(null);

	let thumbState = $state<'idle' | 'loading' | 'ready' | 'error'>('idle');
	let pageCount = $state<number>(0);
	let downloading = $state(false);

	let destroyed = false;
	let observer: IntersectionObserver | null = null;

	const displayTitle = $derived(extractPdfTitle(url, title));
	const resolvedDownloadUrl = $derived(downloadUrl || buildPdfDownloadUrl(url));

	async function renderFirstPageThumbnail() {
		if (destroyed || !url || thumbState === 'loading' || thumbState === 'ready') return;
		thumbState = 'loading';

		let loadingTask: any = null;
		let pdfDoc: any = null;

		try {
			const pdfjsLib = await import('pdfjs-dist');
			pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';

			loadingTask = pdfjsLib.getDocument({
				url,
				withCredentials: true,
				cMapUrl: '/pdfjs/cmaps/',
				cMapPacked: true,
				standardFontDataUrl: '/pdfjs/standard_fonts/',
				wasmUrl: '/pdfjs/wasm/'
			});

			pdfDoc = await loadingTask.promise;
			if (destroyed) return;

			pageCount = pdfDoc.numPages || 0;
			const page = await pdfDoc.getPage(1);
			if (destroyed || !canvasEl) return;

			const baseViewport = page.getViewport({ scale: 1 });
			const targetCssWidth = 300;
			const scale = targetCssWidth / baseViewport.width;
			const viewport = page.getViewport({ scale });
			// 썸네일은 메모리 절약을 위해 DPR 최대 1.5배로 제한
			const dpr = Math.min(window.devicePixelRatio || 1, 1.5);

			const ctx = canvasEl.getContext('2d', { alpha: false });
			if (!ctx) return;

			canvasEl.width = Math.floor(viewport.width * dpr);
			canvasEl.height = Math.floor(viewport.height * dpr);
			canvasEl.style.width = '100%';
			canvasEl.style.height = 'auto';

			ctx.setTransform(1, 0, 0, 1, 0, 0);
			ctx.fillStyle = '#ffffff';
			ctx.fillRect(0, 0, canvasEl.width, canvasEl.height);

			await page.render({
				canvasContext: ctx,
				viewport,
				transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : undefined
			}).promise;

			if (!destroyed) {
				thumbState = 'ready';
			}
		} catch (err) {
			if (!destroyed) {
				console.warn('[PdfCard] 1페이지 썸네일 렌더링 생략:', err);
				thumbState = 'error';
			}
		} finally {
			// 1페이지 썸네일 생성 완료 후 즉시 PDF 문서 메모리 해제
			if (pdfDoc) {
				try {
					await pdfDoc.destroy();
				} catch {
					// ignore
				}
			}
			if (loadingTask) {
				try {
					await loadingTask.destroy();
				} catch {
					// ignore
				}
			}
		}
	}

	onMount(() => {
		if (!cardEl) return;
		if (typeof IntersectionObserver !== 'undefined') {
			observer = new IntersectionObserver(
				(entries) => {
					if (entries.some((entry) => entry.isIntersecting)) {
						observer?.disconnect();
						observer = null;
						renderFirstPageThumbnail();
					}
				},
				{ rootMargin: '160px' }
			);
			observer.observe(cardEl);
		} else {
			renderFirstPageThumbnail();
		}
	});

	onDestroy(() => {
		destroyed = true;
		observer?.disconnect();
		observer = null;
	});

	function handlePreview() {
		pdfViewer.open({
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
			await downloadPdfFile(url, displayTitle, { downloadUrl: resolvedDownloadUrl });
		} catch (err: any) {
			toast.error(err?.message || 'PDF 다운로드에 실패했습니다.');
		} finally {
			downloading = false;
		}
	}
</script>

<div
	bind:this={cardEl}
	class="not-prose group w-full shrink-0 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs transition hover:border-rose-300 hover:shadow-md sm:w-[270px]"
>
	<!-- 상단: Gmail 스타일 PDF 1페이지 썸네일 미리보기 영역 -->
	<button
		type="button"
		onclick={handlePreview}
		class="relative block h-40 w-full cursor-pointer overflow-hidden bg-slate-100 text-left focus:outline-none sm:h-44"
		aria-label="{displayTitle} 미리보기"
		title="클릭하여 PDF 미리보기"
	>
		<!-- 1페이지 캔버스 (상단 정렬로 문서 제목/헤더가 자연스럽게 노출) -->
		<canvas
			bind:this={canvasEl}
			class="block w-full transition-transform duration-200 group-hover:scale-[1.02] {thumbState === 'ready'
				? 'opacity-100'
				: 'opacity-0'}"
		></canvas>

		{#if thumbState === 'idle' || thumbState === 'loading'}
			<div class="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-100 text-slate-400">
				<span class="loading loading-spinner loading-sm text-rose-500"></span>
				<span class="text-[11px] font-bold">미리보기 생성 중...</span>
			</div>
		{:else if thumbState === 'error'}
			<div class="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-50 text-slate-400">
				<div class="flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-100 text-rose-600">
					<Icon icon="ph:file-pdf-bold" class="h-7 w-7" />
				</div>
				<span class="text-[11px] font-bold text-slate-500">클릭하여 PDF 열기</span>
			</div>
		{/if}

		<!-- 좌상단 PDF 배지 -->
		<span
			class="pointer-events-none absolute top-2.5 left-2.5 inline-flex items-center gap-1 rounded-md bg-rose-600/90 px-2 py-0.5 text-[10px] font-black tracking-wider text-white shadow-xs backdrop-blur-xs"
		>
			PDF
		</span>

		<!-- 우상단 총 페이지 수 배지 -->
		{#if pageCount > 0}
			<span
				class="pointer-events-none absolute top-2.5 right-2.5 rounded-md bg-slate-900/75 px-2 py-0.5 font-mono text-[10px] font-bold text-white backdrop-blur-xs"
			>
				{pageCount}p
			</span>
		{/if}

		<!-- 하단 그라데이션 + 호버 시 전체 보기 힌트 -->
		<div
			class="pointer-events-none absolute inset-x-0 bottom-0 flex h-12 items-end justify-center bg-gradient-to-t from-slate-900/50 via-slate-900/15 to-transparent pb-2 opacity-0 transition-opacity duration-200 group-hover:opacity-100"
		>
			<span class="inline-flex items-center gap-1 rounded-full bg-slate-900/85 px-2.5 py-0.5 text-[11px] font-bold text-white">
				<Icon icon="ph:eye-bold" class="h-3.5 w-3.5" />
				<span>미리보기</span>
			</span>
		</div>
	</button>

	<!-- 하단: 파일명 + 미리보기/다운로드 액션 바 -->
	<div class="flex items-center justify-between gap-2 border-t border-slate-100 bg-white px-3 py-2.5">
		<button
			type="button"
			onclick={handlePreview}
			class="flex min-w-0 flex-1 items-center gap-2 text-left"
			title={displayTitle}
		>
			<span class="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
				<Icon icon="ph:file-pdf-bold" class="h-4 w-4" />
			</span>
			<div class="min-w-0">
				<div class="truncate text-xs font-black text-slate-800">{displayTitle}</div>
				<div class="text-[10px] font-semibold text-slate-400">
					{pageCount > 0 ? `${subtitle} · ${pageCount}페이지` : subtitle}
				</div>
			</div>
		</button>

		<div class="flex shrink-0 items-center gap-1">
			<button
				type="button"
				onclick={handlePreview}
				class="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-blue-600"
				title="미리보기"
				aria-label="{displayTitle} 미리보기"
			>
				<Icon icon="ph:eye-bold" class="h-4 w-4" />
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
