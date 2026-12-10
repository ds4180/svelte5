<script lang="ts">
	/**
	 * DriverLandingView.svelte
	 * @description Lv.2 운전원 전용 랜딩 뷰 (당일·명일 배차 브리핑 + 빠른 링크)
	 */
	import { formatDateTime } from '$lib/utils';
	import { getCenteredSlideIndex, scrollCarouselTo } from '$lib/utils/carousel';
	import { DAYOFF_TYPE_LABELS, DRIVER_LINKS } from './landingData';
	import Icon from '@iconify/svelte';

	let {
		user,
		rankLevel,
		now,
		briefing,
		briefingLoaded,
		briefingError,
		onReloadBriefing
	}: {
		user: any;
		rankLevel: number;
		now: Date | null;
		briefing: any;
		briefingLoaded: boolean;
		briefingError: boolean;
		onReloadBriefing: () => void;
	} = $props();

	const DRIVER_CAROUSEL_COUNT = 2;
	let driverCarouselEl = $state<HTMLDivElement | null>(null);
	let driverSlideIndex = $state(0);

	const isTodayDayoff = $derived(Boolean(briefing?.today_dayoff));
	const isTodayWork = $derived(!isTodayDayoff && (briefing?.today_dispatches || []).length > 0);
	const firstTomorrowTrip = $derived((briefing?.tomorrow_dispatches || [])[0] ?? null);
	const isTomorrowOpen = $derived(Boolean(briefing?.is_preview_open ?? briefing?.is_after_17));
	const previewOpenTime = $derived(briefing?.preview_open_time || '17:00');

	const nextTodayTrip = $derived.by(() => {
		const list = briefing?.today_dispatches || [];
		if (!list.length) return null;
		const nowHHMM = briefing?.now_hhmm || '';
		return list.find((d: any) => (d.start_time || '') >= nowHHMM) || list[list.length - 1];
	});
</script>

