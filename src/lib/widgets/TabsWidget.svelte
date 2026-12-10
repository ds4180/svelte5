<script lang="ts">
	/**
	 * ============================================================================
	 * [탭 / 단계별 매뉴얼 위젯 (src/lib/widgets/TabsWidget.svelte)]
	 * ============================================================================
	 * 사용 예시:
	 *   <div data-widget="tabs" data-mode="steps" data-title="배차 앱 사용 매뉴얼" data-items='[{"label":"1단계. 로그인","content":"<p>사번으로 로그인합니다.</p>"},{"label":"2단계. 배차 확인","content":"<p>오늘 배차를 확인합니다.</p>"}]'></div>
	 */
	import Icon from '@iconify/svelte';
	import { sanitizeHtml } from '$lib/utils/sanitizeHtml';
	import { swipe } from '$lib/actions/swipe';

	export interface TabWidgetItem {
		label: string;
		content: string;
		badge?: string;
	}

	let {
		title = '',
		mode = 'tabs',
		items = []
	}: {
		title?: string;
		mode?: 'tabs' | 'steps' | string;
		items?: TabWidgetItem[];
	} = $props();

	let activeIndex = $state(0);
	let slideDir = $state<1 | -1>(1);
	let dragOffsetX = $state(0);
	let touchStartX = 0;
	let touchStartY = 0;
	let trackingDrag = false;

	const validItems = $derived(
		(items || []).filter((item) => Boolean(item && item.label))
	);
	const isSteps = $derived(mode === 'steps');
	const currentItem = $derived(validItems[activeIndex] || validItems[0] || null);
	const safeContent = $derived(currentItem ? sanitizeHtml(currentItem.content || '') : '');

	function selectTab(nextIdx: number) {
		if (nextIdx === activeIndex || nextIdx < 0 || nextIdx >= validItems.length) return;
		slideDir = nextIdx > activeIndex ? 1 : -1;
		activeIndex = nextIdx;
	}

	function goPrev() {
		if (activeIndex > 0) {
			slideDir = -1;
			activeIndex -= 1;
		}
	}

	function goNext() {
		if (activeIndex < validItems.length - 1) {
			slideDir = 1;
			activeIndex += 1;
		}
	}

	function handleBodyTouchStart(e: TouchEvent) {
		if (e.touches.length !== 1) return;
		trackingDrag = true;
		touchStartX = e.touches[0].clientX;
		touchStartY = e.touches[0].clientY;
	}

	function handleBodyTouchMove(e: TouchEvent) {
		if (!trackingDrag || e.touches.length !== 1) return;
		const dx = e.touches[0].clientX - touchStartX;
		const dy = e.touches[0].clientY - touchStartY;
		if (Math.abs(dx) > Math.abs(dy) * 1.3 && Math.abs(dx) > 8) {
			// 경계 탭(첫/마지막)에서는 저항감을 더 크게 줌
			const atEdge = (dx > 0 && activeIndex === 0) || (dx < 0 && activeIndex >= validItems.length - 1);
			dragOffsetX = Math.max(-110, Math.min(110, dx * (atEdge ? 0.2 : 0.65)));
		}
	}

	function handleBodyTouchEnd() {
		trackingDrag = false;
		dragOffsetX = 0;
	}
</script>

