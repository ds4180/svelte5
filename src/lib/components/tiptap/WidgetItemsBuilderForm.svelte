<script lang="ts">
	/**
	 * ============================================================================
	 * [위젯 항목 비주얼 빌더 폼 (src/lib/components/tiptap/WidgetItemsBuilderForm.svelte)]
	 * ============================================================================
	 * - JSON 배열(items)을 사용하는 6종 위젯(kpi-grid, tabs, timeline, checklist, faq, link-grid)의
	 *   항목 데이터를 JSON 문법 지식 없이 쉬운 입력 폼으로 추가·수정·순서 변경·삭제합니다.
	 * - 파워 유저용 [JSON 직접 편집] 탭과 양방향 동기화됩니다.
	 */
	import Icon from '@iconify/svelte';

	let {
		engineId,
		value = $bindable('[]')
	}: {
		engineId: string;
		value?: string;
	} = $props();

	const TONE_OPTIONS = [
		{ value: 'blue', label: '블루' },
		{ value: 'emerald', label: '에메랄드' },
		{ value: 'violet', label: '바이올렛' },
		{ value: 'amber', label: '앰버' },
		{ value: 'rose', label: '로즈' }
	];

	const TIMELINE_STATUS_OPTIONS = [
		{ value: 'done', label: '완료 (done)' },
		{ value: 'active', label: '진행 중 (active)' },
		{ value: 'upcoming', label: '예정 (upcoming)' }
	];

	let editMode = $state<'visual' | 'json'>('visual');
	let parseError = $state('');
	let rows = $state<any[]>([]);
	let lastEmittedJson = '';

	function makeDefaultRow(engine: string, idx: number): any {
		if (engine === 'checklist') return `점검 항목 ${idx + 1}`;
		if (engine === 'kpi-grid') {
			return { label: `지표 ${idx + 1}`, value: '100%', sub: '전월 대비', tone: 'blue', icon: 'ph:chart-line-up-bold' };
		}
		if (engine === 'tabs') {
			return { label: `${idx + 1}단계`, content: '<p>안내 내용을 입력하세요.</p>' };
		}
		if (engine === 'timeline') {
			return { date: `${idx + 1}단계`, title: '진행 항목', desc: '세부 설명을 입력하세요.', status: 'upcoming' };
		}
		if (engine === 'faq') {
			return { q: '자주 묻는 질문을 입력하세요.', a: '답변 내용을 입력하세요.' };
		}
		if (engine === 'link-grid') {
			return { label: '바로가기', desc: '메뉴 설명', href: '/v1/app/board/notice', icon: 'ph:link-bold', tone: 'blue' };
		}
		return {};
	}

	function normalizeIncomingRows(engine: string, parsed: any[]): any[] {
		if (engine === 'checklist') {
			return parsed.map((item) => (typeof item === 'string' ? item : String(item ?? '')));
		}
		return parsed.map((item, idx) =>
			item && typeof item === 'object' ? { ...item } : makeDefaultRow(engine, idx)
		);
	}

	function syncVisualToJson() {
		const serialized = JSON.stringify(rows, null, 2);
		lastEmittedJson = serialized;
		value = serialized;
		parseError = '';
	}

	function addRow() {
		rows = [...rows, makeDefaultRow(engineId, rows.length)];
		syncVisualToJson();
	}

	function removeRow(idx: number) {
		rows = rows.filter((_, i) => i !== idx);
		syncVisualToJson();
	}

	function moveRow(idx: number, delta: number) {
		const nextIdx = idx + delta;
		if (nextIdx < 0 || nextIdx >= rows.length) return;
		const copy = [...rows];
		[copy[idx], copy[nextIdx]] = [copy[nextIdx], copy[idx]];
		rows = copy;
		syncVisualToJson();
	}

	function updateChecklistRow(idx: number, text: string) {
		rows = rows.map((item, i) => (i === idx ? text : item));
		syncVisualToJson();
	}

	function updateObjectField(idx: number, field: string, fieldVal: string) {
		rows = rows.map((item, i) => (i === idx ? { ...item, [field]: fieldVal } : item));
		syncVisualToJson();
	}

	function switchMode(nextMode: 'visual' | 'json') {
		if (nextMode === editMode) return;
		parseError = '';
		if (nextMode === 'visual') {
			const trimmed = (value || '').trim();
			if (!trimmed) {
				rows = [];
			} else {
				try {
					const parsed = JSON.parse(trimmed);
					if (!Array.isArray(parsed)) {
						parseError = '항목 데이터는 JSON 배열([ ... ]) 형식이어야 쉬운 입력 폼으로 전환할 수 있습니다.';
						return;
					}
					rows = normalizeIncomingRows(engineId, parsed);
				} catch {
					parseError = 'JSON 문법 오류가 있어 쉬운 입력 폼으로 전환할 수 없습니다. 괄호와 따옴표를 확인해 주세요.';
					return;
				}
			}
		}
		editMode = nextMode;
	}

	$effect(() => {
		const incoming = value || '';
		const currentEngine = engineId;
		if (incoming === lastEmittedJson) return;
		if (!incoming.trim()) {
			rows = [];
			return;
		}
		try {
			const parsed = JSON.parse(incoming);
			if (Array.isArray(parsed)) {
				lastEmittedJson = incoming;
				rows = normalizeIncomingRows(currentEngine, parsed);
				parseError = '';
			}
		} catch {
			// JSON 직접 편집 중 타이핑 상태는 무시
		}
	});
