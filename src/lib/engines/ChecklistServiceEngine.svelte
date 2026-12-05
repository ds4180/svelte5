<script lang="ts">
	/**
	 * @file ChecklistServiceEngine.svelte
	 * @description 게시글 연동 점검표 / 체크리스트 (DB 저장 + 평균 진행률) 서비스 엔진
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
	const items = $derived<string[]>(
		Array.isArray(config?.items) && config.items.length > 0
			? config.items.map(String)
			: ['내용 전체 확인 완료', '관련 첨부파일 검토 완료', '후속 조치 사항 숙지 완료']
	);

	let busy = $state(false);
	let checked = $state<boolean[]>([]);
	let summary = $state<any>({ total_count: 0, avg_progress: 0, my_entry: null });

	const doneCount = $derived(checked.filter(Boolean).length);
	const myProgress = $derived(items.length > 0 ? Math.round((doneCount / items.length) * 100) : 0);

	async function load() {
		if (!post?.id) return;
		try {
			summary = await entryApi.getServiceEntry('checklist', post.id);
			const saved = summary?.my_entry?.payload?.checked;
			checked = items.map((_, i) => Boolean(Array.isArray(saved) ? saved[i] : false));
		} catch (e) {
			checked = items.map(() => false);
			console.error('[ChecklistServiceEngine] 로드 실패:', e);
		}
	}

	async function toggleItem(idx: number) {
		if (busy || !post?.id || !perm.can_write) return;
		const next = items.map((_, i) => (i === idx ? !checked[i] : Boolean(checked[i])));
		checked = next;
		busy = true;
		try {
			summary = await entryApi.upsertServiceEntry('checklist', post.id, {
				payload: { checked: next, total_items: items.length }
			});
		} catch (e) {
			toast.error(formatApiError(e, '체크리스트 저장에 실패했습니다.'));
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
			<Icon icon="ph:list-checks-bold" class="h-5 w-5 text-emerald-600" />
			<h4 class="text-sm font-black text-slate-900">{config?.title || '체크리스트'}</h4>
		</div>
		<span class="text-xs font-black text-emerald-700">
			내 진행률 {myProgress}% · 참여 {summary.total_count ?? 0}명 (평균 {summary.avg_progress ?? 0}%)
		</span>
	</div>

	<div class="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
		<div class="h-full rounded-full bg-emerald-500 transition-all" style="width: {myProgress}%"></div>
	</div>

	<ul class="mt-3 space-y-1.5">
		{#each items as label, idx (idx)}
			<li>
				<button
					type="button"
					disabled={busy || !perm.can_write}
					onclick={() => toggleItem(idx)}
					class="flex w-full items-center gap-2.5 rounded-xl border px-3 py-2 text-left text-xs font-bold transition {checked[idx]
						? 'border-emerald-200 bg-emerald-50/70 text-emerald-800 line-through'
						: 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50'}"
				>
					<Icon icon={checked[idx] ? 'ph:check-square-fill' : 'ph:square-bold'} class="h-4 w-4 shrink-0 {checked[idx] ? 'text-emerald-600' : 'text-slate-400'}" />
					<span>{label}</span>
				</button>
			</li>
		{/each}
	</ul>

	{#if !perm.can_write}
		<div class="mt-2.5"><ServiceLockNotice permission={perm} serviceLabel="체크리스트" compact /></div>
	{/if}
</div>
