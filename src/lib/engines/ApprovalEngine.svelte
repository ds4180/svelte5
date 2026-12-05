<script lang="ts">
	/**
	 * @file ApprovalEngine.svelte
	 * @description 게시글 승인 · 결재(승인/반려/보류 + 결재 의견 이력) 서비스 엔진
	 */
	import Icon from '@iconify/svelte';
	import * as entryApi from '$lib/api/serviceEntry';
	import { getAuthContext } from '$lib/runes/auth.svelte';
	import { toast } from '$lib/runes/toast.svelte';
	import { formatApiError } from '$lib/utils/error';
	import { formatDateTime } from '$lib/utils';
	import ServiceLockNotice from '$lib/components/ServiceLockNotice.svelte';
	import { resolveServicePermission } from '$lib/utils/servicePermission';

	let { post, config = {}, permissions = null }: { post: any; config?: Record<string, any>; permissions?: any } = $props();
	const auth = getAuthContext();
	const perm = $derived(resolveServicePermission(permissions, auth.user));

	let busy = $state(false);
	let comment = $state('');
	let summary = $state<any>({ latest_status: 'PENDING', counts: { APPROVED: 0, REJECTED: 0, PENDING: 0 }, entries: [], my_entry: null });

	const statusBadge = $derived.by(() => {
		const st = summary?.latest_status || 'PENDING';
		if (st === 'APPROVED') return { text: '승인 완료', cls: 'bg-emerald-100 text-emerald-700' };
		if (st === 'REJECTED') return { text: '반려됨', cls: 'bg-rose-100 text-rose-700' };
		return { text: '결재 대기', cls: 'bg-amber-100 text-amber-700' };
	});

	async function load() {
		if (!post?.id) return;
		try {
			summary = await entryApi.getServiceEntry('approval', post.id);
			comment = summary?.my_entry?.payload?.comment || '';
		} catch (e) {
			console.error('[ApprovalEngine] 로드 실패:', e);
		}
	}

	async function decide(status: 'APPROVED' | 'REJECTED' | 'PENDING') {
		if (busy || !post?.id || !perm.can_write) return;
		busy = true;
		try {
			summary = await entryApi.upsertServiceEntry('approval', post.id, {
				value_str: status,
				payload: { comment: comment.trim() }
			});
			toast.success(status === 'APPROVED' ? '승인 처리되었습니다.' : status === 'REJECTED' ? '반려 처리되었습니다.' : '보류 처리되었습니다.');
		} catch (e) {
			toast.error(formatApiError(e, '결재 처리에 실패했습니다.'));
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
			<Icon icon="ph:stamp-bold" class="h-5 w-5 text-violet-600" />
			<h4 class="text-sm font-black text-slate-900">{config?.title || '승인 · 결재'}</h4>
			<span class="rounded-full px-2.5 py-0.5 text-[11px] font-black {statusBadge.cls}">{statusBadge.text}</span>
		</div>
		<span class="text-[11px] font-bold text-slate-400">
			승인 {summary.counts?.APPROVED ?? 0} · 반려 {summary.counts?.REJECTED ?? 0}
		</span>
	</div>

	{#if perm.can_write}
		<div class="mt-3 space-y-2.5">
			<input
				type="text"
				bind:value={comment}
				placeholder="결재 의견 (선택 입력)"
				class="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-violet-400"
			/>
			<div class="flex flex-wrap gap-2">
				<button type="button" disabled={busy} onclick={() => decide('APPROVED')} class="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-black text-white hover:bg-emerald-700 disabled:opacity-50">
					✅ 승인
				</button>
				<button type="button" disabled={busy} onclick={() => decide('REJECTED')} class="rounded-xl bg-rose-600 px-4 py-2 text-xs font-black text-white hover:bg-rose-700 disabled:opacity-50">
					❌ 반려
				</button>
				<button type="button" disabled={busy} onclick={() => decide('PENDING')} class="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-black text-slate-700 hover:bg-slate-50 disabled:opacity-50">
					⏳ 보류
				</button>
			</div>
		</div>
	{:else}
		<div class="mt-2.5"><ServiceLockNotice permission={perm} serviceLabel="승인 · 결재" compact /></div>
	{/if}

	{#if (summary.entries || []).length > 0}
		<div class="mt-3 divide-y divide-slate-100 rounded-xl border border-slate-100 bg-slate-50/70 p-2.5 text-xs">
			{#each summary.entries as row (row.id)}
				<div class="flex flex-wrap items-center justify-between gap-2 py-1.5">
					<div class="flex items-center gap-2">
						<span class="font-black text-slate-800">{row.display_name}</span>
						<span class="rounded px-1.5 py-0.5 text-[10px] font-black {row.value_str === 'APPROVED' ? 'bg-emerald-100 text-emerald-700' : row.value_str === 'REJECTED' ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-700'}">
							{row.value_str === 'APPROVED' ? '승인' : row.value_str === 'REJECTED' ? '반려' : '보류'}
						</span>
						{#if row.payload?.comment}
							<span class="text-slate-600">— {row.payload.comment}</span>
						{/if}
					</div>
					<span class="font-mono text-[10px] text-slate-400">{row.updated_at ? formatDateTime(row.updated_at) : '-'}</span>
				</div>
			{/each}
		</div>
	{/if}
</div>
