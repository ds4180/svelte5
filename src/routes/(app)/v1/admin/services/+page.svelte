<script lang="ts">
	/**
	 * @file (app)/v1/admin/services/+page.svelte
	 * @description 서비스 엔진 및 앱 통합 관리 페이지 (Lego Architecture)
	 *              - 전사 표준 모던 엔터프라이즈 헤더 & 4대 핵심 관제 지표 요약 카드
	 *              - 반응형 카드 기반 본문 레이아웃 (모바일 세로/태블릿/데스크탑 최적화)
	 *              - 브라우저 탭 단일 진실 공급원(SSOT) 환경설정 타이틀 연동
	 *              - 4대 탭 기반 네비게이션 (번들 / 앱 / 엔진 / 레지스트리)
	 */
	import { onMount } from 'svelte';
	import * as api from '$lib/api/admin';
	import { toast } from '$lib/runes/toast.svelte';
	import { getSiteTitle } from '$lib/config/site';
	import { formatApiError } from '$lib/utils/error';
	import {
		parseBundleToRows,
		serializeRowsToBundle,
		extractServiceAppPermissionForm,
		mergeServiceAppPermissionConfig
	} from '$lib/services/serviceAdminHelper';
	import Icon from '@iconify/svelte';
	import ServiceInstancesTab from './components/ServiceInstancesTab.svelte';
	import ServiceAppsTab from './components/ServiceAppsTab.svelte';
	import ServiceEnginesTab from './components/ServiceEnginesTab.svelte';
	import ServiceRegistriesTab from './components/ServiceRegistriesTab.svelte';
	import ServiceEntityModal from './components/ServiceEntityModal.svelte';

	let registries = $state<any[]>([]);
	let engines = $state<any[]>([]);
	let serviceApps = $state<any[]>([]);
	let serviceInstances = $state<any[]>([]);
	let loading = $state(true);
	let activeTab = $state('instances'); // instances, apps, engines, registries

	// 📊 4대 관제 지표 요약 수치
	const countInstances = $derived(serviceInstances.length);
	const countApps = $derived(serviceApps.length);
	const countEngines = $derived(engines.length);
	const countRegistries = $derived(registries.length);

	async function loadAll() {
		loading = true;
		try {
			const [r, e, a, i] = await Promise.all([
				api.adminGetServiceRegistries(),
				api.adminGetServiceEngines(),
				api.adminGetServiceApps(),
				api.adminGetServiceInstances()
			]);
			registries = r;
			engines = e;
			serviceApps = a;
			serviceInstances = i;
		} catch (err) {
			toast.error('데이터 로드 실패: ' + formatApiError(err, '오류 발생'));
		} finally {
			loading = false;
		}
	}

	onMount(loadAll);

	// --- [CRUD Helpers] ---
	let showModal = $state(false);
	let modalType = $state(''); // registry, engine, app, instance
	let isEditMode = $state(false);
	let formData = $state<any>({});

	function openModal(type: string, target: any = null) {
		modalType = type;
		isEditMode = Boolean(target);
		if (type === 'registry') {
			formData = target
				? { id: target.id, name: target.name || '', description: target.description || '' }
				: { id: '', name: '', description: '' };
		} else if (type === 'engine') {
			formData = target
				? {
						...target,
						version: target.version || '1.0.0',
						is_active: target.is_active ?? true,
						config_schema_str: JSON.stringify(target.config_schema || {}, null, 2)
					}
				: {
						id: '',
						registry_id: registries[0]?.id || '',
						version: '1.0.0',
						frontend_plugin: '',
						config_schema_str: '{}',
						is_active: true
					};
		} else if (type === 'app') {
			const permForm = extractServiceAppPermissionForm(target?.config);
			formData = target
				? {
						id: target.id,
						name: target.name || '',
						engine_id: target.engine_id || '',
						is_active: target.is_active ?? true,
						config_str: JSON.stringify(target.config || {}, null, 2),
						...permForm
					}
				: {
						name: '',
						engine_id: engines[0]?.id || '',
						is_active: true,
						config_str: '{}',
						...permForm
					};
		} else if (type === 'instance') {
			const parsedRows = target ? parseBundleToRows(target.service_app_ids || []) : [];
			formData = target
				? {
						id: target.id,
						name: target.name || '',
						layout_rows:
							parsedRows.length > 0
								? parsedRows
								: [{ id: `r-init`, display: 'block', wrap: true, align: 'start', app_ids: [] }],
						is_active: target.is_active ?? true
					}
				: {
						name: '',
						layout_rows: [
							{ id: `r-init-1`, display: 'inline', wrap: true, align: 'between', app_ids: [] },
							{ id: `r-init-2`, display: 'block', wrap: true, align: 'start', app_ids: [] }
						],
						is_active: true
					};
		}
		showModal = true;
	}

	async function handleSubmit() {
		try {
			if (modalType === 'registry') {
				if (!formData.id?.trim() || !formData.name?.trim()) {
					toast.warning('분류 ID와 표시 이름을 입력하세요.');
					return;
				}
				if (isEditMode) {
					await api.adminUpdateServiceRegistry(formData.id.trim(), {
						name: formData.name.trim(),
						description: formData.description || null
					});
				} else {
					await api.adminCreateServiceRegistry({
						id: formData.id.trim(),
						name: formData.name.trim(),
						description: formData.description || null
					});
				}
			} else if (modalType === 'engine') {
				if (!formData.id?.trim() || !formData.registry_id) {
					toast.warning('엔진 ID와 소속 서비스 분류(레지스트리)를 입력하세요.');
					return;
				}
				let parsedSchema = {};
				try {
					parsedSchema = formData.config_schema_str ? JSON.parse(formData.config_schema_str) : {};
				} catch {
					toast.error('엔진 설정 스키마(config_schema)가 올바른 JSON 형식이 아닙니다.');
					return;
				}
				if (isEditMode) {
					await api.adminUpdateServiceEngine(formData.id.trim(), {
						version: formData.version || '1.0.0',
						frontend_plugin: formData.frontend_plugin?.trim() || null,
						config_schema: parsedSchema,
						is_active: Boolean(formData.is_active ?? true)
					});
				} else {
					await api.adminCreateServiceEngine({
						id: formData.id.trim(),
						registry_id: formData.registry_id,
						version: formData.version || '1.0.0',
						frontend_plugin: formData.frontend_plugin?.trim() || null,
						config_schema: parsedSchema,
						is_active: Boolean(formData.is_active ?? true)
					});
				}
			} else if (modalType === 'app') {
				if (!formData.name?.trim() || !formData.engine_id) {
					toast.warning('모듈 이름과 기반 엔진을 선택하세요.');
					return;
				}
				let parsedConfig: Record<string, any> = {};
				try {
					parsedConfig = formData.config_str ? JSON.parse(formData.config_str) : {};
				} catch {
					toast.error('옵션 설정(JSON)이 올바른 JSON 형식이 아닙니다.');
					return;
				}
				parsedConfig = mergeServiceAppPermissionConfig(parsedConfig, formData);
				const data = {
					name: formData.name.trim(),
					engine_id: formData.engine_id,
					config: parsedConfig,
					is_active: Boolean(formData.is_active ?? true)
				};
				if (formData.id) {
					await api.adminUpdateServiceApp(formData.id, data);
				} else {
					await api.adminCreateServiceApp(data);
				}
			} else if (modalType === 'instance') {
				if (!formData.name?.trim()) {
					toast.warning('번들 명칭을 입력하세요.');
					return;
				}
				const serialized = serializeRowsToBundle(formData.layout_rows || []);
				const payload = {
					name: formData.name.trim(),
					service_app_ids: serialized,
					is_active: Boolean(formData.is_active ?? true)
				};
				if (formData.id) {
					const updated = await api.adminUpdateServiceInstance(formData.id, payload);
					if (updated) {
						serviceInstances = serviceInstances.map((item) =>
							item.id === updated.id ? updated : item
						);
					}
				} else {
					await api.adminCreateServiceInstance(payload);
				}
			}
			toast.success('성공적으로 저장되었습니다.');
			showModal = false;
			await loadAll();
		} catch (err) {
			toast.error('저장 실패: ' + formatApiError(err, '오류 발생'));
		}
	}

	async function handleDelete(type: string, id: any) {
		if (!confirm('정말 삭제하시겠습니까?')) return;
		try {
			if (type === 'registry') await api.adminDeleteServiceRegistry(id);
			else if (type === 'engine') await api.adminDeleteServiceEngine(id);
			else if (type === 'instance') await api.adminDeleteServiceInstance(id);
			toast.success('삭제되었습니다.');
			loadAll();
		} catch (err) {
			toast.error('삭제 실패: ' + formatApiError(err, '오류 발생'));
		}
	}
