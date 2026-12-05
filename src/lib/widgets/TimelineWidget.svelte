<script lang="ts">
	import Icon from '@iconify/svelte';

	export type TimelineItem = {
		date?: string;
		title: string;
		desc?: string;
		status?: 'done' | 'active' | 'upcoming' | string;
	};

	let {
		title = '🗺️ 진행 타임라인',
		items = []
	}: {
		title?: string;
		items?: TimelineItem[];
	} = $props();

	function badgeMeta(status?: string) {
		switch (status) {
			case 'done':
				return {
					dot: 'bg-emerald-500 ring-emerald-100',
					pill: 'bg-emerald-50 text-emerald-700',
					label: '완료'
				};
			case 'active':
				return {
					dot: 'bg-blue-600 ring-blue-100',
					pill: 'bg-blue-50 text-blue-700',
					label: '진행 중'
				};
			default:
				return {
					dot: 'bg-slate-300 ring-slate-100',
					pill: 'bg-slate-100 text-slate-600',
					label: '예정'
				};
		}
	}
</script>

<div class="not-prose my-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
	{#if title}
		<div class="mb-4 flex items-center gap-2 text-sm font-black text-slate-900">
			<Icon icon="ph:git-commit-bold" class="h-4 w-4 text-blue-600" />
			<span>{title}</span>
		</div>
	{/if}

	{#if items.length === 0}
		<p class="text-xs text-slate-400">표시할 타임라인 항목이 없습니다.</p>
	{:else}
		<ol class="relative ml-2 space-y-5 border-l-2 border-slate-200 pl-6">
			{#each items as item, idx (idx)}
				{@const meta = badgeMeta(item.status)}
				<li class="relative">
					<span
						class="absolute -left-[31px] top-1 h-3.5 w-3.5 rounded-full ring-4 {meta.dot}"
					></span>
					<div class="flex flex-wrap items-center gap-2">
						{#if item.date}
							<span class="text-[11px] font-black text-slate-500">{item.date}</span>
						{/if}
						<span class="rounded-full px-2 py-0.5 text-[10px] font-black {meta.pill}">
							{meta.label}
						</span>
					</div>
					<h4 class="mt-1 text-sm font-black text-slate-900">{item.title}</h4>
					{#if item.desc}
						<p class="mt-0.5 text-xs leading-relaxed text-slate-600">{item.desc}</p>
					{/if}
				</li>
			{/each}
		</ol>
	{/if}
</div>
