<script lang="ts">
	import { onMount } from 'svelte';
	import { fastApi } from '$lib/api';
	import Icon from '@iconify/svelte';

	let {
		limit = 3,
		hideWhenEmpty = true
	}: {
		limit?: number;
		hideWhenEmpty?: boolean;
	} = $props();

	let alerts = $state<any[]>([]);
	let loaded = $state(false);

	function styleClasses(style?: string): string {
		switch ((style || 'info').toLowerCase()) {
			case 'danger':
			case 'error':
				return 'border-rose-200 bg-rose-50 text-rose-900';
			case 'warning':
				return 'border-amber-200 bg-amber-50 text-amber-900';
			case 'success':
				return 'border-emerald-200 bg-emerald-50 text-emerald-900';
			default:
				return 'border-blue-200 bg-blue-50 text-blue-900';
		}
	}

	onMount(async () => {
		try {
			const res = await fastApi<any[]>('GET', '/api/alert/active', {}, { offline: false });
			if (Array.isArray(res)) {
				alerts = res.slice(0, Math.max(1, Math.min(10, Number(limit) || 3)));
			}
		} catch {
			alerts = [];
		} finally {
			loaded = true;
		}
	});
</script>

{#if loaded && alerts.length > 0}
	<div class="not-prose my-4 space-y-2">
		{#each alerts as item (item.id)}
			<div
				class="flex items-start justify-between gap-3 rounded-xl border px-4 py-3 shadow-xs {styleClasses(
					item.style
				)}"
			>
				<div class="flex items-start gap-2.5">
					<Icon icon="ph:siren-bold" class="mt-0.5 h-4 w-4 shrink-0" />
					<p class="text-xs font-bold leading-relaxed sm:text-sm">{item.message}</p>
				</div>
				{#if item.redirect_url}
					<a
						href={item.redirect_url}
						class="shrink-0 rounded-lg bg-white/80 px-2.5 py-1 text-[11px] font-black text-slate-800 ring-1 ring-black/10 hover:bg-white"
					>
						자세히 →
					</a>
				{/if}
			</div>
		{/each}
	</div>
{:else if loaded && !hideWhenEmpty}
	<div
		class="not-prose my-4 flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs font-bold text-slate-500"
	>
		<Icon icon="ph:check-circle-bold" class="h-4 w-4 text-emerald-500" />
		현재 발령 중인 긴급 공지가 없습니다.
	</div>
{/if}
