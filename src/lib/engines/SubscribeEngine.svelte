<script lang="ts">
	/**
	 * @file SubscribeEngine.svelte
	 * @description 게시글 알림 구독 토글 서비스 엔진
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
	let summary = $state<any>({ subscribed: false, total_count: 0 });

	async function load() {
		if (!post?.id) return;
		try {
			summary = await entryApi.getServiceEntry('subscribe', post.id);
		} catch (e) {
			console.error('[SubscribeEngine] 로드 실패:', e);
		}
	}

	async function toggle() {
		if (busy || !post?.id) return;
		if (!perm.can_write) {
			toast.warning('알림 구독 권한이 필요합니다.');
			return;
		}
		busy = true;
		try {
			summary = await entryApi.upsertServiceEntry('subscribe', post.id, { value_str: 'SUBSCRIBED' });
			toast.success(summary.subscribed ? '이 게시글의 알림을 구독했습니다.' : '알림 구독을 해제했습니다.');
		} catch (e) {
			toast.error(formatApiError(e, '구독 처리에 실패했습니다.'));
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
	class="inline-flex items-center gap-2 rounded-xl border-2 px-4 py-2.5 text-xs font-black transition {summary.subscribed
		? 'border-blue-500 bg-blue-50 text-blue-800'
		: 'border-slate-200 bg-white text-slate-700 hover:border-blue-300'}"
>
	<Icon icon={summary.subscribed ? 'ph:bell-ringing-fill' : 'ph:bell-bold'} class="h-4 w-4 {summary.subscribed ? 'text-blue-600' : 'text-slate-400'}" />
	<span>{config?.label || (summary.subscribed ? '알림 구독 중' : '알림 구독')}</span>
	<span class="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">{summary.total_count ?? 0}</span>
</button>
