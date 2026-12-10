<script lang="ts">
	/**
	 * @file (app)/v1/admin/route_master/+page.svelte
	 * @description 노선 마스터 관리 (서비스 앱형 3단계 구조)
	 *              1. 노선 정의 (Route Definition)
	 *              2. 로번 생성 (Append-Only 날짜별 과거/현재/미래 이력 관리)
	 *              3. 구간 시간 입력 (노선별 구간 및 소요 시간 관리)
	 */
	import { onMount } from 'svelte';
	import {
		adminGetRouteMasters,
		adminCreateRouteMaster,
		adminUpdateRouteMaster,
		adminDeleteRouteMaster,
		adminAppendRouteRoster,
		adminGetRouteSegments,
		adminSaveRouteSegments
	} from '$lib/api/admin';
	import { getSiteTitle } from '$lib/config/site';
	import { toast } from '$lib/runes/toast.svelte';
	import { formatDate } from '$lib/utils';
	import { formatApiError } from '$lib/utils/error';
	import Icon from '@iconify/svelte';
	import RouteDefinitionTab from './components/RouteDefinitionTab.svelte';
	import RouteDefinitionModal, { type RouteFormData } from './components/RouteDefinitionModal.svelte';
	import RosterHistoryTab from './components/RosterHistoryTab.svelte';
	import type { AppendRosterFormData } from './components/RosterAppendForm.svelte';
	import RouteSegmentsTab from './components/RouteSegmentsTab.svelte';

	let routeMasters = $state<any[]>([]);
	let allSegments = $state<any[]>([]);
	let loading = $state(true);
	let activeTab = $state<'routes' | 'rosters' | 'segments'>('routes');

	// 선택된 노선명 (탭 2, 탭 3 공통 기준)
	let selectedRouteName = $state('');

	// 탭 1: 노선 정의 검색/필터 및 모달
	let routeSearch = $state('');
	let filterType = $state('ALL'); // ALL | REGULAR | TEMPORARY
	let showRouteModal = $state(false);
	let editingRouteMasterId = $state<number | null>(null);
	let routeForm = $state<RouteFormData>({
		route_name: '',
		route_type: 'REGULAR',
		start_date: new Date().toISOString().slice(0, 10),
		vehicle_count: 2,
		start_turn_seq: 1,
		is_regular_duty: false
	});

	// 탭 2: 로번 생성 (Append-Only) 상태
	let showAppendForm = $state(false);
	let appendForm = $state<AppendRosterFormData>({
		route_type: 'REGULAR',
		start_date: new Date().toISOString().slice(0, 10),
		end_date: '',
		vehicle_count: 2,
		start_turn_seq: 1,
		version: '',
		is_regular_duty: false
	});
	let appendTimetables = $state<any[]>([]);
	let appending = $state(false);

	// 탭 3: 구간 시간 입력 상태
	let segmentRows = $state<any[]>([]);
	let savingSegments = $state(false);

	// --- [파생 상태] ---
	const uniqueRoutes = $derived.by(() => {
		const grouped: Record<string, any[]> = {};
		for (const m of routeMasters) {
			if (!grouped[m.route_name]) grouped[m.route_name] = [];
			grouped[m.route_name].push(m);
		}
		const today = new Date().toISOString().slice(0, 10);
		return Object.entries(grouped)
			.map(([name, versions]) => {
				const sorted = [...versions].sort((a, b) =>
					(a.start_date || '').localeCompare(b.start_date || '')
				);
				const active =
					sorted.find((v) => v.start_date <= today && (!v.end_date || v.end_date >= today)) ||
					sorted[sorted.length - 1];
				const segCount = allSegments.filter((s) => s.route_name === name).length;
				return {
					route_name: name,
					route_type: active?.route_type || 'REGULAR',
					is_regular_duty: Boolean(active?.is_regular_duty),
					active_version: active,
					versions: sorted,
					version_count: sorted.length,
					segment_count: segCount
				};
			})
			.sort((a, b) => a.route_name.localeCompare(b.route_name, 'ko'));
	});

	const filteredRoutes = $derived(
		uniqueRoutes.filter((r) => {
			if (filterType !== 'ALL' && r.route_type !== filterType) return false;
			if (
				routeSearch.trim() &&
				!r.route_name.toLowerCase().includes(routeSearch.trim().toLowerCase())
			) {
				return false;
			}
			return true;
		})
	);

	// --- [로번 행 수 동기화] ---
	$effect(() => {
		const count = Math.max(0, Number(appendForm.vehicle_count) || 0);
		if (appendTimetables.length < count) {
			const last = appendTimetables[appendTimetables.length - 1];
			while (appendTimetables.length < count) {
				appendTimetables.push({
					seq: appendTimetables.length + 1,
					start_time: last?.start_time || '06:00',
					end_time: last?.end_time || '22:00',
					start_location: last?.start_location || '제주터미널',
					end_location: last?.end_location || '서귀포터미널',
					start_garage: last?.start_garage || '',
					end_garage: last?.end_garage || '',
					is_regular_duty: last?.is_regular_duty ?? false
				});
			}
		} else if (appendTimetables.length > count) {
			appendTimetables.splice(count);
		}
	});

	// 선택 노선 변경 시 구간 시간 행 동기화
	$effect(() => {
		const rname = selectedRouteName;
		if (!rname) {
			segmentRows = [];
			return;
		}
		const found = allSegments
			.filter((s) => s.route_name === rname)
			.sort((a, b) => a.seq - b.seq)
			.map((s) => ({ ...s }));
		segmentRows = found;
	});

	async function loadAll() {
		loading = true;
		try {
			const [masters, segs] = await Promise.all([
				adminGetRouteMasters(),
				adminGetRouteSegments().catch(() => [])
			]);
			routeMasters = Array.isArray(masters) ? masters : [];
			allSegments = Array.isArray(segs) ? segs : [];
			if (
				routeMasters.length > 0 &&
				(!selectedRouteName || !routeMasters.some((m) => m.route_name === selectedRouteName))
			) {
				selectedRouteName = routeMasters[0].route_name;
			}
		} catch (e) {
			toast.error('노선 마스터 로드 실패: ' + formatApiError(e));
		} finally {
			loading = false;
		}
	}

	onMount(loadAll);

	// --- [탭 1: 노선 정의 CRUD] ---
	function openRouteModal(routeObj: any = null) {
		if (routeObj) {
			editingRouteMasterId = routeObj.active_version?.id || null;
			routeForm = {
				route_name: routeObj.route_name,
				route_type: routeObj.route_type || 'REGULAR',
				start_date: routeObj.active_version?.start_date || new Date().toISOString().slice(0, 10),
				vehicle_count: routeObj.active_version?.vehicle_count || 2,
				start_turn_seq: routeObj.active_version?.start_turn_seq || 1,
				is_regular_duty: Boolean(routeObj.is_regular_duty)
			};
		} else {
			editingRouteMasterId = null;
			routeForm = {
				route_name: '',
				route_type: 'REGULAR',
				start_date: new Date().toISOString().slice(0, 10),
				vehicle_count: 2,
				start_turn_seq: 1,
				is_regular_duty: false
			};
		}
		showRouteModal = true;
	}

	async function saveRouteDefinition() {
		if (!routeForm.route_name.trim()) {
			toast.warning('노선명을 입력하세요.');
			return;
		}
		const startTurnSeq = Math.max(1, Number(routeForm.start_turn_seq) || 1);
		try {
			if (editingRouteMasterId) {
				await adminUpdateRouteMaster(editingRouteMasterId, {
					route_name: routeForm.route_name.trim(),
					route_type: routeForm.route_type,
					start_turn_seq: startTurnSeq,
					is_regular_duty: routeForm.is_regular_duty
				});
				toast.success('노선 정의가 수정되었습니다.');
			} else {
				const count = Math.max(1, Number(routeForm.vehicle_count) || 1);
				const initialTimetables = Array.from({ length: count }, (_, idx) => ({
					seq: idx + 1,
					start_time: '06:00',
					end_time: '22:00',
					start_location: '기점',
					end_location: '종점',
					start_garage: '',
					end_garage: '',
					is_regular_duty: routeForm.is_regular_duty
				}));
				await adminCreateRouteMaster({
					route_name: routeForm.route_name.trim(),
					route_type: routeForm.route_type,
					start_date: routeForm.start_date,
					end_date: null,
					vehicle_count: count,
					start_turn_seq: startTurnSeq,
					version: 'v1',
					is_regular_duty: routeForm.is_regular_duty,
					timetables: initialTimetables
				});
				selectedRouteName = routeForm.route_name.trim();
				toast.success('새 노선이 정의되었습니다.');
			}
			showRouteModal = false;
			await loadAll();
		} catch (e) {
			toast.error('노선 저장 실패: ' + formatApiError(e));
		}
	}

	// --- [탭 2: Append-Only 로번 생성] ---
	function openAppendRoster(sourceVersion: any = null) {
		const base =
			sourceVersion ||
			uniqueRoutes.find((r) => r.route_name === selectedRouteName)?.active_version ||
			null;
		const count = base ? Number(base.vehicle_count || base.timetables?.length || 2) : 2;
		appendForm = {
			route_type: base?.route_type || 'REGULAR',
			start_date: new Date().toISOString().slice(0, 10),
			end_date: '',
			vehicle_count: count,
			start_turn_seq: base?.start_turn_seq || 1,
			version: '',
			is_regular_duty: Boolean(base?.is_regular_duty)
		};
		if (base?.timetables && base.timetables.length > 0) {
			appendTimetables = base.timetables.map((t: any) => ({
				seq: t.seq,
				start_time: t.start_time || '06:00',
				end_time: t.end_time || '22:00',
				start_location: t.start_location || '기점',
				end_location: t.end_location || '종점',
				start_garage: t.start_garage || '',
				end_garage: t.end_garage || '',
				is_regular_duty: Boolean(t.is_regular_duty)
			}));
		} else {
			appendTimetables = [];
		}
		showAppendForm = true;
	}

	async function handleAppendRoster() {
		if (!selectedRouteName) {
			toast.warning('노선을 먼저 선택하세요.');
			return;
		}
		if (!appendForm.start_date) {
			toast.warning('적용 시작일을 입력하세요.');
			return;
		}
		appending = true;
		try {
			const res = await adminAppendRouteRoster({
				route_name: selectedRouteName,
				route_type: appendForm.route_type,
				start_date: appendForm.start_date,
				end_date: appendForm.end_date || null,
				vehicle_count: Number(appendForm.vehicle_count || appendTimetables.length),
				start_turn_seq: Math.max(1, Number(appendForm.start_turn_seq) || 1),
				version: appendForm.version.trim() || null,
				is_regular_duty: appendForm.is_regular_duty,
				timetables: appendTimetables.map((t, idx) => ({
					seq: idx + 1,
					start_time: t.start_time || '06:00',
					end_time: t.end_time || '22:00',
					start_location: t.start_location || '기점',
					end_location: t.end_location || '종점',
					start_garage: t.start_garage || null,
					end_garage: t.end_garage || null,
					is_regular_duty: Boolean(t.is_regular_duty)
				}))
			});
			toast.success(`로번 버전(${res.version})이 Append-Only로 추가되었습니다.`);
			showAppendForm = false;
			await loadAll();
		} catch (e) {
			toast.error('로번 추가 실패: ' + formatApiError(e));
		} finally {
			appending = false;
		}
	}

	function isFutureVersion(v: any): boolean {
		const today = formatDate(new Date());
		return Boolean(v?.start_date && String(v.start_date).slice(0, 10) > today);
	}

	async function handleDeleteRosterVersion(v: any) {
		if (!isFutureVersion(v)) {
			toast.warning('이미 적용되었거나 지난 로번은 과거 배차 이력 보존을 위해 삭제할 수 없습니다.');
			return;
		}
		if (!confirm('미래 적용 예정인 이 로번 버전을 삭제하시겠습니까?')) return;
		try {
			await adminDeleteRouteMaster(v.id);
			toast.success('미래 적용 로번 버전이 삭제되었습니다.');
			await loadAll();
		} catch (e) {
			toast.error('삭제 실패: ' + formatApiError(e));
		}
	}

	// --- [탭 3: 구간 시간 관리] ---
	async function handleSaveSegments() {
		if (!selectedRouteName) {
			toast.warning('노선을 선택하세요.');
			return;
		}
		savingSegments = true;
		try {
			const activeMasterId =
				uniqueRoutes.find((r) => r.route_name === selectedRouteName)?.active_version?.id || null;
			await adminSaveRouteSegments({
				route_name: selectedRouteName,
				route_master_id: activeMasterId,
				segments: segmentRows.map((s, i) => ({
					seq: i + 1,
					segment_name:
						(s.segment_name || '').trim() || `${s.start_stop || '출발'} → ${s.end_stop || '도착'}`,
					start_stop: s.start_stop || null,
					end_stop: s.end_stop || null,
					duration_min: Math.max(0, Number(s.duration_min) || 0),
					distance_km: s.distance_km || null,
					memo: s.memo || null
				}))
			});
			toast.success(`[${selectedRouteName}] 구간 시간이 저장되었습니다.`);
			await loadAll();
		} catch (e) {
			toast.error('구간 시간 저장 실패: ' + formatApiError(e));
		} finally {
			savingSegments = false;
		}
	}
