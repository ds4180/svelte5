<script lang="ts">
	/**
	 * @file (app)/v1/admin/blackbox/+page.svelte
	 * @description 관리자 블랙박스 비디오 관리 페이지 (장부/현재위치, 기사 교체요청, 사용이력 역조회, 차량 본체스펙)
	 */
	import { onMount } from 'svelte';
	import * as api from '$lib/api/blackbox';
	import { getSiteTitle } from '$lib/config/site';
	import { toast } from '$lib/runes/toast.svelte';
	import { formatApiError } from '$lib/utils/error';
	import Icon from '@iconify/svelte';
	import BlackboxSummaryCards from './components/BlackboxSummaryCards.svelte';
	import BlackboxVideosTab from './components/BlackboxVideosTab.svelte';
	import BlackboxRequestsTab from './components/BlackboxRequestsTab.svelte';
	import BlackboxUsagesTab from './components/BlackboxUsagesTab.svelte';
	import BlackboxDevicesTab from './components/BlackboxDevicesTab.svelte';
	import BlackboxVideoModal from './components/BlackboxVideoModal.svelte';
	import BlackboxMountModal from './components/BlackboxMountModal.svelte';
	import BlackboxProcessRequestModal from './components/BlackboxProcessRequestModal.svelte';
	import BlackboxDeviceModal from './components/BlackboxDeviceModal.svelte';
	import BlackboxVideoDetailModal from './components/BlackboxVideoDetailModal.svelte';

	let activeTab = $state<'videos' | 'requests' | 'usages' | 'devices'>('videos');
	let loading = $state(true);

	let summary = $state({
		total_videos: 0,
		active_videos: 0,
		office_count: 0,
		vehicle_count: 0,
		disposed_count: 0,
		pending_requests: 0,
		device_count: 0,
		vehicles: [] as Array<{ vehicle_no: string; route: string }>
	});

	let videos = $state<any[]>([]);
	let requests = $state<any[]>([]);
	let usages = $state<any[]>([]);
	let devices = $state<any[]>([]);

	// 필터 상태
	let videoLocationFilter = $state<'' | 'OFFICE' | 'VEHICLE'>('');
	let videoSearch = $state('');
	let includeDisposed = $state(true);
	let detailTargetVideo = $state<any | null>(null);

	let requestStatusFilter = $state('');

	let usageVideoQuery = $state('');
	let usageVehicleNo = $state('');
	let usageStartDate = $state('');
	let usageEndDate = $state('');

	let deviceSearch = $state('');

	// 비디오 등록/수정 모달
	let showVideoModal = $state(false);
	let editingVideo = $state<any | null>(null);

	// 장착/교체 모달
	let mountTargetVideo = $state<any | null>(null);
	let mountVehicleNo = $state('');
	let mountDateTime = $state('');
	let mountNotes = $state('');

	// 요청 처리 모달
	let processingRequest = $state<any | null>(null);
	let processStatus = $state<'PREPARING' | 'COMPLETED' | 'REJECTED'>('COMPLETED');
	let replacementVideoId = $state<string>('');
	let processAdminNote = $state('');

	// 본체 등록/수정 모달
	let showDeviceModal = $state(false);
	let editingDevice = $state<any | null>(null);

	let officeVideos = $derived(videos.filter((v) => v.location_type === 'OFFICE' && !v.is_disposed));

	async function loadAll() {
		loading = true;
		try {
			const [sumRes, vidRes, reqRes, devRes, usageRes] = await Promise.all([
				api.adminGetBlackboxSummary(),
				api.adminGetBlackboxVideos({
					location_type: videoLocationFilter || undefined,
					search: videoSearch.trim() || undefined,
					include_disposed: includeDisposed
				}),
				api.adminGetBlackboxRequests(requestStatusFilter || undefined),
				api.adminGetBlackboxDevices(deviceSearch.trim() || undefined),
				api.adminReverseLookupUsages({
					video_query: usageVideoQuery.trim() || undefined,
					vehicle_no: usageVehicleNo.trim() || undefined,
					start_date: usageStartDate || undefined,
					end_date: usageEndDate || undefined
				})
			]);
			if (sumRes) summary = sumRes;
			videos = vidRes?.videos || [];
			requests = reqRes?.requests || [];
			devices = devRes?.devices || [];
			usages = usageRes?.usages || [];
		} catch (e) {
			toast.error(formatApiError(e, '블랙박스 관리 데이터를 불러오지 못했습니다.'));
		} finally {
			loading = false;
		}
	}

	async function searchUsages() {
		try {
			const res = await api.adminReverseLookupUsages({
				video_query: usageVideoQuery.trim() || undefined,
				vehicle_no: usageVehicleNo.trim() || undefined,
				start_date: usageStartDate || undefined,
				end_date: usageEndDate || undefined
			});
			usages = res?.usages || [];
		} catch (e) {
			toast.error(formatApiError(e, '사용이력 역조회에 실패했습니다.'));
		}
	}

	function openReverseLookupForVideo(v: any) {
		usageVideoQuery = v.video_no;
		usageVehicleNo = '';
		usageStartDate = '';
		usageEndDate = '';
		activeTab = 'usages';
		searchUsages();
	}

	function getLocalDateTimeNow(): string {
		const d = new Date();
		const pad = (n: number) => String(n).padStart(2, '0');
		return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
	}

	function openVideoCreate() {
		editingVideo = null;
		showVideoModal = true;
	}

	function openVideoEdit(v: any) {
		editingVideo = v;
		showVideoModal = true;
	}

	async function removeVideo(v: any) {
		if (!confirm(`비디오 '${v.video_no} (#${v.display_num})'를 삭제하시겠습니까?`)) return;
		try {
			await api.adminDeleteBlackboxVideo(v.id);
			toast.success('삭제되었습니다.');
			await loadAll();
		} catch (err) {
			toast.error(formatApiError(err, '삭제 실패'));
		}
	}

	function openMountModal(v: any) {
		mountTargetVideo = v;
		mountVehicleNo = v.current_vehicle_no || (summary.vehicles[0]?.vehicle_no ?? '');
		mountDateTime = getLocalDateTimeNow();
		mountNotes = '';
	}

	async function confirmMount(e: Event) {
		e.preventDefault();
		if (!mountTargetVideo || !mountVehicleNo.trim()) {
			toast.warning('장착할 차량번호를 입력해 주세요.');
			return;
		}
		try {
			await api.adminMountBlackboxVideo(mountTargetVideo.id, {
				vehicle_no: mountVehicleNo.trim(),
				mounted_at: mountDateTime || null,
				notes: mountNotes.trim() || null,
				auto_swap: true
			});
			toast.success(
				`${mountVehicleNo.trim()}호에 장착 완료 (기존 장착 비디오는 자동 사무실 회수)`
			);
			mountTargetVideo = null;
			await loadAll();
		} catch (err) {
			toast.error(formatApiError(err, '차량 장착 처리 실패'));
		}
	}

	async function handleUnmount(v: any) {
		if (
			!confirm(
				`${v.video_no} (#${v.display_num})를 ${v.current_vehicle_no}호에서 사무실로 회수하시겠습니까?`
			)
		)
			return;
		try {
			await api.adminUnmountBlackboxVideo(v.id, { notes: '사무실 회수' });
			toast.success('사무실로 회수되었습니다.');
			await loadAll();
		} catch (err) {
			toast.error(formatApiError(err, '회수 처리 실패'));
		}
	}

	function openProcessModal(r: any) {
		processingRequest = r;
		processStatus = 'COMPLETED';
		replacementVideoId = officeVideos[0] ? String(officeVideos[0].id) : '';
		processAdminNote = r.admin_note || '';
	}

	async function markRequestPreparing(r: any) {
		try {
			await api.adminProcessBlackboxRequest(r.id, {
				status: 'PREPARING',
				replacement_video_id: null,
				admin_note: r.admin_note || '사무실 확인 완료 (교체 준비 중)'
			});
			toast.success('준비 중 상태로 변경되었습니다.');
			await loadAll();
		} catch (err) {
			toast.error(formatApiError(err, '상태 변경 실패'));
		}
	}

	async function confirmProcessRequest(e: Event) {
		e.preventDefault();
		if (!processingRequest) return;
		try {
			await api.adminProcessBlackboxRequest(processingRequest.id, {
				status: processStatus,
				replacement_video_id:
					processStatus === 'COMPLETED' && replacementVideoId ? Number(replacementVideoId) : null,
				admin_note: processAdminNote.trim() || null
			});
			toast.success('요청이 처리되었습니다.');
			processingRequest = null;
			await loadAll();
		} catch (err) {
			toast.error(formatApiError(err, '요청 처리 실패'));
		}
	}

	function openDeviceCreate() {
		editingDevice = null;
		showDeviceModal = true;
	}

	function openDeviceEdit(d: any) {
		editingDevice = d;
		showDeviceModal = true;
	}

	async function removeDevice(d: any) {
		if (!confirm(`${d.vehicle_no}호 본체 정보를 삭제하시겠습니까?`)) return;
		try {
			await api.adminDeleteBlackboxDevice(d.id);
			toast.success('삭제되었습니다.');
			await loadAll();
		} catch (err) {
			toast.error(formatApiError(err, '삭제 실패'));
		}
	}

	onMount(() => {
		loadAll();
	});
