<script lang="ts">
	/**
	 * ============================================================================
	 * [다가오는 사내 일정 미니 위젯 (src/lib/widgets/ScheduleUpcomingWidget.svelte)]
	 * ============================================================================
	 * 사용 예시:
	 *   <div data-widget="schedule-upcoming" data-limit="5" data-days="30" data-title="📅 다가오는 사내 일정"></div>
	 */
	import { onMount } from 'svelte';
	import Icon from '@iconify/svelte';
	import { getSchedules, type ScheduleEventDto } from '$lib/api/schedule';

	let {
		title = '다가오는 사내 일정',
		limit = 5,
		days = 30,
		category = 'ALL'
	}: {
		title?: string;
		limit?: number;
		days?: number;
		category?: string;
	} = $props();

	let loading = $state(true);
	let errorText = $state('');
	let upcoming = $state<ScheduleEventDto[]>([]);

	function formatYmd(d: Date): string {
		const y = d.getFullYear();
		const m = String(d.getMonth() + 1).padStart(2, '0');
		const day = String(d.getDate()).padStart(2, '0');
		return `${y}-${m}-${day}`;
	}

	function computeDdayBadge(dateStr: string): { label: string; badgeClass: string } {
		const today = new Date();
		today.setHours(0, 0, 0, 0);
		const target = new Date(`${dateStr}T00:00:00`);
		const diffDays = Math.round((target.getTime() - today.getTime()) / (24 * 60 * 60 * 1000));
		if (diffDays <= 0) return { label: '오늘', badgeClass: 'bg-rose-500 text-white' };
		if (diffDays === 1) return { label: '내일', badgeClass: 'bg-amber-500 text-white' };
		if (diffDays <= 7) return { label: `D-${diffDays}`, badgeClass: 'bg-blue-600 text-white' };
		return { label: `D-${diffDays}`, badgeClass: 'bg-slate-200 text-slate-700' };
	}

	const CATEGORY_LABELS: Record<string, string> = {
		GLOBAL: '전사',
		OFFICE: '사무실',
		PERSONAL: '개인',
		HOLIDAY: '휴일',
		ATTENDANCE: '근태',
		DAYOFF: '휴무'
	};

	async function loadUpcoming() {
		loading = true;
		errorText = '';
		try {
			const now = new Date();
			const startDate = formatYmd(now);
			const end = new Date(now.getTime() + Math.max(1, Number(days) || 30) * 24 * 60 * 60 * 1000);
			const endDate = formatYmd(end);

			const res = await getSchedules({ start_date: startDate, end_date: endDate });
			const all = Array.isArray(res?.schedules)
				? res.schedules
				: Array.isArray(res?.events)
					? res.events
					: [];

			const catUpper = (category || 'ALL').toUpperCase();
			const filtered = all
				.filter((ev) => Boolean(ev?.date && ev.date >= startDate))
				.filter((ev) => catUpper === 'ALL' || String(ev.category || '').toUpperCase() === catUpper)
				.sort((a, b) => (a.date || '').localeCompare(b.date || '') || (a.time || '').localeCompare(b.time || ''));

			upcoming = filtered.slice(0, Math.max(1, Math.min(20, Number(limit) || 5)));
		} catch (err: any) {
			const status = err?.status || err?.response?.status;
			errorText =
				status === 401 || status === 403
					? '로그인 후 일정을 확인할 수 있습니다.'
					: '일정 정보를 불러오지 못했습니다.';
		} finally {
			loading = false;
		}
	}

	onMount(() => {
		loadUpcoming();
	});
</script>

<section class="not-prose my-4 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
	<header class="flex items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/80 px-4 py-3">
		<div class="flex min-w-0 items-center gap-2">
			<span class="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-emerald-600">
				<Icon icon="ph:calendar-dots-bold" class="h-4 w-4" />
			</span>
			<h3 class="truncate text-sm font-black text-slate-900">{title}</h3>
			<span class="hidden rounded-md bg-slate-200/70 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-500 sm:inline">
				LIVE
			</span>
		</div>
		<a
			href="/v1/pages/schedule"
			class="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-xs font-bold text-slate-500 transition hover:bg-white hover:text-emerald-600"
		>
			<span>전체 일정</span>
			<Icon icon="ph:caret-right-bold" class="h-3.5 w-3.5" />
		</a>
	</header>

	{#if loading}
		<div class="space-y-2 p-4">
			{#each Array(Math.min(limit, 3)) as _, idx (idx)}
				<div class="h-10 animate-pulse rounded-xl bg-slate-100"></div>
			{/each}
		</div>
	{:else if errorText}
		<div class="flex items-center gap-2 px-4 py-6 text-xs font-bold text-slate-400">
			<Icon icon="ph:lock-simple-bold" class="h-4 w-4 shrink-0 text-slate-300" />
			<span>{errorText}</span>
		</div>
	{:else if upcoming.length === 0}
		<div class="px-4 py-6 text-center text-xs font-bold text-slate-400">
			향후 {days}일 내 등록된 일정이 없습니다.
		</div>
	{:else}
		<ul class="divide-y divide-slate-100">
			{#each upcoming as ev (`${ev.id}-${ev.date}`)}
				{@const dday = computeDdayBadge(ev.date)}
				<li class="flex items-center justify-between gap-3 px-4 py-2.5 transition hover:bg-slate-50">
					<div class="flex min-w-0 items-center gap-2.5">
						<span class="w-12 shrink-0 rounded-lg py-0.5 text-center font-mono text-[10px] font-black {dday.badgeClass}">
							{dday.label}
						</span>
						<div class="min-w-0">
							<div class="flex items-center gap-1.5">
								<span class="shrink-0 rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">
									{CATEGORY_LABELS[String(ev.category || '').toUpperCase()] || ev.category}
								</span>
								<span class="truncate text-xs font-bold text-slate-800 sm:text-sm">
									{ev.title}
								</span>
							</div>
						</div>
					</div>
					<span class="shrink-0 font-mono text-[11px] font-semibold text-slate-400">
						{ev.date.slice(5)}{ev.time && !ev.is_all_day ? ` ${ev.time}` : ''}
					</span>
				</li>
			{/each}
		</ul>
	{/if}
</section>
