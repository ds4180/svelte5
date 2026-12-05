<script lang="ts">
	import Icon from '@iconify/svelte';

	export type FaqItem = {
		q: string;
		a: string;
	};

	let {
		title = '❓ 자주 묻는 질문 (FAQ)',
		items = []
	}: {
		title?: string;
		items?: FaqItem[];
	} = $props();

	let query = $state('');
	let openIndex = $state<number | null>(0);

	const filtered = $derived.by(() => {
		const q = query.trim().toLowerCase();
		if (!q) return items.map((item, idx) => ({ ...item, idx }));
		return items
			.map((item, idx) => ({ ...item, idx }))
			.filter((item) => item.q.toLowerCase().includes(q) || item.a.toLowerCase().includes(q));
	});

	function toggle(idx: number) {
		openIndex = openIndex === idx ? null : idx;
	}
</script>

<div class="not-prose my-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
	<div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
		<div class="flex items-center gap-2 text-sm font-black text-slate-900">
			<Icon icon="ph:question-bold" class="h-4 w-4 text-blue-600" />
			<span>{title}</span>
		</div>
		<div class="relative w-full sm:w-56">
			<Icon
				icon="ph:magnifying-glass-bold"
				class="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
			/>
			<input
				type="text"
				bind:value={query}
				placeholder="질문 검색..."
				class="w-full rounded-xl border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs font-medium text-slate-800 outline-none focus:border-blue-400 focus:bg-white"
			/>
		</div>
	</div>

	<div class="mt-4 divide-y divide-slate-100 rounded-xl border border-slate-100">
		{#if filtered.length === 0}
			<p class="p-4 text-center text-xs text-slate-400">검색어와 일치하는 질문이 없습니다.</p>
		{:else}
			{#each filtered as item (item.idx)}
				{@const isOpen = openIndex === item.idx}
				<div>
					<button
						type="button"
						onclick={() => toggle(item.idx)}
						class="flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-xs font-black text-slate-800 hover:bg-slate-50 sm:text-sm"
					>
						<span class="flex items-center gap-2">
							<span class="text-blue-600">Q.</span>
							<span>{item.q}</span>
						</span>
						<Icon
							icon={isOpen ? 'ph:caret-up-bold' : 'ph:caret-down-bold'}
							class="h-4 w-4 shrink-0 text-slate-400"
						/>
					</button>
					{#if isOpen}
						<div class="bg-slate-50/70 px-4 py-3 text-xs leading-relaxed text-slate-600 sm:text-sm">
							<span class="mr-1.5 font-black text-emerald-600">A.</span>{item.a}
						</div>
					{/if}
				</div>
			{/each}
		{/if}
	</div>
</div>
