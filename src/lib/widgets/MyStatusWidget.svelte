<script lang="ts">
	import { onMount } from 'svelte';
	import { fastApi } from '$lib/api';
	import Icon from '@iconify/svelte';

	let {
		title = '내 업무 현황',
		user = null
	}: {
		title?: string;
		user?: any;
	} = $props();

	let counts = $state({
		NOTIFICATION: 0,
		INSTRUCTION: 0,
		MESSAGE: 0
	});
	let loading = $state(false);

	const displayName = $derived(user?.real_name || user?.username || '손님');
	const displayUsername = $derived(user?.username || '');
	const displayRank = $derived(user ? `Lv.${user.rank_level ?? 0}` : '비로그인');
	const displayGroup = $derived(user?.primary_group || '소속 미지정');

	onMount(async () => {
		if (!user) return;
		loading = true;
		try {
			const res = await fastApi<any>('GET', '/api/v1/miniapps/counts', {}, { offline: false });
			if (res) {
				counts = {
					NOTIFICATION: Number(res.NOTIFICATION || 0),
					INSTRUCTION: Number(res.INSTRUCTION || 0),
					MESSAGE: Number(res.MESSAGE || 0)
				};
			}
		} catch {
			// ignore
		} finally {
			loading = false;
		}
	});
</script>

<div
	class="not-prose my-4 rounded-2xl border border-slate-200 bg-gradient-to-r from-slate-900 to-slate-800 p-5 text-white shadow-sm"
>
	<div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
		<div class="flex items-center gap-3.5">
			<div
				class="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/10 text-blue-300 ring-1 ring-white/15"
			>
				<Icon icon="ph:user-circle-check-bold" class="h-7 w-7" />
			</div>
			<div>
				<p class="text-[11px] font-bold tracking-wide text-slate-300">{title}</p>
				<div class="mt-0.5 flex flex-wrap items-center gap-2">
					<span class="text-base font-black text-white">{displayName}</span>
					{#if displayUsername}
						<span class="text-xs font-medium text-slate-400">@{displayUsername}</span>
					{/if}
					<span
						class="rounded-md bg-blue-500/20 px-2 py-0.5 text-[10px] font-black text-blue-200 ring-1 ring-blue-400/30"
					>
						{displayRank}
					</span>
					{#if user}
						<span class="rounded-md bg-white/10 px-2 py-0.5 text-[10px] font-bold text-slate-200">
							{displayGroup}
						</span>
					{/if}
				</div>
			</div>
		</div>

		{#if user}
			<div class="grid grid-cols-3 gap-2 sm:flex sm:items-center sm:gap-2.5">
				<div class="rounded-xl bg-white/10 px-3 py-2 text-center ring-1 ring-white/10">
					<p class="text-[10px] font-bold text-slate-300">미확인 공지</p>
					<p class="mt-0.5 text-base font-black {counts.NOTIFICATION > 0 ? 'text-amber-300' : 'text-white'}">
						{loading ? '-' : counts.NOTIFICATION}
					</p>
				</div>
				<div class="rounded-xl bg-white/10 px-3 py-2 text-center ring-1 ring-white/10">
					<p class="text-[10px] font-bold text-slate-300">지시사항</p>
					<p class="mt-0.5 text-base font-black {counts.INSTRUCTION > 0 ? 'text-rose-300' : 'text-white'}">
						{loading ? '-' : counts.INSTRUCTION}
					</p>
				</div>
				<div class="rounded-xl bg-white/10 px-3 py-2 text-center ring-1 ring-white/10">
					<p class="text-[10px] font-bold text-slate-300">쪽지</p>
					<p class="mt-0.5 text-base font-black {counts.MESSAGE > 0 ? 'text-emerald-300' : 'text-white'}">
						{loading ? '-' : counts.MESSAGE}
					</p>
				</div>
			</div>
		{:else}
			<a
				href="/login"
				class="inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-black text-white hover:bg-blue-500"
			>
				<Icon icon="ph:sign-in-bold" class="h-4 w-4" />
				로그인하기
			</a>
		{/if}
	</div>
</div>
