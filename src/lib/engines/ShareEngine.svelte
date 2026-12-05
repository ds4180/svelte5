<script lang="ts">
	/**
	 * @file ShareEngine.svelte
	 * @description 게시글 링크 복사 · 네이티브 공유 + 공유 횟수 집계 서비스 엔진
	 */
	import Icon from '@iconify/svelte';
	import * as entryApi from '$lib/api/serviceEntry';
	import { getAuthContext } from '$lib/runes/auth.svelte';
	import { toast } from '$lib/runes/toast.svelte';
	import { resolveServicePermission } from '$lib/utils/servicePermission';

	let { post, config = {}, permissions = null }: { post: any; config?: Record<string, any>; permissions?: any } = $props();
	const auth = getAuthContext();
	const perm = $derived(resolveServicePermission(permissions, auth.user));

	let busy = $state(false);
	let summary = $state<any>({ total_shares: 0 });

	async function load() {
		if (!post?.id) return;
		try {
			summary = await entryApi.getServiceEntry('share', post.id);
		} catch (e) {
			console.error('[ShareEngine] 로드 실패:', e);
		}
	}

	async function handleShare() {
		if (busy || typeof window === 'undefined') return;
		busy = true;
		const url = window.location.href;
		const shareTitle = post?.title || post?.subject || document.title;
		let channel = 'LINK';
		try {
			if (navigator.share) {
				await navigator.share({ title: shareTitle, url });
				channel = 'NATIVE';
			} else {
				await navigator.clipboard.writeText(url);
				toast.success('게시글 링크가 클립보드에 복사되었습니다.');
			}
			if (perm.can_write && post?.id) {
				summary = await entryApi.upsertServiceEntry('share', post.id, { value_str: channel });
			}
		} catch (err: any) {
			if (err?.name !== 'AbortError') {
				try {
					await navigator.clipboard.writeText(url);
					toast.success('게시글 링크가 클립보드에 복사되었습니다.');
				} catch {
					toast.error('링크 복사에 실패했습니다.');
				}
			}
		} finally {
			busy = false;
		}
	}

	$effect(() => {
		if (post?.id) load();
	});
</script>

<button
	type="button"
	disabled={busy}
	onclick={handleShare}
	class="inline-flex items-center gap-2 rounded-xl border-2 border-slate-200 bg-white px-4 py-2.5 text-xs font-black text-slate-700 transition hover:border-blue-300 hover:text-blue-700"
>
	<Icon icon="ph:share-network-bold" class="h-4 w-4 text-blue-600" />
	<span>{config?.label || '공유하기'}</span>
	{#if (summary.total_shares ?? 0) > 0}
		<span class="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">{summary.total_shares}</span>
	{/if}
</button>
