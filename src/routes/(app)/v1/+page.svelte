<script>
	/**
	 * @file v1/+page.svelte (직급·역할별 맞춤형 /v1 랜딩 페이지 오케스트레이터)
	 * @description 비회원(BASIC) / 운전원(DRIVER) / 사무직(OFFICE) / 관리자(ADMIN)별 맞춤 랜딩 뷰 위임
	 */
	import { onMount, untrack } from 'svelte';
	import { fastApi } from '$lib/api';
	import { customGetMyDispatchBriefing } from '$lib/api/custom';
	import { miniappStore } from '$lib/runes/miniapps.svelte';
	import DriverLandingView from './components/DriverLandingView.svelte';
	import AdminLandingView from './components/AdminLandingView.svelte';
	import OfficeLandingView from './components/OfficeLandingView.svelte';
	import BasicLandingView from './components/BasicLandingView.svelte';
	import OfficeAttendanceSection from './components/OfficeAttendanceSection.svelte';

	let { data } = $props();

	let now = $state(/** @type {Date | null} */ (null));
	let briefing = $state(/** @type {any} */ (null));
	let briefingLoaded = $state(false);
	let briefingLoading = $state(false);
	let briefingError = $state(false);

	let dispatchWorkRates = $state(/** @type {any[] | null} */ (null));
	let dispatchWorkRatesLoading = $state(false);
	let dispatchWorkRatesError = $state(false);

	$effect.pre(() => {
		if (data?.dispatchBriefing) {
			briefing = data.dispatchBriefing;
			briefingLoaded = true;
			briefingError = false;
		}
	});

	$effect.pre(() => {
		if (data?.initialMiniappSummary) {
			untrack(() => miniappStore.hydrateSummary(data.initialMiniappSummary));
		}
	});

	$effect.pre(() => {
		if (Array.isArray(data?.initialDispatchWorkRates)) {
			dispatchWorkRates = data.initialDispatchWorkRates;
			dispatchWorkRatesError = false;
		}
	});

	let user = $derived(data?.user ?? null);
	let rankLevel = $derived(Number(user?.rank_level ?? 0));

	/**
	 * 랭크 기반 4단계 랜딩 분기:
	 * - Lv.0, 1 (또는 비로그인): BASIC
	 * - Lv.2: DRIVER
	 * - Lv.3~7: OFFICE
	 * - Lv.8, 9: ADMIN
	 */
	let userRole = $derived.by(() => {
		if (!user || rankLevel <= 1) return 'BASIC';
		if (rankLevel === 2) return 'DRIVER';
		if (rankLevel >= 8) return 'ADMIN';
		return 'OFFICE';
	});

	async function loadDispatchWorkRates() {
		if (dispatchWorkRatesLoading) return;
		dispatchWorkRatesLoading = true;
		dispatchWorkRatesError = false;
		try {
			for (let attempt = 0; attempt < 2; attempt++) {
				try {
					const res = await fastApi('GET', '/api/v1/admin/dispatch/work-rates?days=10', {}, { offline: false });
					if (Array.isArray(res)) {
						dispatchWorkRates = res;
						dispatchWorkRatesError = false;
						return;
					}
				} catch {
					// 1회 재시도 후 실패 처리
				}
				if (attempt === 0) {
					await new Promise((r) => setTimeout(r, 1200));
				}
			}
			dispatchWorkRatesError = true;
		} finally {
			dispatchWorkRatesLoading = false;
		}
	}

	async function loadDriverBriefing() {
		if (briefingLoading) return;
		briefingLoading = true;
		briefingError = false;
		for (let attempt = 0; attempt < 2; attempt++) {
			try {
				const res = await customGetMyDispatchBriefing();
				briefing = res;
				briefingLoaded = true;
				briefingError = false;
				briefingLoading = false;
				return;
			} catch {
				if (attempt === 0) {
					await new Promise((r) => setTimeout(r, 1200));
				}
			}
		}
		briefingError = true;
		briefingLoading = false;
	}

	onMount(() => {
		now = new Date();
	});

	$effect(() => {
		if (rankLevel >= 8 && dispatchWorkRates === null && !dispatchWorkRatesLoading && !dispatchWorkRatesError) {
			untrack(() => loadDispatchWorkRates());
		}
	});

	$effect(() => {
		if (user && userRole === 'DRIVER' && !briefingLoaded && !briefingLoading && !briefingError) {
			untrack(() => loadDriverBriefing());
		}
	});

	$effect(() => {
		if (user && (userRole === 'OFFICE' || userRole === 'ADMIN') && !miniappStore.itemsLoaded && !miniappStore.loading) {
			untrack(() => miniappStore.ensureSummaryLoaded(true));
		}
	});
</script>

<div class="mx-auto max-w-6xl space-y-6 font-['Noto_Sans_KR','Outfit',sans-serif] text-slate-900 md:space-y-8">
	{#if userRole === 'DRIVER'}
		<DriverLandingView
			{user}
			{rankLevel}
			{now}
			{briefing}
			{briefingLoaded}
			{briefingError}
			onReloadBriefing={loadDriverBriefing}
		/>
	{:else if userRole === 'ADMIN'}
		<AdminLandingView
			{user}
			{rankLevel}
			{now}
			{dispatchWorkRates}
			{dispatchWorkRatesError}
			onReloadWorkRates={loadDispatchWorkRates}
		/>
	{:else if userRole === 'OFFICE'}
		<OfficeLandingView {user} {rankLevel} {now} />
	{:else}
		<BasicLandingView {user} {rankLevel} {now} />
	{/if}

	{#if user && rankLevel >= 2}
		<OfficeAttendanceSection />
	{/if}
</div>
