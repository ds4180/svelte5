<script lang="ts">
	/**
	 * @file (app)/v1/admin/board/+page.svelte
	 * @description 게시판 인스턴스(공지, 자유, 갤러리 등) 통합 관리자
	 *              - 전사 표준 모던 엔터프라이즈 헤더 & 4대 핵심 관제 지표 요약 카드
	 *              - 반응형 카드 기반 본문 레이아웃 (모바일 세로/태블릿/데스크탑 최적화)
	 *              - 브라우저 탭 단일 진실 공급원(SSOT) 환경설정 타이틀 연동
	 *              - 탭 기반 네비게이션 (명부 조회 / 새 인스턴스 생성 및 설정)
	 */
	import { onDestroy, onMount } from 'svelte';
	import * as api from '$lib/api/admin';
	import { toast } from '$lib/runes/toast.svelte';
	import { navState } from '$lib/runes/nav.svelte';
	import { buildOptionMenuItems } from '$lib/utils/dynamicOptions';
	import { ALL_POST_META_KEYS } from '../../app/board/layouts/boardUtils';
	import { getSiteTitle } from '$lib/config/site';
	import {
		cloneBundleEntries,
		toggleServiceAppEntry,
		updateBoardServicePermissionOption
	} from '$lib/services/serviceAdminHelper';
	import Icon from '@iconify/svelte';
	import BoardListGrid from './components/BoardListGrid.svelte';
	import BoardFormTab from './components/BoardFormTab.svelte';
	import BoardSummaryCards from './components/BoardSummaryCards.svelte';
	import {
		DEFAULT_BOARD_OPTIONS,
		type BoardFormState,
		type BoardItem,
		type MetaModeKey,
		type ServiceAppItem,
		type ServiceInstanceItem,
		type ServiceRegistryItem
	} from './components/types';

	let boards = $state<BoardItem[]>([]);
	let serviceInstances = $state<ServiceInstanceItem[]>([]);
	let serviceApps = $state<ServiceAppItem[]>([]);
	let serviceEngines = $state<any[]>([]);
	let serviceRegistries = $state<ServiceRegistryItem[]>([]);
	let serviceSearchQuery = $state('');
	let loading = $state(true);
	let activeTab = $state<'list' | 'create'>('list');
	let filterLayout = $state<'ALL' | 'list' | 'gallery' | 'blog'>('ALL');
	let fieldsJsonMode = $state(false);
	let fieldsJsonText = $state('[]');
	let optionsJsonMode = $state(false);
	let optionsJsonText = $state(JSON.stringify(DEFAULT_BOARD_OPTIONS, null, 2));

	let editingBoard = $state<BoardFormState>({
		id: null,
		slug: '',
		name: '',
		description: '',
		layout_type: 'list',
		items_per_page: 10,
		min_read_rank: 0,
		min_write_rank: 2,
		service_instance_id: null,
		service_app_ids: [],
		fields_def: [],
		options: structuredClone(DEFAULT_BOARD_OPTIONS),
		is_active: true
	});

	// 📊 4대 관제 지표 요약 (반응형 파생 상태)
	const countTotal = $derived(boards.length);
	const countList = $derived(
		boards.filter((b) => !b.layout_type || b.layout_type === 'list').length
	);
	const countGallery = $derived(boards.filter((b) => b.layout_type === 'gallery').length);
	const countBlog = $derived(boards.filter((b) => b.layout_type === 'blog').length);

	// 필터링된 게시판 목록
	const filteredBoards = $derived(
		filterLayout === 'ALL'
			? boards
			: boards.filter((b) => (b.layout_type || 'list') === filterLayout)
	);

	// 📌 생성/수정 탭에서 게시판 세부 옵션(options JSON)을 우측 다이나믹 폼 상단에 실시간 동기화
	$effect(() => {
		if (activeTab !== 'create') {
			navState.clearPageMenus();
			return;
		}
		try {
			const parsed = JSON.parse(optionsJsonText || '{}');
			if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
				const items = buildOptionMenuItems(parsed, (key, nextVal) => {
					const updated = { ...parsed, [key]: nextVal };
					editingBoard.options = updated;
					optionsJsonText = JSON.stringify(updated, null, 2);
				});
				navState.setPageMenus(items);
			} else {
				navState.clearPageMenus();
			}
		} catch {
			// JSON 편집 중 문법 오류 시 기존 메뉴 유지
		}
	});

	onDestroy(() => {
		navState.clearPageMenus();
	});

	async function loadBoards() {
		loading = true;
		try {
			const [boardList, instanceList, appList, engineList, regList] = await Promise.all([
				api.adminGetBoards<BoardItem[]>(),
				api.adminGetServiceInstances<ServiceInstanceItem[]>({ silent: true }).catch(() => []),
				api.adminGetServiceApps<ServiceAppItem[]>({ silent: true }).catch(() => []),
				api.adminGetServiceEngines<any[]>({ silent: true }).catch(() => []),
				api.adminGetServiceRegistries<ServiceRegistryItem[]>({ silent: true }).catch(() => [])
			]);
			boards = boardList;
			serviceInstances = Array.isArray(instanceList) ? instanceList : [];
			serviceApps = Array.isArray(appList) ? appList : [];
			serviceEngines = Array.isArray(engineList) ? engineList : [];
			serviceRegistries = Array.isArray(regList) ? regList : [];
		} catch (e: any) {
			toast.error('게시판 목록 로드 실패: ' + (e.message || '오류가 발생했습니다.'));
		} finally {
			loading = false;
		}
	}

	onMount(() => {
		loadBoards();
		const onPullRefresh = () => {
			loadBoards();
		};
		window.addEventListener('app:pull-refresh', onPullRefresh);
		return () => window.removeEventListener('app:pull-refresh', onPullRefresh);
	});

	function resetForm() {
		fieldsJsonMode = false;
		optionsJsonMode = false;
		serviceSearchQuery = '';
		fieldsJsonText = '[]';
		optionsJsonText = JSON.stringify(DEFAULT_BOARD_OPTIONS, null, 2);
		editingBoard = {
			id: null,
			slug: '',
			name: '',
			description: '',
			layout_type: 'list',
			items_per_page: 10,
			min_read_rank: 0,
			min_write_rank: 2,
			service_instance_id: null,
			service_app_ids: [],
			fields_def: [],
			options: structuredClone(DEFAULT_BOARD_OPTIONS),
			is_active: true
		};
	}

	function startCreate() {
		resetForm();
		activeTab = 'create';
	}

	function startEdit(b: BoardItem) {
		const nextFields = Array.isArray(b.fields_def) ? b.fields_def : [];
		const nextOptions =
			b.options && typeof b.options === 'object' ? b.options : { use_list: true, use_view: true };
		fieldsJsonMode = false;
		optionsJsonMode = false;
		serviceSearchQuery = '';
		fieldsJsonText = JSON.stringify(nextFields, null, 2);
		optionsJsonText = JSON.stringify(nextOptions, null, 2);
		editingBoard = {
			...b,
			description: b.description ?? '',
			items_per_page: b.items_per_page ?? 10,
			layout_type: b.layout_type || 'list',
			min_read_rank: Number(b.min_read_rank ?? 0),
			min_write_rank: Number(b.min_write_rank ?? 2),
			service_instance_id: b.service_instance_id ?? null,
			service_app_ids: Array.isArray(b.service_app_ids) ? [...b.service_app_ids] : [],
			fields_def: nextFields,
			options: nextOptions,
			is_active: b.is_active ?? true
		};
		activeTab = 'create';
	}

	function toggleBoardServiceApp(appId: number) {
		editingBoard.service_app_ids = toggleServiceAppEntry(editingBoard.service_app_ids, appId);
	}

	function moveBoardServiceApp(idx: number, delta: number) {
		const list = [...(editingBoard.service_app_ids || [])];
		const nextIdx = idx + delta;
		if (nextIdx < 0 || nextIdx >= list.length) return;
		[list[idx], list[nextIdx]] = [list[nextIdx], list[idx]];
		editingBoard.service_app_ids = list;
	}

	function applyBundlePreset(bundleId: number | null) {
		if (!bundleId) return;
		const bundle = serviceInstances.find((i) => Number(i.id) === Number(bundleId));
		if (!bundle) return;
		editingBoard.service_app_ids = cloneBundleEntries(bundle.service_app_ids);
		toast.info(`'${bundle.name}' 번들 구성을 프리셋으로 불러왔습니다. 필요에 맞게 조정하세요.`);
	}

	function addCustomField() {
		const next = [
			...(editingBoard.fields_def || []),
			{
				key: `field_${(editingBoard.fields_def?.length || 0) + 1}`,
				label: '새 항목',
				type: 'text',
				placeholder: '',
				options_text: ''
			}
		];
		editingBoard.fields_def = next;
		fieldsJsonText = JSON.stringify(next, null, 2);
	}

	function removeCustomField(idx: number) {
		const next = (editingBoard.fields_def || []).filter((_, i) => i !== idx);
		editingBoard.fields_def = next;
		fieldsJsonText = JSON.stringify(next, null, 2);
	}

	function toggleFieldsJsonMode() {
		if (!fieldsJsonMode) {
			fieldsJsonText = JSON.stringify(editingBoard.fields_def || [], null, 2);
			fieldsJsonMode = true;
		} else {
			try {
				const parsed = JSON.parse(fieldsJsonText || '[]');
				if (!Array.isArray(parsed)) throw new Error('배열 형식이어야 합니다.');
				editingBoard.fields_def = parsed;
				fieldsJsonMode = false;
			} catch (err: any) {
				toast.error(
					'동적 필드 JSON 형식 오류: ' + (err.message || '올바른 JSON 배열을 입력하세요.')
				);
			}
		}
	}

	function syncOptionsState(nextOpts: Record<string, any>) {
		editingBoard.options = nextOpts;
		optionsJsonText = JSON.stringify(nextOpts, null, 2);
	}

	function toggleMetaKey(modeKey: MetaModeKey, metaKey: string) {
		const opts = { ...(editingBoard.options || {}) };
		const current = Array.isArray(opts[modeKey]) ? [...opts[modeKey]] : [...ALL_POST_META_KEYS];
		const exists = current.includes(metaKey);
		const next = exists ? current.filter((k) => k !== metaKey) : [...current, metaKey];
		opts[modeKey] = ALL_POST_META_KEYS.filter((k) => next.includes(k));
		syncOptionsState(opts);
	}

	function setAllMetaKeys(modeKey: MetaModeKey, enabled: boolean) {
		const opts = { ...(editingBoard.options || {}) };
		opts[modeKey] = enabled ? [...ALL_POST_META_KEYS] : [];
		syncOptionsState(opts);
	}

	function setBoardServicePermission(
		serviceId: string,
		field: 'read_policy' | 'write_policy',
		value: string
	) {
		const opts = updateBoardServicePermissionOption(editingBoard.options, serviceId, field, value);
		syncOptionsState(opts);
	}

	function setBoardOptionFlag(key: string, checked: boolean) {
		syncOptionsState({
			...(editingBoard.options || {}),
			[key]: checked
		});
	}

	function addOptionEntry() {
		const cur = { ...(editingBoard.options || {}) };
		let idx = Object.keys(cur).length + 1;
		while (`option_${idx}` in cur) idx++;
		cur[`option_${idx}`] = {
			label: `옵션 ${idx}`,
			type: 'toggle',
			value: true,
			dynamic_form: true
		};
		syncOptionsState(cur);
	}

	function updateOptionEntry(
		oldKey: string,
		newKey: string,
		entry: { label: string; type: string; value: any; dynamic_form: boolean; raw?: any }
	) {
		const cur = { ...(editingBoard.options || {}) };
		const cleanKey = (newKey || '').trim() || oldKey;
		if (cleanKey !== oldKey) {
			delete cur[oldKey];
		}
		let normalizedVal = entry.value;
		if (entry.type === 'toggle') normalizedVal = Boolean(entry.value);
		else if (entry.type === 'slider') normalizedVal = Number(entry.value || 0);
		else normalizedVal = String(entry.value ?? '');

		cur[cleanKey] = {
			...(entry.raw && typeof entry.raw === 'object' ? entry.raw : {}),
			label: entry.label || cleanKey,
			type: entry.type,
			value: normalizedVal,
			dynamic_form: Boolean(entry.dynamic_form)
		};
		syncOptionsState(cur);
	}

	function removeOptionEntry(key: string) {
		const cur = { ...(editingBoard.options || {}) };
		delete cur[key];
		syncOptionsState(cur);
	}

	function toggleOptionsJsonMode() {
		if (!optionsJsonMode) {
			optionsJsonText = JSON.stringify(editingBoard.options || {}, null, 2);
			optionsJsonMode = true;
		} else {
			try {
				const parsed = JSON.parse(optionsJsonText || '{}');
				if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
					throw new Error('JSON 객체 형식이어야 합니다.');
				}
				editingBoard.options = parsed;
				optionsJsonMode = false;
			} catch (err: any) {
				toast.error(
					'세부 옵션 JSON 형식 오류: ' + (err.message || '올바른 JSON 객체를 입력하세요.')
				);
			}
		}
	}

	async function handleSave() {
		if (!editingBoard.slug || !editingBoard.name) {
			toast.warning('게시판 주소(슬러그)와 이름은 필수 항목입니다.');
			return;
		}

		let finalFields = editingBoard.fields_def || [];
		if (fieldsJsonMode) {
			try {
				const parsed = JSON.parse(fieldsJsonText || '[]');
				if (!Array.isArray(parsed)) throw new Error('fields_def는 JSON 배열이어야 합니다.');
				finalFields = parsed;
			} catch (err: any) {
				toast.error('동적 필드 JSON 오류: ' + (err.message || 'JSON 형식을 확인하세요.'));
				return;
			}
		}

		let finalOptions = editingBoard.options || {};
		try {
			const parsedOpt = JSON.parse(optionsJsonText || '{}');
			if (!parsedOpt || typeof parsedOpt !== 'object' || Array.isArray(parsedOpt)) {
				throw new Error('options는 JSON 객체여야 합니다.');
			}
			finalOptions = parsedOpt;
		} catch (err: any) {
			toast.error('세부 옵션 JSON 오류: ' + (err.message || 'JSON 형식을 확인하세요.'));
			return;
		}

		const payload = {
			...editingBoard,
			items_per_page: Math.max(1, Number(editingBoard.items_per_page) || 10),
			min_read_rank: Number(editingBoard.min_read_rank ?? 0),
			min_write_rank: Number(editingBoard.min_write_rank ?? 2),
			service_instance_id: editingBoard.service_instance_id
				? Number(editingBoard.service_instance_id)
				: null,
			service_app_ids: (editingBoard.service_app_ids || []).map((entry) =>
				entry && typeof entry === 'object' ? entry : Number(entry)
			),
			fields_def: finalFields,
			options: finalOptions
		};

		try {
			if (!editingBoard.id) {
				await api.adminCreateBoard(payload);
				toast.success(`[${editingBoard.name}] 게시판 인스턴스가 성공적으로 생성되었습니다.`);
			} else {
				await api.adminUpdateBoard(editingBoard.id, payload);
				toast.success(`[${editingBoard.name}] 게시판 설정이 업데이트되었습니다.`);
			}
			resetForm();
			activeTab = 'list';
			await loadBoards();
		} catch (e: any) {
			toast.error('저장 실패: ' + (e.message || '오류가 발생했습니다.'));
		}
	}
