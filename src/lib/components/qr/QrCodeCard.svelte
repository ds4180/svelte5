<script lang="ts">
	/**
	 * ============================================================================
	 * [전사 공용 QR 코드 카드 컴포넌트 (src/lib/components/qr/QrCodeCard.svelte)]
	 * ============================================================================
	 * - 어느 도메인(설문·블랙박스·배차·게시판·페이지)에서든 value만 전달해
	 *   QR 렌더링, PNG/SVG 다운로드, 이미지 클립보드 복사, 라벨 인쇄를 바로 붙일 수 있습니다.
	 */
	import Icon from '@iconify/svelte';
	import { toast } from '$lib/runes/toast.svelte';
	import {
		copyQrCanvasToClipboard,
		downloadQrCanvasPng,
		downloadQrSvgFile,
		generateQrSvg,
		renderQrToCanvas,
		type QrErrorCorrectionLevel
	} from '$lib/utils/qr';

	interface Props {
		value: string;
		title?: string;
		subtitle?: string;
		size?: number;
		margin?: number;
		errorCorrectionLevel?: QrErrorCorrectionLevel;
		fgColor?: string;
		bgColor?: string;
		centerText?: string;
		downloadName?: string;
		showActions?: boolean;
		compact?: boolean;
	}

	let {
		value,
		title = '',
		subtitle = '',
		size = 240,
		margin = 2,
		errorCorrectionLevel = 'M',
		fgColor = '#0f172a',
		bgColor = '#ffffff',
		centerText = '',
		downloadName = 'qrcode',
		showActions = true,
		compact = false
	}: Props = $props();

	let canvasEl = $state<HTMLCanvasElement | null>(null);
	let renderError = $state('');

	$effect(() => {
		const target = canvasEl;
		const content = (value || '').trim();
		if (!target || !content) {
			renderError = '';
			return;
		}
		let cancelled = false;
		renderQrToCanvas(target, content, {
			size,
			margin,
			errorCorrectionLevel,
			fgColor,
			bgColor,
			centerText
		})
			.then(() => {
				if (!cancelled) renderError = '';
			})
			.catch((err) => {
				if (!cancelled) {
					renderError = err instanceof Error ? err.message : 'QR 생성 실패';
				}
			});
		return () => {
			cancelled = true;
		};
	});

	function handleDownloadPng() {
		if (!canvasEl || !value.trim()) return;
		downloadQrCanvasPng(canvasEl, `${downloadName}.png`);
		toast.success('PNG 이미지로 저장했습니다.');
	}

	async function handleDownloadSvg() {
		if (!value.trim()) return;
		try {
			const svg = await generateQrSvg(value.trim(), {
				size,
				margin,
				errorCorrectionLevel,
				fgColor,
				bgColor
			});
			downloadQrSvgFile(svg, `${downloadName}.svg`);
			toast.success('벡터 SVG 파일로 저장했습니다.');
		} catch (e) {
			toast.error('SVG 생성 실패');
		}
	}

	async function handleCopyImage() {
		if (!canvasEl || !value.trim()) return;
		try {
			const ok = await copyQrCanvasToClipboard(canvasEl);
			if (ok) {
				toast.success('QR 이미지가 클립보드에 복사되었습니다.');
			} else {
				await navigator.clipboard.writeText(value.trim());
				toast.info('이미지 복사 미지원 브라우저여서 QR 데이터 텍스트를 복사했습니다.');
			}
		} catch {
			toast.error('클립보드 복사에 실패했습니다.');
		}
	}

	async function handleCopyText() {
		if (!value.trim()) return;
		try {
			await navigator.clipboard.writeText(value.trim());
			toast.success('QR 원본 데이터가 복사되었습니다.');
		} catch {
			toast.error('텍스트 복사에 실패했습니다.');
		}
	}
</script>

<div
	class="flex flex-col items-center rounded-2xl border-2 border-slate-200 bg-white {compact
		? 'p-3'
		: 'p-5'} text-center shadow-xs print:break-inside-avoid print:border-slate-400 print:shadow-none"
>
	{#if title}
		<div class="mb-2 w-full truncate text-sm font-black text-slate-900">{title}</div>
	{/if}

	<div
		class="flex items-center justify-center rounded-2xl border border-slate-200 p-2"
		style="background-color: {bgColor};"
	>
		{#if value.trim()}
			<canvas bind:this={canvasEl} class="block max-w-full rounded-lg"></canvas>
		{:else}
			<div
				class="flex flex-col items-center justify-center text-slate-300"
				style="width: {Math.min(size, 220)}px; height: {Math.min(size, 220)}px;"
			>
				<Icon icon="solar:qr-code-bold-duotone" class="text-5xl" />
				<span class="mt-2 text-xs font-bold text-slate-400">내용을 입력하세요</span>
			</div>
		{/if}
	</div>

	{#if renderError}
		<p class="mt-2 text-xs font-bold text-rose-600">{renderError}</p>
	{/if}

	{#if subtitle}
		<div class="mt-2 w-full truncate font-mono text-[11px] font-bold text-slate-600" title={subtitle}>
			{subtitle}
		</div>
	{/if}

	{#if showActions && value.trim()}
		<div class="mt-3 flex w-full flex-wrap items-center justify-center gap-1.5 print:hidden">
			<button
				type="button"
				onclick={handleDownloadPng}
				class="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-black text-slate-700 transition hover:bg-slate-100"
			>
				<Icon icon="solar:download-minimalistic-bold" class="text-sm" />
				<span>PNG</span>
			</button>
			<button
				type="button"
				onclick={handleDownloadSvg}
				class="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-black text-slate-700 transition hover:bg-slate-100"
			>
				<Icon icon="solar:code-file-bold" class="text-sm" />
				<span>SVG</span>
			</button>
			<button
				type="button"
				onclick={handleCopyImage}
				class="inline-flex items-center gap-1 rounded-xl border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-[11px] font-black text-blue-700 transition hover:bg-blue-600 hover:text-white"
			>
				<Icon icon="solar:copy-linear" class="text-sm" />
				<span>이미지 복사</span>
			</button>
			<button
				type="button"
				onclick={handleCopyText}
				class="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-bold text-slate-600 transition hover:bg-slate-200"
			>
				<span>값 복사</span>
			</button>
		</div>
	{/if}
</div>
