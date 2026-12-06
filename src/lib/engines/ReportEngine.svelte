<script lang="ts">
	/**
	 * @file ReportEngine.svelte
	 * @description 게시글 신고 접수 (관리자 보안 감사로그 자동 기록) 서비스 엔진
	 */
	import Icon from '@iconify/svelte';
	import * as entryApi from '$lib/api/serviceEntry';
	import { getAuthContext } from '$lib/runes/auth.svelte';
	import { toast } from '$lib/runes/toast.svelte';
	import { formatApiError } from '$lib/utils/error';
	import { DEFAULT_REPORT_REASONS } from '$lib/config/widgets';
	import { resolveServicePermission } from '$lib/utils/servicePermission';

	let { post, config = {}, permissions = null }: { post: any; config?: Record<string, any>; permissions?: any } = $props();
	const auth = getAuthContext();
	const perm = $derived(resolveServicePermission(permissions, auth.user));
	const reasons = $derived<string[]>(
		Array.isArray(config?.reasons) && config.reasons.length > 0
			? config.reasons.map(String)
			: DEFAULT_REPORT_REASONS
	);

	let openForm = $state(false);
	let busy = $state(false);
	let reason = $state(DEFAULT_REPORT_REASONS[0]);
	let detail = $state('');
	let summary = $state<any>({ reported: false, total_count: 0, entries: [] });

	async function load() {
		if (!post?.id) return;
		try {
			summary = await entryApi.getServiceEntry('report', post.id);
		} catch (e) {
			console.error('[ReportEngine] 로드 실패:', e);
		}
	}

	async function submitReport() {
		if (busy || !post?.id || !perm.can_write) return;
		busy = true;
		try {
			summary = await entryApi.upsertServiceEntry('report', post.id, {
				value_str: reason,
				payload: { detail: detail.trim() }
			});
			openForm = false;
			detail = '';
			toast.success('신고가 정상 접수되어 관리자에게 전달되었습니다.');
		} catch (e) {
			toast.error(formatApiError(e, '신고 접수에 실패했습니다.'));
		} finally {
			busy = false;
		}
	}

	$effect(() => {
		if (post?.id) load();
	});
</script>

<div class="inline-block">
	{#if summary.reported}
		<span class="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-black text-rose-700">
			<Icon icon="ph:flag-fill" class="h-4 w-4" />
			<span>신고 접수됨</span>
		</span>
	{:else}
		<button
			type="button"
			disabled={!perm.can_write}
			onclick={() => (openForm = !openForm)}
			class="inline-flex items-center gap-1.5 rounded-xl border-2 border-slate-200 bg-white px-3.5 py-2 text-xs font-black text-slate-600 transition hover:border-rose-300 hover:text-rose-600 disabled:opacity-40"
		>
			<Icon icon="ph:flag-bold" class="h-4 w-4" />
			<span>{config?.label || '신고'}</span>
		</button>
	{/if}

	{#if openForm && !summary.reported}
		<div class="mt-2.5 w-full max-w-md rounded-2xl border border-rose-200 bg-rose-50/50 p-3.5 text-xs">
			<p class="mb-2 font-black text-rose-900">게시글 신고 사유 선택</p>
			<select bind:value={reason} class="mb-2 w-full rounded-xl border border-rose-200 bg-white px-3 py-1.5 text-xs font-bold">
				{#each reasons as r (r)}
					<option value={r}>{r}</option>
				{/each}
			</select>
			<textarea
				rows="2"
				bind:value={detail}
				placeholder="상세 사유를 입력해 주세요 (선택)"
				class="mb-2 w-full rounded-xl border border-rose-200 bg-white px-3 py-1.5 text-xs outline-none"
			></textarea>
			<div class="flex justify-end gap-1.5">
				<button type="button" onclick={() => (openForm = false)} class="rounded-lg border border-slate-200 bg-white px-3 py-1 text-xs font-bold text-slate-600">취소</button>
				<button type="button" disabled={busy} onclick={submitReport} class="rounded-lg bg-rose-600 px-3 py-1 text-xs font-black text-white hover:bg-rose-700 disabled:opacity-50">
					{busy ? '접수 중...' : '신고 접수'}
				</button>
			</div>
		</div>
	{/if}
</div>
