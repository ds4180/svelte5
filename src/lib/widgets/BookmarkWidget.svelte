<script lang="ts">
	import { onMount } from 'svelte';
	import Icon from '@iconify/svelte';
	import { fastApi } from '$lib/api';
	import { toast } from '$lib/runes/toast.svelte';

	let { key = '', label = '북마크', user = null }: { key?: string; label?: string; user?: any } = $props();
	let resolvedKey = $state('');
	let busy = $state(false);
	let summary = $state<any>({ bookmarked: false, total_count: 0 });

	function deriveKey() {
		if (key && key.trim()) return key.trim();
		if (typeof window !== 'undefined') {
			const slug = window.location.pathname.replace(/^\/+|\/+$/g, '').replace(/\//g, '_');
			if (slug) return `bm_${slug}`;
		}
		return 'page-bookmark-default';
	}

	async function load() {
		try {
			summary = await fastApi('GET', `/api/v1/page/widget-entry/bookmark/${encodeURIComponent(resolvedKey)}`, {}, { offline: false });
		} catch {
			// ignore
		}
	}

	async function toggle() {
		if (busy) return;
		if (!user) {
			toast.warning('북마크하려면 먼저 로그인해 주세요.');
			return;
		}
		busy = true;
		try {
			summary = await fastApi('POST', `/api/v1/page/widget-entry/bookmark/${encodeURIComponent(resolvedKey)}`, { value_str: 'BOOKMARKED', title: label }, { offline: false });
			toast.success(summary.bookmarked ? '북마크에 저장했습니다.' : '북마크를 해제했습니다.');
		} catch (e: any) {
			toast.error(e?.detail || '북마크 처리에 실패했습니다.');
		} finally {
			busy = false;
		}
	}

	onMount(() => {
		resolvedKey = deriveKey();
		load();
	});
</script>

<div class="not-prose my-3">
	<button
		type="button"
		disabled={busy}
		onclick={toggle}
		class="inline-flex items-center gap-2 rounded-xl border-2 px-4 py-2 text-xs font-black transition {summary.bookmarked
			? 'border-amber-400 bg-amber-50 text-amber-800'
			: 'border-slate-200 bg-white text-slate-700 hover:border-amber-300'}"
	>
		<Icon icon={summary.bookmarked ? 'ph:bookmark-simple-fill' : 'ph:bookmark-simple-bold'} class="h-4 w-4 {summary.bookmarked ? 'text-amber-500' : 'text-slate-400'}" />
		<span>{summary.bookmarked ? `${label}됨` : label}</span>
		<span class="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">{summary.total_count ?? 0}</span>
	</button>
</div>
