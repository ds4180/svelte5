<script lang="ts">
	import { onMount } from 'svelte';
	import Icon from '@iconify/svelte';

	let {
		title = '📑 이 페이지 목차',
		maxDepth = 3
	}: {
		title?: string;
		maxDepth?: number;
	} = $props();

	type TocItem = {
		id: string;
		text: string;
		level: number;
	};

	let rootEl: HTMLDivElement | undefined = $state();
	let items = $state<TocItem[]>([]);

	function scanHeadings() {
		if (!rootEl) return;
		const scope =
			(rootEl.closest('.prose') as HTMLElement | null) ||
			(rootEl.closest('article') as HTMLElement | null) ||
			(rootEl.closest('main') as HTMLElement | null) ||
			document.body;

		const depth = Math.max(2, Math.min(4, Number(maxDepth) || 3));
		const selectors = depth >= 4 ? 'h2, h3, h4' : depth === 3 ? 'h2, h3' : 'h2';

		const headings = Array.from(scope.querySelectorAll<HTMLElement>(selectors)).filter(
			(h) => !h.closest('[data-widget]') && !rootEl?.contains(h) && Boolean(h.textContent?.trim())
		);

		items = headings.map((h, idx) => {
			if (!h.id) {
				h.id = `toc-section-${idx + 1}`;
			}
			return {
				id: h.id,
				text: h.textContent?.trim() || '',
				level: Number(h.tagName.replace('H', '')) || 2
			};
		});
	}

	function scrollToHeading(id: string) {
		const el = document.getElementById(id);
		if (el) {
			el.scrollIntoView({ behavior: 'smooth', block: 'start' });
		}
	}

	onMount(() => {
		// 본문 DOM이 완전히 자리잡은 직후 헤딩 스캔
		requestAnimationFrame(() => scanHeadings());
	});
</script>

<div
	bind:this={rootEl}
	class="not-prose my-4 rounded-2xl border border-slate-200 bg-slate-50/80 p-4"
>
	<div class="mb-2.5 flex items-center gap-2 text-xs font-black text-slate-700">
		<Icon icon="ph:list-bullets-bold" class="h-4 w-4 text-blue-600" />
		<span>{title}</span>
	</div>

	{#if items.length === 0}
		<p class="text-xs text-slate-400">본문에 제목(H2/H3)을 추가하면 목차가 자동으로 생성됩니다.</p>
	{:else}
		<nav aria-label="페이지 목차" class="space-y-1">
			{#each items as item (item.id)}
				<button
					type="button"
					onclick={() => scrollToHeading(item.id)}
					class="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs font-bold text-slate-700 transition hover:bg-white hover:text-blue-600 {item.level === 3
						? 'pl-5 text-slate-600'
						: item.level >= 4
							? 'pl-8 text-[11px] text-slate-500'
							: ''}"
				>
					<span class="h-1.5 w-1.5 shrink-0 rounded-full {item.level === 2 ? 'bg-blue-500' : 'bg-slate-300'}"></span>
					<span class="truncate">{item.text}</span>
				</button>
			{/each}
		</nav>
	{/if}
</div>
