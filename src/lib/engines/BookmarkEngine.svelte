<script lang="ts">
	/**
	 * @file BookmarkEngine.svelte
	 * @description 게시글 북마크 · 스크랩 토글 서비스 엔진
	 */
	import Icon from '@iconify/svelte';
	import * as entryApi from '$lib/api/serviceEntry';
	import { getAuthContext } from '$lib/runes/auth.svelte';
	import { toast } from '$lib/runes/toast.svelte';
	import { formatApiError } from '$lib/utils/error';
	import { resolveServicePermission } from '$lib/utils/servicePermission';

	let { post, config = {}, permissions = null }: { post: any; config?: Record<string, any>; permissions?: any } = $props();
	const auth = getAuthContext();
	const perm = $derived(resolveServicePermission(permissions, auth.user));

	let busy = $state(false);
	let summary = $state<any>({ bookmarked: false, total_count: 0 });

	async function load() {
		if (!post?.id) return;
		try {
			summary = await entryApi.getServiceEntry('bookmark', post.id);
		} catch (e) {
			console.error('[BookmarkEngine] 로드 실패:', e);
		}
	}

	async function toggle() {
		if (busy || !post?.id) return;
		if (!perm.can_write) {
			toast.warning('북마크하려면 로그인 또는 권한이 필요합니다.');
			return;
		}
		busy = true;
		try {
			summary = await entryApi.upsertServiceEntry('bookmark', post.id, { value_str: 'BOOKMARKED' });
			toast.success(summary.bookmarked ? '북마크에 저장했습니다.' : '북마크를 해제했습니다.');
		} catch (e) {
			toast.error(formatApiError(e, '북마크 처리에 실패했습니다.'));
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
	onclick={toggle}
	class="inline-flex items-center gap-2 rounded-xl border-2 px-4 py-2.5 text-xs font-black transition {summary.bookmarked
		? 'border-amber-400 bg-amber-50 text-amber-800'
		: 'border-slate-200 bg-white text-slate-700 hover:border-amber-300'}"
>
	<Icon icon={summary.bookmarked ? 'ph:bookmark-simple-fill' : 'ph:bookmark-simple-bold'} class="h-4 w-4 {summary.bookmarked ? 'text-amber-500' : 'text-slate-400'}" />
	<span>{config?.label || (summary.bookmarked ? '북마크됨' : '북마크')}</span>
	<span class="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">{summary.total_count ?? 0}</span>
</button>
