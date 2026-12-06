<script lang="ts">
	import { onMount } from 'svelte';
	import Icon from '@iconify/svelte';
	import {
		derivePageWidgetKey,
		getPageWidgetEntry,
		upsertPageWidgetEntry
	} from '$lib/api/pageWidget';
	import { toast } from '$lib/runes/toast.svelte';

	let { key = '', label = '페이지 공유하기', user = null }: { key?: string; label?: string; user?: any } = $props();
	let resolvedKey = $state('');
	let busy = $state(false);
	let summary = $state<any>({ total_shares: 0 });

	async function load() {
		try {
			summary = await getPageWidgetEntry('share', resolvedKey);
		} catch (e) {
			console.error('[ShareWidget] 로드 실패:', e);
		}
	}

	async function handleShare() {
		if (busy || typeof window === 'undefined') return;
		busy = true;
		const url = window.location.href;
		let channel = 'LINK';
		try {
			if (navigator.share) {
				await navigator.share({ title: document.title, url });
				channel = 'NATIVE';
			} else {
				await navigator.clipboard.writeText(url);
				toast.success('페이지 링크가 클립보드에 복사되었습니다.');
			}
			if (user) {
				summary = await upsertPageWidgetEntry('share', resolvedKey, { value_str: channel, title: label });
			}
		} catch (err: any) {
			if (err?.name !== 'AbortError') {
				try {
					await navigator.clipboard.writeText(url);
					toast.success('페이지 링크가 클립보드에 복사되었습니다.');
				} catch {
					toast.error('링크 복사에 실패했습니다.');
				}
			}
		} finally {
			busy = false;
		}
	}

	onMount(() => {
		resolvedKey = derivePageWidgetKey(key, 'share');
		load();
	});
</script>

<div class="not-prose my-3">
	<button
		type="button"
		disabled={busy}
		onclick={handleShare}
		class="inline-flex items-center gap-2 rounded-xl border-2 border-slate-200 bg-white px-4 py-2 text-xs font-black text-slate-700 transition hover:border-blue-300 hover:text-blue-700"
	>
		<Icon icon="ph:share-network-bold" class="h-4 w-4 text-blue-600" />
		<span>{label}</span>
		{#if (summary.total_shares ?? 0) > 0}
			<span class="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">{summary.total_shares}</span>
		{/if}
	</button>
</div>