</script>

<svelte:head>
	<title>노선 마스터 관리 | {getSiteTitle()}</title>
</svelte:head>

<div class="mx-auto max-w-7xl space-y-6 px-4 pt-4 sm:px-6 sm:pt-6 lg:px-8 lg:pt-8">
	<!-- 1. 헤더 -->
	<header
		class="flex flex-col gap-4 rounded-3xl border-2 border-slate-200 bg-white p-6 shadow-sm sm:flex-row sm:items-center sm:justify-between"
	>
		<div class="space-y-1">
			<div
				class="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-[10px] font-black tracking-widest text-blue-700 uppercase"
			>
				<Icon icon="ph:bus-bold" class="text-sm" />
				<span>Route Master Architecture</span>
			</div>
			<h1 class="text-2xl font-black tracking-tight text-slate-900 sm:text-3xl">
				노선 마스터 통합 관리
			</h1>
			<p class="text-xs font-medium text-slate-500">
				1단계 노선 정의 → 2단계 날짜별 로번(Append-Only 이력) → 3단계 구간 시간 입력 순서로
				관리합니다.
			</p>
		</div>
		<div class="flex flex-wrap items-center gap-2">
			<button
				type="button"
				onclick={loadAll}
				disabled={loading}
				class="flex items-center gap-1.5 rounded-2xl border-2 border-slate-200 bg-white px-4 py-2.5 text-xs font-black text-slate-700 shadow-sm transition hover:border-slate-400 disabled:opacity-50"
			>
				<Icon icon="ph:arrows-clockwise-bold" class="text-base {loading ? 'animate-spin' : ''}" />
				<span>새로고침</span>
			</button>
			<a
				href="/v1/admin"
				class="flex items-center gap-1.5 rounded-2xl border-2 border-slate-200 bg-white px-4 py-2.5 text-xs font-black text-slate-700 shadow-sm transition hover:border-slate-400"
			>
				<Icon icon="ph:house-bold" class="text-base text-slate-500" />
				<span>관리자 홈</span>
			</a>
		</div>
	</header>

	<!-- 2. 3단계 요약 카드 -->
	<section class="grid grid-cols-1 gap-4 sm:grid-cols-3">
		<button
			type="button"
			onclick={() => (activeTab = 'routes')}
			class="group rounded-[1.75rem] border-2 bg-white p-5 text-left shadow-sm transition {activeTab ===
			'routes'
				? 'border-blue-500 bg-blue-50/20 ring-2 ring-blue-500/20'
				: 'border-slate-100 hover:border-blue-300'}"
		>
			<div class="mb-3 flex w-full items-center justify-between gap-2">
				<span
					class="min-w-0 truncate rounded-lg bg-blue-50 px-2 py-0.5 text-[11px] font-black text-blue-700"
					>1단계 · 노선 정의</span
				>
				<div
					class="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-blue-50 text-blue-600"
				>
					<Icon icon="ph:map-trifold-bold" class="text-2xl" />
				</div>
			</div>
			<div class="text-3xl font-black text-slate-900">
				{loading ? '...' : uniqueRoutes.length}
				<span class="ml-1 text-sm font-bold text-slate-400">개 노선</span>
			</div>
			<p class="mt-2 text-[11px] font-bold text-slate-500">정규/임시 노선 마스터 정의</p>
		</button>

		<button
			type="button"
			onclick={() => (activeTab = 'rosters')}
			class="group w-full rounded-[1.75rem] border-2 bg-white p-5 text-left shadow-sm transition {activeTab ===
			'rosters'
				? 'border-emerald-500 bg-emerald-50/20 ring-2 ring-emerald-500/20'
				: 'border-slate-100 hover:border-emerald-300'}"
		>
			<div class="mb-3 flex w-full items-center justify-between gap-2">
				<span
					class="min-w-0 truncate rounded-lg bg-emerald-50 px-2 py-0.5 text-[11px] font-black text-emerald-700"
					>2단계 · 로번 생성</span
				>
				<div
					class="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600"
				>
					<Icon icon="ph:calendar-check-bold" class="text-2xl" />
				</div>
			</div>
			<div class="text-3xl font-black text-slate-900">
				{loading ? '...' : routeMasters.length}
				<span class="ml-1 text-sm font-bold text-slate-400">개 이력 버전</span>
			</div>
			<p class="mt-2 text-[11px] font-bold text-slate-500">날짜별 과거·현재·미래 Append-Only</p>
		</button>

		<button
			type="button"
			onclick={() => (activeTab = 'segments')}
			class="group rounded-[1.75rem] border-2 bg-white p-5 text-left shadow-sm transition {activeTab ===
			'segments'
				? 'border-amber-500 bg-amber-50/20 ring-2 ring-amber-500/20'
				: 'border-slate-100 hover:border-amber-300'}"
		>
			<div class="mb-3 flex items-center justify-between">
				<span class="rounded-lg bg-amber-50 px-2 py-0.5 text-[11px] font-black text-amber-700"
					>3단계 · 구간 시간</span
				>
				<div
					class="flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-50 text-amber-600"
				>
					<Icon icon="ph:timer-bold" class="text-2xl" />
				</div>
			</div>
			<div class="text-3xl font-black text-slate-900">
				{loading ? '...' : allSegments.length}
				<span class="ml-1 text-sm font-bold text-slate-400">개 등록 구간</span>
			</div>
			<p class="mt-2 text-[11px] font-bold text-slate-500">노선별 정류장 구간 및 소요시간</p>
		</button>
	</section>

	<!-- 3. 3단계 탭 네비게이션 -->
	<nav class="no-scrollbar flex gap-2 overflow-x-auto border-b-2 border-slate-200">
		<button
			type="button"
			onclick={() => (activeTab = 'routes')}
			class="px-6 py-3.5 text-xs font-black tracking-wide whitespace-nowrap transition-all {activeTab ===
			'routes'
				? 'rounded-t-2xl border-b-4 border-blue-600 bg-blue-50/60 text-blue-700'
				: 'text-slate-400 hover:text-slate-700'}"
		>
			1. 노선 정의 ({uniqueRoutes.length})
		</button>
		<button
			type="button"
			onclick={() => (activeTab = 'rosters')}
			class="px-6 py-3.5 text-xs font-black tracking-wide whitespace-nowrap transition-all {activeTab ===
			'rosters'
				? 'rounded-t-2xl border-b-4 border-emerald-600 bg-emerald-50/60 text-emerald-700'
				: 'text-slate-400 hover:text-slate-700'}"
		>
			2. 로번 생성 · 날짜별 이력 ({routeMasters.length})
		</button>
		<button
			type="button"
			onclick={() => (activeTab = 'segments')}
			class="px-6 py-3.5 text-xs font-black tracking-wide whitespace-nowrap transition-all {activeTab ===
			'segments'
				? 'rounded-t-2xl border-b-4 border-amber-600 bg-amber-50/60 text-amber-800'
				: 'text-slate-400 hover:text-slate-700'}"
		>
			3. 구간 시간 입력 ({allSegments.length})
		</button>
	</nav>

	<!-- 4. 탭 본문 -->
	{#if loading}
		<div class="flex justify-center py-20">
			<div
				class="h-10 w-10 animate-spin rounded-full border-4 border-blue-600 border-t-transparent"
			></div>
		</div>
	{:else if activeTab === 'routes'}
		<RouteDefinitionTab
			routes={filteredRoutes}
			bind:routeSearch
			bind:filterType
			onCreate={() => openRouteModal()}
			onEdit={(r) => openRouteModal(r)}
			onManageRosters={(routeName) => {
				selectedRouteName = routeName;
				activeTab = 'rosters';
			}}
			onManageSegments={(routeName) => {
				selectedRouteName = routeName;
				activeTab = 'segments';
			}}
		/>
	{:else if activeTab === 'rosters'}
		<RosterHistoryTab
			{uniqueRoutes}
			{routeMasters}
			bind:selectedRouteName
			bind:showAppendForm
			bind:appendForm
			bind:appendTimetables
			{appending}
			onOpenAppend={openAppendRoster}
			onSubmitAppend={handleAppendRoster}
			onDeleteVersion={handleDeleteRosterVersion}
			{isFutureVersion}
		/>
	{:else}
		<RouteSegmentsTab
			{uniqueRoutes}
			bind:selectedRouteName
			bind:segmentRows
			{savingSegments}
			onSave={handleSaveSegments}
		/>
	{/if}
</div>

<RouteDefinitionModal
	open={showRouteModal}
	{editingRouteMasterId}
	bind:routeForm
	onClose={() => (showRouteModal = false)}
	onSave={saveRouteDefinition}
/>