</script>

<svelte:head>
	<title>{getSiteTitle('블랙박스 비디오 관리')}</title>
</svelte:head>

<div
	class="mx-auto max-w-7xl space-y-5 overflow-x-hidden px-3 py-6 pb-24 font-['Noto_Sans_KR','Outfit'] sm:px-4 sm:py-8 md:space-y-8 md:px-6 lg:px-8"
>
	<!-- 1. 표준 페이지 헤더 & 액션 바 -->
	<div
		class="flex flex-col gap-4 border-b-2 border-slate-900 pb-5 sm:pb-6 md:flex-row md:items-end md:justify-between md:border-b-4 md:pb-8"
	>
		<div class="min-w-0">
			<div class="flex flex-wrap items-center gap-2">
				<span
					class="inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-3 py-1 text-[10px] font-black tracking-widest text-emerald-400 uppercase sm:text-[11px]"
				>
					<span class="h-2 w-2 animate-ping rounded-full bg-emerald-400"></span>
					Enterprise Blackbox Governance
				</span>
				<span class="text-xs font-bold text-slate-400">v1/admin/blackbox</span>
			</div>
			<h1
				class="mt-2 text-2xl font-black tracking-tight text-slate-900 uppercase italic sm:text-3xl md:text-4xl"
			>
				블랙박스 <span class="text-blue-600 not-italic">비디오 관리</span>
			</h1>
			<p class="mt-1 text-xs font-medium text-slate-500 sm:text-sm">
				비디오 장부(고유·0~999 육안번호), 현재 위치(차량/사무실) 추적, 기사 교체 요청 처리,
				사용이력 역조회 및 본체 스펙 관리
			</p>
		</div>

		<div class="flex flex-wrap items-center gap-2 sm:gap-3">
			<a
				href="/v1/custom/blackbox"
				class="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-black text-blue-700 shadow-sm transition hover:bg-blue-100 sm:gap-2 sm:px-4"
			>
				<Icon icon="solar:user-hand-up-bold-duotone" class="text-base" />
				<span>기사 요청 화면</span>
			</a>
			<button
				type="button"
				onclick={loadAll}
				disabled={loading}
				class="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 shadow-sm transition hover:bg-slate-50 active:scale-95 disabled:opacity-50 sm:gap-2 sm:px-4"
			>
				<Icon icon="solar:restart-bold" class="text-base {loading ? 'animate-spin' : ''}" />
				<span>새로고침</span>
			</button>
			<a
				href="/v1/admin"
				class="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 shadow-sm transition hover:bg-slate-50 active:scale-95 sm:gap-2 sm:px-4"
			>
				<Icon icon="solar:home-smile-angle-bold-duotone" class="text-base text-slate-500" />
				<span>관리자 홈</span>
			</a>
		</div>
	</div>

	<!-- 2. 상단 4대 요약 카드 -->
	<BlackboxSummaryCards {summary} />

	<!-- 3. 탭 네비게이션 -->
	<div
		class="flex flex-wrap items-center gap-2 rounded-2xl border-2 border-slate-200 bg-white p-2 shadow-sm"
	>
		<button
			type="button"
			onclick={() => (activeTab = 'videos')}
			class="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-black transition {activeTab ===
			'videos'
				? 'bg-slate-900 text-white shadow-sm'
				: 'text-slate-600 hover:bg-slate-100'}"
		>
			<Icon icon="mdi:sd" class="text-base" />
			<span>비디오 장부 & 위치</span>
		</button>
		<button
			type="button"
			onclick={() => (activeTab = 'requests')}
			class="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-black transition {activeTab ===
			'requests'
				? 'bg-slate-900 text-white shadow-sm'
				: 'text-slate-600 hover:bg-slate-100'}"
		>
			<Icon icon="solar:transfer-horizontal-bold-duotone" class="text-base" />
			<span>기사 교체 요청 ({summary.pending_requests})</span>
		</button>
		<button
			type="button"
			onclick={() => (activeTab = 'usages')}
			class="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-black transition {activeTab ===
			'usages'
				? 'bg-slate-900 text-white shadow-sm'
				: 'text-slate-600 hover:bg-slate-100'}"
		>
			<Icon icon="solar:history-bold-duotone" class="text-base" />
			<span>사용이력 역조회</span>
		</button>
		<button
			type="button"
			onclick={() => (activeTab = 'devices')}
			class="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-black transition {activeTab ===
			'devices'
				? 'bg-slate-900 text-white shadow-sm'
				: 'text-slate-600 hover:bg-slate-100'}"
		>
			<Icon icon="mdi:cctv" class="text-base" />
			<span>차량 본체 스펙</span>
		</button>
	</div>

	<!-- 4. 탭 본문 -->
	{#if activeTab === 'videos'}
		<BlackboxVideosTab
			{videos}
			bind:videoLocationFilter
			bind:videoSearch
			bind:includeDisposed
			onSearch={loadAll}
			onCreate={openVideoCreate}
			onDetail={(v) => (detailTargetVideo = v)}
			onMountVideo={openMountModal}
			onUnmount={handleUnmount}
			onReverseLookup={openReverseLookupForVideo}
			onEdit={openVideoEdit}
			onRemove={removeVideo}
		/>
	{:else if activeTab === 'requests'}
		<BlackboxRequestsTab
			{requests}
			bind:requestStatusFilter
			onFilterChange={loadAll}
			onMarkPreparing={markRequestPreparing}
			onOpenProcess={openProcessModal}
		/>
	{:else if activeTab === 'usages'}
		<BlackboxUsagesTab
			{usages}
			bind:usageVideoQuery
			bind:usageVehicleNo
			bind:usageStartDate
			bind:usageEndDate
			onSearch={searchUsages}
		/>
	{:else}
		<BlackboxDevicesTab
			{devices}
			bind:deviceSearch
			onSearch={loadAll}
			onCreate={openDeviceCreate}
			onEdit={openDeviceEdit}
			onRemove={removeDevice}
		/>
	{/if}
</div>

{#if showVideoModal}
	<BlackboxVideoModal
		{editingVideo}
		onClose={() => (showVideoModal = false)}
		onSaved={loadAll}
	/>
{/if}

{#if mountTargetVideo}
	<BlackboxMountModal
		targetVideo={mountTargetVideo}
		vehicles={summary.vehicles}
		bind:mountVehicleNo
		bind:mountDateTime
		bind:mountNotes
		onClose={() => (mountTargetVideo = null)}
		onSubmit={confirmMount}
	/>
{/if}

{#if processingRequest}
	<BlackboxProcessRequestModal
		request={processingRequest}
		{officeVideos}
		bind:processStatus
		bind:replacementVideoId
		bind:processAdminNote
		onClose={() => (processingRequest = null)}
		onSubmit={confirmProcessRequest}
	/>
{/if}

{#if showDeviceModal}
	<BlackboxDeviceModal
		{editingDevice}
		vehicles={summary.vehicles}
		onClose={() => (showDeviceModal = false)}
		onSaved={loadAll}
	/>
{/if}

{#if detailTargetVideo}
	<BlackboxVideoDetailModal
		video={detailTargetVideo}
		onClose={() => (detailTargetVideo = null)}
		onReverseLookup={openReverseLookupForVideo}
		onEdit={openVideoEdit}
	/>
{/if}
