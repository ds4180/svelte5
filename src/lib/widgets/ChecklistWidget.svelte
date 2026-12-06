<script lang="ts">
	import { onMount } from 'svelte';
	import Icon from '@iconify/svelte';

	let {
		key = 'checklist-default',
		title = '✅ 체크리스트',
		items = []
	}: {
		key?: string;
		title?: string;
		items?: string[];
	} = $props();

	let checked = $state<boolean[]>([]);
	const storageKey = $derived(`widget_checklist:${key || 'default'}`);

	const doneCount = $derived(checked.filter(Boolean).length);
	const progress = $derived(items.length > 0 ? Math.round((doneCount / items.length) * 100) : 0);

	function persist() {
		try {
			localStorage.setItem(storageKey, JSON.stringify(checked));
		} catch {
			// ignore storage quota errors
		}
	}

	function toggle(idx: number) {
		checked = checked.map((v, i) => (i === idx ? !v : v));
		persist();
	}

	function resetAll() {
		checked = items.map(() => false);
		persist();
	}

	onMount(() => {
		let saved: boolean[] = [];
		try {
			const raw = localStorage.getItem(storageKey);
			if (raw) {
				const parsed = JSON.parse(raw);
				if (Array.isArray(parsed)) saved = parsed.map(Boolean);
			}
		} catch {
			saved = [];
		}
		checked = items.map((_, i) => Boolean(saved[i]));
	});
</script>

<div class="not-prose my-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
	<div class="flex flex-wrap items-center justify-between gap-2">
		<div class="flex items-center gap-2 text-sm font-black text-slate-900">
			<Icon icon="ph:list-checks-bold" class="h-4 w-4 text-emerald-600" />
			<span>{title}</span>
		</div>
		<div class="flex items-center gap-2">
			<span class="text-xs font-black {progress === 100 ? 'text-emerald-600' : 'text-blue-600'}">
				{doneCount}/{items.length} ({progress}%)
			</span>
			{#if doneCount > 0}
				<button
					type="button"
					onclick={resetAll}
					class="rounded-lg border border-slate-200 px-2 py-0.5 text-[11px] font-bold text-slate-500 hover:bg-slate-50"
				>
					초기화
				</button>
			{/if}
		</div>
	</div>

	<div class="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100">
		<div
			class="h-full rounded-full transition-all duration-300 {progress === 100
				? 'bg-emerald-500'
				: 'bg-blue-600'}"
			style="width: {progress}%"
		></div>
	</div>

	{#if items.length === 0}
		<p class="mt-3 text-xs text-slate-400">체크리스트 항목이 없습니다.</p>
	{:else}
		<ul class="mt-4 space-y-2">
			{#each items as label, idx (idx)}
				<li>
					<button
						type="button"
						onclick={() => toggle(idx)}
						class="flex w-full items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left text-xs font-bold transition sm:text-sm {checked[
							idx
						]
							? 'border-emerald-200 bg-emerald-50/70 text-emerald-800 line-through'
							: 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50'}"
					>
						<Icon
							icon={checked[idx] ? 'ph:check-square-fill' : 'ph:square-bold'}
							class="h-4 w-4 shrink-0 {checked[idx] ? 'text-emerald-600' : 'text-slate-400'}"
						/>
						<span>{label}</span>
					</button>
				</li>
			{/each}
		</ul>
	{/if}
</div>