{#if validItems.length > 0}
	<section class="not-prose my-4 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
		{#if title}
			<header class="flex items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/80 px-4 py-3">
				<div class="flex min-w-0 items-center gap-2">
					<span class="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-indigo-100 text-indigo-600">
						<Icon icon={isSteps ? 'ph:list-numbers-bold' : 'ph:tabs-bold'} class="h-4 w-4" />
					</span>
					<h3 class="truncate text-sm font-black text-slate-900">{title}</h3>
				</div>
				{#if isSteps}
					<span class="shrink-0 rounded-md bg-indigo-50 px-2 py-0.5 font-mono text-[11px] font-black text-indigo-700">
						STEP {activeIndex + 1} / {validItems.length}
					</span>
				{/if}
			</header>
		{/if}

		<!-- 탭 / 스텝 헤더 바 -->
		<div class="flex gap-1 overflow-x-auto border-b border-slate-100 bg-slate-50/50 px-3 pt-2.5">
			{#each validItems as tab, idx (`${tab.label}-${idx}`)}
				<button
					type="button"
					onclick={() => selectTab(idx)}
					class="inline-flex shrink-0 items-center gap-1.5 rounded-t-xl border-b-2 px-3.5 py-2 text-xs font-black transition {idx === activeIndex
						? 'border-blue-600 bg-white text-blue-700'
						: 'border-transparent text-slate-500 hover:bg-white/60 hover:text-slate-800'}"
				>
					{#if isSteps}
						<span
							class="flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-black {idx === activeIndex
								? 'bg-blue-600 text-white'
								: idx < activeIndex
									? 'bg-emerald-500 text-white'
									: 'bg-slate-200 text-slate-600'}"
						>
							{idx + 1}
						</span>
					{/if}
					<span>{tab.label}</span>
					{#if tab.badge}
						<span class="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-500">
							{tab.badge}
						</span>
					{/if}
				</button>
			{/each}
		</div>

		<!-- 활성 탭 본문 (좌우 스와이프 + 방향성 슬라이드 애니메이션 지원) -->
		<div
			role="tabpanel"
			tabindex="0"
			use:swipe={{ onSwipeLeft: goNext, onSwipeRight: goPrev }}
			ontouchstart={handleBodyTouchStart}
			ontouchmove={handleBodyTouchMove}
			ontouchend={handleBodyTouchEnd}
			ontouchcancel={handleBodyTouchEnd}
			class="relative overflow-hidden"
		>
			<div
				style={dragOffsetX !== 0
					? `transform: translate3d(${dragOffsetX}px, 0, 0);`
					: 'transform: translate3d(0, 0, 0); transition: transform 220ms cubic-bezier(0.22, 1, 0.36, 1);'}
			>
				{#key activeIndex}
					<div
						class="prose prose-sm prose-slate max-w-none p-4 leading-relaxed text-slate-700 sm:p-5 {slideDir > 0
							? 'tab-slide-next'
							: 'tab-slide-prev'}"
					>
						{@html safeContent}
					</div>
				{/key}
			</div>
		</div>

		<!-- 단계별 모드일 때 이전/다음 네비게이션 -->
		{#if isSteps && validItems.length > 1}
			<footer class="flex items-center justify-between border-t border-slate-100 bg-slate-50/60 px-4 py-2.5">
				<button
					type="button"
					onclick={goPrev}
					disabled={activeIndex === 0}
					class="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-40"
				>
					<Icon icon="ph:caret-left-bold" class="h-3.5 w-3.5" />
					<span>이전 단계</span>
				</button>
				<span class="font-mono text-[11px] font-bold text-slate-400">
					{activeIndex + 1} / {validItems.length}
				</span>
				<button
					type="button"
					onclick={goNext}
					disabled={activeIndex >= validItems.length - 1}
					class="inline-flex items-center gap-1 rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-blue-700 disabled:opacity-40"
				>
					<span>다음 단계</span>
					<Icon icon="ph:caret-right-bold" class="h-3.5 w-3.5" />
				</button>
			</footer>
		{/if}
	</section>
{/if}

<style>
	.tab-slide-next {
		animation: tabSlideNext 380ms cubic-bezier(0.22, 1, 0.36, 1) both;
	}
	.tab-slide-prev {
		animation: tabSlidePrev 380ms cubic-bezier(0.22, 1, 0.36, 1) both;
	}
	@keyframes tabSlideNext {
		0% {
			opacity: 0;
			transform: translate3d(35%, 0, 0);
		}
		100% {
			opacity: 1;
			transform: translate3d(0, 0, 0);
		}
	}
	@keyframes tabSlidePrev {
		0% {
			opacity: 0;
			transform: translate3d(-35%, 0, 0);
		}
		100% {
			opacity: 1;
			transform: translate3d(0, 0, 0);
		}
	}
</style>