</script>

<div class="space-y-2.5 rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5">
	<!-- 상단 헤더: 항목 수 + 추가 버튼 + 모드 토글 -->
	<div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 pb-2">
		<div class="flex items-center gap-2">
			<span class="text-xs font-black text-slate-800">항목 목록 ({rows.length}개)</span>
			{#if editMode === 'visual'}
				<button
					type="button"
					onclick={addRow}
					class="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1 text-[10px] font-black text-white transition hover:bg-blue-600"
				>
					<Icon icon="ph:plus-bold" class="h-3 w-3" />
					<span>항목 추가</span>
				</button>
			{/if}
		</div>

		<div class="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-[10px] font-black">
			<button
				type="button"
				onclick={() => switchMode('visual')}
				class="rounded-md px-2 py-1 transition {editMode === 'visual'
					? 'bg-slate-900 text-white'
					: 'text-slate-500 hover:text-slate-800'}"
			>
				쉬운 입력 폼
			</button>
			<button
				type="button"
				onclick={() => switchMode('json')}
				class="rounded-md px-2 py-1 transition {editMode === 'json'
					? 'bg-slate-900 text-white'
					: 'text-slate-500 hover:text-slate-800'}"
			>
				JSON 직접 편집
			</button>
		</div>
	</div>

	{#if parseError}
		<p class="rounded-xl bg-rose-50 px-3 py-2 text-[11px] font-bold text-rose-600">⚠️ {parseError}</p>
	{/if}

	{#if editMode === 'visual'}
		{#if rows.length === 0}
			<p class="py-4 text-center text-xs text-slate-400">등록된 항목이 없습니다. 상단의 [항목 추가] 버튼을 눌러 추가하세요.</p>
		{:else}
			<div class="max-h-72 space-y-2 overflow-y-auto pr-1">
				{#each rows as row, idx (idx)}
					<div class="rounded-xl border border-slate-200 bg-white p-2.5">
						<div class="mb-2 flex items-center justify-between gap-2">
							<span class="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-black text-slate-600">#{idx + 1}</span>
							<div class="flex items-center gap-1">
								<button
									type="button"
									disabled={idx === 0}
									onclick={() => moveRow(idx, -1)}
									class="rounded px-1.5 py-0.5 text-[10px] font-black text-slate-500 hover:bg-slate-100 disabled:opacity-30"
									title="위로 이동"
								>
									▲
								</button>
								<button
									type="button"
									disabled={idx === rows.length - 1}
									onclick={() => moveRow(idx, 1)}
									class="rounded px-1.5 py-0.5 text-[10px] font-black text-slate-500 hover:bg-slate-100 disabled:opacity-30"
									title="아래로 이동"
								>
									▼
								</button>
								<button
									type="button"
									onclick={() => removeRow(idx)}
									class="rounded px-1.5 py-0.5 text-[10px] font-black text-rose-500 hover:bg-rose-50 hover:text-rose-700"
									title="항목 삭제"
								>
									✕
								</button>
							</div>
						</div>

						{#if engineId === 'checklist'}
							<input
								type="text"
								value={String(row ?? '')}
								oninput={(e) => updateChecklistRow(idx, (e.currentTarget as HTMLInputElement).value)}
								placeholder="점검할 항목 문구를 입력하세요"
								class="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-bold outline-none focus:border-blue-400"
							/>
						{:else if engineId === 'kpi-grid'}
							<div class="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
								<input
									type="text"
									value={row.label || ''}
									oninput={(e) => updateObjectField(idx, 'label', (e.currentTarget as HTMLInputElement).value)}
									placeholder="지표명 (예: 정상 운행률)"
									class="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-bold"
								/>
								<input
									type="text"
									value={row.value || ''}
									oninput={(e) => updateObjectField(idx, 'value', (e.currentTarget as HTMLInputElement).value)}
									placeholder="수치 (예: 99.4%)"
									class="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-black text-blue-700"
								/>
								<input
									type="text"
									value={row.sub || ''}
									oninput={(e) => updateObjectField(idx, 'sub', (e.currentTarget as HTMLInputElement).value)}
									placeholder="보조 설명 (예: 전월 +0.2%)"
									class="col-span-2 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs sm:col-span-1"
								/>
								<select
									value={row.tone || 'blue'}
									onchange={(e) => updateObjectField(idx, 'tone', (e.currentTarget as HTMLSelectElement).value)}
									class="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-bold"
								>
									{#each TONE_OPTIONS as t (t.value)}
										<option value={t.value}>색상: {t.label}</option>
									{/each}
								</select>
								<input
									type="text"
									value={row.icon || ''}
									oninput={(e) => updateObjectField(idx, 'icon', (e.currentTarget as HTMLInputElement).value)}
									placeholder="아이콘 (예: ph:bus-bold)"
									class="col-span-1 rounded-lg border border-slate-200 px-2.5 py-1.5 font-mono text-[11px] sm:col-span-2"
								/>
							</div>
						{:else if engineId === 'tabs'}
							<div class="space-y-1.5">
								<input
									type="text"
									value={row.label || ''}
									oninput={(e) => updateObjectField(idx, 'label', (e.currentTarget as HTMLInputElement).value)}
									placeholder="탭/단계 제목 (예: 1단계 로그인)"
									class="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-bold"
								/>
								<textarea
									rows="2"
									value={row.content || ''}
									oninput={(e) => updateObjectField(idx, 'content', (e.currentTarget as HTMLTextAreaElement).value)}
									placeholder="탭 본문 내용 (HTML 태그 사용 가능)"
									class="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs outline-none focus:border-blue-400"
								></textarea>
							</div>
						{:else if engineId === 'timeline'}
							<div class="grid grid-cols-1 gap-1.5 sm:grid-cols-3">
								<input
									type="text"
									value={row.date || ''}
									oninput={(e) => updateObjectField(idx, 'date', (e.currentTarget as HTMLInputElement).value)}
									placeholder="단계/일시 (예: 1단계)"
									class="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-bold"
								/>
								<input
									type="text"
									value={row.title || ''}
									oninput={(e) => updateObjectField(idx, 'title', (e.currentTarget as HTMLInputElement).value)}
									placeholder="제목 (예: 사전 점검)"
									class="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-bold"
								/>
								<select
									value={row.status || 'upcoming'}
									onchange={(e) => updateObjectField(idx, 'status', (e.currentTarget as HTMLSelectElement).value)}
									class="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-bold"
								>
									{#each TIMELINE_STATUS_OPTIONS as st (st.value)}
										<option value={st.value}>{st.label}</option>
									{/each}
								</select>
								<input
									type="text"
									value={row.desc || ''}
									oninput={(e) => updateObjectField(idx, 'desc', (e.currentTarget as HTMLInputElement).value)}
									placeholder="세부 설명"
									class="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs sm:col-span-3"
								/>
							</div>
						{:else if engineId === 'faq'}
							<div class="space-y-1.5">
								<input
									type="text"
									value={row.q || ''}
									oninput={(e) => updateObjectField(idx, 'q', (e.currentTarget as HTMLInputElement).value)}
									placeholder="질문 (Q)"
									class="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-bold"
								/>
								<textarea
									rows="2"
									value={row.a || ''}
									oninput={(e) => updateObjectField(idx, 'a', (e.currentTarget as HTMLTextAreaElement).value)}
									placeholder="답변 (A)"
									class="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs outline-none focus:border-blue-400"
								></textarea>
							</div>
						{:else if engineId === 'link-grid'}
							<div class="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
								<input
									type="text"
									value={row.label || ''}
									oninput={(e) => updateObjectField(idx, 'label', (e.currentTarget as HTMLInputElement).value)}
									placeholder="카드 제목 (예: 공지사항)"
									class="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-bold"
								/>
								<input
									type="text"
									value={row.href || ''}
									oninput={(e) => updateObjectField(idx, 'href', (e.currentTarget as HTMLInputElement).value)}
									placeholder="링크 경로 (/v1/app/board/notice)"
									class="col-span-1 rounded-lg border border-slate-200 px-2.5 py-1.5 font-mono text-[11px] sm:col-span-2"
								/>
								<input
									type="text"
									value={row.desc || ''}
									oninput={(e) => updateObjectField(idx, 'desc', (e.currentTarget as HTMLInputElement).value)}
									placeholder="설명 문구"
									class="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
								/>
								<select
									value={row.tone || 'blue'}
									onchange={(e) => updateObjectField(idx, 'tone', (e.currentTarget as HTMLSelectElement).value)}
									class="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-bold"
								>
									{#each TONE_OPTIONS as t (t.value)}
										<option value={t.value}>색상: {t.label}</option>
									{/each}
								</select>
								<input
									type="text"
									value={row.icon || ''}
									oninput={(e) => updateObjectField(idx, 'icon', (e.currentTarget as HTMLInputElement).value)}
									placeholder="아이콘 (예: ph:megaphone-bold)"
									class="rounded-lg border border-slate-200 px-2.5 py-1.5 font-mono text-[11px]"
								/>
							</div>
						{/if}
					</div>
				{/each}
			</div>
		{/if}
	{:else}
		<textarea
			rows="8"
			bind:value
			spellcheck="false"
			class="w-full rounded-xl border border-slate-200 bg-slate-950 p-3 font-mono text-[11px] leading-relaxed text-emerald-300 outline-none focus:border-blue-400"
		></textarea>
	{/if}
</div>