</script>

<svelte:head>
	<title>{getSiteTitle('서비스 마스터 (Add-on)')}</title>
</svelte:head>

<div
	class="animate-fade-in mx-auto max-w-7xl space-y-8 px-4 py-8 pb-24 font-['Noto_Sans_KR','Outfit'] md:px-8"
>
	<!-- ===================================================================== -->
	<!-- 1. 페이지 헤더 & 우측 컨트롤 바 -->
	<!-- ===================================================================== -->
	<header
		class="flex flex-col items-start justify-between gap-6 border-b-4 border-slate-900 pb-8 md:flex-row md:items-end"
	>
		<div>
			<div class="mb-2 flex items-center gap-2">
				<span
					class="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-3 py-1 text-xs font-black tracking-widest text-rose-700 uppercase"
				>
					<Icon icon="ph:lego-bold" class="text-sm" />
					SYSTEM GOVERNANCE • MODULAR SERVICES
				</span>
				<span class="font-mono text-xs font-bold text-slate-400">v1/admin/services</span>
			</div>
			<h1
				class="text-3xl font-black tracking-tighter text-slate-900 uppercase italic sm:text-4xl md:text-5xl"
			>
				서비스 <span class="text-rose-600 not-italic">마스터 (Add-on)</span>
			</h1>
			<p class="mt-2 text-xs font-bold text-slate-500 sm:text-sm">
				댓글, 업로드, 추천 등 독립된 레고형 서비스 번들을 관리하고 앱 인스턴스에 주입합니다.
			</p>
		</div>

		<!-- 상단 액션 버튼 그룹 -->
		<div class="flex w-full flex-wrap items-center gap-2.5 md:w-auto">
			<button
				onclick={() =>
					openModal(
						activeTab === 'apps'
							? 'app'
							: activeTab === 'engines'
								? 'engine'
								: activeTab === 'registries'
									? 'registry'
									: 'instance'
					)}
				class="flex items-center gap-1.5 rounded-2xl border-2 border-rose-600 bg-rose-600 px-4 py-2.5 text-xs font-black tracking-wider text-white uppercase shadow-sm transition hover:bg-rose-700"
			>
				<Icon icon="ph:plus-circle-bold" class="text-base" />
				<span>
					{activeTab === 'apps'
						? '새 서비스 앱 추가'
						: activeTab === 'engines'
							? '엔진 추가 등록'
							: activeTab === 'registries'
								? '레지스트리 추가'
								: '새 번들 생성'}
				</span>
			</button>

			<button
				onclick={loadAll}
				disabled={loading}
				class="flex items-center gap-1.5 rounded-2xl border-2 border-slate-200 bg-white px-4 py-2.5 text-xs font-black tracking-wider text-slate-700 uppercase shadow-sm transition hover:border-slate-400 disabled:opacity-50"
			>
				<Icon icon="ph:arrows-clockwise-bold" class="text-base {loading ? 'animate-spin' : ''}" />
				<span>새로고침</span>
			</button>

			<a
				href="/v1/admin"
				class="flex items-center gap-1.5 rounded-2xl border-2 border-slate-200 bg-white px-4 py-2.5 text-xs font-black tracking-wider text-slate-700 uppercase shadow-sm transition hover:border-slate-400"
			>
				<Icon icon="ph:house-bold" class="text-base text-slate-500" />
				<span>관리자 홈</span>
			</a>
		</div>
	</header>

	<!-- ===================================================================== -->
	<!-- 2. 4단계 조립 파이프라인 요약 카드 (1단계 분류 → 2단계 엔진 → 3단계 설정 모듈 → 4단계 조립 번들) -->
	<!-- ===================================================================== -->
	<section class="grid grid-cols-1 gap-4 sm:grid-cols-2 md:gap-5 xl:grid-cols-4">
		<!-- 1단계: 서비스 분류 (레지스트리) -->
		<button
			onclick={() => (activeTab = 'registries')}
			class="group relative w-full overflow-hidden rounded-[1.75rem] border-2 bg-white p-5 text-left shadow-sm transition {activeTab ===
			'registries'
				? 'border-amber-500 bg-amber-50/20 ring-2 ring-amber-500/20'
				: 'border-slate-100 hover:border-amber-300'}"
		>
			<div class="mb-3 flex w-full items-center justify-between gap-2">
				<span
					class="min-w-0 truncate rounded-lg bg-amber-50 px-2 py-0.5 text-[11px] font-black tracking-wide text-amber-700"
					>1단계 · 서비스 분류</span
				>
				<div
					class="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-amber-50 text-amber-600 transition-transform group-hover:scale-110"
				>
					<Icon icon="ph:books-bold" class="text-2xl" />
				</div>
			</div>
			<div class="text-3xl font-black tracking-tight text-slate-900">
				{loading ? '...' : countRegistries}
				<span class="ml-1 text-sm font-bold text-slate-400">개 분류</span>
			</div>
			<p class="mt-2 text-[11px] font-bold text-slate-500">댓글·업로드 등 기능 카테고리 정의</p>
		</button>

		<!-- 2단계: 구현 엔진 (플러그인) -->
		<button
			onclick={() => (activeTab = 'engines')}
			class="group relative w-full overflow-hidden rounded-[1.75rem] border-2 bg-white p-5 text-left shadow-sm transition {activeTab ===
			'engines'
				? 'border-emerald-500 bg-emerald-50/20 ring-2 ring-emerald-500/20'
				: 'border-slate-100 hover:border-emerald-300'}"
		>
			<div class="mb-3 flex w-full items-center justify-between gap-2">
				<span
					class="min-w-0 truncate rounded-lg bg-emerald-50 px-2 py-0.5 text-[11px] font-black tracking-wide text-emerald-700"
					>2단계 · 구현 엔진</span
				>
				<div
					class="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 transition-transform group-hover:scale-110"
				>
					<Icon icon="ph:cpu-bold" class="text-2xl" />
				</div>
			</div>
			<div class="text-3xl font-black tracking-tight text-slate-900">
				{loading ? '...' : countEngines}
				<span class="ml-1 text-sm font-bold text-slate-400">개 엔진</span>
			</div>
			<p class="mt-2 text-[11px] font-bold text-slate-500">실제 화면 Svelte 플러그인 연결</p>
		</button>

		<!-- 3단계: 엔진 인스턴스 (서비스 앱) -->
		<button
			onclick={() => (activeTab = 'apps')}
			class="group relative w-full overflow-hidden rounded-[1.75rem] border-2 bg-white p-5 text-left shadow-sm transition {activeTab ===
			'apps'
				? 'border-purple-500 bg-purple-50/20 ring-2 ring-purple-500/20'
				: 'border-slate-100 hover:border-purple-300'}"
		>
			<div class="mb-3 flex w-full items-center justify-between gap-2">
				<span
					class="min-w-0 truncate rounded-lg bg-purple-50 px-2 py-0.5 text-[11px] font-black tracking-wide text-purple-700"
					>3단계 · 엔진 인스턴스</span
				>
				<div
					class="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-purple-50 text-purple-600 transition-transform group-hover:scale-110"
				>
					<Icon icon="ph:puzzle-piece-bold" class="text-2xl" />
				</div>
			</div>
			<div class="text-3xl font-black tracking-tight text-slate-900">
				{loading ? '...' : countApps}
				<span class="ml-1 text-sm font-bold text-slate-400">개 인스턴스</span>
			</div>
			<p class="mt-2 text-[11px] font-bold text-slate-500">
				엔진에 옵션(JSON)을 넣어 생성한 인스턴스
			</p>
		</button>

		<!-- 4단계: 조립 번들 (완성 패키지) -->
		<button
			onclick={() => (activeTab = 'instances')}
			class="group relative w-full overflow-hidden rounded-[1.75rem] border-2 bg-white p-5 text-left shadow-sm transition {activeTab ===
			'instances'
				? 'border-rose-500 bg-rose-50/20 ring-2 ring-rose-500/20'
				: 'border-slate-100 hover:border-rose-300'}"
		>
			<div class="mb-3 flex w-full items-center justify-between gap-2">
				<span
					class="min-w-0 truncate rounded-lg bg-rose-50 px-2 py-0.5 text-[11px] font-black tracking-wide text-rose-700"
					>4단계 · 조립 번들</span
				>
				<div
					class="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 transition-transform group-hover:scale-110"
				>
					<Icon icon="ph:package-bold" class="text-2xl" />
				</div>
			</div>
			<div class="text-3xl font-black tracking-tight text-slate-900">
				{loading ? '...' : countInstances}
				<span class="ml-1 text-sm font-bold text-slate-400">개 번들</span>
			</div>
			<p class="mt-2 text-[11px] font-bold text-slate-500">
				인스턴스를 순서대로 묶어 게시판에 장착
			</p>
		</button>
	</section>

	<!-- ===================================================================== -->
	<!-- 3. 모드 탭 바 (조립 순서 1→2→3→4) -->
	<!-- ===================================================================== -->
	<nav class="no-scrollbar flex gap-2 overflow-x-auto border-b-2 border-slate-200">
		<button
			onclick={() => (activeTab = 'registries')}
			class="px-5 py-3.5 text-xs font-black tracking-wide whitespace-nowrap transition-all {activeTab ===
			'registries'
				? 'rounded-t-2xl border-b-4 border-amber-600 bg-amber-50/60 text-amber-800'
				: 'text-slate-400 hover:text-slate-700'}"
		>
			1. 레지스트리 · 추상화 ({registries.length})
		</button>
		<button
			onclick={() => (activeTab = 'engines')}
			class="px-5 py-3.5 text-xs font-black tracking-wide whitespace-nowrap transition-all {activeTab ===
			'engines'
				? 'rounded-t-2xl border-b-4 border-emerald-600 bg-emerald-50/60 text-emerald-800'
				: 'text-slate-400 hover:text-slate-700'}"
		>
			2. 구현 엔진 ({engines.length})
		</button>
		<button
			onclick={() => (activeTab = 'apps')}
			class="px-5 py-3.5 text-xs font-black tracking-wide whitespace-nowrap transition-all {activeTab ===
			'apps'
				? 'rounded-t-2xl border-b-4 border-purple-600 bg-purple-50/60 text-purple-800'
				: 'text-slate-400 hover:text-slate-700'}"
		>
			3. 엔진 인스턴스 ({serviceApps.length})
		</button>
		<button
			onclick={() => (activeTab = 'instances')}
			class="px-5 py-3.5 text-xs font-black tracking-wide whitespace-nowrap transition-all {activeTab ===
			'instances'
				? 'rounded-t-2xl border-b-4 border-rose-600 bg-rose-50/60 text-rose-700'
				: 'text-slate-400 hover:text-slate-700'}"
		>
			4. 조립 번들 ({serviceInstances.length})
		</button>
	</nav>

	<!-- ===================================================================== -->
	<!-- 4. 본문 컨텐츠 (반응형 카드 형식 위주) -->
	<!-- ===================================================================== -->
	{#if loading}
		<div class="flex justify-center py-20">
			<div class="flex flex-col items-center gap-3">
				<div
					class="h-10 w-10 animate-spin rounded-full border-4 border-rose-600 border-t-transparent"
				></div>
				<p class="font-mono text-xs font-bold text-slate-400">서비스 마스터 스캔 중...</p>
			</div>
		</div>
	{:else if activeTab === 'instances'}
		<ServiceInstancesTab
			{serviceInstances}
			{serviceApps}
			onEdit={(inst) => openModal('instance', inst)}
			onDelete={(id) => handleDelete('instance', id)}
			onCreate={() => openModal('instance')}
		/>
	{:else if activeTab === 'apps'}
		<ServiceAppsTab
			{serviceApps}
			onEdit={(app) => openModal('app', app)}
			onCreate={() => openModal('app')}
		/>
	{:else if activeTab === 'engines'}
		<ServiceEnginesTab
			{engines}
			onEdit={(engine) => openModal('engine', engine)}
			onDelete={(id) => handleDelete('engine', id)}
			onCreate={() => openModal('engine')}
		/>
	{:else}
		<ServiceRegistriesTab
			{registries}
			onEdit={(reg) => openModal('registry', reg)}
			onDelete={(id) => handleDelete('registry', id)}
			onCreate={() => openModal('registry')}
		/>
	{/if}
</div>

<ServiceEntityModal
	{showModal}
	{modalType}
	{isEditMode}
	bind:formData
	{registries}
	{engines}
	{serviceApps}
	onClose={() => (showModal = false)}
	onSubmit={handleSubmit}
/>
