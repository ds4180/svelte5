<script lang="ts">
	/**
	 * ============================================================================
	 * [관리자 현장 조사·설문 관제 & 양식 빌더 (/v1/admin/survey/+page.svelte)]
	 * ============================================================================
	 */
	import { onMount } from 'svelte';
	import * as api from '$lib/api/admin';
	import * as surveyApi from '$lib/api/survey';
	import type { SurveyCampaign, SurveySettings, SurveyTemplate } from '$lib/api/survey';
	import {
		DEFAULT_SURVEY_SETTINGS,
		stripHtml,
		createEmptySurveyForm,
		createFormFromTemplate,
		createFormFromCampaign,
		buildPreviewCampaignFromForm,
		saveSurveyCampaignWithMedia,
		saveSurveyTemplateWithMedia
	} from '$lib/services/surveyAdminService';
	import { toast } from '$lib/runes/toast.svelte';
	import { getSiteTitle } from '$lib/config/site';
	import { formatApiError } from '$lib/utils/error';
	import Icon from '@iconify/svelte';
	import SurveyCampaignsTab from './components/SurveyCampaignsTab.svelte';
	import SurveyTemplatesTab from './components/SurveyTemplatesTab.svelte';
	import SurveySettingsTab from './components/SurveySettingsTab.svelte';
	import SurveyEditorModal from './components/SurveyEditorModal.svelte';
	import SurveyTemplateModal from './components/SurveyTemplateModal.svelte';
	import SurveyPreviewModal from './components/SurveyPreviewModal.svelte';

	let loading = $state(true);
	let activeTab = $state<'campaigns' | 'templates' | 'settings'>('campaigns');
	let campaigns = $state<SurveyCampaign[]>([]);
	let templates = $state<SurveyTemplate[]>([]);
	let groups = $state<any[]>([]);
	let users = $state<any[]>([]);
	let vehiclePool = $state<Array<{ vehicle_no: string; route: string }>>([]);
	let vehicleRoutes = $state<string[]>([]);
	let surveySettings = $state<SurveySettings>({ ...DEFAULT_SURVEY_SETTINGS });
	let savingSettings = $state(false);

	// 📊 상단 4대 관제 지표 요약
	const countTotal = $derived(campaigns.length);
	const countOpen = $derived(campaigns.filter((c) => c.status === 'OPEN').length);
	const countDraft = $derived(campaigns.filter((c) => c.status === 'DRAFT').length);
	const countClosed = $derived(
		campaigns.filter((c) => c.status === 'CLOSED' || c.status === 'ARCHIVED').length
	);

	// 필터 상태 (과거 이력 검색 지원)
	let filterStatus = $state('');
	let filterCategory = $state('');
	let filterYear = $state('');
	let filterKeyword = $state('');

	// 보고서 및 미리보기 모달 상태
	let activeReportCampaign = $state<SurveyCampaign | null>(null);
	let previewCampaign = $state<SurveyCampaign | null>(null);

	function openPreviewFromForm() {
		previewCampaign = buildPreviewCampaignFromForm(form, editingId);
	}

	// 양식 빌더 & 템플릿 보관함 상태
	let showEditor = $state(false);
	let showTemplateModal = $state(false);
	let templateNameInput = $state('');
	let showSaveTemplateBox = $state(false);
	let savingTemplate = $state(false);
	let editingId = $state<number | null>(null);
	let editorRenderKey = $state(0);
	let saving = $state(false);

	let form = $state(createEmptySurveyForm());

	async function loadAll() {
		loading = true;
		try {
			const [campRes, tplRes, grpRes, usrRes, setRes, vehRes] = await Promise.all([
				surveyApi.adminListSurveyCampaigns({
					status: filterStatus || undefined,
					category: filterCategory || undefined,
					year: filterYear || undefined,
					keyword: filterKeyword.trim() || undefined
				}),
				surveyApi.adminListSurveyTemplates().catch(() => ({ templates: [] })),
				api.adminGetGroups({ silent: true }).catch(() => []),
				api.adminGetTargetGroupUsers({ silent: true }).catch(() => []),
				surveyApi.adminGetSurveySettings().catch(() => null),
				surveyApi
					.getSurveyVehicles()
					.catch(() => ({ vehicles: [], routes: [], my_default_vehicle: null }))
			]);
			campaigns = campRes.campaigns || [];
			templates = tplRes.templates || [];
			groups = Array.isArray(grpRes) ? grpRes : grpRes?.groups || [];
			users = Array.isArray(usrRes) ? usrRes : usrRes?.users || [];
			vehiclePool = vehRes?.vehicles || [];
			vehicleRoutes = vehRes?.routes || [];
			if (setRes?.settings) {
				surveySettings = { ...DEFAULT_SURVEY_SETTINGS, ...setRes.settings };
			}
		} catch (e) {
			toast.error('조사 목록 로드 실패: ' + formatApiError(e, '오류'));
		} finally {
			loading = false;
		}
	}

	async function saveSettings() {
		if (savingSettings) return;
		savingSettings = true;
		try {
			const res = await surveyApi.adminUpdateSurveySettings(surveySettings);
			if (res?.settings) {
				surveySettings = { ...DEFAULT_SURVEY_SETTINGS, ...res.settings };
			}
			toast.success(res?.message || '설문 설정이 저장되었습니다.');
		} catch (e) {
			toast.error('설정 저장 실패: ' + formatApiError(e, '오류'));
		} finally {
			savingSettings = false;
		}
	}

	async function reloadTemplates() {
		try {
			const res = await surveyApi.adminListSurveyTemplates();
			templates = res.templates || [];
		} catch {
			// 무시
		}
	}

	function applyTemplateToNewForm(tpl: SurveyTemplate) {
		editingId = null;
		form = createFormFromTemplate(tpl, surveySettings);
		showTemplateModal = false;
		showSaveTemplateBox = false;
		showEditor = true;
		toast.success(`'${tpl.name}' 템플릿을 불러왔습니다.`);
	}

	function applyTemplateIntoCurrentForm(tpl: SurveyTemplate) {
		form.category = tpl.category || form.category;
		form.submit_scope = tpl.submit_scope || form.submit_scope;
		if (!form.title.trim()) form.title = tpl.name;
		if (!stripHtml(form.description) && tpl.description) {
			form.description = tpl.description;
			editorRenderKey++;
		}
		form.fields = JSON.parse(JSON.stringify(tpl.form_schema || []));
		toast.success(`현재 양식에 '${tpl.name}' 문항 구성을 불러왔습니다.`);
	}

	async function saveCurrentFormAsTemplate() {
		const name = templateNameInput.trim() || form.title.trim();
		if (!name) {
			toast.warning('저장할 템플릿 이름을 입력해 주세요.');
			return;
		}
		if (form.fields.length === 0) {
			toast.warning('최소 1개 이상의 문항이 있어야 템플릿으로 저장할 수 있습니다.');
			return;
		}
		savingTemplate = true;
		try {
			const res = await saveSurveyTemplateWithMedia({
				name,
				form,
				editingId
			});
			form.description = res.description;
			toast.success(res.message);
			showSaveTemplateBox = false;
			templateNameInput = '';
			await reloadTemplates();
		} catch (e) {
			toast.error('템플릿 저장 실패: ' + formatApiError(e, '오류'));
		} finally {
			savingTemplate = false;
		}
	}

	async function saveCampaignAsTemplate(c: SurveyCampaign) {
		const name = prompt('저장할 템플릿 이름을 입력하세요:', c.title);
		if (!name || !name.trim()) return;
		try {
			const res = await surveyApi.adminSaveSurveyTemplate({
				name: name.trim(),
				category: c.category || 'GENERAL',
				description: c.description || '',
				submit_scope: c.submit_scope || 'USER',
				form_schema: JSON.parse(JSON.stringify(c.form_schema || []))
			});
			toast.success(res.message);
			await reloadTemplates();
		} catch (e) {
			toast.error('템플릿 저장 실패: ' + formatApiError(e, '오류'));
		}
	}

	async function handleDeleteTemplate(tpl: SurveyTemplate) {
		if (!confirm(`'${tpl.name}' 템플릿을 삭제할까요?`)) return;
		try {
			const res = await surveyApi.adminDeleteSurveyTemplate(tpl.id);
			toast.success(res.message);
			await reloadTemplates();
		} catch (e) {
			toast.error('템플릿 삭제 실패: ' + formatApiError(e, '오류'));
		}
	}

	function openCreateModal() {
		editingId = null;
		form = createEmptySurveyForm(surveySettings);
		showEditor = true;
	}

	function openEditModal(c: SurveyCampaign, asClone = false) {
		editingId = asClone ? null : c.id;
		form = createFormFromCampaign(c, asClone);
		showEditor = true;
	}

	async function saveCampaign(publishNow = false) {
		if (saving) return;
		if (!form.title.trim()) {
			toast.warning('조사 제목을 입력해 주세요.');
			return;
		}
		if (form.fields.length === 0) {
			toast.warning('최소 1개 이상의 질문 문항을 추가해 주세요.');
			return;
		}

		saving = true;
		try {
			const res = await saveSurveyCampaignWithMedia({
				form,
				editingId,
				publishNow
			});
			form.description = res.description;
			toast.success(res.message);
			showEditor = false;
			await loadAll();
		} catch (e) {
			toast.error('저장 실패: ' + formatApiError(e, '오류'));
		} finally {
			saving = false;
		}
	}

	async function handlePublish(c: SurveyCampaign) {
		if (!confirm(`'${c.title}' 조사를 지금 배포(OPEN)하고 대상자에게 알림을 발송할까요?`)) return;
		try {
			const res = await surveyApi.adminPublishSurveyCampaign(c.id);
			toast.success(res.message);
			await loadAll();
		} catch (e) {
			toast.error('배포 실패: ' + formatApiError(e, '오류'));
		}
	}

	async function handleClose(c: SurveyCampaign) {
		if (!confirm(`'${c.title}' 조사를 마감(CLOSED) 처리할까요?`)) return;
		try {
			const res = await surveyApi.adminCloseSurveyCampaign(c.id);
			toast.success(res.message);
			await loadAll();
		} catch (e) {
			toast.error('마감 실패: ' + formatApiError(e, '오류'));
		}
	}

	async function handleDelete(c: SurveyCampaign) {
		if (!confirm(`'${c.title}' 조사를 삭제(숨김) 처리할까요?`)) return;
		try {
			await surveyApi.adminDeleteSurveyCampaign(c.id);
			toast.success('삭제되었습니다.');
			if (activeReportCampaign?.id === c.id) activeReportCampaign = null;
			await loadAll();
		} catch (e) {
			toast.error('삭제 실패: ' + formatApiError(e, '오류'));
		}
	}

	onMount(loadAll);
