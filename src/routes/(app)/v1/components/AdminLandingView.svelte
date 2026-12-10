<script lang="ts">
	/**
	 * AdminLandingView.svelte
	 * @description Lv.8~9 관리자 전용 통합 관제 랜딩 뷰 (상단 3종 차트 + 미니 칸반 보드 + 바로가기)
	 */
	import { formatDateTime } from '$lib/utils';
	import { getCenteredSlideIndex, scrollCarouselTo } from '$lib/utils/carousel';
	import { miniappStore } from '$lib/runes/miniapps.svelte';
	import Chart from '$lib/components/Chart.svelte';
	import { ADMIN_LINKS, DRIVER_LINKS } from './landingData';
	import Icon from '@iconify/svelte';

	let {
		user,
		rankLevel,
		now,
		dispatchWorkRates,
		dispatchWorkRatesError,
		onReloadWorkRates
	}: {
		user: any;
		rankLevel: number;
		now: Date | null;
		dispatchWorkRates: any[] | null;
		dispatchWorkRatesError: boolean;
		onReloadWorkRates: () => void;
	} = $props();

	const ADMIN_CAROUSEL_COUNT = 3;
	let adminCarouselEl = $state<HTMLDivElement | null>(null);
	let adminSlideIndex = $state(0);

	const kanbanData = $derived.by(() => {
		const ready = miniappStore.itemsLoaded;
		const raw = miniappStore.items || [];
		const pending = raw.filter((i) => i.status === 'PENDING');
		const ongoing = raw.filter((i) => i.status === 'ONGOING');
		const completed = raw.filter((i) => i.status === 'COMPLETED' || i.status === 'READ');
		const total = pending.length + ongoing.length + completed.length;
		const rate = !ready ? null : total > 0 ? Math.round((completed.length / total) * 100) : 100;
		return { ready, pending, ongoing, completed, total, rate };
	});

	const rateChartData = $derived.by(() => {
		const pCount = kanbanData.pending.length;
		const oCount = kanbanData.ongoing.length;
		const cCount = kanbanData.completed.length;
		const hasAny = kanbanData.ready && pCount + oCount + cCount > 0;
		return {
			labels: ['처리 완료', '처리 중', '접수 대기'],
			datasets: [
				{
					data: hasAny ? [cCount, oCount, pCount] : [1, 0, 0],
					backgroundColor: hasAny ? ['#10b981', '#3b82f6', '#f43f5e'] : ['#e2e8f0', '#e2e8f0', '#e2e8f0'],
					borderWidth: 0
				}
			]
		};
	});

	const rateChartOptions = {
		responsive: true,
		maintainAspectRatio: false,
		cutout: '70%',
		plugins: {
			legend: {
				position: 'bottom' as const,
				labels: { boxWidth: 10, font: { size: 11, weight: 'bold' as const } }
			}
		}
	};

	const dispatchWorkRateChartData = $derived.by(() => {
		const items = Array.isArray(dispatchWorkRates) ? dispatchWorkRates : [];
		return {
			labels: items.map((d) => d.label),
			datasets: [
				{
					label: '배차 작업률 (%)',
					data: items.map((d) => Number(d.rate ?? 0)),
					backgroundColor: items.map((d) => {
						const r = Number(d.rate ?? 0);
						if (r >= 90) return '#10b981';
						if (r >= 50) return '#2563eb';
						if (r > 0) return '#f59e0b';
						return '#cbd5e1';
					}),
					borderRadius: 6
				}
			]
		};
	});

	const dispatchWorkRateChartOptions = $derived.by(() => {
		const items = Array.isArray(dispatchWorkRates) ? dispatchWorkRates : [];
		return {
			responsive: true,
			maintainAspectRatio: false,
			plugins: {
				legend: { display: false },
				tooltip: {
					callbacks: {
						label: (ctx: any) => {
							const item = items[ctx.dataIndex];
							if (!item) return `${ctx.parsed.y}%`;
							return ` ${item.rate}% (${item.assigned}/${item.total}대) · ${item.date}`;
						}
					}
				}
			},
			scales: {
				y: {
					beginAtZero: true,
					min: 0,
					max: 100,
					ticks: {
						stepSize: 25,
						font: { size: 10 },
						callback: (v: any) => `${v}%`
					}
				},
				x: { ticks: { font: { size: 10, weight: 'bold' as const } }, grid: { display: false } }
			}
		};
	});

	const categoryChartData = $derived.by(() => ({
		labels: ['비디오 확인', '만차 신고', '습득물', '지시·메시지'],
		datasets: [
			{
				label: '미처리 건수',
				data: [2, 3, 1, miniappStore.counts.INSTRUCTION + miniappStore.counts.MESSAGE],
				backgroundColor: ['#f43f5e', '#f59e0b', '#3b82f6', '#8b5cf6'],
				borderRadius: 6
			}
		]
	}));

	const categoryChartOptions = {
		indexAxis: 'y' as const,
		responsive: true,
		maintainAspectRatio: false,
		plugins: { legend: { display: false } },
		scales: {
			x: { beginAtZero: true, ticks: { precision: 0, font: { size: 10 } } },
			y: { ticks: { font: { size: 11, weight: 'bold' as const } }, grid: { display: false } }
		}
	};
