<script lang="ts">
	/**
	 * BasicLandingView.svelte
	 * @description Lv.0~1 및 비로그인 기본 랜딩 뷰
	 */
	import { formatDateTime } from '$lib/utils';

	let {
		user,
		rankLevel,
		now
	}: {
		user: any;
		rankLevel: number;
		now: Date | null;
	} = $props();
</script>

<div class="flex flex-col items-start justify-between gap-6 border-b-4 border-slate-900 pb-10 md:flex-row md:items-end">
	<div class="space-y-3">
		<span class="inline-block rounded-full bg-slate-100 px-3 py-0.5 text-xs font-black text-slate-600">
			{user ? `기본 화면 · Lv.${rankLevel}` : '제주 라이브 통합 관제'}
		</span>
		<h1 class="text-5xl leading-none font-black tracking-tight text-slate-900 md:text-6xl">
			Jeju.Live <span class="text-blue-600">v5</span>
		</h1>
		<p class="max-w-lg text-sm leading-relaxed font-medium text-slate-600">
			{#if user}
				{user.real_name || user.username}님 환영합니다. 사내 공개 일정과 노선 현황을 확인하실 수 있습니다.
			{:else}
				제주 라이브 통합 운행·근태 관리 시스템입니다. 로그인하시면 권한에 맞는 개인화 화면을 바로 이용하실 수 있습니다.
			{/if}
		</p>
	</div>
	<div class="flex flex-col items-start gap-3 md:items-end">
		<div class="flex items-center gap-2">
			<span class="h-2.5 w-2.5 animate-pulse rounded-full bg-emerald-500"></span>
			<span class="font-mono text-xl font-black text-slate-900">
				{now ? formatDateTime(now).split(' ')[0] : '준비 완료'}
			</span>
		</div>
		{#if !user}
			<a href="/login" class="btn rounded-xl px-6 text-sm font-black btn-primary">
				로그인하기
			</a>
		{/if}
	</div>
</div>

<div class="grid grid-cols-1 gap-6 md:grid-cols-3">
	<a
		href="/v1/pages/schedule"
		class="group rounded-2xl border-2 border-slate-900 bg-white p-7 transition hover:bg-slate-900 hover:text-white"
	>
		<div class="flex items-center justify-between">
			<span class="text-3xl">🗓️</span>
			<span class="badge badge-sm font-bold">일정</span>
		</div>
		<h3 class="mt-6 text-xl font-black">업무 일정</h3>
		<p class="mt-1 text-xs opacity-60">공개 업무 일정 및 주요 안내</p>
	</a>

	<a
		href="/v1/pages/sgv4"
		class="group rounded-2xl border-2 border-slate-900 bg-white p-7 transition hover:bg-slate-900 hover:text-white"
	>
		<div class="flex items-center justify-between">
			<span class="text-3xl">🚍</span>
			<span class="badge badge-sm font-bold">노선도</span>
		</div>
		<h3 class="mt-6 text-xl font-black">202번 노선 시뮬레이션</h3>
		<p class="mt-1 text-xs opacity-60">버스 노선 실시간 운행 현황 보기</p>
	</a>

	<a
		href="/v1/pages/chart"
		class="group rounded-2xl border-2 border-slate-900 bg-white p-7 transition hover:bg-slate-900 hover:text-white"
	>
		<div class="flex items-center justify-between">
			<span class="text-3xl">📊</span>
			<span class="badge badge-sm font-bold">통계</span>
		</div>
		<h3 class="mt-6 text-xl font-black">데이터 시각화</h3>
		<p class="mt-1 text-xs opacity-60">운행·매출 통계 차트 데모</p>
	</a>
</div>
