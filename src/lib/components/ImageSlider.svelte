<script lang="ts">
	/**
	 * ============================================================================
	 * [반응형 이미지 슬라이더 컴포넌트 (src/lib/components/ImageSlider.svelte)]
	 * ============================================================================
	 * - 추가 npm 패키지 없이 순수 Svelte 5 + CSS Scroll Snap으로 데스크탑·모바일·PWA 완벽 지원
	 * - 화면 비율(16:9 / 4:3 / 1:1 / auto), 자동 넘김(autoplay), 하단 SM 썸네일 바, 캡션 지원
	 * - 이미지 클릭 시 ImageZoomLightbox를 슬라이더 전체 배열로 연동
	 */
	import { onDestroy } from 'svelte';
	import Icon from '@iconify/svelte';
	import ImageZoomLightbox from '$lib/components/ImageZoomLightbox.svelte';

	export interface SliderImageItem {
		src: string;
		thumb?: string;
		alt?: string;
		caption?: string;
	}

	let {
		images = [],
		title = '',
		aspect = '16/9',
		autoplay = false,
		intervalMs = 4000,
		showThumbs = true,
		enableLightbox = true
	}: {
		images?: SliderImageItem[];
		title?: string;
		aspect?: '16/9' | '4/3' | '1/1' | 'auto' | string;
		autoplay?: boolean;
		intervalMs?: number;
		showThumbs?: boolean;
		enableLightbox?: boolean;
	} = $props();

	let trackEl = $state<HTMLDivElement | null>(null);
	let activeIndex = $state(0);
	let isPaused = $state(false);
	let lightboxIndex = $state(-1);

	let autoplayTimer: ReturnType<typeof setInterval> | null = null;

	/**
	 * 미디어 URL에서 요청 크기(sm/md/lg)의 썸네일 URL을 파생합니다.
	 * - /media/serve/{id} → ?size=md (또는 sm/lg)
	 * - /uploads/.../TMB_xxx_LG.WEBP → _MD.WEBP (또는 _SM.WEBP/_LG.WEBP)
	 * - 외부 URL 등은 원본 그대로 반환
	 */
	function deriveSizedUrl(rawUrl: string, size: 'sm' | 'md' | 'lg'): string {
		if (!rawUrl) return '';
		const sizeLower = size.toLowerCase();
		const sizeUpper = size.toUpperCase();

		// 1) 보안 서빙 경로 (/api/media/serve/{id})
		if (rawUrl.includes('/media/serve/')) {
			try {
				const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost';
				const parsed = new URL(rawUrl, origin);
				parsed.searchParams.set('size', sizeLower);
				return rawUrl.startsWith('http://') || rawUrl.startsWith('https://')
					? parsed.toString()
					: `${parsed.pathname}${parsed.search}${parsed.hash}`;
			} catch {
				return rawUrl;
			}
		}

		// 2) PUBLIC 직통 썸네일 경로 (.../TMB_xxx_SM|MD|LG.WEBP)
		if (/_(?:SM|MD|LG)\.WEBP(?:[?#].*)?$/i.test(rawUrl)) {
			return rawUrl.replace(/_(?:SM|MD|LG)(\.WEBP(?:[?#].*)?)$/i, `_${sizeUpper}$1`);
		}

		return rawUrl;
	}

	const validImages = $derived(
		(images || []).filter((img) => Boolean(img && typeof img.src === 'string' && img.src.trim()))
	);

	// 전체화면 상세보기(Lightbox)에서만 고화질 LG 썸네일(또는 원본) 로드
	const lightboxImages = $derived(
		validImages.map((img, i) => ({
			src: deriveSizedUrl(img.src, 'lg'),
			alt: img.caption || img.alt || `슬라이드 ${i + 1}`,
			downloadUrl: img.src,
			downloadName: img.alt || `slide_${i + 1}.jpg`
		}))
	);

	const aspectClass = $derived(
		aspect === '4/3'
			? 'aspect-[4/3]'
			: aspect === '1/1'
				? 'aspect-square'
				: aspect === 'auto'
					? 'min-h-[200px] max-h-[560px]'
					: 'aspect-video'
	);

	const activeCaption = $derived(validImages[activeIndex]?.caption || '');

	function scrollToIndex(idx: number, smooth = true) {
		if (!trackEl || validImages.length === 0) return;
		const safeIdx = ((idx % validImages.length) + validImages.length) % validImages.length;
		activeIndex = safeIdx;
		const targetLeft = safeIdx * trackEl.clientWidth;
		trackEl.scrollTo({
			left: targetLeft,
			behavior: smooth ? 'smooth' : 'auto'
		});
	}

	function goPrev() {
		scrollToIndex(activeIndex - 1);
	}

	function goNext() {
		scrollToIndex(activeIndex + 1);
	}

	function handleScroll() {
		if (!trackEl || trackEl.clientWidth <= 0) return;
		const idx = Math.round(trackEl.scrollLeft / trackEl.clientWidth);
		if (idx >= 0 && idx < validImages.length && idx !== activeIndex) {
			activeIndex = idx;
		}
	}

	function openLightboxAt(idx: number) {
		if (!enableLightbox) return;
		lightboxIndex = idx;
	}

	function clearAutoplay() {
		if (autoplayTimer) {
			clearInterval(autoplayTimer);
			autoplayTimer = null;
		}
	}

	$effect(() => {
		clearAutoplay();
		if (!autoplay || isPaused || lightboxIndex >= 0 || validImages.length <= 1) return;
		const ms = Math.max(1500, Number(intervalMs) || 4000);
		autoplayTimer = setInterval(() => {
			scrollToIndex(activeIndex + 1);
		}, ms);
		return () => clearAutoplay();
	});

	onDestroy(() => {
		clearAutoplay();
	});
</script>

{#if validImages.length > 0}
	<div
		class="not-prose group relative overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs"
		onmouseenter={() => (isPaused = true)}
		onmouseleave={() => (isPaused = false)}
		ontouchstart={() => (isPaused = true)}
		ontouchend={() => (isPaused = false)}
		role="region"
		aria-roledescription="carousel"
		aria-label={title || '이미지 슬라이더'}
	>
		<!-- 선택적 상단 타이틀 바 -->
		{#if title}
			<div class="flex items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/80 px-3.5 py-2">
				<div class="flex min-w-0 items-center gap-1.5 text-xs font-black text-slate-800">
					<Icon icon="ph:images-bold" class="h-4 w-4 shrink-0 text-blue-600" />
					<span class="truncate">{title}</span>
				</div>
				<span class="shrink-0 rounded-md bg-slate-200/80 px-2 py-0.5 font-mono text-[10px] font-bold text-slate-600">
					{activeIndex + 1} / {validImages.length}
				</span>
			</div>
		{/if}

		<!-- 메인 슬라이드 트랙 (모바일 터치 스와이프 CSS Scroll Snap) -->
		<div class="relative bg-slate-950">
			<div
				bind:this={trackEl}
				onscroll={handleScroll}
				class="slider-track flex w-full snap-x snap-mandatory overflow-x-auto scroll-smooth"
			>
				{#each validImages as img, idx (`${img.src}-${idx}`)}
					<div class="relative flex w-full shrink-0 snap-center items-center justify-center bg-slate-950 {aspectClass}">
						{#if enableLightbox}
							<button
								type="button"
								onclick={(e) => {
									e.stopPropagation();
									openLightboxAt(idx);
								}}
								class="flex h-full w-full cursor-zoom-in items-center justify-center overflow-hidden p-0 focus:outline-none"
								title="클릭하여 전체화면 확대"
							>
								<img
									src={deriveSizedUrl(img.src, 'md')}
									alt={img.caption || img.alt || `슬라이드 ${idx + 1}`}
									loading={idx === 0 ? 'eager' : 'lazy'}
									onerror={(e) => {
										const el = e.currentTarget as HTMLImageElement;
										if (!el.dataset.fallbackTried) {
											el.dataset.fallbackTried = '1';
											el.src = img.src;
										}
									}}
									class="h-full w-full {aspect === 'auto' ? 'max-h-[560px] object-contain' : 'object-cover'}"
								/>
							</button>
						{:else}
							<img
								src={deriveSizedUrl(img.src, 'md')}
								alt={img.caption || img.alt || `슬라이드 ${idx + 1}`}
								loading={idx === 0 ? 'eager' : 'lazy'}
								onerror={(e) => {
									const el = e.currentTarget as HTMLImageElement;
									if (!el.dataset.fallbackTried) {
										el.dataset.fallbackTried = '1';
										el.src = img.src;
									}
								}}
								class="h-full w-full {aspect === 'auto' ? 'max-h-[560px] object-contain' : 'object-cover'}"
							/>
						{/if}
					</div>
				{/each}
			</div>

			<!-- 우상단 페이지 배지 (타이틀이 없을 때 표시) -->
			{#if !title && validImages.length > 1}
				<span
					class="pointer-events-none absolute top-2.5 right-2.5 rounded-full bg-slate-950/70 px-2.5 py-0.5 font-mono text-[11px] font-bold text-white backdrop-blur-xs"
				>
					{activeIndex + 1} / {validImages.length}
				</span>
			{/if}

			<!-- 자동 재생 표시 / 토글 배지 -->
			{#if autoplay && validImages.length > 1}
				<button
					type="button"
					onclick={() => (isPaused = !isPaused)}
					class="absolute top-2.5 left-2.5 inline-flex items-center gap-1 rounded-full bg-slate-950/70 px-2.5 py-0.5 text-[10px] font-bold text-white backdrop-blur-xs transition hover:bg-slate-900"
					title={isPaused ? '자동 재생 재개' : '자동 재생 일시정지'}
				>
					<Icon icon={isPaused ? 'ph:play-fill' : 'ph:pause-fill'} class="h-3 w-3" />
					<span>{isPaused ? '일시정지' : '자동'}</span>
				</button>
			{/if}

			<!-- 좌/우 화살표 버튼 -->
			{#if validImages.length > 1}
				<button
					type="button"
					onclick={goPrev}
					class="absolute top-1/2 left-2.5 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/50 text-white shadow-md backdrop-blur-xs transition hover:bg-black/80 active:scale-95 sm:opacity-0 sm:group-hover:opacity-100"
					aria-label="이전 사진"
				>
					<Icon icon="ph:caret-left-bold" class="h-4 w-4" />
				</button>
				<button
					type="button"
					onclick={goNext}
					class="absolute top-1/2 right-2.5 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/50 text-white shadow-md backdrop-blur-xs transition hover:bg-black/80 active:scale-95 sm:opacity-0 sm:group-hover:opacity-100"
					aria-label="다음 사진"
				>
					<Icon icon="ph:caret-right-bold" class="h-4 w-4" />
				</button>
			{/if}

			<!-- 하단 도트 인디케이터 (썸네일 바가 꺼져 있을 때) -->
			{#if !showThumbs && validImages.length > 1}
				<div class="absolute inset-x-0 bottom-2.5 flex items-center justify-center gap-1.5">
					{#each validImages as _, idx (idx)}
						<button
							type="button"
							onclick={() => scrollToIndex(idx)}
							class="h-2 rounded-full transition-all {idx === activeIndex
								? 'w-5 bg-white shadow-sm'
								: 'w-2 bg-white/50 hover:bg-white/80'}"
							aria-label="{idx + 1}번 사진으로 이동"
						></button>
					{/each}
				</div>
			{/if}
		</div>

		<!-- 활성 슬라이드 캡션 -->
		{#if activeCaption}
			<div class="border-t border-slate-100 bg-slate-50/70 px-3.5 py-2 text-center text-xs font-semibold text-slate-600">
				{activeCaption}
			</div>
		{/if}

		<!-- 하단 미니 썸네일 필름스트립 (SM 썸네일 우선) -->
		{#if showThumbs && validImages.length > 1}
			<div class="flex items-center gap-1.5 overflow-x-auto border-t border-slate-100 bg-white px-2.5 py-2">
				{#each validImages as img, idx (`thumb-${img.src}-${idx}`)}
					<button
						type="button"
						onclick={() => scrollToIndex(idx)}
						class="relative h-12 w-16 shrink-0 overflow-hidden rounded-lg border-2 transition {idx === activeIndex
							? 'border-blue-600 ring-2 ring-blue-500/20'
							: 'border-transparent opacity-60 hover:opacity-100'}"
						aria-label="{idx + 1}번 썸네일"
					>
						<img
							src={img.thumb || deriveSizedUrl(img.src, 'sm')}
							alt={img.caption || img.alt || `썸네일 ${idx + 1}`}
							loading="lazy"
							onerror={(e) => {
								const el = e.currentTarget as HTMLImageElement;
								if (!el.dataset.fallbackTried) {
									el.dataset.fallbackTried = '1';
									el.src = img.src;
								}
							}}
							class="h-full w-full object-cover"
						/>
					</button>
				{/each}
			</div>
		{/if}
	</div>

	{#if enableLightbox}
		<ImageZoomLightbox
			images={lightboxImages}
			bind:index={lightboxIndex}
			ariaLabel={title ? `${title} 전체화면 보기` : '슬라이더 이미지 전체화면 보기'}
		/>
	{/if}
{/if}

<style>
	.slider-track {
		scrollbar-width: none;
		-ms-overflow-style: none;
	}
	.slider-track::-webkit-scrollbar {
		display: none;
	}
</style>
