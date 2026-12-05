<script lang="ts">
	/**
	 * ============================================================================
	 * [위젯 레지스트리 관리자 시스템 앱 ((app)/v1/admin/widgets/+page.svelte)]
	 * ============================================================================
	 * - 관리자 메뉴 추가 템플릿(5단계 통일 레이아웃) 100% 준수
	 * - Lv.9(ROOT) 전용 읽기·쓰기 거버넌스 (SSR 가드 + 백엔드 L9 엄격 인가)
	 * - SafeHtml 동적 위젯의 실시간 ON/OFF(Kill-Switch), min_read_rank, 에디터 노출 제어
	 * - 원클릭 HTML 스니펫 복사 및 라이브 샌드박스 실시간 렌더링 미리보기
	 */
	import { onMount } from 'svelte';
	import { fastApi } from '$lib/api';
	import { toast } from '$lib/runes/toast.svelte';
	import { getSiteTitle } from '$lib/config/site';
	import { RANK_LEVELS } from '$lib/config/rank';
	import { invalidateWidgetRuntimeCache } from '$lib/widgets/registry';
	import SafeHtml from '$lib/components/SafeHtml.svelte';
	import { portal } from '$lib/actions/portal';
	import Icon from '@iconify/svelte';

	interface WidgetPolicyItem {
		widget_id: string;
		engine_id: string;
		is_builtin: boolean;
		label: string;
		category: 'media' | 'data' | 'live' | 'layout' | string;
		icon: string;
		selector: string;
		description: string;
		is_active: boolean;
		min_read_rank: number;
		show_in_editor: boolean;
		default_props: Record<string, any>;
		html_template: string;
		sample_html: string;
	}

	let widgets = $state<WidgetPolicyItem[]>([]);
	let isLoading = $state(true);
	let savingId = $state<string | null>(null);
	let resetting = $state(false);

	let activeTab = $state<'catalog' | 'sandbox'>('catalog');
	let categoryFilter = $state<'ALL' | 'live' | 'media' | 'data' | 'layout'>('ALL');
	let editingWidgetId = $state<string | null>(null);
	let draftSampleHtml = $state('');
	let draftHtmlTemplate = $state('');
	let draftDefaultPropsJson = $state('');
	let draftDescription = $state('');
	let draftJsonError = $state('');

	// 새 커스텀 위젯 등록 모달 상태
	let showCreateModal = $state(false);
	let creating = $state(false);
	let createError = $state('');
	let newWidget = $state({
		widget_id: '',
		engine_id: 'html-template',
		label: '',
		description: '',
		min_read_rank: 0,
		default_props_json: '{\n  "title": "안내 제목",\n  "message": "여기에 내용을 입력하세요."\n}',
		html_template:
			'<div class="rounded-2xl border border-blue-200 bg-blue-50 p-4">\n  <div class="text-sm font-black text-blue-900">{{title}}</div>\n  <p class="mt-1 text-xs text-blue-700">{{message}}</p>\n</div>',
		sample_html: ''
	});

	let sandboxWidgetId = $state<string>('board-recent');
	let sandboxHtml = $state(
		'<div data-widget="board-recent" data-slug="notice" data-limit="5" data-title="📢 최신 공지사항 (실시간 미리보기)"></div>'
	);
	let sandboxRenderKey = $state(0);

	// 📊 4대 요약 지표 카드 파생 상태
	const countTotal = $derived(widgets.length);
	const countActive = $derived(widgets.filter((w) => w.is_active).length);
	const countLive = $derived(widgets.filter((w) => w.category === 'live').length);
	const countInEditor = $derived(widgets.filter((w) => w.show_in_editor).length);

	const filteredWidgets = $derived(
		categoryFilter === 'ALL' ? widgets : widgets.filter((w) => w.category === categoryFilter)
	);

	const CATEGORY_META: Record<string, { label: string; badgeClass: string }> = {
		live: { label: '실시간 데이터', badgeClass: 'bg-blue-50 text-blue-700 border-blue-200' },
		media: { label: '미디어 블록', badgeClass: 'bg-rose-50 text-rose-700 border-rose-200' },
		data: { label: '데이터 시각화', badgeClass: 'bg-amber-50 text-amber-700 border-amber-200' },
		layout: { label: '레이아웃', badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200' }
	};

	async function loadWidgets() {
		isLoading = true;
		try {
			const res = await fastApi<any>('GET', '/api/v1/admin/widgets');
			widgets = Array.isArray(res?.widgets) ? res.widgets : [];
		} catch (err: any) {
			toast.error(err?.message || '위젯 레지스트리를 불러오지 못했습니다.');
		} finally {
			isLoading = false;
		}
	}

	onMount(loadWidgets);

	async function patchWidget(item: WidgetPolicyItem, patch: Partial<WidgetPolicyItem>) {
		if (savingId) return;
		savingId = item.widget_id;
		try {
			const updated = await fastApi<WidgetPolicyItem>('PUT', `/api/v1/admin/widgets/${item.widget_id}`, patch);
			widgets = widgets.map((w) => (w.widget_id === item.widget_id ? updated : w));
			invalidateWidgetRuntimeCache();
			toast.success(`[${updated.label}] 정책이 저장되었습니다.`);
		} catch (err: any) {
			toast.error(err?.message || '위젯 정책 저장에 실패했습니다.');
		} finally {
			savingId = null;
		}
	}

	async function handleResetAll() {
		if (resetting) return;
		if (!confirm('모든 위젯 정책을 시스템 기본값으로 초기화하시겠습니까?')) return;
		resetting = true;
		try {
			const res = await fastApi<any>('POST', '/api/v1/admin/widgets/reset');
			widgets = Array.isArray(res?.widgets) ? res.widgets : [];
			invalidateWidgetRuntimeCache();
			toast.success('전체 위젯 정책을 기본값으로 초기화했습니다.');
		} catch (err: any) {
			toast.error(err?.message || '초기화에 실패했습니다.');
		} finally {
			resetting = false;
		}
	}

	async function copySnippet(item: WidgetPolicyItem) {
		try {
			await navigator.clipboard.writeText(item.sample_html);
			toast.success(`[${item.label}] HTML 호출 코드가 클립보드에 복사되었습니다.`);
		} catch {
			toast.error('클립보드 복사에 실패했습니다.');
		}
	}

	function startEditWidgetCode(item: WidgetPolicyItem) {
		if (editingWidgetId === item.widget_id) {
			editingWidgetId = null;
			return;
		}
		editingWidgetId = item.widget_id;
		draftSampleHtml = item.sample_html || '';
		draftHtmlTemplate = item.html_template || '';
		draftDefaultPropsJson = JSON.stringify(item.default_props || {}, null, 2);
		draftDescription = item.description || '';
		draftJsonError = '';
	}

	async function saveWidgetCode(item: WidgetPolicyItem) {
		draftJsonError = '';
		let parsedProps: Record<string, any> = {};
		try {
			const trimmed = draftDefaultPropsJson.trim();
			parsedProps = trimmed ? JSON.parse(trimmed) : {};
			if (typeof parsedProps !== 'object' || Array.isArray(parsedProps) || parsedProps === null) {
				draftJsonError = 'default_props는 JSON 객체({ ... }) 형식이어야 합니다.';
				return;
			}
		} catch (e: any) {
			draftJsonError = 'JSON 문법 오류: ' + (e?.message || '형식을 확인해 주세요.');
			return;
		}

		await patchWidget(item, {
			sample_html: draftSampleHtml.trim(),
			html_template: draftHtmlTemplate.trim(),
			default_props: parsedProps,
			description: draftDescription.trim()
		});
		editingWidgetId = null;
	}

	function openCreateModal() {
		createError = '';
		newWidget = {
			widget_id: '',
			engine_id: 'html-template',
			label: '',
			description: '',
			min_read_rank: 0,
			default_props_json: '{\n  "title": "비상 연락망",\n  "phone": "064-000-0000"\n}',
			html_template:
				'<div class="rounded-2xl border border-blue-200 bg-blue-50 p-4">\n  <div class="text-sm font-black text-blue-900">📞 {{title}}</div>\n  <p class="mt-1 text-xs font-bold text-blue-700">{{phone}}</p>\n</div>',
			sample_html: ''
		};
		showCreateModal = true;
	}

	function handleEnginePresetChange(engineId: string) {
		newWidget.engine_id = engineId;
		if (engineId === 'board-recent') {
			newWidget.default_props_json = '{\n  "slug": "free",\n  "limit": 4,\n  "layout": "card",\n  "title": "💬 자유게시판 최신글"\n}';
		} else if (engineId === 'kpi-grid') {
			newWidget.default_props_json = '{\n  "title": "핵심 지표",\n  "items": [\n    { "label": "지표 1", "value": "100%", "sub": "정상", "tone": "emerald" },\n    { "label": "지표 2", "value": "12건", "sub": "금주 누적", "tone": "blue" }\n  ]\n}';
		} else if (engineId === 'tabs') {
			newWidget.default_props_json = '{\n  "title": "단계별 안내",\n  "mode": "steps",\n  "items": [\n    { "label": "1단계", "content": "<p>첫 번째 안내 내용</p>" },\n    { "label": "2단계", "content": "<p>두 번째 안내 내용</p>" }\n  ]\n}';
		} else if (engineId === 'schedule-upcoming') {
			newWidget.default_props_json = '{\n  "title": "📅 다가오는 일정",\n  "limit": 5,\n  "days": 30,\n  "category": "GLOBAL"\n}';
		} else if (engineId === 'read-confirm') {
			newWidget.default_props_json = '{\n  "key": "notice-2026",\n  "title": "공지사항 필독 확인",\n  "buttonText": "숙지 완료 확인"\n}';
		} else if (engineId === 'biometric-confirm') {
			newWidget.default_props_json = '{\n  "key": "bio-safety-2026",\n  "title": "지문인식 필독 전자서명",\n  "buttonText": "지문인식으로 확인 서명"\n}';
		} else if (engineId === 'approval') {
			newWidget.default_props_json = '{\n  "key": "doc-approval-2026",\n  "title": "📋 문서 승인 · 결재",\n  "approveRank": 4\n}';
		} else if (engineId === 'countdown') {
			newWidget.default_props_json = '{\n  "title": "⏳ 마감까지 남은 시간",\n  "target": "2026-12-31T18:00:00+09:00",\n  "doneText": "🎉 마감되었습니다.",\n  "tone": "blue"\n}';
		} else if (engineId === 'timeline') {
			newWidget.default_props_json = '{\n  "title": "🗺️ 진행 단계",\n  "items": [\n    { "date": "1단계", "title": "준비", "desc": "사전 점검", "status": "done" },\n    { "date": "2단계", "title": "진행", "desc": "현장 적용", "status": "active" }\n  ]\n}';
		} else if (engineId === 'checklist') {
			newWidget.default_props_json = '{\n  "key": "custom-check",\n  "title": "✅ 점검표",\n  "items": ["항목 1 확인", "항목 2 확인"]\n}';
		} else if (engineId === 'faq') {
			newWidget.default_props_json = '{\n  "title": "❓ FAQ",\n  "items": [{ "q": "자주 묻는 질문", "a": "답변 내용" }]\n}';
		} else if (engineId === 'link-grid') {
			newWidget.default_props_json = '{\n  "title": "🚀 빠른 바로가기",\n  "cols": 3,\n  "items": [{ "label": "공지사항", "desc": "최신 공지", "href": "/v1/board/notice", "icon": "ph:megaphone-bold", "tone": "blue" }]\n}';
		} else if (engineId === 'chart-advanced') {
			newWidget.default_props_json = '{\n  "preset": "dual-axis-ops",\n  "title": "📊 월별 운행 실적 & 정시율 추이",\n  "subtitle": "이중 Y축 + 목표 기준선 + 데이터 라벨",\n  "height": 340\n}';
		} else if (engineId === 'html-template') {
			newWidget.default_props_json = '{\n  "title": "비상 연락망",\n  "phone": "064-000-0000"\n}';
		} else {
			newWidget.default_props_json = '{}';
		}
	}

	async function submitCreateWidget() {
		createError = '';
		const wid = newWidget.widget_id.trim().toLowerCase();
		if (!/^[a-z0-9][a-z0-9_-]{1,48}$/.test(wid)) {
			createError = '위젯 ID는 영문 소문자·숫자·하이픈(-)·언더스코어(_) 2~49자로 입력하세요.';
			return;
		}
		if (!newWidget.label.trim()) {
			createError = '위젯 표시 이름(라벨)을 입력하세요.';
			return;
		}
		let parsedProps: Record<string, any> = {};
		try {
			const trimmed = newWidget.default_props_json.trim();
			parsedProps = trimmed ? JSON.parse(trimmed) : {};
			if (typeof parsedProps !== 'object' || Array.isArray(parsedProps) || parsedProps === null) {
				createError = '기본 옵션은 JSON 객체({ ... }) 형식이어야 합니다.';
				return;
			}
		} catch (e: any) {
			createError = '기본 옵션 JSON 문법 오류: ' + (e?.message || '형식을 확인하세요.');
			return;
		}

		creating = true;
		try {
			const created = await fastApi<WidgetPolicyItem>('POST', '/api/v1/admin/widgets', {
				widget_id: wid,
				engine_id: newWidget.engine_id,
				label: newWidget.label.trim(),
				description: newWidget.description.trim(),
				min_read_rank: Number(newWidget.min_read_rank) || 0,
				default_props: parsedProps,
				html_template: newWidget.engine_id === 'html-template' ? newWidget.html_template.trim() : '',
				sample_html: newWidget.sample_html.trim() || `<div data-widget="${wid}"></div>`
			});
			widgets = [...widgets, created];
			invalidateWidgetRuntimeCache();
			showCreateModal = false;
			toast.success(`새 위젯 [${created.label}]이 등록되었습니다.`);
		} catch (err: any) {
			createError = err?.message || '위젯 등록에 실패했습니다.';
		} finally {
			creating = false;
		}
	}

	async function handleDeleteCustomWidget(item: WidgetPolicyItem) {
		if (item.is_builtin) return;
		if (!confirm(`커스텀 위젯 [${item.label} (${item.widget_id})]을 삭제하시겠습니까?`)) return;
		savingId = item.widget_id;
		try {
			await fastApi('DELETE', `/api/v1/admin/widgets/${item.widget_id}`);
			widgets = widgets.filter((w) => w.widget_id !== item.widget_id);
			invalidateWidgetRuntimeCache();
			toast.success(`위젯 [${item.label}]이 삭제되었습니다.`);
		} catch (err: any) {
			toast.error(err?.message || '위젯 삭제에 실패했습니다.');
		} finally {
			savingId = null;
		}
	}

	function openInSandbox(item: WidgetPolicyItem) {
		sandboxWidgetId = item.widget_id;
		sandboxHtml = item.sample_html;
		sandboxRenderKey++;
		activeTab = 'sandbox';
	}

	async function saveSandboxToWidget() {
		const target = widgets.find((w) => w.widget_id === sandboxWidgetId);
		if (!target) {
			toast.warning('저장할 대상 위젯을 먼저 선택해 주세요.');
			return;
		}
		await patchWidget(target, { sample_html: sandboxHtml.trim() });
	}

	function refreshSandbox() {
		invalidateWidgetRuntimeCache();
		sandboxRenderKey++;
	}
</script>

<svelte:head>
	<title>{getSiteTitle('위젯 레지스트리')}</title>
</svelte:head>

<div class="animate-fade-in mx-auto max-w-7xl space-y-8 px-4 py-8 pb-24 font-['Noto_Sans_KR','Outfit'] md:px-8">
	<!-- ===================================================================== -->
	<!-- [1단계] 페이지 헤더 & 우측 액션바 (템플릿 고정 순서 준수)             -->
	<!-- ===================================================================== -->
	<header class="flex flex-col items-start justify-between gap-6 border-b-4 border-slate-900 pb-8 md:flex-row md:items-end">
		<div>
			<div class="mb-2 flex flex-wrap items-center gap-2">
				<span class="inline-flex items-center gap-1.5 rounded-full border border-violet-200 bg-violet-50 px-3 py-1 text-xs font-black tracking-widest text-violet-700 uppercase">
					<Icon icon="ph:puzzle-piece-bold" class="text-sm" />
					SYSTEM GOVERNANCE • WIDGET REGISTRY
				</span>
				<span class="rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-black text-rose-700">
					Lv.9 ROOT ONLY
				</span>
				<span class="font-mono text-xs font-bold text-slate-400">v1/admin/widgets</span>
			</div>
			<h1 class="text-3xl font-black tracking-tighter text-slate-900 uppercase italic sm:text-4xl md:text-5xl">
				위젯 <span class="text-blue-600 not-italic">레지스트리</span>
			</h1>
			<p class="mt-2 text-xs font-bold text-slate-500 sm:text-sm">
				게시판·페이지 본문(SafeHtml)에 삽입되는 동적 위젯의 활성화(Kill-Switch), 열람 랭크, 호출 스니펫을 통합 관제합니다.
			</p>
		</div>

		<!-- 우측 액션바 고정 순서: [도메인 특화 버튼] -> [새로고침] -> [관리자 홈] -->
		<div class="flex w-full flex-wrap items-center gap-2.5 md:w-auto">
			<button
				type="button"
				onclick={openCreateModal}
				class="flex items-center gap-1.5 rounded-2xl border-2 border-blue-600 bg-blue-600 px-4 py-2.5 text-xs font-black tracking-wider text-white uppercase shadow-sm transition hover:bg-blue-700"
			>
				<Icon icon="ph:plus-circle-bold" class="text-base" />
				<span>새 위젯 추가</span>
			</button>

			<button
				type="button"
				onclick={handleResetAll}
				disabled={resetting || isLoading}
				class="flex items-center gap-1.5 rounded-2xl border-2 border-slate-200 bg-white px-4 py-2.5 text-xs font-black tracking-wider text-rose-600 uppercase shadow-sm transition hover:border-rose-300 hover:bg-rose-50 disabled:opacity-50"
			>
				<Icon icon="ph:arrow-counter-clockwise-bold" class="text-base" />
				<span>{resetting ? '초기화 중...' : '기본값 초기화'}</span>
			</button>

			<button
				type="button"
				onclick={loadWidgets}
				disabled={isLoading}
				class="flex items-center gap-1.5 rounded-2xl border-2 border-slate-200 bg-white px-4 py-2.5 text-xs font-black tracking-wider text-slate-700 uppercase shadow-sm transition hover:border-slate-400 disabled:opacity-50"
			>
				<Icon icon="ph:arrows-clockwise-bold" class="text-base {isLoading ? 'animate-spin' : ''}" />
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
	<!-- [3단계] 요약 지표 카드 4개 (모바일 2열 / 데스크탑 4열)                 -->
	<!-- ===================================================================== -->
	<section class="grid grid-cols-2 gap-4 md:gap-5 xl:grid-cols-4">
		<button
			type="button"
			onclick={() => { activeTab = 'catalog'; categoryFilter = 'ALL'; }}
			class="group relative w-full overflow-hidden rounded-[1.75rem] border-2 bg-white p-5 text-left shadow-sm transition {categoryFilter === 'ALL' && activeTab === 'catalog' ? 'border-blue-500 bg-blue-50/20 ring-2 ring-blue-500/20' : 'border-slate-100 hover:border-blue-300'}"
		>
			<div class="mb-3 flex w-full items-center justify-between gap-2">
				<span class="min-w-0 truncate text-xs font-black tracking-widest text-slate-400 uppercase group-hover:text-blue-600">Total Widgets</span>
				<div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 transition-transform group-hover:scale-110">
					<Icon icon="ph:squares-four-bold" class="text-2xl" />
				</div>
			</div>
			<div class="text-3xl font-black tracking-tight text-slate-900">
				{isLoading ? '...' : countTotal}
				<span class="ml-1 text-sm font-bold text-slate-400">종</span>
			</div>
			<div class="mt-2 text-xs font-bold text-slate-400">등록된 동적 위젯</div>
		</button>

		<button
			type="button"
			onclick={() => { activeTab = 'catalog'; categoryFilter = 'ALL'; }}
			class="group relative w-full overflow-hidden rounded-[1.75rem] border-2 border-slate-100 bg-white p-5 text-left shadow-sm transition hover:border-emerald-300"
		>
			<div class="mb-3 flex w-full items-center justify-between gap-2">
				<span class="min-w-0 truncate text-xs font-black tracking-widest text-slate-400 uppercase group-hover:text-emerald-600">Active</span>
				<div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 transition-transform group-hover:scale-110">
					<Icon icon="ph:check-circle-bold" class="text-2xl" />
				</div>
			</div>
			<div class="text-3xl font-black tracking-tight text-slate-900">
				{isLoading ? '...' : countActive}
				<span class="ml-1 text-sm font-bold text-slate-400">/ {countTotal}</span>
			</div>
			<div class="mt-2 text-xs font-bold text-emerald-600">실시간 가동 중</div>
		</button>

		<button
			type="button"
			onclick={() => { activeTab = 'catalog'; categoryFilter = 'live'; }}
			class="group relative w-full overflow-hidden rounded-[1.75rem] border-2 bg-white p-5 text-left shadow-sm transition {categoryFilter === 'live' && activeTab === 'catalog' ? 'border-violet-500 bg-violet-50/20 ring-2 ring-violet-500/20' : 'border-slate-100 hover:border-violet-300'}"
		>
			<div class="mb-3 flex w-full items-center justify-between gap-2">
				<span class="min-w-0 truncate text-xs font-black tracking-widest text-slate-400 uppercase group-hover:text-violet-600">Live Data</span>
				<div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-violet-50 text-violet-600 transition-transform group-hover:scale-110">
					<Icon icon="ph:broadcast-bold" class="text-2xl" />
				</div>
			</div>
			<div class="text-3xl font-black tracking-tight text-slate-900">
				{isLoading ? '...' : countLive}
				<span class="ml-1 text-sm font-bold text-slate-400">종</span>
			</div>
			<div class="mt-2 text-xs font-bold text-violet-600">실시간 API 연동</div>
		</button>

		<button
			type="button"
			onclick={() => { activeTab = 'sandbox'; }}
			class="group relative w-full overflow-hidden rounded-[1.75rem] border-2 bg-white p-5 text-left shadow-sm transition {activeTab === 'sandbox' ? 'border-amber-500 bg-amber-50/20 ring-2 ring-amber-500/20' : 'border-slate-100 hover:border-amber-300'}"
		>
			<div class="mb-3 flex w-full items-center justify-between gap-2">
				<span class="min-w-0 truncate text-xs font-black tracking-widest text-slate-400 uppercase group-hover:text-amber-600">In Editor</span>
				<div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-amber-50 text-amber-600 transition-transform group-hover:scale-110">
					<Icon icon="ph:code-bold" class="text-2xl" />
				</div>
			</div>
			<div class="text-3xl font-black tracking-tight text-slate-900">
				{isLoading ? '...' : countInEditor}
				<span class="ml-1 text-sm font-bold text-slate-400">종</span>
			</div>
			<div class="mt-2 text-xs font-bold text-amber-600">에디터 팔레트 노출</div>
		</button>
	</section>

	<!-- ===================================================================== -->
	<!-- [4단계] 탭 바 (최소 1개 탭 규격 준수)                                  -->
	<!-- ===================================================================== -->
	<nav class="flex flex-wrap items-center gap-2 border-b border-slate-200">
		<button
			type="button"
			onclick={() => (activeTab = 'catalog')}
			class="inline-flex items-center gap-2 rounded-t-2xl px-5 py-3 text-sm font-black transition {activeTab === 'catalog'
				? 'border-b-4 border-blue-600 bg-blue-50/50 text-blue-700'
				: 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'}"
		>
			<Icon icon="ph:puzzle-piece-bold" class="text-base" />
			<span>위젯 카탈로그 & 정책</span>
		</button>
		<button
			type="button"
			onclick={() => (activeTab = 'sandbox')}
			class="inline-flex items-center gap-2 rounded-t-2xl px-5 py-3 text-sm font-black transition {activeTab === 'sandbox'
				? 'border-b-4 border-blue-600 bg-blue-50/50 text-blue-700'
				: 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'}"
		>
			<Icon icon="ph:play-circle-bold" class="text-base" />
			<span>라이브 샌드박스 미리보기</span>
		</button>
	</nav>

	<!-- ===================================================================== -->
	<!-- [5단계] 본문 영역 (반응형 카드 그리드 / 샌드박스)                      -->
	<!-- ===================================================================== -->
	{#if activeTab === 'catalog'}
		<div class="space-y-5">
			<!-- 카테고리 필터 -->
			<div class="flex flex-wrap items-center gap-2">
				{#each [
					{ id: 'ALL', label: '전체' },
					{ id: 'live', label: '실시간 데이터' },
					{ id: 'media', label: '미디어 블록' },
					{ id: 'data', label: '데이터 시각화' },
					{ id: 'layout', label: 'HTML 템플릿' }
				] as f}
					<button
						type="button"
						onclick={() => (categoryFilter = f.id as any)}
						class="rounded-xl border px-3.5 py-1.5 text-xs font-black transition {categoryFilter === f.id
							? 'border-slate-900 bg-slate-900 text-white'
							: 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50'}"
					>
						{f.label}
					</button>
				{/each}
			</div>

			{#if isLoading}
				<div class="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
					{#each [1, 2, 3] as idx (idx)}
						<div class="h-64 animate-pulse rounded-3xl border border-slate-200 bg-slate-100"></div>
					{/each}
				</div>
			{:else}
				<div class="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
					{#each filteredWidgets as w (w.widget_id)}
						{@const catMeta = CATEGORY_META[w.category] || { label: w.category, badgeClass: 'bg-slate-100 text-slate-600 border-slate-200' }}
						<article
							class="flex flex-col justify-between rounded-3xl border-2 bg-white p-5 shadow-sm transition {w.is_active
								? 'border-slate-200 hover:border-blue-300'
								: 'border-dashed border-slate-200 bg-slate-50/70 opacity-75'}"
						>
							<div class="space-y-3.5">
								<!-- 상단 아이콘 + 제목 + ON/OFF 스위치 -->
								<div class="flex items-start justify-between gap-3">
									<div class="flex min-w-0 items-center gap-3">
										<div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-slate-900 text-white">
											<Icon icon={w.icon || 'ph:puzzle-piece-bold'} class="text-xl" />
										</div>
										<div class="min-w-0">
											<h2 class="truncate text-base font-black text-slate-900">{w.label}</h2>
											<div class="mt-0.5 flex flex-wrap items-center gap-1.5">
												<span class="rounded-md border px-1.5 py-0.5 text-[10px] font-black {catMeta.badgeClass}">
													{catMeta.label}
												</span>
												{#if !w.is_builtin}
													<span class="rounded-md bg-violet-100 px-1.5 py-0.5 text-[10px] font-black text-violet-700">
														CUSTOM
													</span>
												{/if}
												<span class="font-mono text-[11px] font-bold text-slate-400">{w.widget_id}</span>
											</div>
										</div>
									</div>

									<label class="flex shrink-0 cursor-pointer items-center gap-1.5" title="위젯 활성화 (Kill-Switch)">
										<input
											type="checkbox"
											checked={w.is_active}
											disabled={savingId === w.widget_id}
											onchange={(e) => patchWidget(w, { is_active: (e.currentTarget as HTMLInputElement).checked })}
											class="toggle toggle-sm toggle-primary"
										/>
									</label>
								</div>

								<p class="text-xs leading-relaxed font-medium text-slate-600">{w.description}</p>

								<!-- 마커 셀렉터 -->
								<div class="rounded-xl bg-slate-900 px-3 py-2 font-mono text-[11px] text-emerald-300">
									<div class="mb-0.5 text-[10px] font-bold text-slate-400">SELECTOR</div>
									<div class="truncate">{w.selector}</div>
								</div>

								<!-- 정책 컨트롤: 최소 열람 랭크 & 에디터 노출 -->
								<div class="grid grid-cols-2 gap-2.5 rounded-2xl border border-slate-100 bg-slate-50 p-3">
									<div>
										<label class="mb-1 block text-[10px] font-black text-slate-500 uppercase" for="rank-{w.widget_id}">
											최소 열람 랭크
										</label>
										<select
											id="rank-{w.widget_id}"
											value={w.min_read_rank}
											disabled={savingId === w.widget_id}
											onchange={(e) =>
												patchWidget(w, { min_read_rank: Number((e.currentTarget as HTMLSelectElement).value) })}
											class="select select-bordered select-xs w-full bg-white text-xs font-bold"
										>
											{#each RANK_LEVELS as r}
												<option value={r.val}>{r.label}</option>
											{/each}
										</select>
									</div>

									<div class="flex flex-col justify-between">
										<span class="text-[10px] font-black text-slate-500 uppercase">에디터 팔레트</span>
										<label class="flex cursor-pointer items-center gap-2 py-1 text-xs font-bold text-slate-700">
											<input
												type="checkbox"
												checked={w.show_in_editor}
												disabled={savingId === w.widget_id}
												onchange={(e) =>
													patchWidget(w, { show_in_editor: (e.currentTarget as HTMLInputElement).checked })}
												class="checkbox checkbox-xs checkbox-primary"
											/>
											<span>{w.show_in_editor ? '노출 중' : '숨김'}</span>
										</label>
									</div>
								</div>
							</div>

							<!-- 인라인 코드·기본값 편집 패널 -->
							{#if editingWidgetId === w.widget_id}
								<div class="mt-4 space-y-3 rounded-2xl border border-blue-200 bg-blue-50/50 p-3.5">
									<div>
										<label class="mb-1 block text-[11px] font-black text-slate-700" for="edit-html-{w.widget_id}">
											호출 HTML 코드 (sample_html)
										</label>
										<textarea
											id="edit-html-{w.widget_id}"
											bind:value={draftSampleHtml}
											rows="3"
											spellcheck="false"
											class="w-full rounded-xl border border-slate-200 bg-slate-950 p-2.5 font-mono text-[11px] leading-relaxed text-emerald-300 outline-none focus:border-blue-500"
										></textarea>
									</div>

									{#if w.engine_id === 'html-template'}
										<div>
											<label class="mb-1 block text-[11px] font-black text-slate-700" for="edit-tpl-{w.widget_id}">
												렌더링 HTML/CSS 템플릿 (&#123;&#123;변수명&#125;&#125; 치환 지원)
											</label>
											<textarea
												id="edit-tpl-{w.widget_id}"
												bind:value={draftHtmlTemplate}
												rows="5"
												spellcheck="false"
												class="w-full rounded-xl border border-slate-200 bg-slate-950 p-2.5 font-mono text-[11px] leading-relaxed text-amber-200 outline-none focus:border-blue-500"
											></textarea>
										</div>
									{/if}

									<div>
										<label class="mb-1 block text-[11px] font-black text-slate-700" for="edit-props-{w.widget_id}">
											기본 옵션 JSON (default_props — 미지정 속성에 자동 적용)
										</label>
										<textarea
											id="edit-props-{w.widget_id}"
											bind:value={draftDefaultPropsJson}
											rows="4"
											spellcheck="false"
											class="w-full rounded-xl border border-slate-200 bg-slate-950 p-2.5 font-mono text-[11px] leading-relaxed text-sky-300 outline-none focus:border-blue-500"
										></textarea>
										{#if draftJsonError}
											<p class="mt-1 text-[11px] font-bold text-rose-600">⚠️ {draftJsonError}</p>
										{/if}
									</div>

									<div>
										<label class="mb-1 block text-[11px] font-black text-slate-700" for="edit-desc-{w.widget_id}">
											관리자 설명 메모
										</label>
										<input
											id="edit-desc-{w.widget_id}"
											type="text"
											bind:value={draftDescription}
											class="input input-bordered input-xs w-full bg-white text-xs"
										/>
									</div>

									<div class="flex items-center justify-end gap-1.5 pt-1">
										<button
											type="button"
											onclick={() => (editingWidgetId = null)}
											class="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-50"
										>
											취소
										</button>
										<button
											type="button"
											disabled={savingId === w.widget_id}
											onclick={() => saveWidgetCode(w)}
											class="rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-black text-white transition hover:bg-blue-700 disabled:opacity-50"
										>
											{savingId === w.widget_id ? '저장 중...' : '코드·설정 저장'}
										</button>
									</div>
								</div>
							{/if}

							<!-- 하단 액션: 코드 편집 · 스니펫 복사 · 라이브 미리보기 -->
							<div class="mt-4 flex items-center gap-1.5 border-t border-slate-100 pt-3.5">
								<button
									type="button"
									onclick={() => startEditWidgetCode(w)}
									class="inline-flex flex-1 items-center justify-center gap-1 rounded-xl border px-2.5 py-2 text-xs font-bold transition {editingWidgetId === w.widget_id
										? 'border-blue-600 bg-blue-50 text-blue-700'
										: 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'}"
								>
									<Icon icon="ph:code-bold" class="h-3.5 w-3.5" />
									<span>{editingWidgetId === w.widget_id ? '닫기' : '코드 설정'}</span>
								</button>
								<button
									type="button"
									onclick={() => copySnippet(w)}
									class="inline-flex items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
									title="HTML 코드 복사"
								>
									<Icon icon="ph:copy-bold" class="h-3.5 w-3.5" />
									<span>복사</span>
								</button>
								<button
									type="button"
									onclick={() => openInSandbox(w)}
									class="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-slate-900 px-2.5 py-2 text-xs font-bold text-white transition hover:bg-blue-600"
								>
									<Icon icon="ph:play-bold" class="h-3.5 w-3.5" />
									<span>미리보기</span>
								</button>
								{#if !w.is_builtin}
									<button
										type="button"
										onclick={() => handleDeleteCustomWidget(w)}
										disabled={savingId === w.widget_id}
										class="inline-flex items-center justify-center rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-2 text-xs font-bold text-rose-600 transition hover:bg-rose-100 disabled:opacity-40"
										title="커스텀 위젯 삭제"
									>
										<Icon icon="ph:trash-bold" class="h-3.5 w-3.5" />
									</button>
								{/if}
							</div>
						</article>
					{/each}
				</div>
			{/if}
		</div>
	{:else}
		<!-- 탭 2: 라이브 샌드박스 미리보기 -->
		<div class="grid grid-cols-1 gap-6 lg:grid-cols-2">
			<div class="flex flex-col rounded-3xl border-2 border-slate-200 bg-white p-5 shadow-sm">
				<div class="mb-3 flex flex-wrap items-center justify-between gap-2">
					<h2 class="flex items-center gap-2 text-sm font-black text-slate-900">
						<Icon icon="ph:code-bold" class="text-base text-blue-600" />
						<span>위젯 HTML 마커 입력</span>
					</h2>
					<div class="flex items-center gap-1.5">
						<button
							type="button"
							onclick={saveSandboxToWidget}
							disabled={Boolean(savingId)}
							class="inline-flex items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-black text-emerald-700 transition hover:bg-emerald-100 disabled:opacity-50"
							title="현재 입력한 HTML 코드를 선택된 위젯의 기본 스니펫으로 저장"
						>
							<Icon icon="ph:floppy-disk-bold" class="h-3.5 w-3.5" />
							<span>스니펫 저장</span>
						</button>
						<button
							type="button"
							onclick={refreshSandbox}
							class="inline-flex items-center gap-1 rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-black text-white transition hover:bg-blue-700"
						>
							<Icon icon="ph:play-fill" class="h-3.5 w-3.5" />
							<span>렌더링 실행</span>
						</button>
					</div>
				</div>

				<!-- 빠른 샘플 버튼 -->
				<div class="mb-3 flex flex-wrap gap-1.5">
					{#each widgets as w (w.widget_id)}
						<button
							type="button"
							onclick={() => {
								sandboxWidgetId = w.widget_id;
								sandboxHtml = w.sample_html;
								refreshSandbox();
							}}
							class="rounded-lg border px-2.5 py-1 text-[11px] font-bold transition {sandboxWidgetId === w.widget_id
								? 'border-blue-600 bg-blue-600 text-white'
								: 'border-slate-200 bg-slate-50 text-slate-600 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700'}"
						>
							{w.label}
						</button>
					{/each}
				</div>

				<textarea
					bind:value={sandboxHtml}
					spellcheck="false"
					rows="10"
					class="w-full flex-1 rounded-2xl border border-slate-200 bg-slate-950 p-4 font-mono text-xs leading-relaxed text-emerald-300 outline-none focus:border-blue-500"
					placeholder='<div data-widget="board-recent" data-slug="notice" data-limit="5"></div>'
				></textarea>
			</div>

			<div class="rounded-3xl border-2 border-slate-200 bg-white p-5 shadow-sm">
				<div class="mb-3 flex items-center justify-between border-b border-slate-100 pb-3">
					<h2 class="flex items-center gap-2 text-sm font-black text-slate-900">
						<Icon icon="ph:eye-bold" class="text-base text-emerald-600" />
						<span>SafeHtml 실시간 하이드레이션 결과</span>
					</h2>
					<span class="rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-black text-emerald-700">
						LIVE HYDRATION
					</span>
				</div>
				{#key sandboxRenderKey}
					<SafeHtml html={sandboxHtml} class="prose prose-slate max-w-none text-sm" />
				{/key}
			</div>
		</div>
	{/if}
</div>

<!-- 새 커스텀 위젯 등록 모달 (엔진 프리셋 / HTML 템플릿) -->
{#if showCreateModal}
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<!-- svelte-ignore a11y_click_events_have_key_events -->
	<div
		use:portal
		class="fixed inset-0 z-[9998] flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-xs sm:p-5"
		onclick={(e) => {
			if (e.target === e.currentTarget) showCreateModal = false;
		}}
	>
		<div class="flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl">
			<header class="flex items-center justify-between border-b border-slate-100 px-5 py-4">
				<div class="flex items-center gap-2.5">
					<span class="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-100 text-blue-600">
						<Icon icon="ph:plus-circle-bold" class="h-5 w-5" />
					</span>
					<div>
						<h3 class="text-base font-black text-slate-900">새 커스텀 위젯 추가</h3>
						<p class="text-xs font-medium text-slate-400">기존 엔진 프리셋 또는 HTML/CSS 템플릿 위젯을 코드 배포 없이 등록합니다</p>
					</div>
				</div>
				<button
					type="button"
					onclick={() => (showCreateModal = false)}
					class="flex h-8 w-8 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700"
				>
					<Icon icon="ph:x-bold" class="h-4 w-4" />
				</button>
			</header>

			<div class="flex-1 space-y-4 overflow-y-auto p-5 text-xs">
				<div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
					<div>
						<label class="mb-1 block font-black text-slate-700" for="new-wid">위젯 ID (영문 소문자·하이픈)</label>
						<input
							id="new-wid"
							type="text"
							bind:value={newWidget.widget_id}
							placeholder="예: free-cards, emergency-box"
							class="input input-bordered input-sm w-full font-mono text-xs"
						/>
					</div>
					<div>
						<label class="mb-1 block font-black text-slate-700" for="new-wlabel">위젯 표시 이름</label>
						<input
							id="new-wlabel"
							type="text"
							bind:value={newWidget.label}
							placeholder="예: 자유게시판 4건 카드"
							class="input input-bordered input-sm w-full text-xs"
						/>
					</div>
				</div>

				<div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
					<div>
						<label class="mb-1 block font-black text-slate-700" for="new-wengine">기반 엔진 선택</label>
						<select
							id="new-wengine"
							value={newWidget.engine_id}
							onchange={(e) => handleEnginePresetChange((e.currentTarget as HTMLSelectElement).value)}
							class="select select-bordered select-sm w-full text-xs font-bold"
						>
							<option value="html-template">HTML/CSS 템플릿 직접 입력 (XSS 안전 살균)</option>
							<option value="board-recent">최신 게시물 엔진 프리셋 (board-recent)</option>
							<option value="kpi-grid">KPI / 현황 숫자 카드 프리셋 (kpi-grid)</option>
							<option value="tabs">탭 / 단계별 매뉴얼 프리셋 (tabs)</option>
							<option value="schedule-upcoming">일정 미니 위젯 프리셋 (schedule-upcoming)</option>
							<option value="read-confirm">필독 확인 버튼 프리셋 (read-confirm)</option>
							<option value="biometric-confirm">지문인식 필독 서명 프리셋 (biometric-confirm)</option>
							<option value="approval">승인 · 결재 위젯 프리셋 (approval)</option>
							<option value="reaction">좋아요 · 반응 위젯 프리셋 (reaction)</option>
							<option value="attendance">참석 · 신청 여부 프리셋 (attendance)</option>
							<option value="vote">간편 투표 위젯 프리셋 (vote)</option>
							<option value="rating">별점 · 평가 위젯 프리셋 (rating)</option>
							<option value="bookmark">북마크 · 스크랩 위젯 프리셋 (bookmark)</option>
							<option value="subscribe">알림 구독 위젯 프리셋 (subscribe)</option>
							<option value="share">공유하기 위젯 프리셋 (share)</option>
							<option value="report">신고 접수 위젯 프리셋 (report)</option>
							<option value="my-status">내 현황 대시보드 프리셋 (my-status)</option>
							<option value="alert-banner">실시간 긴급공지 배너 프리셋 (alert-banner)</option>
							<option value="page-toc">페이지 자동 목차 프리셋 (page-toc)</option>
							<option value="countdown">디데이 / 카운트다운 프리셋 (countdown)</option>
							<option value="timeline">타임라인 / 진행 단계 프리셋 (timeline)</option>
							<option value="checklist">인터랙티브 체크리스트 프리셋 (checklist)</option>
							<option value="faq">검색형 FAQ 아코디언 프리셋 (faq)</option>
							<option value="link-grid">퀵링크 포털 그리드 프리셋 (link-grid)</option>
							<option value="chart-advanced">고급 복합 차트 프리셋 (chart-advanced)</option>
							<option value="chart">기본 차트 엔진 프리셋 (chart)</option>
							<option value="slider">이미지 슬라이더 프리셋 (slider)</option>
							<option value="pdf-embed">PDF 카드 프리셋 (pdf-embed)</option>
							<option value="video-embed">동영상 카드 프리셋 (video-embed)</option>
						</select>
					</div>
					<div>
						<label class="mb-1 block font-black text-slate-700" for="new-wrank">최소 열람 랭크</label>
						<select
							id="new-wrank"
							bind:value={newWidget.min_read_rank}
							class="select select-bordered select-sm w-full text-xs font-bold"
						>
							{#each RANK_LEVELS as r}
								<option value={r.val}>{r.label}</option>
							{/each}
						</select>
					</div>
				</div>

				<div>
					<label class="mb-1 block font-black text-slate-700" for="new-wdesc">설명 (선택)</label>
					<input
						id="new-wdesc"
						type="text"
						bind:value={newWidget.description}
						placeholder="위젯 용도를 간단히 적어주세요"
						class="input input-bordered input-sm w-full text-xs"
					/>
				</div>

				{#if newWidget.engine_id === 'html-template'}
					<div>
						<label class="mb-1 block font-black text-slate-700" for="new-wtpl">
							HTML/CSS 템플릿 (&#123;&#123;변수명&#125;&#125; 치환 지원, &lt;script&gt; 자동 차단)
						</label>
						<textarea
							id="new-wtpl"
							bind:value={newWidget.html_template}
							rows="5"
							spellcheck="false"
							class="w-full rounded-xl border border-slate-200 bg-slate-950 p-3 font-mono text-xs leading-relaxed text-amber-200 outline-none focus:border-blue-500"
						></textarea>
					</div>
				{/if}

				<div>
					<label class="mb-1 block font-black text-slate-700" for="new-wprops">기본 옵션 JSON (default_props)</label>
					<textarea
						id="new-wprops"
						bind:value={newWidget.default_props_json}
						rows="4"
						spellcheck="false"
						class="w-full rounded-xl border border-slate-200 bg-slate-950 p-3 font-mono text-xs leading-relaxed text-sky-300 outline-none focus:border-blue-500"
					></textarea>
				</div>

				{#if createError}
					<div class="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-600">
						⚠️ {createError}
					</div>
				{/if}
			</div>

			<footer class="flex items-center justify-end gap-2 border-t border-slate-100 bg-slate-50/70 px-5 py-3.5">
				<button
					type="button"
					onclick={() => (showCreateModal = false)}
					class="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100"
				>
					취소
				</button>
				<button
					type="button"
					disabled={creating}
					onclick={submitCreateWidget}
					class="rounded-xl bg-blue-600 px-5 py-2 text-xs font-black text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-40"
				>
					{creating ? '등록 중...' : '위젯 등록'}
				</button>
			</footer>
		</div>
	</div>
{/if}
