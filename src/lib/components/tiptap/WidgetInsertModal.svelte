<script lang="ts">
	import { loadWidgetRuntimePolicies, type WidgetRuntimePolicy } from '$lib/widgets/registry';
	import { portal } from '$lib/actions/portal';
	import Icon from '@iconify/svelte';

	export interface WidgetInsertPayload {
		widget: string;
		attrs: Record<string, string>;
	}

	let {
		open = $bindable(false),
		initialWidget = '',
		initialAttrs = null,
		isEditing = false,
		onSubmit
	}: {
		open?: boolean;
		initialWidget?: string;
		initialAttrs?: Record<string, string> | null;
		isEditing?: boolean;
		onSubmit: (payload: WidgetInsertPayload) => void;
	} = $props();

	type CatalogEntry = WidgetRuntimePolicy & { widget_id: string };

	const EXCLUDED_NON_DATA_WIDGETS = new Set(['chart', 'slider', 'pdf-embed', 'video-embed', 'html-embed']);
	const CATEGORY_LABELS: Record<string, string> = {
		all: '전체',
		live: '실시간',
		data: '데이터·차트',
		layout: '레이아웃'
	};

	let loading = $state(false);
	let catalog = $state<CatalogEntry[]>([]);
	let selectedCategory = $state('all');
	let searchQuery = $state('');
	let selectedWidgetId = $state('board-recent');

	// 공통/엔진별 편집 폼 상태 (key -> string)
	let formFields = $state<Record<string, string>>({});
	let jsonItemsText = $state('');
	let jsonConfigText = $state('');
	let jsonError = $state('');

	const selectedEntry = $derived(
		catalog.find((c) => c.widget_id === selectedWidgetId) || catalog[0] || null
	);
	const activeEngine = $derived(selectedEntry?.engine_id || selectedWidgetId);

	const filteredCatalog = $derived.by(() => {
		const q = searchQuery.trim().toLowerCase();
		return catalog.filter((item) => {
			if (selectedCategory !== 'all' && item.category !== selectedCategory) return false;
			if (!q) return true;
			return (
				item.widget_id.toLowerCase().includes(q) ||
				(item.label || '').toLowerCase().includes(q) ||
				(item.description || '').toLowerCase().includes(q)
			);
		});
	});

	function seedFormFromEntry(entry: CatalogEntry | null, overrideAttrs?: Record<string, string> | null) {
		jsonError = '';
		const dp = entry?.default_props || {};
		const merged: Record<string, string> = {};

		// 기본 default_props를 문자열 폼으로 변환
		for (const [k, v] of Object.entries(dp)) {
			if (k === 'items' || k === 'config') continue;
			if (v !== undefined && v !== null) {
				// camelCase -> kebab-case (buttonText -> button-text, doneText -> done-text, maxDepth -> max-depth, hideWhenEmpty -> hide-when-empty)
				const kebab = k.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
				merged[kebab] = String(v);
			}
		}

		if (overrideAttrs) {
			for (const [k, v] of Object.entries(overrideAttrs)) {
				if (k === 'items' || k === 'config') continue;
				if (v !== undefined && v !== null) merged[k] = String(v);
			}
		}

		formFields = merged;

		if (overrideAttrs?.items) {
			try {
				jsonItemsText = JSON.stringify(JSON.parse(overrideAttrs.items), null, 2);
			} catch {
				jsonItemsText = overrideAttrs.items;
			}
		} else if (Array.isArray(dp.items)) {
			jsonItemsText = JSON.stringify(dp.items, null, 2);
		} else {
			jsonItemsText = '';
		}

		if (overrideAttrs?.config) {
			try {
				jsonConfigText = JSON.stringify(JSON.parse(overrideAttrs.config), null, 2);
			} catch {
				jsonConfigText = overrideAttrs.config;
			}
		} else if (dp.config && typeof dp.config === 'object') {
			jsonConfigText = JSON.stringify(dp.config, null, 2);
		} else {
			jsonConfigText = '';
		}
	}

	function selectWidget(entry: CatalogEntry) {
		selectedWidgetId = entry.widget_id;
		seedFormFromEntry(entry, null);
	}

	async function loadCatalog() {
		loading = true;
		try {
			const policies = await loadWidgetRuntimePolicies(false);
			const list: CatalogEntry[] = Object.entries(policies)
				.filter(
					([wid, p]) =>
						p.is_active && p.show_in_editor && !EXCLUDED_NON_DATA_WIDGETS.has(wid)
				)
				.map(([widget_id, p]) => ({ ...p, widget_id }));

			catalog = list;

			const targetId =
				initialWidget && list.some((c) => c.widget_id === initialWidget)
					? initialWidget
					: list[0]?.widget_id || 'board-recent';
			selectedWidgetId = targetId;
			const targetEntry = list.find((c) => c.widget_id === targetId) || null;
			seedFormFromEntry(targetEntry, initialAttrs);
		} finally {
			loading = false;
		}
	}

	$effect(() => {
		if (open) {
			loadCatalog();
		}
	});

	function handleSubmit() {
		jsonError = '';
		const attrs: Record<string, string> = {};

		for (const [k, v] of Object.entries(formFields)) {
			const trimmed = String(v ?? '').trim();
			if (trimmed !== '') {
				attrs[k] = trimmed;
			}
		}

		// items JSON 검증
		if (
			['kpi-grid', 'tabs', 'timeline', 'checklist', 'faq', 'link-grid'].includes(activeEngine) &&
			jsonItemsText.trim()
		) {
			try {
				const parsed = JSON.parse(jsonItemsText);
				if (!Array.isArray(parsed)) {
					jsonError = 'items 데이터는 JSON 배열([...]) 형식이어야 합니다.';
					return;
				}
				attrs['items'] = JSON.stringify(parsed);
			} catch {
				jsonError = 'items JSON 문법이 올바르지 않습니다. 괄호와 따옴표를 확인해 주세요.';
				return;
			}
		}

		// chart-advanced 커스텀 config JSON 검증
		if (activeEngine === 'chart-advanced' && jsonConfigText.trim()) {
			try {
				const parsed = JSON.parse(jsonConfigText);
				if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
					jsonError = '고급 차트 config는 JSON 객체({...}) 형식이어야 합니다.';
					return;
				}
				attrs['config'] = JSON.stringify(parsed);
			} catch {
				jsonError = '고급 차트 config JSON 문법이 올바르지 않습니다.';
				return;
			}
		}

		onSubmit({
			widget: selectedWidgetId,
			attrs
		});
		open = false;
	}
