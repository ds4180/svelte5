<script lang="ts">
	/**
	 * ============================================================================
	 * [Tiptap 확장 도구 모달 (문서 서식 템플릿 · 찾기/바꾸기 · 전자서명 캔버스 · 배지/다단)]
	 * ============================================================================
	 */
	import { onMount } from 'svelte';
	import { browser } from '$app/environment';
	import Icon from '@iconify/svelte';
	import { portal } from '$lib/actions/portal';
	import { toast } from '$lib/runes/toast.svelte';

	export type ExtrasModalType = 'template' | 'findReplace' | 'signature' | 'layout' | null;

	interface Props {
		activeModal: ExtrasModalType;
		onInsertHtml: (html: string) => void;
		onReplaceAll: (findText: string, replaceText: string) => number;
		onUploadSignatureFile: (file: File) => Promise<void>;
		onClose: () => void;
	}

	let {
		activeModal = $bindable<ExtrasModalType>(null),
		onInsertHtml,
		onReplaceAll,
		onUploadSignatureFile,
		onClose
	}: Props = $props();

	interface DocTemplate {
		id: string;
		label: string;
		desc: string;
		html: string;
	}

	const TEMPLATE_STORAGE_KEY = 'tiptap_custom_templates_v1';

	// 1. 기본 사내 문서 서식 템플릿 5종
	const DEFAULT_TEMPLATES: DocTemplate[] = [
		{
			id: 'notice',
			label: '📢 사내 공지사항',
			desc: '개요 · 시행일 · 대상 · 세부 안내 · 문의처',
			html: `<h2>📢 사내 공지사항</h2><p><strong>시행일:</strong> 2026-__-__ &nbsp;|&nbsp; <strong>대상:</strong> 전 임직원</p><h3>1. 추진 배경 및 목적</h3><p>공지 배경과 주요 취지를 간략히 기재합니다.</p><h3>2. 주요 변경·안내 사항</h3><ul><li>항목 1: 세부 내용을 입력해 주세요.</li><li>항목 2: 세부 내용을 입력해 주세요.</li></ul><h3>3. 문의처</h3><p>담당 부서 / 연락처: </p>`
		},
		{
			id: 'safety',
			label: '🦺 안전교육 보고서',
			desc: '교육일시 · 강사 · 참석인원 · 주요 교육내용 · 특이사항',
			html: `<h2>🦺 정기 안전교육 실시 보고서</h2><table><tbody><tr><th>교육 일시</th><td>2026-__-__ __:__ ~ __:__</td><th>장소</th><td>본사 교육장</td></tr><tr><th>교육 강사</th><td></td><th>참석 인원</th><td>총 __명</td></tr></tbody></table><h3>주요 교육 내용</h3><ol><li>교통안전 수칙 및 방어운전 사례 공유</li><li>비상 상황 대응 및 블랙박스 활용 안내</li></ol><h3>특이사항 및 조치 계획</h3><p>특이사항을 기재해 주세요.</p>`
		},
		{
			id: 'minutes',
			label: '📝 회의록',
			desc: '회의명 · 일시 · 참석자 · 안건 · 결정사항 · 후속 액션',
			html: `<h2>📝 회의록</h2><table><tbody><tr><th>회의명</th><td></td><th>일시</th><td>2026-__-__</td></tr><tr><th>참석자</th><td colspan="3"></td></tr></tbody></table><h3>1. 논의 안건</h3><ul><li>안건 1</li><li>안건 2</li></ul><h3>2. 결정 사항 및 담당자</h3><ul data-type="taskList"><li data-type="taskItem" data-checked="false"><p>후속 조치 1 (담당자 / 기한)</p></li><li data-type="taskItem" data-checked="false"><p>후속 조치 2 (담당자 / 기한)</p></li></ul>`
		},
		{
			id: 'inspection',
			label: '🚌 차량 일일 점검표',
			desc: '차량번호 · 점검자 · 항목별 체크리스트',
			html: `<h2>🚌 차량 안전 점검표</h2><p><strong>차량번호:</strong> 제주70자____ &nbsp;|&nbsp; <strong>점검일:</strong> 2026-__-__ &nbsp;|&nbsp; <strong>점검자:</strong> </p><ul data-type="taskList"><li data-type="taskItem" data-checked="false"><p>타이어 공기압 및 마모 상태 확인</p></li><li data-type="taskItem" data-checked="false"><p>브레이크·등화장치 정상 작동 확인</p></li><li data-type="taskItem" data-checked="false"><p>블랙박스 녹화 및 비상망치·소화기 비치 확인</p></li><li data-type="taskItem" data-checked="false"><p>실내 청결 및 냉난방기 점검</p></li></ul><h3>이상 유무 및 정비 요청</h3><p>이상 없음 / 특이사항 기재</p>`
		},
		{
			id: 'incident',
			label: '🚨 사고·장애 경위서',
			desc: '발생일시 · 장소 · 경위 · 원인 · 재발방지 대책',
			html: `<h2>🚨 사고 · 장애 발생 경위서</h2><table><tbody><tr><th>발생 일시</th><td>2026-__-__ __:__</td><th>발생 장소</th><td></td></tr><tr><th>관련 차량/장비</th><td></td><th>보고자</th><td></td></tr></tbody></table><h3>1. 발생 경위</h3><p>시간 순서대로 객관적인 사실을 기재해 주세요.</p><h3>2. 원인 분석 및 현장 조치</h3><p></p><h3>3. 재발 방지 대책</h3><p></p>`
		}
	];

	let templates = $state<DocTemplate[]>([...DEFAULT_TEMPLATES]);
	let editingTemplate = $state<DocTemplate | null>(null);
	let manageTemplates = $state(false);

	onMount(() => {
		if (!browser) return;
		try {
			const saved = localStorage.getItem(TEMPLATE_STORAGE_KEY);
			if (saved) {
				const parsed = JSON.parse(saved);
				if (Array.isArray(parsed) && parsed.length > 0) {
					templates = parsed;
				}
			}
		} catch {
			// ignore
		}
	});

	function persistTemplates(next: DocTemplate[]) {
		templates = next;
		if (browser) {
			try {
				localStorage.setItem(TEMPLATE_STORAGE_KEY, JSON.stringify(next));
			} catch {
				// ignore
			}
		}
	}

	function startNewTemplate() {
		editingTemplate = {
			id: `custom_${Date.now()}`,
			label: '새 사내 서식',
			desc: '간단한 서식 설명',
			html: '<h2>제목</h2><p>내용을 입력하세요.</p>'
		};
	}

	function saveEditingTemplate() {
		if (!editingTemplate || !editingTemplate.label.trim() || !editingTemplate.html.trim()) {
			toast.warning('서식 이름과 HTML 내용을 입력해 주세요.');
			return;
		}
		const exists = templates.some((t) => t.id === editingTemplate!.id);
		const next = exists
			? templates.map((t) => (t.id === editingTemplate!.id ? { ...editingTemplate! } : t))
			: [...templates, { ...editingTemplate! }];
		persistTemplates(next);
		editingTemplate = null;
		toast.success('문서 서식이 저장되었습니다.');
	}

	function deleteTemplate(id: string) {
		if (!confirm('이 문서 서식을 삭제하시겠습니까?')) return;
		persistTemplates(templates.filter((t) => t.id !== id));
		toast.info('문서 서식이 삭제되었습니다.');
	}

	function resetDefaultTemplates() {
		if (!confirm('기본 사내 서식 5종으로 초기화하시겠습니까?')) return;
		persistTemplates([...DEFAULT_TEMPLATES]);
		editingTemplate = null;
		toast.success('기본 서식으로 초기화되었습니다.');
	}

	// 2. 찾기 및 바꾸기
	let findText = $state('');
	let replaceText = $state('');

	function handleReplace() {
		if (!findText.trim()) {
			toast.warning('찾을 단어를 입력해 주세요.');
			return;
		}
		const count = onReplaceAll(findText, replaceText);
		if (count > 0) {
			toast.success(`총 ${count}곳을 '${replaceText}'(으)로 바꾸었습니다.`);
			onClose();
		} else {
			toast.info('일치하는 단어를 찾지 못했습니다.');
		}
	}

	// 3. 전자서명 캔버스
	let canvasEl = $state<HTMLCanvasElement | null>(null);
	let drawing = $state(false);
	let hasStroke = $state(false);
	let uploadingSig = $state(false);

	function getCanvasPos(e: PointerEvent) {
		if (!canvasEl) return { x: 0, y: 0 };
		const rect = canvasEl.getBoundingClientRect();
		return {
			x: ((e.clientX - rect.left) * canvasEl.width) / rect.width,
			y: ((e.clientY - rect.top) * canvasEl.height) / rect.height
		};
	}

	function startDraw(e: PointerEvent) {
		if (!canvasEl) return;
		const ctx = canvasEl.getContext('2d');
		if (!ctx) return;
		canvasEl.setPointerCapture(e.pointerId);
		const pos = getCanvasPos(e);
		ctx.lineWidth = 3;
		ctx.lineCap = 'round';
		ctx.lineJoin = 'round';
		ctx.strokeStyle = '#0f172a';
		ctx.beginPath();
		ctx.moveTo(pos.x, pos.y);
		drawing = true;
		hasStroke = true;
	}

	function moveDraw(e: PointerEvent) {
		if (!drawing || !canvasEl) return;
		const ctx = canvasEl.getContext('2d');
		if (!ctx) return;
		const pos = getCanvasPos(e);
		ctx.lineTo(pos.x, pos.y);
		ctx.stroke();
	}

	function endDraw() {
		drawing = false;
	}

	function clearSignature() {
		if (!canvasEl) return;
		const ctx = canvasEl.getContext('2d');
		ctx?.clearRect(0, 0, canvasEl.width, canvasEl.height);
		hasStroke = false;
	}

	async function submitSignature() {
		if (!canvasEl || !hasStroke || uploadingSig) {
			toast.warning('먼저 서명을 그려 주세요.');
			return;
		}
		uploadingSig = true;
		try {
			const blob = await new Promise<Blob | null>((resolve) => canvasEl!.toBlob(resolve, 'image/png'));
			if (!blob) throw new Error('서명 이미지 생성 실패');
			const file = new File([blob], `signature_${Date.now()}.png`, { type: 'image/png' });
			await onUploadSignatureFile(file);
			clearSignature();
			onClose();
		} catch (e: any) {
			toast.error(e?.message || '서명 삽입 실패');
		} finally {
			uploadingSig = false;
		}
	}

	// 4. 배지 / 다단 레이아웃
	let badgeText = $state('필독');
	let badgeColor = $state('#2563eb');