</script>

<div class="flex flex-col justify-between gap-3 border-b-4 border-slate-900 pb-4 md:flex-row md:items-end">
	<div>
		<span class="mb-1 inline-block rounded-full bg-slate-900 px-3 py-0.5 text-xs font-black text-emerald-400">
			최고 · 시스템 관제 모드 · Lv.{rankLevel}
		</span>
		<h1 class="text-3xl font-black text-slate-900 md:text-4xl">
			{user?.real_name || user?.username}님, 통합 관제 센터
		</h1>
	</div>
	<div class="flex items-center gap-3">
		{#if kanbanData.ready}
			<span class="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-black text-slate-700">
				요청 처리율 <span class="ml-1 text-base text-blue-600">{kanbanData.rate}%</span>
			</span>
		{:else if miniappStore.error}
			<button
				type="button"
				onclick={() => miniappStore.refresh()}
				class="rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-black text-rose-700 hover:bg-rose-100"
			>
				집계 실패 · 다시 시도
			</button>
		{:else}
			<span class="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-black text-slate-400">
				요청 처리율 <span class="ml-1 text-base">--%</span>
			</span>
		{/if}
		<span class="font-mono text-lg font-black text-slate-700">
			{now ? formatDateTime(now).split(' ')[0] : '-'}
		</span>
	</div>
</div>

<!-- 📊 1. 상단 3대 관제 그래프 -->
<div>
	<div
		bind:this={adminCarouselEl}
		onscroll={() => (adminSlideIndex = getCenteredSlideIndex(adminCarouselEl))}
		class="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:grid lg:grid-cols-3 lg:overflow-visible lg:pb-0"
	>
		<!-- 그래프 1: 전체 요청 처리율 -->
		<div class="w-[88%] shrink-0 snap-center min-w-0 overflow-hidden rounded-2xl border-2 border-slate-200 bg-white p-4 shadow-xs sm:w-[76%] lg:w-auto">
			<div class="mb-2 flex items-center justify-between">
				<h2 class="text-sm font-black text-slate-900">전체 요청 처리율</h2>
				{#if kanbanData.ready}
					<span class="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-black text-emerald-700">
						완료 {kanbanData.completed.length} / 총 {kanbanData.total}건
					</span>
				{:else if miniappStore.error}
					<button
						type="button"
						onclick={() => miniappStore.refresh()}
						class="rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-black text-rose-700 hover:bg-rose-100"
					>
						재시도
					</button>
				{:else}
					<span class="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-black text-slate-400">
						집계 중...
					</span>
				{/if}
			</div>
			<div class="relative h-48 w-full overflow-hidden">
				{#if kanbanData.ready}
					<Chart
						type="doughnut"
						data={rateChartData}
						options={rateChartOptions}
						containerClass="relative h-48 w-full"
						ariaLabel="전체 요청 처리율"
					/>
				{/if}
				<div class="pointer-events-none absolute inset-0 flex flex-col items-center justify-center pb-6">
					{#if kanbanData.ready}
						<span class="text-2xl font-black text-slate-900">{kanbanData.rate}%</span>
						<span class="text-[10px] font-bold text-slate-400">처리율</span>
					{:else if miniappStore.error}
						<span class="text-sm font-black text-rose-600">조회 실패</span>
						<span class="text-[10px] font-bold text-slate-400">데이터 미확정</span>
					{:else}
						<span class="text-xl font-black text-slate-400">--%</span>
						<span class="text-[10px] font-bold text-slate-400">로딩 중</span>
					{/if}
				</div>
			</div>
		</div>

		<!-- 그래프 2: 향후 10일 배차 작업률 -->
		<div class="w-[88%] shrink-0 snap-center min-w-0 overflow-hidden rounded-2xl border-2 border-slate-200 bg-white p-4 shadow-xs sm:w-[76%] lg:w-auto">
			<div class="mb-2 flex items-center justify-between">
				<h2 class="text-sm font-black text-slate-900">배차 작업률</h2>
				<span class="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-black text-blue-700">
					D+1 ~ D+10{dispatchWorkRates?.[0]?.is_mock ? ' (예시)' : ''}
				</span>
			</div>
			<div class="h-48 w-full overflow-hidden">
				{#if Array.isArray(dispatchWorkRates) && dispatchWorkRates.length > 0}
					<Chart
						type="bar"
						data={dispatchWorkRateChartData}
						options={dispatchWorkRateChartOptions}
						containerClass="relative h-48 w-full"
						ariaLabel="D+1부터 D+10일까지 배차 작업률"
					/>
				{:else if dispatchWorkRatesError}
					<div class="flex h-full flex-col items-center justify-center gap-2 text-center">
						<span class="text-xs font-bold text-rose-600">배차 작업률을 불러오지 못했습니다.</span>
						<button
							type="button"
							onclick={onReloadWorkRates}
							class="rounded-lg bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700 hover:bg-slate-200"
						>
							다시 시도
						</button>
					</div>
				{:else}
					<div class="flex h-full items-center justify-center text-xs font-bold text-slate-400">
						배차 작업률 집계 중...
					</div>
				{/if}
			</div>
		</div>

		<!-- 그래프 3: 요청 유형별 미처리 분포 -->
		<div class="w-[88%] shrink-0 snap-center min-w-0 overflow-hidden rounded-2xl border-2 border-slate-200 bg-white p-4 shadow-xs sm:w-[76%] lg:w-auto">
			<div class="mb-2 flex items-center justify-between">
				<h2 class="text-sm font-black text-slate-900">현장 요청 · 지시 분포</h2>
				<span class="rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-black text-rose-700">
					대기 {miniappStore.counts.TOTAL}건
				</span>
			</div>
			<div class="h-48 w-full overflow-hidden">
				{#if miniappStore.countsLoaded}
					<Chart
						type="bar"
						data={categoryChartData}
						options={categoryChartOptions}
						containerClass="relative h-48 w-full"
						ariaLabel="현장 요청 지시 분포"
					/>
				{:else if miniappStore.error}
					<div class="flex h-full flex-col items-center justify-center gap-2 text-center">
						<span class="text-xs font-bold text-rose-600">현황 데이터를 불러오지 못했습니다.</span>
						<button
							type="button"
							onclick={() => miniappStore.refresh()}
							class="rounded-lg bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700 hover:bg-slate-200"
						>
							다시 시도
						</button>
					</div>
				{:else}
					<div class="flex h-full items-center justify-center text-xs font-bold text-slate-400">
						요청 분포 집계 중...
					</div>
				{/if}
			</div>
		</div>
	</div>
	<div class="mt-2 flex items-center justify-center gap-1.5 lg:hidden" aria-label="관제 차트 페이지 표시">
		{#each Array.from({ length: ADMIN_CAROUSEL_COUNT }, (_, i) => i) as dotIdx (dotIdx)}
			<button
				type="button"
				onclick={() => scrollCarouselTo(adminCarouselEl, dotIdx)}
				aria-label={`${dotIdx + 1}번 차트로 이동`}
				class="h-1.5 rounded-full transition-all {adminSlideIndex === dotIdx
					? 'w-5 bg-slate-900'
					: 'w-1.5 bg-slate-300'}"
			></button>
		{/each}
	</div>
</div>

<!-- 📋 2. 요청 처리 미니 칸반 보드 -->
<div class="space-y-2.5">
	<div class="flex items-center justify-between">
		<div class="flex items-center gap-2">
			<h2 class="text-base font-black text-slate-900">요청 · 지시 처리 칸반 보드</h2>
			<span class="text-xs font-bold text-slate-400">원클릭 상태 전환</span>
		</div>
		<button
			type="button"
			onclick={() => miniappStore.refresh()}
			disabled={miniappStore.loading}
			class="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1 text-xs font-bold text-slate-600 hover:bg-slate-50"
		>
			<Icon icon="solar:restart-bold" class="text-sm {miniappStore.loading ? 'animate-spin' : ''}" />
			<span>새로고침</span>
		</button>
	</div>

	<div class="grid grid-cols-1 gap-3 lg:grid-cols-3">
		<div class="rounded-2xl border-2 border-rose-200 bg-rose-50/40 p-3.5">
			<div class="mb-2.5 flex items-center justify-between">
				<span class="text-xs font-black text-rose-700">🔴 접수 대기</span>
				<span class="rounded-full bg-rose-600 px-2 py-0.5 text-[11px] font-black text-white">
					{kanbanData.pending.length}
				</span>
			</div>
			<div class="space-y-2">
				{#each kanbanData.pending.slice(0, 4) as item (item.id)}
					<div class="rounded-xl border border-rose-200 bg-white p-3 shadow-2xs">
						<div class="truncate text-sm font-black text-slate-900">{item.title || item.content}</div>
						<div class="mt-1 flex items-center justify-between text-[11px] font-bold text-slate-400">
							<span>{item.sender_name || '시스템'}</span>
							<div class="flex gap-1">
								<button
									type="button"
									onclick={() => miniappStore.updateItem(item.id, { status: 'ONGOING' })}
									class="rounded-lg bg-blue-50 px-2 py-0.5 text-blue-700 hover:bg-blue-600 hover:text-white"
								>
									진행
								</button>
								<button
									type="button"
									onclick={() => miniappStore.updateItem(item.id, { is_done: true })}
									class="rounded-lg bg-emerald-50 px-2 py-0.5 text-emerald-700 hover:bg-emerald-600 hover:text-white"
								>
									완료
								</button>
							</div>
						</div>
					</div>
				{:else}
					<div class="rounded-xl border border-dashed border-rose-200 bg-white/60 py-6 text-center text-xs font-bold text-slate-400">
						대기 중인 요청 없음
					</div>
				{/each}
			</div>
		</div>

		<div class="rounded-2xl border-2 border-blue-200 bg-blue-50/40 p-3.5">
			<div class="mb-2.5 flex items-center justify-between">
				<span class="text-xs font-black text-blue-700">🔵 처리 중</span>
				<span class="rounded-full bg-blue-600 px-2 py-0.5 text-[11px] font-black text-white">
					{kanbanData.ongoing.length}
				</span>
			</div>
			<div class="space-y-2">
				{#each kanbanData.ongoing.slice(0, 4) as item (item.id)}
					<div class="rounded-xl border border-blue-200 bg-white p-3 shadow-2xs">
						<div class="truncate text-sm font-black text-slate-900">{item.title || item.content}</div>
						<div class="mt-1 flex items-center justify-between text-[11px] font-bold text-slate-400">
							<span>{item.sender_name || '시스템'}</span>
							<button
								type="button"
								onclick={() => miniappStore.updateItem(item.id, { is_done: true })}
								class="rounded-lg bg-emerald-50 px-2 py-0.5 text-emerald-700 hover:bg-emerald-600 hover:text-white"
							>
								완료 처리
							</button>
						</div>
					</div>
				{:else}
					<div class="rounded-xl border border-dashed border-blue-200 bg-white/60 py-6 text-center text-xs font-bold text-slate-400">
						진행 중인 요청 없음
					</div>
				{/each}
			</div>
		</div>

		<div class="rounded-2xl border-2 border-emerald-200 bg-emerald-50/40 p-3.5">
			<div class="mb-2.5 flex items-center justify-between">
				<span class="text-xs font-black text-emerald-700">🟢 처리 완료</span>
				<span class="rounded-full bg-emerald-600 px-2 py-0.5 text-[11px] font-black text-white">
					{kanbanData.completed.length}
				</span>
			</div>
			<div class="space-y-2">
				{#each kanbanData.completed.slice(0, 4) as item (item.id)}
					<div class="rounded-xl border border-emerald-200 bg-white p-3 opacity-85 shadow-2xs">
						<div class="truncate text-sm font-bold text-slate-700 line-through decoration-emerald-400">
							{item.title || item.content}
						</div>
						<div class="mt-1 flex items-center justify-between text-[11px] font-bold text-slate-400">
							<span>{item.sender_name || '시스템'}</span>
							<button
								type="button"
								onclick={() => miniappStore.updateItem(item.id, { is_done: false })}
								class="rounded-lg bg-slate-100 px-2 py-0.5 text-slate-600 hover:bg-slate-200"
							>
								되돌리기
							</button>
						</div>
					</div>
				{:else}
					<div class="rounded-xl border border-dashed border-emerald-200 bg-white/60 py-6 text-center text-xs font-bold text-slate-400">
						완료된 내역 없음
					</div>
				{/each}
			</div>
		</div>
	</div>
</div>

<!-- 3. 관리자 & 현장 메뉴 바로가기 -->
<div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
	{#each ADMIN_LINKS as link (link.href)}
		<a
			href={link.href}
			class="group flex flex-col justify-between rounded-2xl border-2 border-slate-900 bg-white p-4 transition hover:bg-slate-900 hover:text-white"
		>
			<div class="flex items-center justify-between">
				<Icon icon={link.icon} class="text-2xl text-indigo-600 group-hover:text-emerald-400" />
				<span class="badge badge-sm font-bold">{link.badge}</span>
			</div>
			<div class="mt-3">
				<h3 class="text-base font-black">{link.title}</h3>
				<p class="mt-0.5 text-xs opacity-70">{link.desc}</p>
			</div>
		</a>
	{/each}
</div>

<div class="space-y-3">
	<h2 class="text-sm font-black text-slate-500">현장 서비스 바로가기</h2>
	<div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
		{#each DRIVER_LINKS as link (link.href)}
			<a
				href={link.href}
				class="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-slate-900"
			>
				<Icon icon={link.icon} class="text-2xl text-blue-600" />
				<div>
					<div class="text-sm font-black text-slate-900">{link.title}</div>
					<div class="text-xs text-slate-500">{link.desc}</div>
				</div>
			</a>
		{/each}
	</div>
</div>
