<script lang="ts">
	import { onMount } from 'svelte';
	import Icon from '@iconify/svelte';
	import {
		derivePageWidgetKey,
		getPageWidgetEntry,
		upsertPageWidgetEntry
	} from '$lib/api/pageWidget';
	import { toast } from '$lib/runes/toast.svelte';

	let { key = '', label = '업데이트 알림 받기', user = null }: { key?: string; label?: string; user?: any } = $props();
	let resolvedKey = $state('');
	let busy = $state(false);
	let summary = $state<any>({ subscribed: false, total_count: 0 });

	async function load() {
		try {
			summary = await getPageWidgetEntry('subscribe', resolvedKey);
		} catch (e) {
			console.error('[SubscribeWidget] 로드 실패:', e);
		}
	}

	async function toggle() {
		if (busy) return;
		if (!user) {
			toast.warning('알림 구독을 하려면 먼저 로그인해 주세요.');
			return;
		}
		busy = true;
		try {
			summary = await upsertPageWidgetEntry('subscribe', resolvedKey, { value_str: 'SUBSCRIBED', title: label });
			toast.success(summary.subscribed ? '업데이트 알림을 구독했습니다.' : '알림 구독을 해제했습니다.');
		} catch (e: any) {
			toast.error(e?.detail || '구독 처리에 실패했습니다.');
		} finally {
			busy = false;
		}
	}

	onMount(() => {
		resolvedKey = derivePageWidgetKey(key, 'sub');
		load();
	});
</script>

<div class="not-prose my-3">
	<button
		type="button"
		disabled={busy}
		onclick={toggle}
		class="inline-flex items-center gap-2 rounded-xl border-2 px-4 py-2 text-xs font-black transition {summary.subscribed
			? 'border-blue-500 bg-blue-50 text-blue-800'
			: 'border-slate-200 bg-white text-slate-700 hover:border-blue-300'}"
	>
		<Icon icon={summary.subscribed ? 'ph:bell-ringing-fill' : 'ph:bell-bold'} class="h-4 w-4 {summary.subscribed ? 'text-blue-600' : 'text-slate-400'}" />
		<span>{summary.subscribed ? '알림 구독 중' : label}</span>
		<span class="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">{summary.total_count ?? 0}</span>
	</button>
</div>