<div class="flex flex-col justify-between gap-4 border-b-4 border-slate-900 pb-6 md:flex-row md:items-end">
	<div>
		<div class="mb-2 flex flex-wrap items-center gap-2">
			<span class="inline-block rounded-full bg-emerald-100 px-3 py-0.5 text-xs font-black text-emerald-800">
				기사 전용 브리핑 · Lv.{rankLevel}
			</span>
			{#if !briefingLoaded}
				<span class="inline-flex items-center gap-1 rounded-full px-3 py-0.5 text-xs font-black {briefingError ? 'bg-rose-100 text-rose-700' : 'bg-slate-200 text-slate-600'}">
					{briefingError ? '⚠️ 배차 브리핑 조회 실패' : '⏳ 배차 정보 확인 중...'}
				</span>
			{:else if isTodayDayoff}
				<span class="inline-flex items-center gap-1 rounded-full bg-amber-500 px-3 py-0.5 text-xs font-black text-white">
					🏖️ 오늘 휴무일 ({DAYOFF_TYPE_LABELS[briefing.today_dayoff.type] || briefing.today_dayoff.type})
				</span>
			{:else if isTodayWork}
				<span class="inline-flex items-center gap-1 rounded-full bg-blue-600 px-3 py-0.5 text-xs font-black text-white">
					🚌 오늘 근무일 ({briefing.today_dispatches.length}회 운행)
				</span>
			{:else}
				<span class="inline-flex items-center gap-1 rounded-full bg-slate-200 px-3 py-0.5 text-xs font-black text-slate-700">
					⏸️ 배차 대기 / 미배정
				</span>
			{/if}
		</div>
		<h1 class="text-3xl font-black text-slate-900 md:text-4xl">
			{user?.real_name || user?.username} 기사님, 안전 운행하세요
		</h1>
	</div>
	<div class="text-left md:text-right">
		<span class="block text-xs font-bold text-slate-400">오늘 날짜</span>
		<span class="font-mono text-xl font-black text-slate-900">
			{briefing?.today || (now ? formatDateTime(now).split(' ')[0] : '-')}
		</span>
	</div>
</div>

<!-- 당일 & 명일(17시 이후) 근무일/휴무일 브리핑 카드 2개 (모바일 가로 스와이프 슬라이드) -->
<div>
	<div
		bind:this={driverCarouselEl}
		onscroll={() => (driverSlideIndex = getCenteredSlideIndex(driverCarouselEl))}
		class="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:grid lg:grid-cols-2 lg:gap-5 lg:overflow-visible lg:pb-0"
	>
		<!-- 당일 근무 / 휴무 안내 -->
		<div
			class="w-[90%] shrink-0 snap-center rounded-3xl border-2 p-6 shadow-md sm:w-[82%] lg:w-auto {isTodayDayoff
				? 'border-amber-400 bg-amber-50/50'
				: 'border-slate-900 bg-white'}"
		>
			<div class="mb-4 flex items-center justify-between">
				<span
					class="badge font-bold {!briefingLoaded
						? 'badge-ghost'
						: isTodayDayoff
							? 'border-none bg-amber-500 text-white'
							: isTodayWork
								? 'badge-primary'
								: 'badge-ghost'}"
				>
					{!briefingLoaded
						? (briefingError ? '조회 실패' : '확인 중...')
						: isTodayDayoff
							? '오늘 · 휴무일'
							: isTodayWork
								? '오늘 · 근무일'
								: '오늘 · 배차 없음'}
				</span>
				<span class="font-mono text-xs font-bold text-slate-400">
					기준 {briefing?.now_hhmm || '--:--'}
				</span>
			</div>

			{#if !briefingLoaded}
				{#if briefingError}
					<p class="text-lg font-black text-rose-700">배차 정보를 불러오지 못했습니다.</p>
					<button
						type="button"
						onclick={onReloadBriefing}
						class="mt-3 rounded-xl bg-rose-600 px-4 py-2 text-xs font-black text-white hover:bg-rose-700"
					>
						다시 불러오기
					</button>
				{:else}
					<p class="text-lg font-black text-slate-400">오늘의 배차·휴무 정보를 확인하고 있습니다...</p>
				{/if}
			{:else if isTodayDayoff}
				<p class="text-2xl font-black tracking-tight text-amber-900 md:text-3xl">
					오늘은 승인된 <span class="text-amber-600">{DAYOFF_TYPE_LABELS[briefing.today_dayoff.type] || briefing.today_dayoff.type}</span> 휴무일입니다.
				</p>
				{#if briefing.today_dayoff.memo}
					<p class="mt-2 text-sm font-bold text-amber-800/80">
						사유: {briefing.today_dayoff.memo}
					</p>
				{/if}
				<p class="mt-1 text-xs font-medium text-amber-700/80">
					충분한 휴식을 취하시고, 내일 배차는 {briefing?.preview_open_time || '17:00'} 이후 아래 우측 카드에서 확인하세요.
				</p>
			{:else if nextTodayTrip}
				<p class="text-2xl font-black tracking-tight text-slate-900 md:text-3xl">
					{nextTodayTrip.start_location} · {nextTodayTrip.route_name}번
					<span class="text-blue-600">{nextTodayTrip.start_time} 출발</span>
				</p>
				<p class="mt-2 text-sm font-bold text-slate-600">
					배정 차량: <span class="font-mono text-slate-900">{nextTodayTrip.vehicle_no}호</span>
					· 도착지: {nextTodayTrip.end_location} ({nextTodayTrip.end_time || '-'})
				</p>
			{:else}
				<p class="text-xl font-black text-slate-700">오늘 배정된 운행 일정이 없습니다.</p>
				<p class="mt-1 text-xs font-medium text-slate-400">휴무이거나 배차 확정 대기 중입니다.</p>
			{/if}

			{#if !isTodayDayoff && (briefing?.today_dispatches || []).length > 0}
				<div class="mt-5 space-y-2 border-t border-slate-100 pt-4">
					<span class="block text-xs font-bold text-slate-400">오늘 전체 운행 ({briefing.today_dispatches.length}회)</span>
					<div class="space-y-1.5">
						{#each briefing.today_dispatches as item (item.id)}
							<div class="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-xs font-bold">
								<span>
									<span class="font-mono text-blue-600">{item.start_time}</span>
									· {item.start_location} → {item.end_location} ({item.route_name}번)
								</span>
								<span class="font-mono text-slate-600">{item.vehicle_no}호</span>
							</div>
						{/each}
					</div>
				</div>
			{/if}
		</div>

		<!-- 명일 근무 / 휴무 안내 -->
		<div
			class="w-[90%] shrink-0 snap-center rounded-3xl border-2 p-6 shadow-md sm:w-[82%] lg:w-auto {isTomorrowOpen && (firstTomorrowTrip || briefing?.tomorrow_dayoff)
				? 'border-amber-500 bg-amber-50/60'
				: 'border-slate-200 bg-slate-50'}"
		>
			<div class="mb-4 flex items-center justify-between">
				<span
					class="badge font-bold {isTomorrowOpen
						? 'bg-amber-500 text-white border-none'
						: 'badge-ghost'}"
				>
					내일 근무 · 휴무 ({previewOpenTime} 이후)
				</span>
				<span class="font-mono text-xs font-bold text-slate-500">
					{briefing?.tomorrow || '내일'}
				</span>
			</div>

			{#if !isTomorrowOpen}
				{#if briefing?.is_preview_paused}
					<p class="text-lg font-black text-slate-700">배차 예고가 일시 중지되었습니다.</p>
					<p class="mt-1 text-xs font-medium text-slate-500">
						{briefing?.preview_reason || '관리자가 명일 배차를 준비 중입니다.'}
					</p>
				{:else}
					<p class="text-lg font-black text-slate-700">명일 배차는 {previewOpenTime} 이후 표시됩니다.</p>
					<p class="mt-1 text-xs font-medium text-slate-500">
						배차 확정 후 {previewOpenTime}부터 내일 근무일/휴무일 및 첫 출발 시각을 확인할 수 있습니다.
					</p>
				{/if}
			{:else if briefing?.tomorrow_dayoff}
				<p class="text-2xl font-black tracking-tight text-amber-900 md:text-3xl">
					내일은 <span class="text-amber-600">{DAYOFF_TYPE_LABELS[briefing.tomorrow_dayoff.type] || briefing.tomorrow_dayoff.type}</span> 휴무일입니다.
				</p>
				<p class="mt-2 text-xs font-bold text-amber-800/80">
					승인 확정된 휴무 일정이 등록되어 있습니다.
				</p>
			{:else if firstTomorrowTrip}
				<p class="text-2xl font-black tracking-tight text-slate-900 md:text-3xl">
					내일 근무일 · <span class="text-amber-700">{firstTomorrowTrip.vehicle_no}호</span>
					{firstTomorrowTrip.start_time}
				</p>
				<p class="mt-2 text-sm font-bold text-slate-700">
					{firstTomorrowTrip.start_location} · {firstTomorrowTrip.route_name}번 출발
					(총 {briefing.tomorrow_dispatches.length}회)
				</p>
			{:else}
				<p class="text-lg font-black text-slate-700">내일 배정된 근무가 없습니다.</p>
				<p class="mt-1 text-xs font-medium text-slate-500">휴무 또는 배차 대기 상태입니다.</p>
			{/if}
		</div>
	</div>
	<div class="mt-2 flex items-center justify-center gap-1.5 lg:hidden" aria-label="브리핑 카드 페이지 표시">
		{#each Array.from({ length: DRIVER_CAROUSEL_COUNT }, (_, i) => i) as dotIdx (dotIdx)}
			<button
				type="button"
				onclick={() => scrollCarouselTo(driverCarouselEl, dotIdx)}
				aria-label={`${dotIdx + 1}번 카드로 이동`}
				class="h-1.5 rounded-full transition-all {driverSlideIndex === dotIdx
					? 'w-5 bg-slate-900'
					: 'w-1.5 bg-slate-300'}"
			></button>
		{/each}
	</div>
</div>

<!-- 운행 관련 빠른 링크 -->
<div class="space-y-3">
	<h2 class="text-sm font-black text-slate-500">운행 관련 빠른 이동</h2>
	<div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
		{#each DRIVER_LINKS as link (link.href)}
			<a
				href={link.href}
				class="group flex flex-col justify-between rounded-2xl border-2 border-slate-200 bg-white p-5 transition hover:border-slate-900 hover:shadow-md"
			>
				<div class="flex items-center justify-between">
					<Icon icon={link.icon} class="text-3xl text-blue-600" />
					<span class="badge badge-sm font-bold badge-outline">{link.badge}</span>
				</div>
				<div class="mt-5">
					<h3 class="text-base font-black text-slate-900 group-hover:text-blue-600">{link.title}</h3>
					<p class="mt-1 text-xs font-medium text-slate-500">{link.desc}</p>
				</div>
			</a>
		{/each}
	</div>
</div>
