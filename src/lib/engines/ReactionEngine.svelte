<script lang="ts">
	/**
	 * @file ReactionEngine.svelte
	 * @description 게시글 네이버 밴드형 표정짓기(8종 멀티 이모지 + 반응자 명단) 서비스 엔진
	 */
	import * as reactionApi from '$lib/api/reaction';
	import { getAuthContext } from '$lib/runes/auth.svelte';
	import { toast } from '$lib/runes/toast.svelte';
	import { formatApiError } from '$lib/utils/error';
	import ServiceLockNotice from '$lib/components/ServiceLockNotice.svelte';
	import ReactionPickerBar from '$lib/components/ReactionPickerBar.svelte';
	import { resolveServicePermission } from '$lib/utils/servicePermission';

	let {
		post,
		config = {},
		permissions = null
	}: {
		post: any;
		config?: Record<string, any>;
		permissions?: any;
	} = $props();

	const auth = getAuthContext();
	const perm = $derived(resolveServicePermission(permissions, auth.user));
	const mode = $derived<'emoji' | 'basic'>(config?.mode === 'basic' ? 'basic' : 'emoji');
	const showDislike = $derived(config?.show_dislike !== false);

	let summary = $state<reactionApi.ReactionSummary>({
		post_id: 0,
		counts: {},
		my_reaction: null,
		total: 0,
		reactors: []
	});
	let loading = $state(true);
	let submitting = $state(false);

	async function loadReactions() {
		if (!post?.id) return;
		loading = true;
		try {
			summary = await reactionApi.getReactions(post.id);
		} catch (e) {
			console.error('[ReactionEngine] 반응 조회 실패:', e);
		} finally {
			loading = false;
		}
	}

	async function handleToggle(type: string) {
		if (!perm.can_write) {
			toast.warning(perm.message || '사용 권한이 없습니다.');
			return;
		}
		if (!post?.id || submitting) return;
		submitting = true;
		try {
			summary = await reactionApi.toggleReaction(post.id, type);
		} catch (e) {
			toast.error('반응 처리 실패: ' + formatApiError(e, '오류'));
		} finally {
			submitting = false;
		}
	}

	$effect(() => {
		if (post?.id) {
			loadReactions();
		}
	});
</script>

<div class="reaction-engine space-y-2">
	<ReactionPickerBar
		{mode}
		{showDislike}
		counts={summary.counts}
		myReaction={summary.my_reaction}
		total={summary.total}
		reactors={summary.reactors || []}
		{loading}
		disabled={submitting || !perm.can_write}
		onSelect={handleToggle}
	/>
	{#if !perm.can_write}
		<ServiceLockNotice
			permission={perm}
			serviceLabel={mode === 'basic' ? '좋아요/싫어요' : '표정짓기'}
			compact={true}
		/>
	{/if}
</div>
