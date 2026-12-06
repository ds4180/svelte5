<script lang="ts">
	/**
	 * @file RatingEngine.svelte
	 * @description 게시글 별점 · 평가(1~5점 평균 및 참여 인원) 서비스 엔진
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

	let busy = $state(false);
	let hoverStar = $state(0);
	let summary = $state<any>({ average: 0, total_count: 0, my_entry: null });
	const myScore = $derived(Number(summary?.my_entry?.value_num || 0));

	async function load() {
		if (!post?.id) return;
		try {
			summary = await entryApi.getServiceEntry('rating', post.id);
		} catch (e) {
			console.error('[RatingEngine] 로드 실패:', e);
		}
	}

	async function rate(score: number) {
		if (busy || !post?.id || !perm.can_write) return;
		busy = true;
		try {
			summary = await entryApi.upsertServiceEntry('rating', post.id, { value_num: score, value_str: String(score) });
			toast.success(`${score}점으로 평가했습니다.`);
		} catch (e) {
			toast.error(formatApiError(e, '별점 저장에 실패했습니다.'));
		} finally {
			busy = false;
		}
	}

	$effect(() => {
		if (post?.id) load();
	});
</script>

<div class="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
	<div class="flex flex-wrap items-center justify-between gap-3">
		<div class="flex items-center gap-2.5">
			<Icon icon="ph:star-fill" class="h-5 w-5 text-amber-400" />
			<div>
				<h4 class="text-sm font-black text-slate-900">{config?.title || '별점 · 평가'}</h4>
				<p class="text-xs font-bold text-slate-500">
					평균 <span class="text-amber-600">{summary.average ?? 0}</span> / 5.0 ({summary.total_count ?? 0}명 참여)
				</p>
			</div>
		</div>

		<div class="flex items-center gap-1" role="group" aria-label="별점 선택">
			{#each [1, 2, 3, 4, 5] as star (star)}
				{@const filled = (hoverStar || myScore) >= star}
				<button
					type="button"
					disabled={busy || !perm.can_write}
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

	{#if !perm.can_write}
		<div class="mt-2.5"><ServiceLockNotice permission={perm} serviceLabel="별점 · 평가" compact /></div>
	{/if}
</div>
