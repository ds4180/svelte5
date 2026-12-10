<script lang="ts">
	/**
	 * PullToRefreshIndicator.svelte
	 * @description 2단계 Pull-to-Refresh 상단 원형 프로그레스 링 인디케이터
	 */
	import Icon from '@iconify/svelte';
	import type { PullToRefreshController } from '$lib/runes/pullToRefresh.svelte';

	let { ptr }: { ptr: PullToRefreshController } = $props();

	const RING_CIRCUMFERENCE = 56.55;
</script>

{#if ptr.state !== 'idle'}
	<div class="pointer-events-none sticky top-0 z-[500] h-0 w-full overflow-visible print:hidden">
		<div
			class="flex w-full justify-center pt-3"
			style="
				opacity: {ptr.distance > 0 ? Math.min(1, 0.25 + ptr.progress * 0.75) : 0};
				transform: translate3d(0, {ptr.distance > 0 ? Math.max(0, Math.min(18, ptr.distance * 0.25 - 4)) : -14}px, 0) scale({ptr.state === 'ready' || ptr.state === 'hard_ready' ? 1.05 : ptr.distance > 0 ? 0.92 + ptr.progress * 0.08 : 0.85});
				transition: {ptr.tracking ? 'none' : `transform ${ptr.cancelDurationMs}ms cubic-bezier(0.22, 1, 0.36, 1), opacity ${ptr.fadeDurationMs}ms ease`};
			"
		>
			<div
				class="flex h-10 items-center gap-2.5 rounded-full border px-4 text-xs font-black shadow-lg backdrop-blur-md transition-colors duration-200 {
					ptr.state === 'hard_ready'
						? 'border-rose-400 bg-rose-600 text-white shadow-rose-500/30'
						: ptr.state === 'ready' || ptr.state === 'refreshing'
							? 'border-blue-400 bg-blue-600 text-white shadow-blue-500/25'
							: 'border-slate-200 bg-white/95 text-slate-700'
				}"
			>
				<div class="relative flex h-5 w-5 items-center justify-center">
					<svg class="h-5 w-5 -rotate-90" viewBox="0 0 24 24">
						<circle
							cx="12"
							cy="12"
							r="9"
							fill="none"
							stroke="currentColor"
							stroke-opacity="0.2"
							stroke-width="2.5"
						/>
						<circle
							cx="12"
							cy="12"
							r="9"
							fill="none"
							stroke="currentColor"
							stroke-width="2.5"
							stroke-linecap="round"
							stroke-dasharray={RING_CIRCUMFERENCE}
							stroke-dashoffset={ptr.state === 'refreshing'
								? 14
								: RING_CIRCUMFERENCE * (1 - (ptr.state === 'hard_ready' ? 1 : ptr.progress))}
							class={ptr.state === 'refreshing' ? 'origin-center animate-spin' : ''}
						/>
					</svg>
					{#if ptr.state !== 'refreshing'}
						<Icon
							icon={ptr.state === 'hard_ready' ? 'ph:lightning-fill' : 'ph:arrow-down-bold'}
							class="absolute h-2.5 w-2.5"
							style="transform: rotate({ptr.state === 'ready' ? 180 : ptr.state === 'hard_ready' ? 0 : Math.round(ptr.progress * 180)}deg); transition: transform 160ms ease;"
						/>
					{/if}
				</div>

				<div class="flex flex-col leading-tight">
					<span>
						{#if ptr.state === 'refreshing'}
							새로고침 중...
						{:else if ptr.state === 'hard_ready'}
							놓으면 캐시 초기화 · 강제 새로고침
						{:else if ptr.state === 'ready'}
							놓으면 새로고침
						{:else if ptr.state === 'canceling'}
							취소됨
						{:else}
							아래로 당겨서 새로고침
						{/if}
					</span>
					{#if ptr.state === 'ready' && ptr.hardProgress > 0.15}
						<span class="text-[9px] font-bold text-blue-100">
							계속 당기면 강제 새로고침 ({Math.round(ptr.hardProgress * 100)}%)
						</span>
					{/if}
				</div>
			</div>
		</div>
	</div>
{/if}
