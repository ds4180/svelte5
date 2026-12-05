<script lang="ts">
	import { onMount } from 'svelte';
	import Icon from '@iconify/svelte';
	import { fastApi } from '$lib/api';
	import { toast } from '$lib/runes/toast.svelte';

	let {
		key = '',
		title = '⭐ 만족도 별점 평가',
		user = null
	}: {
		key?: string;
		title?: string;
		user?: any;
	} = $props();

	let resolvedKey = $state('');
	let busy = $state(false);
	let hoverStar = $state(0);
	let summary = $state<any>({ average: 0, total_count: 0, my_entry: null });
	const myScore = $derived(Number(summary?.my_entry?.value_num || 0));

	function deriveKey() {
		if (key && key.trim()) return key.trim();
		if (typeof window !== 'undefined') {
			const slug = window.location.pathname.replace(/^\/+|\/+$/g, '').replace(/\//g, '_');
			if (slug) return `rating_${slug}`;
		}
		return 'page-rating-default';
	}

	async function load() {
		try {
			summary = await fastApi('GET', `/api/v1/page/widget-entry/rating/${encodeURIComponent(resolvedKey)}`, {}, { offline: false });
		} catch {
			// ignore
		}
	}

	async function rate(score: number) {
		if (busy) return;
		if (!user) {
			toast.warning('별점을 남기려면 먼저 로그인해 주세요.');
			return;
		}
		busy = true;
		try {
			summary = await fastApi(
				'POST',
				`/api/v1/page/widget-entry/rating/${encodeURIComponent(resolvedKey)}`,
				{ value_num: score, value_str: String(score), title },
				{ offline: false }
			);
			toast.success(`${score}점으로 평가했습니다.`);
		} catch (e: any) {
			toast.error(e?.detail || '별점 저장에 실패했습니다.');
		} finally {
			busy = false;
		}
	}

	onMount(() => {
		resolvedKey = deriveKey();
		load();
	});
</script>

<div class="not-prose my-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-xs">
	<div class="flex items-center gap-2.5">
		<Icon icon="ph:star-fill" class="h-5 w-5 text-amber-400" />
		<div>
			<h4 class="text-sm font-black text-slate-900">{title}</h4>
			<p class="text-xs font-bold text-slate-500">
				평균 <span class="text-amber-600">{summary.average ?? 0}</span> / 5.0 ({summary.total_count ?? 0}명 참여)
			</p>
		</div>
	</div>

	<div class="flex items-center gap-1" role="group" aria-label="별점 선택">
		{#each [1, 2, 3, 4, 5] as star}
			{@const filled = (hoverStar || myScore) >= star}
			<button
				type="button"
				disabled={busy}
				onmouseenter={() => (hoverStar = star)}
				onmouseleave={() => (hoverStar = 0)}
				onclick={() => rate(star)}
				class="p-1 transition hover:scale-110 disabled:opacity-50"
				title="{star}점"
			>
				<Icon icon={filled ? 'ph:star-fill' : 'ph:star-bold'} class="h-6 w-6 {filled ? 'text-amber-400' : 'text-slate-300'}" />
			</button>
		{/each}
	</div>
</div>
