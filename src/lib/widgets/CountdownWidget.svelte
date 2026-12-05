<script lang="ts">
	import { onMount } from 'svelte';
	import Icon from '@iconify/svelte';

	let {
		title = '⏳ 마감까지 남은 시간',
		target = '2026-12-31T18:00:00+09:00',
		doneText = '🎉 마감(완료)되었습니다.',
		tone = 'blue'
	}: {
		title?: string;
		target?: string;
		doneText?: string;
		tone?: string;
	} = $props();

	let now = $state(Date.now());

	const targetMs = $derived.by(() => {
		const normalized = String(target || '').trim().replace(' ', 'T');
		const parsed = Date.parse(normalized);
		return Number.isNaN(parsed) ? 0 : parsed;
	});

	const diff = $derived(Math.max(0, targetMs - now));
	const isDone = $derived(targetMs > 0 && diff === 0);
	const days = $derived(Math.floor(diff / 86400000));
	const hours = $derived(Math.floor((diff % 86400000) / 3600000));
	const minutes = $derived(Math.floor((diff % 3600000) / 60000));
	const seconds = $derived(Math.floor((diff % 60000) / 1000));

	const toneCard = $derived.by(() => {
		switch (tone) {
			case 'rose':
			case 'red':
				return 'border-rose-200 bg-gradient-to-br from-rose-50 to-white text-rose-900';
			case 'emerald':
				return 'border-emerald-200 bg-gradient-to-br from-emerald-50 to-white text-emerald-900';
			case 'amber':
				return 'border-amber-200 bg-gradient-to-br from-amber-50 to-white text-amber-900';
			default:
				return 'border-blue-200 bg-gradient-to-br from-blue-50 to-white text-blue-950';
		}
	});

	onMount(() => {
		const timer = setInterval(() => {
			now = Date.now();
		}, 1000);
		return () => clearInterval(timer);
	});
</script>

<div class="not-prose my-4 rounded-2xl border p-5 shadow-xs {toneCard}">
	<div class="flex flex-wrap items-center justify-between gap-2">
		<div class="flex items-center gap-2 text-sm font-black">
			<Icon icon="ph:timer-bold" class="h-5 w-5 text-blue-600" />
			<span>{title}</span>
		</div>
		{#if target}
			<span class="text-[11px] font-bold text-slate-500">목표: {target.replace('T', ' ').slice(0, 16)}</span>
		{/if}
	</div>

	{#if targetMs === 0}
		<p class="mt-3 text-xs font-bold text-rose-600">유효한 목표 일시(data-target)를 입력해 주세요.</p>
	{:else if isDone}
		<div class="mt-3 rounded-xl bg-white/90 px-4 py-3 text-center text-sm font-black text-emerald-700 ring-1 ring-emerald-200">
			{doneText}
		</div>
	{:else}
		<div class="mt-4 grid grid-cols-4 gap-2 sm:gap-3">
			{#each [
				{ label: '일', val: days },
				{ label: '시간', val: String(hours).padStart(2, '0') },
				{ label: '분', val: String(minutes).padStart(2, '0') },
				{ label: '초', val: String(seconds).padStart(2, '0') }
			] as unit}
				<div class="rounded-xl bg-white/90 py-3 text-center shadow-xs ring-1 ring-slate-200/80">
					<div class="text-xl font-black tabular-nums text-slate-900 sm:text-2xl">{unit.val}</div>
					<div class="mt-0.5 text-[11px] font-bold text-slate-500">{unit.label}</div>
				</div>
			{/each}
		</div>
	{/if}
</div>
