<script lang="ts">
	import { onMount } from 'svelte';
	import Icon from '@iconify/svelte';
	import { fastApi } from '$lib/api';
	import { toast } from '$lib/runes/toast.svelte';

	let {
		key = '',
		title = '🗳️ 의견 투표',
		options = ['찬성', '반대', '보류'],
		multiple = false,
		user = null
	}: {
		key?: string;
		title?: string;
		options?: string[];
		multiple?: boolean;
		user?: any;
	} = $props();

	let resolvedKey = $state('');
	let busy = $state(false);
	let selected = $state<string[]>([]);
	let summary = $state<any>({ counts: {}, total_count: 0, my_entry: null });

	const cleanOptions = $derived(Array.isArray(options) && options.length > 0 ? options.map(String) : ['찬성', '반대', '보류']);
	const totalVotes = $derived(Object.values(summary?.counts || {}).reduce((acc: number, v: any) => acc + Number(v || 0), 0));

	function deriveKey() {
		if (key && key.trim()) return key.trim();
		if (typeof window !== 'undefined') {
			const slug = window.location.pathname.replace(/^\/+|\/+$/g, '').replace(/\//g, '_');
			if (slug) return `vote_${slug}`;
		}
		return 'page-vote-default';
	}

	async function load() {
		try {
			summary = await fastApi('GET', `/api/v1/page/widget-entry/vote/${encodeURIComponent(resolvedKey)}`, {}, { offline: false });
			const myChoices = summary?.my_entry?.payload?.choices;
			selected = Array.isArray(myChoices) ? myChoices.map(String) : summary?.my_entry?.value_str ? [String(summary.my_entry.value_str)] : [];
		} catch {
			// ignore
		}
	}

	function toggleChoice(opt: string) {
		if (multiple) {
			selected = selected.includes(opt) ? selected.filter((x) => x !== opt) : [...selected, opt];
		} else {
			selected = [opt];
		}
	}

	async function submitVote() {
		if (busy || selected.length === 0) return;
		if (!user) {
			toast.warning('투표하려면 먼저 로그인해 주세요.');
			return;
		}
		busy = true;
		try {
			summary = await fastApi(
				'POST',
				`/api/v1/page/widget-entry/vote/${encodeURIComponent(resolvedKey)}`,
				{ value_str: selected[0], title, payload: { choices: selected } },
				{ offline: false }
			);
			toast.success('투표가 반영되었습니다.');
		} catch (e: any) {
			toast.error(e?.detail || '투표 저장에 실패했습니다.');
		} finally {
			busy = false;
		}
	}

	async function cancelVote() {
		if (busy || !user) return;
		busy = true;
		try {
			summary = await fastApi('DELETE', `/api/v1/page/widget-entry/vote/${encodeURIComponent(resolvedKey)}`, {}, { offline: false });
			selected = [];
			toast.info('투표를 취소했습니다.');
		} catch (e: any) {
			toast.error(e?.detail || '투표 취소에 실패했습니다.');
		} finally {
			busy = false;
		}
	}

	onMount(() => {
		resolvedKey = deriveKey();
		load();
	});
</script>

<div class="not-prose my-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
	<div class="flex flex-wrap items-center justify-between gap-2">
		<div class="flex items-center gap-2">
			<Icon icon="ph:chart-bar-horizontal-bold" class="h-5 w-5 text-blue-600" />
			<h4 class="text-sm font-black text-slate-900">{title}</h4>
			<span class="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-600">
				참여 {summary.total_count ?? 0}명{multiple ? ' · 복수선택' : ''}
			</span>
		</div>
		{#if summary.my_entry && user}
			<button type="button" onclick={cancelVote} disabled={busy} class="text-[11px] font-bold text-rose-500 hover:underline">투표 취소</button>
		{/if}
	</div>

	<div class="mt-3 space-y-2">
		{#each cleanOptions as opt (opt)}
			{@const cnt = Number(summary?.counts?.[opt] || 0)}
			{@const pct = totalVotes > 0 ? Math.round((cnt / totalVotes) * 100) : 0}
			{@const isPicked = selected.includes(opt)}
			<button
				type="button"
				onclick={() => toggleChoice(opt)}
				class="relative w-full overflow-hidden rounded-xl border-2 p-3 text-left transition {isPicked ? 'border-blue-600 bg-blue-50/40' : 'border-slate-200 bg-white hover:border-slate-300'}"
			>
				<div class="pointer-events-none absolute inset-y-0 left-0 bg-blue-100/60 transition-all" style="width: {pct}%"></div>
				<div class="relative flex items-center justify-between gap-2 text-xs">
					<span class="font-black text-slate-900">{isPicked ? '● ' : '○ '}{opt}</span>
					<span class="font-bold tabular-nums text-slate-600">{cnt}표 ({pct}%)</span>
				</div>
			</button>
		{/each}
	</div>

	<div class="mt-3 flex justify-end">
		<button type="button" onclick={submitVote} disabled={busy || selected.length === 0} class="rounded-xl bg-blue-600 px-4 py-2 text-xs font-black text-white hover:bg-blue-700 disabled:opacity-50">
			{summary.my_entry ? '투표 변경하기' : '투표하기'}
		</button>
	</div>
</div>
