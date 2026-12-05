<script lang="ts">
	import { onMount } from 'svelte';
	import Icon from '@iconify/svelte';
	import { fastApi } from '$lib/api';
	import { toast } from '$lib/runes/toast.svelte';

	let {
		key = '',
		title = '👍 이 페이지가 도움이 되셨나요?',
		showDislike = true,
		user = null
	}: {
		key?: string;
		title?: string;
		showDislike?: boolean;
		user?: any;
	} = $props();

	let resolvedKey = $state('');
	let busy = $state(false);
	let summary = $state<any>({ counts: {}, my_reaction: null, total_count: 0 });

	function deriveKey() {
		if (key && key.trim()) return key.trim();
		if (typeof window !== 'undefined') {
			const slug = window.location.pathname.replace(/^\/+|\/+$/g, '').replace(/\//g, '_');
			if (slug) return `react_${slug}`;
		}
		return 'page-reaction-default';
	}

	async function load() {
		try {
			summary = await fastApi('GET', `/api/v1/page/widget-entry/reaction/${encodeURIComponent(resolvedKey)}`, {}, { offline: false });
		} catch {
			// ignore
		}
	}

	async function toggle(rtype: 'like' | 'dislike') {
		if (busy) return;
		if (!user) {
			toast.warning('반응을 남기려면 먼저 로그인해 주세요.');
			return;
		}
		busy = true;
		try {
			summary = await fastApi(
				'POST',
				`/api/v1/page/widget-entry/reaction/${encodeURIComponent(resolvedKey)}`,
				{ value_str: rtype, title },
				{ offline: false }
			);
		} catch (e: any) {
			toast.error(e?.detail || '반응 저장에 실패했습니다.');
		} finally {
			busy = false;
		}
	}

	onMount(() => {
		resolvedKey = deriveKey();
		load();
	});
</script>

<div class="not-prose my-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3.5 shadow-xs">
	<span class="text-xs font-black text-slate-800 sm:text-sm">{title}</span>
	<div class="flex items-center gap-2">
		<button
			type="button"
			disabled={busy}
			onclick={() => toggle('like')}
			class="inline-flex items-center gap-1.5 rounded-xl border-2 px-3.5 py-1.5 text-xs font-black transition {summary.my_reaction === 'like'
				? 'border-blue-600 bg-blue-600 text-white'
				: 'border-slate-200 bg-slate-50 text-slate-700 hover:border-blue-300'}"
		>
			<Icon icon="ph:thumbs-up-bold" class="h-4 w-4" />
			<span>좋아요 {summary.counts?.like ?? 0}</span>
		</button>
		{#if showDislike}
			<button
				type="button"
				disabled={busy}
				onclick={() => toggle('dislike')}
				class="inline-flex items-center gap-1.5 rounded-xl border-2 px-3.5 py-1.5 text-xs font-black transition {summary.my_reaction === 'dislike'
					? 'border-rose-600 bg-rose-600 text-white'
					: 'border-slate-200 bg-slate-50 text-slate-700 hover:border-rose-300'}"
			>
				<Icon icon="ph:thumbs-down-bold" class="h-4 w-4" />
				<span>아쉬워요 {summary.counts?.dislike ?? 0}</span>
			</button>
		{/if}
	</div>
</div>
