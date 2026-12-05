<script lang="ts">
	/**
	 * @file AttendanceEngine.svelte
	 * @description 게시글 신청 · 참석 여부(참석/불참/미정 + 정원 + 명단) 서비스 엔진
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
	const maxCapacity = $derived(Number(config?.max_capacity || 0));

	let busy = $state(false);
	let showList = $state(false);
	let summary = $state<any>({ counts: { ATTEND: 0, ABSENT: 0, MAYBE: 0 }, entries: [], my_entry: null });
	const myStatus = $derived(summary?.my_entry?.value_str || '');

	async function load() {
		if (!post?.id) return;
		try {
			summary = await entryApi.getServiceEntry('attendance', post.id);
		} catch (e) {
			console.error('[AttendanceEngine] 로드 실패:', e);
		}
	}

	async function setStatus(status: 'ATTEND' | 'ABSENT' | 'MAYBE') {
		if (busy || !post?.id || !perm.can_write) return;
		busy = true;
		try {
			if (myStatus === status) {
				summary = await entryApi.deleteServiceEntry('attendance', post.id);
				toast.info('참석 응답을 취소했습니다.');
			} else {
				summary = await entryApi.upsertServiceEntry('attendance', post.id, {
					value_str: status,
					payload: maxCapacity > 0 ? { max_capacity: maxCapacity } : {}
				});
				toast.success(status === 'ATTEND' ? '참석으로 신청되었습니다.' : status === 'ABSENT' ? '불참으로 기록되었습니다.' : '미정으로 기록되었습니다.');
			}
		} catch (e) {
			toast.error(formatApiError(e, '응답 저장에 실패했습니다.'));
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
			<Icon icon="ph:calendar-check-bold" class="h-5 w-5 text-emerald-600" />
			<h4 class="text-sm font-black text-slate-900">{config?.title || '신청 · 참석 여부'}</h4>
			{#if maxCapacity > 0}
				<span class="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-black text-emerald-700">
					정원 {summary.counts?.ATTEND ?? 0} / {maxCapacity}명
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
		<button
			type="button"
			disabled={busy || !perm.can_write}
			onclick={() => setStatus('ATTEND')}
			class="rounded-xl border-2 px-3 py-2.5 text-xs font-black transition {myStatus === 'ATTEND'
				? 'border-emerald-600 bg-emerald-600 text-white'
				: 'border-slate-200 bg-slate-50 text-slate-700 hover:border-emerald-300'}"
		>
			✅ 참석 ({summary.counts?.ATTEND ?? 0})
		</button>
		<button
			type="button"
			disabled={busy || !perm.can_write}
			onclick={() => setStatus('MAYBE')}
			class="rounded-xl border-2 px-3 py-2.5 text-xs font-black transition {myStatus === 'MAYBE'
				? 'border-amber-500 bg-amber-500 text-white'
				: 'border-slate-200 bg-slate-50 text-slate-700 hover:border-amber-300'}"
		>
			🤔 미정 ({summary.counts?.MAYBE ?? 0})
		</button>
		<button
			type="button"
			disabled={busy || !perm.can_write}
			onclick={() => setStatus('ABSENT')}
			class="rounded-xl border-2 px-3 py-2.5 text-xs font-black transition {myStatus === 'ABSENT'
				? 'border-rose-500 bg-rose-500 text-white'
				: 'border-slate-200 bg-slate-50 text-slate-700 hover:border-rose-300'}"
		>
			❌ 불참 ({summary.counts?.ABSENT ?? 0})
		</button>
	</div>

	{#if !perm.can_write}
		<div class="mt-2.5"><ServiceLockNotice permission={perm} serviceLabel="참석 여부" compact /></div>
	{/if}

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
