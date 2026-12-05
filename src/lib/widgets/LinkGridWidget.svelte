<script lang="ts">
	import Icon from '@iconify/svelte';

	export type QuickLinkItem = {
		label: string;
		desc?: string;
		href: string;
		icon?: string;
		tone?: string;
		external?: boolean;
	};

	let {
		title = '🚀 빠른 바로가기',
		cols = 3,
		items = []
	}: {
		title?: string;
		cols?: number;
		items?: QuickLinkItem[];
	} = $props();

	const gridColsClass = $derived.by(() => {
		const n = Number(cols) || 3;
		if (n <= 2) return 'grid-cols-1 sm:grid-cols-2';
		if (n >= 4) return 'grid-cols-2 sm:grid-cols-4';
		return 'grid-cols-1 sm:grid-cols-3';
	});

	function iconTone(tone?: string): string {
		switch (tone) {
			case 'emerald':
				return 'bg-emerald-50 text-emerald-600';
			case 'violet':
				return 'bg-violet-50 text-violet-600';
			case 'amber':
				return 'bg-amber-50 text-amber-600';
			case 'rose':
				return 'bg-rose-50 text-rose-600';
			default:
				return 'bg-blue-50 text-blue-600';
		}
	}
</script>

<div class="not-prose my-4">
	{#if title}
		<div class="mb-3 flex items-center gap-2 text-sm font-black text-slate-900">
			<Icon icon="ph:squares-four-bold" class="h-4 w-4 text-blue-600" />
			<span>{title}</span>
		</div>
	{/if}

	{#if items.length === 0}
		<p class="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-400">
			표시할 바로가기 링크가 없습니다.
		</p>
	{:else}
		<div class="grid gap-3 {gridColsClass}">
			{#each items as item, idx (idx)}
				<a
					href={item.href || '#'}
					target={item.external ? '_blank' : undefined}
					rel={item.external ? 'noopener noreferrer' : undefined}
					class="group flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs transition hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-sm"
				>
					<div
						class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition group-hover:scale-105 {iconTone(
							item.tone
						)}"
					>
						<Icon icon={item.icon || 'ph:arrow-square-out-bold'} class="h-5 w-5" />
					</div>
					<div class="min-w-0 flex-1">
						<div class="flex items-center justify-between gap-1">
							<span class="truncate text-sm font-black text-slate-900 group-hover:text-blue-600">
								{item.label}
							</span>
							<Icon
								icon="ph:caret-right-bold"
								class="h-3.5 w-3.5 shrink-0 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-blue-500"
							/>
						</div>
						{#if item.desc}
							<p class="mt-0.5 line-clamp-2 text-xs text-slate-500">{item.desc}</p>
						{/if}
					</div>
				</a>
			{/each}
		</div>
	{/if}
</div>
