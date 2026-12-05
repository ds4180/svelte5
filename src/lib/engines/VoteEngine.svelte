<script lang="ts">
	/**
	 * @file VoteEngine.svelte
	 * @description 게시글 간편 투표(찬반/다지선다 실시간 득표율) 서비스 엔진
	 */
	import Icon from '@iconify/svelte';
	import * as entryApi from '$lib/api/serviceEntry';
	import { getAuthContext } from '$lib/runes/auth.svelte';
	import { toast } from '$lib/runes/toast.svelte';
	import { formatApiError } from '$lib/utils/error';
	import ServiceLockNotice from '$lib/components/ServiceLockNotice.svelte';
	import { resolveServicePermission } from '$lib/utils/servicePermission';

	let { post, config = {}, permissions = null }: { post: any; config?: Record<string, any>; permissions?: any } = $props();
	const auth = getAuthContext();
	const perm = $derived(resolveServicePermission(permissions, auth.user));
	const options = $derived<string[]>(
		Array.isArray(config?.options) && config.options.length > 0 ? config.options.map(String) : ['찬성', '반대', '보류']
	);
	const multiple = $derived(Boolean(config?.multiple));

	let busy = $state(false);
	let selected = $state<string[]>([]);
	let summary = $state<any>({ counts: {}, total_count: 0, my_entry: null });

	const totalVotes = $derived(
		Object.values(summary?.counts || {}).reduce((acc: number, v: any) => acc + Number(v || 0), 0)
	);

	async function load() {
		if (!post?.id) return;
		try {
			summary = await entryApi.getServiceEntry('vote', post.id);
			const myChoices = summary?.my_entry?.payload?.choices;
			selected = Array.isArray(myChoices)
				? myChoices.map(String)
				: summary?.my_entry?.value_str
					? [String(summary.my_entry.value_str)]
					: [];
		} catch (e) {
			console.error('[VoteEngine] 로드 실패:', e);
		}
	}

	function toggleChoice(opt: string) {
		if (!perm.can_write) return;
		if (multiple) {
			selected = selected.includes(opt) ? selected.filter((x) => x !== opt) : [...selected, opt];
		} else {
			selected = [opt];
		}
	}

	async function submitVote() {
		if (busy || !post?.id || selected.length === 0) return;
		busy = true;
		try {
			summary = await entryApi.upsertServiceEntry('vote', post.id, {
				value_str: selected[0],
				payload: { choices: selected }
			});
			toast.success('투표가 반영되었습니다.');
		} catch (e) {
			toast.error(formatApiError(e, '투표 저장에 실패했습니다.'));
		} finally {
			busy = false;
		}
	}

	async function cancelVote() {
		if (busy || !post?.id) return;
		busy = true;
		try {
			summary = await entryApi.deleteServiceEntry('vote', post.id);
			selected = [];
			toast.info('투표를 취소했습니다.');
		} catch (e) {
			toast.error(formatApiError(e, '투표 취소에 실패했습니다.'));
		} finally {
			busy = false;
		}
	}

	$effect(() => {
		if (post?.id) load();
	});
</script>

<div class="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
	<div class="flex flex-wrap items-center justify-between gap-2">
		<div class="flex items-center gap-2">
			<Icon icon="ph:chart-bar-horizontal-bold" class="h-5 w-5 text-blue-600" />
			<h4 class="text-sm font-black text-slate-900">{config?.title || '간편 투표'}</h4>
			<span class="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-600">
				참여 {summary.total_count ?? 0}명{multiple ? ' · 복수선택' : ''}
			</span>
		</div>
		{#if summary.my_entry && perm.can_write}
			<button type="button" onclick={cancelVote} disabled={busy} class="text-[11px] font-bold text-rose-500 hover:underline">
				투표 취소
			</button>
		{/if}
	</div>

	<div class="mt-3 space-y-2">
		{#each options as opt (opt)}
			{@const cnt = Number(summary?.counts?.[opt] || 0)}
			{@const pct = totalVotes > 0 ? Math.round((cnt / totalVotes) * 100) : 0}
			{@const isPicked = selected.includes(opt)}
			<button
				type="button"
				onclick={() => toggleChoice(opt)}
				disabled={!perm.can_write}
				class="relative w-full overflow-hidden rounded-xl border-2 p-3 text-left transition {isPicked
					? 'border-blue-600 bg-blue-50/40'
					: 'border-slate-200 bg-white hover:border-slate-300'}"
			>
				<div
					class="pointer-events-none absolute inset-y-0 left-0 bg-blue-100/60 transition-all"
					style="width: {pct}%"
				></div>
				<div class="relative flex items-center justify-between gap-2 text-xs">
					<span class="font-black text-slate-900">{isPicked ? '● ' : '○ '}{opt}</span>
					<span class="font-bold tabular-nums text-slate-600">{cnt}표 ({pct}%)</span>
				</div>
			</button>
		{/each}
	</div>

	{#if perm.can_write}
		<div class="mt-3 flex justify-end">
			<button
				type="button"
				onclick={submitVote}
				disabled={busy || selected.length === 0}
				class="rounded-xl bg-blue-600 px-4 py-2 text-xs font-black text-white hover:bg-blue-700 disabled:opacity-50"
			>
				{summary.my_entry ? '투표 변경하기' : '투표하기'}
			</button>
		</div>
	{:else}
		<div class="mt-2.5"><ServiceLockNotice permission={perm} serviceLabel="투표" compact /></div>
	{/if}
</div>