</script>

{#if open}
	<div
		use:portal
		class="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/60 p-4 py-6 backdrop-blur-xs sm:p-6"
		role="dialog"
		aria-modal="true"
		aria-label="위젯 삽입 및 설정"
	>
		<div
			class="flex max-h-[calc(100dvh-3rem)] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl"
		>
			<!-- 헤더 -->
			<div class="flex items-center justify-between border-b border-slate-100 px-5 py-4">
				<div class="flex items-center gap-2.5">
					<div class="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white">
						<Icon icon="ph:puzzle-piece-bold" class="h-5 w-5" />
					</div>
					<div>
						<h3 class="text-sm font-black text-slate-900 sm:text-base">
							{isEditing ? '위젯 설정 수정' : '동적 위젯 삽입'}
						</h3>
						<p class="text-[11px] text-slate-500">
							위젯을 선택하고 데이터를 입력하면 본문에 정식 위젯 블록으로 삽입됩니다.
						</p>
					</div>
				</div>
				<button
					type="button"
					onclick={() => (open = false)}
					class="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
				>
					<Icon icon="ph:x-bold" class="h-5 w-5" />
				</button>
			</div>

			<!-- 본문 (좌: 위젯 선택 / 우: 데이터 폼) -->
			<div class="grid flex-1 grid-cols-1 overflow-y-auto md:grid-cols-12">
				<!-- 좌측: 위젯 목록 -->
				<div class="border-b border-slate-100 bg-slate-50/70 p-4 md:col-span-5 md:border-b-0 md:border-r">
					<div class="mb-2.5 flex flex-wrap gap-1">
						{#each Object.entries(CATEGORY_LABELS) as [catKey, catLabel]}
							<button
								type="button"
								onclick={() => (selectedCategory = catKey)}
								class="rounded-lg px-2.5 py-1 text-[11px] font-black transition {selectedCategory ===
								catKey
									? 'bg-slate-900 text-white'
									: 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100'}"
							>
								{catLabel}
							</button>
						{/each}
					</div>

					<input
						type="text"
						bind:value={searchQuery}
						placeholder="위젯 이름 또는 ID 검색..."
						class="mb-3 w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs outline-none focus:border-blue-400"
					/>

					{#if loading}
						<p class="py-8 text-center text-xs text-slate-400">위젯 목록을 불러오는 중...</p>
					{:else if filteredCatalog.length === 0}
						<p class="py-8 text-center text-xs text-slate-400">일치하는 위젯이 없습니다.</p>
					{:else}
						<div class="max-h-60 space-y-1.5 overflow-y-auto pr-1 md:max-h-[420px]">
							{#each filteredCatalog as item (item.widget_id)}
								{@const active = selectedWidgetId === item.widget_id}
								<button
									type="button"
									onclick={() => selectWidget(item)}
									class="flex w-full items-start gap-2.5 rounded-xl border p-2.5 text-left transition {active
										? 'border-blue-500 bg-blue-50/80 shadow-xs'
										: 'border-slate-200 bg-white hover:border-slate-300'}"
								>
									<div
										class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg {active
											? 'bg-blue-600 text-white'
											: 'bg-slate-100 text-slate-600'}"
									>
										<Icon icon={item.icon || 'ph:puzzle-piece-bold'} class="h-4 w-4" />
									</div>
									<div class="min-w-0 flex-1">
										<div class="flex flex-wrap items-center gap-1.5">
											<span class="truncate text-xs font-black text-slate-900">
												{item.label || item.widget_id}
											</span>
											{#if (item.min_read_rank ?? 0) > 0}
												<span
													class="rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-black text-amber-800"
												>
													🔒 Lv.{item.min_read_rank}+
												</span>
											{/if}
										</div>
										<p class="mt-0.5 line-clamp-1 font-mono text-[10px] text-slate-400">
											{item.widget_id}
										</p>
									</div>
								</button>
							{/each}
						</div>
					{/if}
				</div>

				<!-- 우측: 데이터 및 권한 설정 폼 -->
				<div class="p-5 md:col-span-7">
					{#if selectedEntry}
						<div class="mb-4 rounded-2xl border border-blue-100 bg-blue-50/50 p-3">
							<div class="flex flex-wrap items-center justify-between gap-2">
								<span class="text-xs font-black text-blue-950">
									{selectedEntry.label} ({selectedEntry.widget_id})
								</span>
								<span class="rounded-full bg-white px-2 py-0.5 text-[10px] font-black text-blue-700 ring-1 ring-blue-200">
									전역 최소열람: Lv.{selectedEntry.min_read_rank ?? 0}+
								</span>
							</div>
							{#if selectedEntry.description}
								<p class="mt-1 text-[11px] text-slate-600">{selectedEntry.description}</p>
							{/if}
						</div>

						<div class="space-y-3 text-xs">
							<!-- 공통: 제목 -->
							{#if !['alert-banner', 'bookmark', 'subscribe', 'share', 'report'].includes(activeEngine)}
								<div>
									<label class="mb-1 block font-black text-slate-700" for="wi-title">
										제목 (data-title)
									</label>
									<input
										id="wi-title"
										type="text"
										bind:value={formFields['title']}
										placeholder={'예: 💬 {{user_name}}님을 위한 안내'}
										class="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-blue-400"
									/>
									<p class="mt-1 text-[10px] text-slate-400">
										치환 변수 사용 가능: <code class="text-blue-600">{'{{user_name}}'}</code>,
										<code class="text-blue-600">{'{{username}}'}</code>,
										<code class="text-blue-600">{'{{user_rank}}'}</code>,
										<code class="text-blue-600">{'{{user_group}}'}</code>
									</p>
								</div>
							{/if}

							<!-- 엔진별 전용 입력 필드 -->
							{#if activeEngine === 'board-recent'}
								<div class="grid grid-cols-2 gap-2.5">
									<div>
										<label class="mb-1 block font-black text-slate-700" for="wi-slug">게시판 슬러그</label>
										<input id="wi-slug" type="text" bind:value={formFields['slug']} placeholder="notice 또는 free" class="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs" />
									</div>
									<div>
										<label class="mb-1 block font-black text-slate-700" for="wi-limit">표시 건수 (1~20)</label>
										<input id="wi-limit" type="number" min="1" max="20" bind:value={formFields['limit']} class="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs" />
									</div>
								</div>
								<div class="grid grid-cols-2 gap-2.5">
									<div>
										<label class="mb-1 block font-black text-slate-700" for="wi-layout">레이아웃</label>
										<select id="wi-layout" bind:value={formFields['layout']} class="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs">
											<option value="list">목록형 (list)</option>
											<option value="card">카드형 (card)</option>
										</select>
									</div>
									<div>
										<label class="mb-1 block font-black text-slate-700" for="wi-cat">카테고리 필터 (선택)</label>
										<input id="wi-cat" type="text" bind:value={formFields['category']} placeholder="비워두면 전체" class="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs" />
									</div>
								</div>
							{:else if activeEngine === 'schedule-upcoming'}
								<div class="grid grid-cols-3 gap-2.5">
									<div>
										<label class="mb-1 block font-black text-slate-700" for="wi-slimit">표시 건수</label>
										<input id="wi-slimit" type="number" min="1" max="20" bind:value={formFields['limit']} class="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs" />
									</div>
									<div>
										<label class="mb-1 block font-black text-slate-700" for="wi-sdays">조회 기간(일)</label>
										<input id="wi-sdays" type="number" min="1" max="365" bind:value={formFields['days']} class="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs" />
									</div>
									<div>
										<label class="mb-1 block font-black text-slate-700" for="wi-scat">카테고리</label>
										<input id="wi-scat" type="text" bind:value={formFields['category']} placeholder="ALL" class="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs" />
									</div>
								</div>
							{:else if activeEngine === 'read-confirm' || activeEngine === 'biometric-confirm'}
								<div class="grid grid-cols-2 gap-2.5">
									<div>
										<label class="mb-1 block font-black text-slate-700" for="wi-key">고유 확인 키 (data-key)</label>
										<input id="wi-key" type="text" bind:value={formFields['key']} placeholder="예: safety-2026-01" class="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-xs" />
									</div>
									<div>
										<label class="mb-1 block font-black text-slate-700" for="wi-btn">버튼 문구</label>
										<input id="wi-btn" type="text" bind:value={formFields['button-text']} class="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs" />
									</div>
								</div>
								<div>
									<label class="mb-1 block font-black text-slate-700" for="wi-desc">안내 설명</label>
									<input id="wi-desc" type="text" bind:value={formFields['description']} class="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs" />
								</div>
							{:else if activeEngine === 'approval'}
								<div class="grid grid-cols-2 gap-2.5">
									<div>
										<label class="mb-1 block font-black text-slate-700" for="wi-akey">고유 결재 키 (data-key)</label>
										<input id="wi-akey" type="text" bind:value={formFields['key']} placeholder="예: doc-approval-2026" class="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-xs" />
									</div>
									<div>
										<label class="mb-1 block font-black text-slate-700" for="wi-arank">결재 가능 최소 랭크</label>
										<select id="wi-arank" bind:value={formFields['approve-rank']} class="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs">
											<option value="1">Lv.1 이상 (전체 회원)</option>
											<option value="4">Lv.4 이상 (중간 관리자 · 권장)</option>
											<option value="8">Lv.8 이상 (운영 관리자)</option>
											<option value="9">Lv.9 (최고 관리자 전용)</option>
										</select>
									</div>
								</div>
							{:else if activeEngine === 'reaction'}
								<div class="grid grid-cols-2 gap-2.5">
									<div>
										<label class="mb-1 block font-black text-slate-700" for="wi-rkey">고유 반응 키 (data-key)</label>
										<input id="wi-rkey" type="text" bind:value={formFields['key']} placeholder="비워두면 페이지 경로 자동 생성" class="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-xs" />
									</div>
									<div>
										<label class="mb-1 block font-black text-slate-700" for="wi-rdis">싫어요 버튼 표시</label>
										<select id="wi-rdis" bind:value={formFields['show-dislike']} class="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs">
											<option value="true">표시</option>
											<option value="false">숨김 (좋아요만)</option>
										</select>
									</div>
								</div>
							{:else if activeEngine === 'attendance'}
								<div class="grid grid-cols-2 gap-2.5">
									<div>
										<label class="mb-1 block font-black text-slate-700" for="wi-atkey">고유 행사 키 (data-key)</label>
										<input id="wi-atkey" type="text" bind:value={formFields['key']} placeholder="예: event-2026-01" class="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-xs" />
									</div>
									<div>
										<label class="mb-1 block font-black text-slate-700" for="wi-atcap">참석 정원 (0 = 무제한)</label>
										<input id="wi-atcap" type="number" min="0" bind:value={formFields['max-capacity']} class="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs" />
									</div>
								</div>
							{:else if activeEngine === 'vote'}
								<div class="grid grid-cols-2 gap-2.5">
									<div>
										<label class="mb-1 block font-black text-slate-700" for="wi-vkey">고유 투표 키 (data-key)</label>
										<input id="wi-vkey" type="text" bind:value={formFields['key']} placeholder="예: vote-2026-01" class="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-xs" />
									</div>
									<div>
										<label class="mb-1 block font-black text-slate-700" for="wi-vmulti">복수 선택 허용</label>
										<select id="wi-vmulti" bind:value={formFields['multiple']} class="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs">
											<option value="false">단일 선택 (1인 1표)</option>
											<option value="true">복수 선택 허용</option>
										</select>
									</div>
								</div>
								<div>
									<label class="mb-1 block font-black text-slate-700" for="wi-vopts">투표 선택지 (쉼표 구분)</label>
									<input id="wi-vopts" type="text" bind:value={formFields['options']} placeholder="예: 찬성, 반대, 보류" class="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs" />
								</div>
							{:else if activeEngine === 'rating'}
								<div>
									<label class="mb-1 block font-black text-slate-700" for="wi-rtkey">고유 평가 키 (data-key)</label>
									<input id="wi-rtkey" type="text" bind:value={formFields['key']} placeholder="예: rating-2026-01" class="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-xs" />
								</div>
							{:else if ['bookmark', 'subscribe', 'share', 'report'].includes(activeEngine)}
								<div class="grid grid-cols-2 gap-2.5">
									<div>
										<label class="mb-1 block font-black text-slate-700" for="wi-ukey">고유 키 (data-key)</label>
										<input id="wi-ukey" type="text" bind:value={formFields['key']} placeholder="비워두면 페이지 경로 자동 생성" class="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-xs" />
									</div>
									<div>
										<label class="mb-1 block font-black text-slate-700" for="wi-ulbl">버튼 문구 (data-label)</label>
										<input id="wi-ulbl" type="text" bind:value={formFields['label']} class="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs" />
									</div>
								</div>
							{:else if activeEngine === 'countdown'}
								<div class="grid grid-cols-2 gap-2.5">
									<div>
										<label class="mb-1 block font-black text-slate-700" for="wi-target">목표 일시 (ISO)</label>
										<input id="wi-target" type="text" bind:value={formFields['target']} placeholder="2026-12-31T18:00:00+09:00" class="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-xs" />
									</div>
									<div>
										<label class="mb-1 block font-black text-slate-700" for="wi-tone">색상 톤</label>
										<select id="wi-tone" bind:value={formFields['tone']} class="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs">
											<option value="blue">블루 (blue)</option>
											<option value="emerald">에메랄드 (emerald)</option>
											<option value="amber">앰버 (amber)</option>
											<option value="rose">로즈 (rose)</option>
										</select>
									</div>
								</div>
								<div>
									<label class="mb-1 block font-black text-slate-700" for="wi-done">마감 완료 문구</label>
									<input id="wi-done" type="text" bind:value={formFields['done-text']} class="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs" />
								</div>
							{:else if activeEngine === 'alert-banner'}
								<div class="grid grid-cols-2 gap-2.5">
									<div>
										<label class="mb-1 block font-black text-slate-700" for="wi-alimit">최대 노출 건수</label>
										<input id="wi-alimit" type="number" min="1" max="10" bind:value={formFields['limit']} class="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs" />
									</div>
									<div>
										<label class="mb-1 block font-black text-slate-700" for="wi-ahide">공지 없을 때</label>
										<select id="wi-ahide" bind:value={formFields['hide-when-empty']} class="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs">
											<option value="true">자동 숨김</option>
											<option value="false">안내 문구 표시</option>
										</select>
									</div>
								</div>
							{:else if activeEngine === 'page-toc'}
								<div>
									<label class="mb-1 block font-black text-slate-700" for="wi-depth">탐색 헤딩 깊이</label>
									<select id="wi-depth" bind:value={formFields['max-depth']} class="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs">
										<option value="2">H2만 표시</option>
										<option value="3">H2 + H3 표시 (권장)</option>
										<option value="4">H2 + H3 + H4 표시</option>
									</select>
								</div>
							{:else if activeEngine === 'chart-advanced'}
								<div class="grid grid-cols-2 gap-2.5">
									<div>
										<label class="mb-1 block font-black text-slate-700" for="wi-cpreset">기본 예제 프리셋</label>
										<select id="wi-cpreset" bind:value={formFields['preset']} class="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs">
											<option value="basic-bar">기본 막대 차트 (basic-bar)</option>
											<option value="basic-doughnut">기본 도넛/비율 차트 (basic-doughnut)</option>
											<option value="dual-axis-ops">이중 Y축 복합 차트 (dual-axis-ops)</option>
											<option value="radar-quality">다차원 비교 레이더 차트 (radar-quality)</option>
										</select>
									</div>
									<div>
										<label class="mb-1 block font-black text-slate-700" for="wi-cheight">차트 높이 (px)</label>
										<input id="wi-cheight" type="number" min="240" max="600" bind:value={formFields['height']} class="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs" />
									</div>
								</div>
								<div>
									<label class="mb-1 block font-black text-slate-700" for="wi-csub">부제목 (data-subtitle)</label>
									<input id="wi-csub" type="text" bind:value={formFields['subtitle']} class="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs" />
								</div>
								<div>
									<label class="mb-1 block font-black text-slate-700" for="wi-cconfig">커스텀 차트 JSON (선택 — 비워두면 프리셋 사용)</label>
									<textarea id="wi-cconfig" rows="5" bind:value={jsonConfigText} spellcheck="false" placeholder="비워두면 선택한 프리셋 데이터 사용" class="w-full rounded-xl border border-slate-200 bg-slate-950 p-2.5 font-mono text-[11px] text-emerald-300 outline-none"></textarea>
								</div>
							{:else if ['kpi-grid', 'tabs', 'timeline', 'checklist', 'faq', 'link-grid'].includes(activeEngine)}
								{#if activeEngine === 'tabs'}
									<div>
										<label class="mb-1 block font-black text-slate-700" for="wi-mode">표시 모드</label>
										<select id="wi-mode" bind:value={formFields['mode']} class="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs">
											<option value="tabs">일반 탭 (tabs)</option>
											<option value="steps">단계별 스텝 (steps)</option>
										</select>
									</div>
								{:else if activeEngine === 'checklist'}
									<div>
										<label class="mb-1 block font-black text-slate-700" for="wi-ckey">저장 키 (data-key)</label>
										<input id="wi-ckey" type="text" bind:value={formFields['key']} class="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-xs" />
									</div>
								{:else if activeEngine === 'link-grid'}
									<div>
										<label class="mb-1 block font-black text-slate-700" for="wi-cols">그리드 열 수</label>
										<select id="wi-cols" bind:value={formFields['cols']} class="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs">
											<option value="2">2열</option>
											<option value="3">3열 (권장)</option>
											<option value="4">4열</option>
										</select>
									</div>
								{/if}
								<div>
									<label class="mb-1 block font-black text-slate-700" for="wi-items">항목 데이터 (JSON 배열)</label>
									<textarea id="wi-items" rows="7" bind:value={jsonItemsText} spellcheck="false" class="w-full rounded-xl border border-slate-200 bg-slate-950 p-2.5 font-mono text-[11px] text-emerald-300 outline-none"></textarea>
								</div>
							{:else if activeEngine === 'html-template'}
								{#each Object.keys(formFields).filter((k) => k !== 'title' && k !== 'min-rank') as fk}
									<div>
										<label class="mb-1 block font-black text-slate-700" for="wi-custom-{fk}">변수: {fk}</label>
										<input id="wi-custom-{fk}" type="text" bind:value={formFields[fk]} class="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs" />
									</div>
								{/each}
							{/if}

							<!-- 개별 위젯 인스턴스 열람 레벨 제한 (페이지 레벨 vs 위젯 레벨) -->
							<div class="rounded-2xl border border-amber-200/80 bg-amber-50/60 p-3">
								<label class="mb-1 flex items-center gap-1.5 font-black text-amber-900" for="wi-min-rank">
									<Icon icon="ph:lock-key-bold" class="h-3.5 w-3.5" />
									<span>이 위젯 개별 열람 레벨 (선택 · data-min-rank)</span>
								</label>
								<select
									id="wi-min-rank"
									bind:value={formFields['min-rank']}
									class="w-full rounded-xl border border-amber-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-800"
								>
									<option value="">전역 위젯 정책 따름 (Lv.{selectedEntry.min_read_rank ?? 0}+)</option>
									<option value="1">Lv.1 이상 로그인 회원 전용</option>
									<option value="2">Lv.2 이상 전용</option>
									<option value="4">Lv.4 이상 중간 관리자 전용</option>
									<option value="8">Lv.8 이상 운영 관리자 전용</option>
									<option value="9">Lv.9 최고 관리자 전용</option>
								</select>
								<p class="mt-1 text-[10px] text-amber-800/80">
									공용 페이지 안에 특정 등급 이상에게만 보이는 위젯을 배치할 때 사용합니다.
								</p>
							</div>

							{#if jsonError}
								<p class="rounded-xl bg-rose-50 px-3 py-2 text-xs font-bold text-rose-600">{jsonError}</p>
							{/if}
						</div>
					{/if}
				</div>
			</div>

			<!-- 푸터 -->
			<div class="flex items-center justify-end gap-2 border-t border-slate-100 px-5 py-3.5">
				<button
					type="button"
					onclick={() => (open = false)}
					class="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50"
				>
					취소
				</button>
				<button
					type="button"
					onclick={handleSubmit}
					disabled={!selectedEntry}
					class="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-5 py-2 text-xs font-black text-white shadow-xs transition hover:bg-blue-700 disabled:opacity-50"
				>
					<Icon icon="ph:check-bold" class="h-4 w-4" />
					<span>{isEditing ? '위젯 설정 저장' : '본문에 위젯 삽입'}</span>
				</button>
			</div>
		</div>
	</div>
{/if}