</script>

<svelte:head>
	<title>{getSiteTitle('현장 조사·설문 관리')}</title>
</svelte:head>

<div
	class="mx-auto max-w-7xl space-y-6 px-4 py-8 pb-24 font-['Noto_Sans_KR','Outfit'] md:space-y-8 md:px-6 lg:px-8"
>
	<!-- ===================================================================== -->
	<!-- 1단계: 페이지 헤더 & 액션 바 (도메인 액션 -> 새로고침 -> 관리자 홈) -->
	<!-- ===================================================================== -->
	<div
		class="flex flex-col gap-4 border-b-2 border-slate-900 pb-6 md:flex-row md:items-end md:justify-between md:border-b-4 md:pb-8"
	>
		<div>
			<div class="flex items-center gap-2">
				<span
					class="inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-3 py-1 text-[11px] font-black tracking-widest text-emerald-400 uppercase"
				>
					<span class="h-2 w-2 animate-ping rounded-full bg-emerald-400"></span>
					System Governance
				</span>
				<span class="text-xs font-bold text-slate-400">v1/admin/survey</span>
			</div>
			<h1
				class="mt-2 text-3xl font-black tracking-tight text-slate-900 uppercase italic md:text-4xl"
			>
				현장 <span class="text-blue-600 not-italic">조사·설문 관제</span>
			</h1>
			<p class="mt-1 text-sm font-medium text-slate-500">
				JSONB 동적 조사 양식 생성·배포, 미제출자 독촉 푸시, 실시간 통계 보고 및 템플릿을 관리합니다.
			</p>
		</div>

		<div class="flex flex-wrap items-center gap-3">
			<button
				type="button"
				onclick={() => openCreateModal()}
				class="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2 text-xs font-black text-white shadow-md transition hover:bg-blue-700 active:scale-95"
			>
				<Icon icon="solar:add-circle-bold" class="text-base" />
				<span>새 조사 만들기</span>
			</button>
			<button
				type="button"
				onclick={loadAll}
				disabled={loading}
				class="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 shadow-sm transition hover:bg-slate-50 active:scale-95 disabled:opacity-50"
			>
				<Icon icon="solar:restart-bold" class="text-base {loading ? 'animate-spin' : ''}" />
				<span>새로고침</span>
			</button>
			<a
				href="/v1/admin"
				class="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 shadow-sm transition hover:bg-slate-50 active:scale-95"
			>
				<Icon icon="solar:home-smile-angle-bold-duotone" class="text-base text-slate-500" />
				<span>관리자 홈</span>
			</a>
		</div>
	</div>

	<!-- ===================================================================== -->
	<!-- 2단계: 상단 4대 관제 지표 요약 카드 -->
	<!-- ===================================================================== -->
	<div class="grid grid-cols-2 gap-4 md:grid-cols-4 md:gap-5">
		<div
			class="flex flex-col justify-between rounded-[1.75rem] border-2 border-slate-200 bg-white p-5 shadow-sm"
		>
			<div class="flex items-center justify-between">
				<span class="text-xs font-black tracking-wider text-slate-400 uppercase">Total</span>
				<div
					class="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600"
				>
					<Icon icon="solar:clipboard-list-bold-duotone" class="text-xl" />
				</div>
			</div>
			<div class="mt-4">
				<div class="text-3xl font-black text-slate-900">
					{countTotal.toLocaleString()} <span class="text-xs font-normal text-slate-500">건</span>
				</div>
				<div class="mt-1 text-xs font-bold text-indigo-600">전체 조사 캠페인</div>
			</div>
		</div>

		<div
			class="flex flex-col justify-between rounded-[1.75rem] border-2 border-slate-200 bg-white p-5 shadow-sm"
		>
			<div class="flex items-center justify-between">
				<span class="text-xs font-black tracking-wider text-slate-400 uppercase">Open</span>
				<div
					class="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600"
				>
					<Icon icon="solar:play-circle-bold-duotone" class="text-xl" />
				</div>
			</div>
			<div class="mt-4">
				<div class="text-3xl font-black text-emerald-600">
					{countOpen.toLocaleString()} <span class="text-xs font-normal text-slate-500">건</span>
				</div>
				<div class="mt-1 text-xs font-bold text-slate-400">진행중 (응답 수집)</div>
			</div>
		</div>

		<div
			class="flex flex-col justify-between rounded-[1.75rem] border-2 border-slate-200 bg-white p-5 shadow-sm"
		>
			<div class="flex items-center justify-between">
				<span class="text-xs font-black tracking-wider text-slate-400 uppercase">Draft</span>
				<div class="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
					<Icon icon="solar:pen-new-square-bold-duotone" class="text-xl" />
				</div>
			</div>
			<div class="mt-4">
				<div class="text-3xl font-black text-amber-600">
					{countDraft.toLocaleString()} <span class="text-xs font-normal text-slate-500">건</span>
				</div>
				<div class="mt-1 text-xs font-bold text-slate-400">작성중 (배포 대기)</div>
			</div>
		</div>

		<div
			class="flex flex-col justify-between rounded-[1.75rem] border-2 border-slate-200 bg-white p-5 shadow-sm"
		>
			<div class="flex items-center justify-between">
				<span class="text-xs font-black tracking-wider text-slate-400 uppercase">Closed</span>
				<div
					class="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-600"
				>
					<Icon icon="solar:archive-check-bold-duotone" class="text-xl" />
				</div>
			</div>
			<div class="mt-4">
				<div class="text-3xl font-black text-slate-700">
					{countClosed.toLocaleString()} <span class="text-xs font-normal text-slate-500">건</span>
				</div>
				<div class="mt-1 text-xs font-bold text-slate-400">마감 / 과거 이력</div>
			</div>
		</div>
	</div>

	<!-- ===================================================================== -->
	<!-- 3단계: 전사 공통 탭 바 -->
	<!-- ===================================================================== -->
	<div class="flex items-center gap-2 overflow-x-auto border-b-2 border-slate-200">
		<button
			type="button"
			onclick={() => (activeTab = 'campaigns')}
			class="flex items-center gap-2 rounded-t-2xl px-6 py-3 text-xs font-black whitespace-nowrap transition {activeTab ===
			'campaigns'
				? 'border-b-4 border-blue-600 bg-blue-50/50 text-blue-600'
				: 'text-slate-400 hover:text-slate-700'}"
		>
			<Icon icon="solar:clipboard-list-bold-duotone" class="text-base" />
			<span>조사 캠페인 목록 ({campaigns.length})</span>
		</button>
		<button
			type="button"
			onclick={() => (activeTab = 'templates')}
			class="flex items-center gap-2 rounded-t-2xl px-6 py-3 text-xs font-black whitespace-nowrap transition {activeTab ===
			'templates'
				? 'border-b-4 border-blue-600 bg-blue-50/50 text-blue-600'
				: 'text-slate-400 hover:text-slate-700'}"
		>
			<Icon icon="solar:folder-with-files-bold-duotone" class="text-base" />
			<span>템플릿 보관함 ({templates.length})</span>
		</button>
		<!-- ⚙️ 설정 탭 (항상 마지막 위치) -->
		<button
			type="button"
			onclick={() => (activeTab = 'settings')}
			class="flex items-center gap-2 rounded-t-2xl px-6 py-3 text-xs font-black whitespace-nowrap transition {activeTab ===
			'settings'
				? 'border-b-4 border-blue-600 bg-blue-50/50 text-blue-600'
				: 'text-slate-400 hover:text-slate-700'}"
		>
			<Icon icon="solar:settings-bold-duotone" class="text-base" />
			<span>설정</span>
		</button>
	</div>

	<!-- ===================================================================== -->
	<!-- 4단계: 본문 반응형 카드 영역 -->
	<!-- ===================================================================== -->
	{#if activeTab === 'campaigns'}
		<SurveyCampaignsTab
			{campaigns}
			{loading}
			bind:activeReportCampaign
			bind:filterStatus
			bind:filterCategory
			bind:filterYear
			bind:filterKeyword
			onSearch={loadAll}
			onCreate={openCreateModal}
			onPreview={(c) => (previewCampaign = c)}
			onPublish={handlePublish}
			onCloseCampaign={handleClose}
			onEdit={openEditModal}
			onSaveAsTemplate={saveCampaignAsTemplate}
			onDelete={handleDelete}
		/>
	{:else if activeTab === 'templates'}
		<SurveyTemplatesTab
			{templates}
			onApply={applyTemplateToNewForm}
			onDelete={handleDeleteTemplate}
		/>
	{:else}
		<SurveySettingsTab
			bind:surveySettings
			{savingSettings}
			onSave={saveSettings}
		/>
	{/if}
</div>

{#if showEditor}
	<SurveyEditorModal
		bind:form
		{editingId}
		{editorRenderKey}
		{saving}
		{savingTemplate}
		{templates}
		{groups}
		{users}
		{vehiclePool}
		{vehicleRoutes}
		{surveySettings}
		bind:showSaveTemplateBox
		bind:templateNameInput
		onClose={() => (showEditor = false)}
		onApplyTemplate={applyTemplateIntoCurrentForm}
		onSaveAsTemplate={saveCurrentFormAsTemplate}
		onPreview={openPreviewFromForm}
		onSave={saveCampaign}
	/>
{/if}

{#if showTemplateModal}
	<SurveyTemplateModal
		{templates}
		onClose={() => (showTemplateModal = false)}
		onApply={applyTemplateToNewForm}
		onDelete={handleDeleteTemplate}
	/>
{/if}

{#if previewCampaign}
	<SurveyPreviewModal
		campaign={previewCampaign}
		onClose={() => (previewCampaign = null)}
	/>
{/if}
