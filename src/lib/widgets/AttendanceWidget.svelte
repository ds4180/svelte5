<script lang="ts">
	import { onMount } from 'svelte';
	import Icon from '@iconify/svelte';
	import { fastApi } from '$lib/api';
	import { toast } from '$lib/runes/toast.svelte';

	let {
		key = '',
		title = '🗓️ 행사 참석 여부 신청',
		maxCapacity = 0,
		user = null
	}: {
		key?: string;
		title?: string;
		maxCapacity?: number;
		user?: any;
	} = $props();

	let resolvedKey = $state('');
	let busy = $state(false);
	let showList = $state(false);
	let summary = $state<any>({ counts: { ATTEND: 0, ABSENT: 0, MAYBE: 0 }, entries: [], my_entry: null });

	const cap = $derived(Number(maxCapacity || 0));
	const myStatus = $derived(summary?.my_entry?.value_str || '');

	function deriveKey() {
		if (key && key.trim()) return key.trim();
		if (typeof window !== 'undefined') {
			const slug = window.location.pathname.replace(/^\/+|\/+$/g, '').replace(/\//g, '_');
			if (slug) return `attend_${slug}`;
		}
		return 'event-attend-default';
	}

	async function load() {
		try {
			summary = await fastApi('GET', `/api/v1/page/widget-entry/attendance/${encodeURIComponent(resolvedKey)}`, {}, { offline: false });
		} catch {
			// ignore
		}
	}

	async function setStatus(status: 'ATTEND' | 'ABSENT' | 'MAYBE') {
		if (busy) return;
		if (!user) {
			toast.warning('참석 응답을 남기려면 먼저 로그인해 주세요.');
			return;
		}
		busy = true;
		try {
			if (myStatus === status) {
				summary = await fastApi('DELETE', `/api/v1/page/widget-entry/attendance/${encodeURIComponent(resolvedKey)}`, {}, { offline: false });
				toast.info('참석 응답을 취소했습니다.');
			} else {
				summary = await fastApi(
					'POST',
					`/api/v1/page/widget-entry/attendance/${encodeURIComponent(resolvedKey)}`,
					{ value_str: status, title, payload: cap > 0 ? { max_capacity: cap } : {} },
					{ offline: false }
				);
				toast.success(status === 'ATTEND' ? '참석 신청되었습니다.' : status === 'ABSENT' ? '불참으로 기록되었습니다.' : '미정으로 기록되었습니다.');
			}
		} catch (e: any) {
			toast.error(e?.detail || '응답 저장에 실패했습니다.');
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
			<Icon icon="ph:calendar-check-bold" class="h-5 w-5 text-emerald-600" />
			<h4 class="text-sm font-black text-slate-900">{title}</h4>
			{#if cap > 0}
				<span class="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-black text-emerald-700">
					정원 {summary.counts?.ATTEND ?? 0} / {cap}명
				</span>
			{/if}
		</div>
		<button
			type="button"
			onclick={() => (showList = !showList)}
			class="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-bold text-slate-600 hover:bg-slate-50"
		>
			명단 {showList ? '닫기' : `보기 (${(summary.entries || []).length}명)`}
		</button>
	</div>

	<div class="mt-3 grid grid-cols-3 gap-2">
		<button type="button" disabled={busy} onclick={() => setStatus('ATTEND')} class="rounded-xl border-2 px-3 py-2.5 text-xs font-black transition {myStatus === 'ATTEND' ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-emerald-300'}">
			✅ 참석 ({summary.counts?.ATTEND ?? 0})
		</button>
		<button type="button" disabled={busy} onclick={() => setStatus('MAYBE')} class="rounded-xl border-2 px-3 py-2.5 text-xs font-black transition {myStatus === 'MAYBE' ? 'border-amber-500 bg-amber-500 text-white' : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-amber-300'}">
			🤔 미정 ({summary.counts?.MAYBE ?? 0})
		</button>
		<button type="button" disabled={busy} onclick={() => setStatus('ABSENT')} class="rounded-xl border-2 px-3 py-2.5 text-xs font-black transition {myStatus === 'ABSENT' ? 'border-rose-500 bg-rose-500 text-white' : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-rose-300'}">
			❌ 불참 ({summary.counts?.ABSENT ?? 0})
		</button>
	</div>

	{#if showList}
		<div class="mt-3 max-h-48 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-100 bg-slate-50/70 p-2.5 text-xs">
			{#if (summary.entries || []).length === 0}
				<p class="py-2 text-center text-slate-400">아직 응답자가 없습니다.</p>
			{:else}
				{#each summary.entries as item (item.id)}
					<div class="flex items-center justify-between py-1.5">
						<span class="font-bold text-slate-800">{item.display_name}</span>
						<span class="rounded px-1.5 py-0.5 text-[10px] font-black {item.value_str === 'ATTEND' ? 'bg-emerald-100 text-emerald-700' : item.value_str === 'ABSENT' ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-700'}">
							{item.value_str === 'ATTEND' ? '참석' : item.value_str === 'ABSENT' ? '불참' : '미정'}
						</span>
					</div>
				{/each}
			{/if}
		</div>
	{/if}
</div>
