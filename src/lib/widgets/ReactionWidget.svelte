<script lang="ts">
	/**
	 * ============================================================================
	 * [페이지 내 네이버 밴드형 표정짓기 위젯 (src/lib/widgets/ReactionWidget.svelte)]
	 * ============================================================================
	 */
	import { onMount } from 'svelte';
	import {
		derivePageWidgetKey,
		getPageWidgetEntry,
		upsertPageWidgetEntry
	} from '$lib/api/pageWidget';
	import ReactionPickerBar from '$lib/components/ReactionPickerBar.svelte';
	import { toast } from '$lib/runes/toast.svelte';

	let {
		key = '',
		title = '😊 표정으로 반응해 주세요',
		mode = 'emoji',
		showDislike = true,
		user = null
	}: {
		key?: string;
		title?: string;
		mode?: 'emoji' | 'basic';
		showDislike?: boolean;
		user?: any;
	} = $props();

	let resolvedKey = $state('');
	let busy = $state(false);
	let summary = $state<any>({ counts: {}, my_reaction: null, total: 0, total_count: 0, reactors: [] });

	async function load() {
		try {
			summary = await getPageWidgetEntry('reaction', resolvedKey);
		} catch (e) {
			console.error('[ReactionWidget] 로드 실패:', e);
		}
	}

	async function toggle(rtype: string) {
		if (busy) return;
		if (!user) {
			toast.warning('표정을 남기려면 먼저 로그인해 주세요.');
			return;
		}
		busy = true;
		try {
			summary = await upsertPageWidgetEntry('reaction', resolvedKey, { value_str: rtype, title });
		} catch (e: any) {
			toast.error(e?.detail || '표정 저장에 실패했습니다.');
		} finally {
			busy = false;
		}
	}

	onMount(() => {
		resolvedKey = derivePageWidgetKey(key, 'react');
		load();
	});
</script>

<div class="not-prose my-4 rounded-2xl border border-slate-200 bg-white px-4 py-3.5 shadow-xs">
	<ReactionPickerBar
		{title}
		mode={mode === 'basic' ? 'basic' : 'emoji'}
		{showDislike}
		counts={summary.counts || {}}
		myReaction={summary.my_reaction || null}
		total={Number(summary.total ?? summary.total_count ?? 0)}
		reactors={summary.reactors || []}
		disabled={busy}
		onSelect={toggle}
	/>
</div>