</script>

{#if activeModal}
	<div
		use:portal
		class="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
		role="dialog"
		aria-modal="true"
	>
		<div class="w-full max-w-lg rounded-3xl border-2 border-slate-200 bg-white p-6 shadow-2xl">
			<div class="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
				<h3 class="text-base font-black text-slate-900">
					{#if activeModal === 'template'}📄 사내 문서 서식(템플릿) 삽입
					{:else if activeModal === 'findReplace'}🔍 찾기 및 바꾸기
					{:else if activeModal === 'signature'}✍️ 전자서명 그려서 삽입
					{:else}🧩 다단 레이아웃 · 컬러 배지 삽입{/if}
				</h3>
				<button type="button" onclick={onClose} class="flex h-8 w-8 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700" aria-label="닫기">
					<Icon icon="ph:x-bold" class="h-4 w-4" />
				</button>
			</div>

			{#if activeModal === 'template'}
				{#if editingTemplate}
					<div class="space-y-3">
						<div>
							<label for="tpl-label" class="mb-1 block text-xs font-bold text-slate-700">서식 이름</label>
							<input id="tpl-label" type="text" bind:value={editingTemplate.label} class="w-full rounded-xl border-2 border-slate-200 px-3 py-2 text-xs font-bold" />
						</div>
						<div>
							<label for="tpl-desc" class="mb-1 block text-xs font-bold text-slate-700">설명</label>
							<input id="tpl-desc" type="text" bind:value={editingTemplate.desc} class="w-full rounded-xl border-2 border-slate-200 px-3 py-2 text-xs font-bold" />
						</div>
						<div>
							<label for="tpl-html" class="mb-1 block text-xs font-bold text-slate-700">서식 HTML 본문</label>
							<textarea id="tpl-html" rows="6" bind:value={editingTemplate.html} class="w-full rounded-xl border-2 border-slate-200 px-3 py-2 font-mono text-xs font-bold"></textarea>
						</div>
						<div class="flex justify-end gap-2 pt-1">
							<button type="button" onclick={() => (editingTemplate = null)} class="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600">취소</button>
							<button type="button" onclick={saveEditingTemplate} class="rounded-xl bg-blue-600 px-5 py-2 text-xs font-black text-white hover:bg-blue-700">서식 저장</button>
						</div>
					</div>
				{:else}
					<div class="mb-3 flex flex-wrap items-center justify-between gap-2">
						<span class="text-[11px] font-bold text-slate-500">클릭하면 본문에 즉시 삽입됩니다.</span>
						<div class="flex items-center gap-1.5">
							<button type="button" onclick={startNewTemplate} class="rounded-lg bg-slate-900 px-2.5 py-1 text-[11px] font-black text-white hover:bg-blue-600">
								+ 새 서식
							</button>
							<button
								type="button"
								onclick={() => (manageTemplates = !manageTemplates)}
								class="rounded-lg border px-2.5 py-1 text-[11px] font-bold {manageTemplates ? 'border-blue-600 bg-blue-50 text-blue-700' : 'border-slate-200 bg-white text-slate-600'}"
							>
								{manageTemplates ? '편집 완료' : '서식 편집'}
							</button>
							{#if manageTemplates}
								<button type="button" onclick={resetDefaultTemplates} class="rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-bold text-slate-500 hover:bg-slate-100">
									기본복원
								</button>
							{/if}
						</div>
					</div>
					<div class="space-y-2.5 max-h-[55vh] overflow-y-auto">
						{#each templates as tpl (tpl.id)}
							<div class="flex items-center gap-2 rounded-2xl border-2 border-slate-200 bg-slate-50/70 p-3 transition hover:border-blue-500 hover:bg-blue-50/50">
								<button
									type="button"
									onclick={() => {
										onInsertHtml(tpl.html);
										toast.success(`'${tpl.label}' 서식이 삽입되었습니다.`);
										onClose();
									}}
									class="min-w-0 flex-1 text-left"
								>
									<div class="text-sm font-black text-slate-900">{tpl.label}</div>
									<div class="mt-0.5 truncate text-xs font-medium text-slate-500">{tpl.desc}</div>
								</button>
								{#if manageTemplates}
									<div class="flex shrink-0 items-center gap-1">
										<button
											type="button"
											onclick={() => (editingTemplate = { ...tpl })}
											class="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
										>
											수정
										</button>
										<button
											type="button"
											onclick={() => deleteTemplate(tpl.id)}
											class="rounded-lg border border-rose-200 bg-rose-50 px-2 py-1 text-[11px] font-bold text-rose-600 hover:bg-rose-100"
										>
											삭제
										</button>
									</div>
								{/if}
							</div>
						{/each}
					</div>
				{/if}
			{:else if activeModal === 'findReplace'}
				<div class="space-y-3">
					<div>
						<label for="tiptap-find-input" class="mb-1 block text-xs font-bold text-slate-700">찾을 내용</label>
						<input id="tiptap-find-input" type="text" bind:value={findText} class="w-full rounded-xl border-2 border-slate-200 px-3 py-2 text-xs font-bold" placeholder="예: 2025년" />
					</div>
					<div>
						<label for="tiptap-replace-input" class="mb-1 block text-xs font-bold text-slate-700">바꿀 내용</label>
						<input id="tiptap-replace-input" type="text" bind:value={replaceText} class="w-full rounded-xl border-2 border-slate-200 px-3 py-2 text-xs font-bold" placeholder="예: 2026년" />
					</div>
					<div class="flex justify-end gap-2 pt-2">
						<button type="button" onclick={onClose} class="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600">취소</button>
						<button type="button" onclick={handleReplace} class="rounded-xl bg-blue-600 px-5 py-2 text-xs font-black text-white hover:bg-blue-700">모두 바꾸기</button>
					</div>
				</div>
			{:else if activeModal === 'signature'}
				<div class="space-y-3">
					<p class="text-xs font-medium text-slate-500">마우스 또는 손가락으로 아래 영역에 서명한 뒤 [본문에 삽입]을 누르세요.</p>
					<canvas
						bind:this={canvasEl}
						width={440}
						height={180}
						onpointerdown={startDraw}
						onpointermove={moveDraw}
						onpointerup={endDraw}
						onpointerleave={endDraw}
						class="w-full touch-none rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 cursor-crosshair"
					></canvas>
					<div class="flex items-center justify-between pt-1">
						<button type="button" onclick={clearSignature} class="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100">
							지우기
						</button>
						<div class="flex gap-2">
							<button type="button" onclick={onClose} class="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600">취소</button>
							<button type="button" disabled={uploadingSig} onclick={submitSignature} class="rounded-xl bg-slate-900 px-5 py-2 text-xs font-black text-white hover:bg-blue-600 disabled:opacity-50">
								{uploadingSig ? '업로드 중...' : '서명 본문에 삽입'}
							</button>
						</div>
					</div>
				</div>
			{:else if activeModal === 'layout'}
				<div class="space-y-4">
					<div class="space-y-2">
						<span class="block text-xs font-black text-slate-700">다단 표 레이아웃 (2단 / 3단 비교)</span>
						<div class="grid grid-cols-2 gap-2">
							<button
								type="button"
								onclick={() => {
									onInsertHtml(`<table><tbody><tr><th>왼쪽 항목</th><th>오른쪽 항목</th></tr><tr><td>내용을 입력하세요.</td><td>내용을 입력하세요.</td></tr></tbody></table>`);
									onClose();
								}}
								class="rounded-xl border-2 border-slate-200 bg-slate-50 py-3 text-xs font-black text-slate-800 hover:border-blue-500 hover:bg-blue-50"
							>
								2단 비교 블록 삽입
							</button>
							<button
								type="button"
								onclick={() => {
									onInsertHtml(`<table><tbody><tr><th>1열</th><th>2열</th><th>3열</th></tr><tr><td>내용 1</td><td>내용 2</td><td>내용 3</td></tr></tbody></table>`);
									onClose();
								}}
								class="rounded-xl border-2 border-slate-200 bg-slate-50 py-3 text-xs font-black text-slate-800 hover:border-blue-500 hover:bg-blue-50"
							>
								3단 비교 블록 삽입
							</button>
						</div>
					</div>
					<div class="space-y-2 border-t border-slate-100 pt-3">
						<span class="block text-xs font-black text-slate-700">컬러 강조 배지 삽입</span>
						<div class="flex items-center gap-2">
							<input type="color" bind:value={badgeColor} class="h-9 w-9 cursor-pointer rounded-lg border border-slate-200 p-0.5" />
							<input type="text" bind:value={badgeText} class="flex-1 rounded-xl border-2 border-slate-200 px-3 py-1.5 text-xs font-bold" placeholder="배지 문구" />
							<button
								type="button"
								onclick={() => {
									if (!badgeText.trim()) return;
									onInsertHtml(`<mark data-color="${badgeColor}" style="background-color: ${badgeColor}; color: white; padding: 2px 8px; border-radius: 6px; font-weight: 800;">${badgeText.trim()}</mark>&nbsp;`);
									onClose();
								}}
								class="rounded-xl bg-blue-600 px-4 py-2 text-xs font-black text-white hover:bg-blue-700"
							>
								삽입
							</button>
						</div>
					</div>
				</div>
			{/if}
		</div>
	</div>
{/if}