</script>

<svelte:head>
	<title>{getSiteTitle('게시판 인스턴스 관리')}</title>
</svelte:head>

<div
	class="animate-fade-in mx-auto max-w-7xl space-y-8 px-4 pt-8 font-['Noto_Sans_KR','Outfit'] md:px-8"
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
					class="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-black tracking-widest text-blue-700 uppercase"
				>
					<Icon icon="ph:clipboard-text-bold" class="text-sm" />
					SYSTEM GOVERNANCE • BOARD INSTANCE
				</span>
				<span class="font-mono text-xs font-bold text-slate-400">v1/admin/board</span>
			</div>
			<h1
				class="text-3xl font-black tracking-tighter text-slate-900 uppercase italic sm:text-4xl md:text-5xl"
			>
				게시판 <span class="text-blue-600 not-italic">인스턴스 관리</span>
			</h1>
			<p class="mt-2 text-xs font-bold text-slate-500 sm:text-sm">
				공지사항, 자유게시판 등 시스템에서 가동할 실제 게시판 인스턴스를 설계하고 설정합니다.
			</p>
		</div>

		<!-- 상단 액션 버튼 그룹 -->
		<div class="flex w-full flex-wrap items-center gap-2.5 md:w-auto">
			<button
				onclick={startCreate}
				class="flex items-center gap-1.5 rounded-2xl border-2 border-blue-600 bg-blue-600 px-4 py-2.5 text-xs font-black tracking-wider text-white uppercase shadow-sm transition hover:bg-blue-700"
			>
				<Icon icon="ph:plus-circle-bold" class="text-base" />
				<span>새 게시판 등록</span>
			</button>

			<button
				onclick={loadBoards}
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

	<BoardSummaryCards
		{loading}
		{filterLayout}
		{countTotal}
		{countList}
		{countGallery}
		{countBlog}
		onSelectFilter={(layout) => {
			activeTab = 'list';
			filterLayout = layout;
		}}
	/>

	<!-- ===================================================================== -->
	<!-- 3. 모드 탭 바 (최소 1개, 일관성 및 확장성) -->
	<!-- ===================================================================== -->
	<nav class="no-scrollbar flex gap-2 overflow-x-auto border-b-2 border-slate-200">
		<button
			onclick={() => (activeTab = 'list')}
			class="px-6 py-3.5 text-xs font-black tracking-widest whitespace-nowrap uppercase transition-all {activeTab ===
			'list'
				? 'rounded-t-2xl border-b-4 border-blue-600 bg-blue-50/60 text-blue-700'
				: 'text-slate-400 hover:text-slate-700'}"
		>
			게시판 인스턴스 명부 ({filteredBoards.length})
		</button>
		<button
			onclick={startCreate}
			class="px-6 py-3.5 text-xs font-black tracking-widest whitespace-nowrap uppercase transition-all {activeTab ===
			'create'
				? 'rounded-t-2xl border-b-4 border-blue-600 bg-blue-50/60 text-blue-700'
				: 'text-slate-400 hover:text-slate-700'}"
		>
			{editingBoard.id ? `설정 수정: ${editingBoard.name}` : '새 게시판 인스턴스 등록'}
		</button>
	</nav>

	<!-- ===================================================================== -->
	<!-- 4. 본문 컨텐츠 (반응형 카드 형식 위주) -->
	<!-- ===================================================================== -->
	{#if loading}
		<div class="flex justify-center py-20">
			<div class="flex flex-col items-center gap-3">
				<div
					class="h-10 w-10 animate-spin rounded-full border-4 border-blue-600 border-t-transparent"
				></div>
				<p class="font-mono text-xs font-bold text-slate-400">게시판 인스턴스 스캔 중...</p>
			</div>
		</div>
	{:else if activeTab === 'list'}
		<BoardListGrid
			boards={filteredBoards}
			editingBoardId={editingBoard.id}
			onCreate={startCreate}
			onEdit={startEdit}
		/>
	{:else}
		<BoardFormTab
			bind:editingBoard
			{serviceInstances}
			{serviceApps}
			{serviceEngines}
			{serviceRegistries}
			bind:serviceSearchQuery
			{fieldsJsonMode}
			bind:fieldsJsonText
			{optionsJsonMode}
			bind:optionsJsonText
			onSetBoardOptionFlag={setBoardOptionFlag}
			onApplyBundlePreset={applyBundlePreset}
			onToggleServiceApp={toggleBoardServiceApp}
			onMoveServiceApp={moveBoardServiceApp}
			onSetServicePermission={setBoardServicePermission}
			onToggleFieldsJsonMode={toggleFieldsJsonMode}
			onAddCustomField={addCustomField}
			onRemoveCustomField={removeCustomField}
			onToggleOptionsJsonMode={toggleOptionsJsonMode}
			onAddOptionEntry={addOptionEntry}
			onUpdateOptionEntry={updateOptionEntry}
			onRemoveOptionEntry={removeOptionEntry}
			onSyncOptions={syncOptionsState}
			onToggleMetaKey={toggleMetaKey}
			onSetAllMetaKeys={setAllMetaKeys}
			onSave={handleSave}
			onCancel={() => {
				resetForm();
				activeTab = 'list';
			}}
		/>
	{/if}
</div>
