<script lang="ts">
	import type {
		SurveyFieldSchema,
		SurveySettings,
		SurveyTemplate,
		VehicleTargetMode
	} from '$lib/api/survey';
	import TiptapEditor from '$lib/components/TiptapEditor.svelte';
	import {
		SURVEY_FIELD_TYPE_OPTIONS,
		TARGET_CONFLICT_MODE_OPTIONS,
		filterTargetVehicles,
		addSurveyField,
		removeSurveyField,
		moveSurveyField,
		changeSurveyFieldType,
		type SurveyEditorForm
	} from '$lib/services/surveyAdminService';
	import Icon from '@iconify/svelte';

	interface Props {
		form: SurveyEditorForm;
		editingId: number | null;
		editorRenderKey: number;
		saving: boolean;
		savingTemplate: boolean;
		templates: SurveyTemplate[];
		groups: any[];
		users: any[];
		vehiclePool: Array<{ vehicle_no: string; route: string }>;
		vehicleRoutes: string[];
		surveySettings: SurveySettings;
		showSaveTemplateBox: boolean;
		templateNameInput: string;
		onClose: () => void;
		onApplyTemplate: (tpl: SurveyTemplate) => void;
		onSaveAsTemplate: () => void;
		onPreview: () => void;
		onSave: (publishNow: boolean) => void;
	}

	let {
		form = $bindable(),
		editingId,
		editorRenderKey,
		saving,
		savingTemplate,
		templates,
		groups,
		users,
		vehiclePool,
		vehicleRoutes,
		surveySettings,
		showSaveTemplateBox = $bindable(),
		templateNameInput = $bindable(),
		onClose,
		onApplyTemplate,
		onSaveAsTemplate,
		onPreview,
		onSave
	}: Props = $props();

	let vehicleSearchQuery = $state('');
	const FIELD_TYPE_OPTIONS = SURVEY_FIELD_TYPE_OPTIONS;

	const resolvedTargetVehicles = $derived(filterTargetVehicles(vehiclePool, form.vehicle_target));
	const filteredVehiclePoolForPick = $derived(
		vehiclePool.filter((v) => {
			const q = vehicleSearchQuery.trim().toLowerCase();
			if (!q) return true;
			return v.vehicle_no.toLowerCase().includes(q) || v.route.toLowerCase().includes(q);
		})
	);

	function addField() {
		form.fields = addSurveyField(form.fields);
	}

	function removeField(idx: number) {
		form.fields = removeSurveyField(form.fields, idx);
	}

	function moveField(idx: number, dir: -1 | 1) {
		form.fields = moveSurveyField(form.fields, idx, dir);
	}

	function onFieldTypeChange(idx: number, nextType: SurveyFieldSchema['type']) {
		form.fields = changeSurveyFieldType(form.fields, idx, nextType, surveySettings);
	}

	function toggleGroup(groupName: string) {
		if (form.target_groups.includes(groupName)) {
			form.target_groups = form.target_groups.filter((g) => g !== groupName);
		} else {
			form.target_groups = [...form.target_groups, groupName];
		}
	}

	function toggleUser(uid: number) {
		if (form.target_user_ids.includes(uid)) {
			form.target_user_ids = form.target_user_ids.filter((id) => id !== uid);
		} else {
			form.target_user_ids = [...form.target_user_ids, uid];
		}
	}

	function toggleTargetRoute(route: string) {
		const curr = form.vehicle_target.routes || [];
		form.vehicle_target.routes = curr.includes(route)
			? curr.filter((r) => r !== route)
			: [...curr, route];
	}

	function toggleTargetVehicle(vno: string) {
		const curr = form.vehicle_target.vehicle_nos || [];
		form.vehicle_target.vehicle_nos = curr.includes(vno)
			? curr.filter((v) => v !== vno)
			: [...curr, vno];
	}
</script>

<!-- 양식 빌더 모달 -->
<div
	class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
>
	<div
		class="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl sm:p-8"
	>
		<div class="flex items-center justify-between border-b border-slate-200 pb-4">
			<div>
				<h2 class="text-xl font-black text-slate-900">
					{editingId ? '조사 양식 수정' : '새 조사 양식 만들기'}
				</h2>
				<p class="mt-0.5 text-xs font-medium text-slate-500">
					JSONB 동적 스키마를 시각적으로 조립합니다. 서비스앱 연결 시 식별 코드(code)를
					사용합니다.
				</p>
			</div>
			<button
				type="button"
				onclick={onClose}
				class="rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
			>
				<Icon icon="ph:x-bold" class="text-lg" />
			</button>
		</div>

		<div class="mt-6 space-y-5">
			<!-- 템플릿 빠른 불러오기 & 템플릿으로 저장 바 -->
			<div class="rounded-2xl border border-indigo-200 bg-indigo-50/60 p-3.5">
				<div class="flex flex-wrap items-center justify-between gap-2">
					<div class="flex flex-wrap items-center gap-2">
						<span class="text-xs font-black text-indigo-800">템플릿 불러오기:</span>
						<select
							onchange={(e) => {
								const id = e.currentTarget.value;
								const picked = templates.find((t) => t.id === id);
								if (picked) {
									onApplyTemplate(picked);
									e.currentTarget.value = '';
								}
							}}
							class="rounded-xl border border-indigo-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-800"
						>
							<option value="">-- 저장된 템플릿 선택 시 문항 덮어쓰기 --</option>
							{#each templates as tpl}
								<option value={tpl.id}>
									{tpl.is_builtin ? '[기본]' : '[사용자]'}
									{tpl.name} ({tpl.form_schema?.length || 0}문항)
								</option>
							{/each}
						</select>
					</div>
					<button
						type="button"
						onclick={() => {
							templateNameInput = form.title.trim();
							showSaveTemplateBox = !showSaveTemplateBox;
						}}
						class="inline-flex items-center gap-1 rounded-xl border border-indigo-300 bg-white px-3 py-1.5 text-xs font-black text-indigo-700 hover:bg-indigo-100"
					>
						<Icon icon="solar:bookmark-bold" class="text-xs" />
						<span>현재 양식 템플릿으로 저장</span>
					</button>
				</div>

				{#if showSaveTemplateBox}
					<div class="mt-3 flex flex-wrap items-center gap-2 border-t border-indigo-200/80 pt-3">
						<input
							type="text"
							bind:value={templateNameInput}
							placeholder="저장할 템플릿 이름 (예: 소화기 점검 표준 양식)"
							class="min-w-[220px] flex-1 rounded-xl border border-indigo-300 bg-white px-3 py-1.5 text-xs font-bold"
						/>
						<button
							type="button"
							disabled={savingTemplate}
							onclick={onSaveAsTemplate}
							class="rounded-xl bg-indigo-600 px-4 py-1.5 text-xs font-black text-white hover:bg-indigo-700 disabled:opacity-50"
						>
							{savingTemplate ? '저장 중...' : '템플릿 저장 확인'}
						</button>
						<button
							type="button"
							onclick={() => (showSaveTemplateBox = false)}
							class="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-600"
						>
							취소
						</button>
					</div>
				{/if}
			</div>

			<!-- 기본 정보 -->
			<div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
				<div class="sm:col-span-2">
					<label class="mb-1 block text-xs font-black text-slate-700">조사 제목 *</label>
					<input
						type="text"
						bind:value={form.title}
						placeholder="예: 2026년 11월 차량 소화기 현황 조사"
						class="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-bold text-slate-900"
					/>
				</div>
				<div>
					<label class="mb-1 block text-xs font-black text-slate-700"
						>식별 코드 (선택, 미입력 시 자동생성)</label
					>
					<input
						type="text"
						bind:value={form.code}
						placeholder="예: 202611-extinguisher"
						class="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-bold text-slate-800"
					/>
				</div>
				<div>
					<label class="mb-1 block text-xs font-black text-slate-700">분류</label>
					<select
						bind:value={form.category}
						class="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-bold text-slate-800"
					>
						<option value="VEHICLE">차량 (VEHICLE)</option>
						<option value="SAFETY">안전 (SAFETY)</option>
						<option value="HR">인사/총무 (HR)</option>
						<option value="GENERAL">일반 (GENERAL)</option>
					</select>
				</div>
				<div>
					<label class="mb-1 block text-xs font-black text-slate-700">제출 단위</label>
					<select
						bind:value={form.submit_scope}
						class="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-bold text-slate-800"
					>
						<option value="USER">사원별 1건 (USER)</option>
						<option value="VEHICLE">차량별 조사 (VEHICLE)</option>
					</select>
				</div>
				{#if form.submit_scope === 'VEHICLE'}
					<div>
						<label class="mb-1 block text-xs font-black text-slate-700"
							>차량 중복 작성 정책 (예외 설정)</label
						>
						<select
							bind:value={form.target_conflict_mode}
							class="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-800"
						>
							<option value="INHERIT"
								>전역 설정 따름 ({TARGET_CONFLICT_MODE_OPTIONS.find(
									(o) => o.value === surveySettings.target_conflict_mode
								)?.label || '기본'})</option
							>
							{#each TARGET_CONFLICT_MODE_OPTIONS as opt (opt.value)}
								<option value={opt.value}>{opt.label}</option>
							{/each}
						</select>
					</div>
				{/if}
				<div>
					<label class="mb-1 block text-xs font-black text-slate-700">마감 일시 (선택)</label>
					<input
						type="datetime-local"
						bind:value={form.due_at}
						class="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-bold text-slate-800"
					/>
				</div>
				<div class="sm:col-span-2">
					<div class="mb-1 flex items-center justify-between">
						<span class="block text-xs font-black text-slate-700"
							>안내 문구 (사진·이미지 첨부 가능)</span
						>
						<span class="text-[11px] font-bold text-indigo-600">예시 사진·안내문 리치 에디터</span
						>
					</div>
					<div class="overflow-hidden rounded-2xl border border-slate-300 bg-white">
						{#key editorRenderKey}
							<TiptapEditor bind:content={form.description} slug="survey" />
						{/key}
					</div>
				</div>
			</div>

			<!-- 차량별 조사인 경우: 조사 대상 차량 지정 -->
			{#if form.submit_scope === 'VEHICLE'}
				<div class="space-y-3 rounded-2xl border-2 border-indigo-200 bg-indigo-50/40 p-4">
					<div class="flex flex-wrap items-center justify-between gap-2">
						<div>
							<span class="text-xs font-black text-indigo-950">조사 대상 차량 지정</span>
							<p class="text-[11px] font-medium text-indigo-700">
								응답률과 대상 리스트는 여기서 지정한 차량({resolvedTargetVehicles.length}대)
								기준으로 정확히 집계됩니다.
							</p>
						</div>
						<div class="flex flex-wrap gap-1.5">
							{#each [{ id: 'ALL', label: '차량 전체' }, { id: 'ROUTE', label: '노선별' }, { id: 'VEHICLE', label: '차량 번호별' }, { id: 'RANGE', label: '차량번호 구간별' }] as vtOpt (vtOpt.id)}
								<button
									type="button"
									onclick={() => (form.vehicle_target.mode = vtOpt.id as VehicleTargetMode)}
									class="rounded-lg px-3 py-1 text-xs font-black transition {form.vehicle_target
										.mode === vtOpt.id
										? 'bg-indigo-600 text-white shadow-sm'
										: 'border border-indigo-200 bg-white text-slate-700 hover:bg-indigo-50'}"
								>
									{vtOpt.label}
								</button>
							{/each}
						</div>
					</div>

					{#if form.vehicle_target.mode === 'ROUTE'}
						<div class="flex flex-wrap gap-1.5 rounded-xl border border-indigo-100 bg-white p-3">
							{#each vehicleRoutes as route}
								<button
									type="button"
									onclick={() => toggleTargetRoute(route)}
									class="rounded-lg border px-2.5 py-1 text-xs font-bold {form.vehicle_target.routes.includes(
										route
									)
										? 'border-indigo-600 bg-indigo-100 text-indigo-800'
										: 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50'}"
								>
									{route}
								</button>
							{:else}
								<span class="text-xs text-slate-400">등록된 노선 정보가 없습니다.</span>
							{/each}
						</div>
					{:else if form.vehicle_target.mode === 'VEHICLE'}
						<div class="space-y-2 rounded-xl border border-indigo-100 bg-white p-3">
							<div class="flex flex-wrap items-center gap-2">
								<input
									type="text"
									bind:value={vehicleSearchQuery}
									placeholder="차량번호 또는 노선 검색..."
									class="min-w-[180px] flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-bold"
								/>
								<button
									type="button"
									onclick={() => (form.vehicle_target.vehicle_nos = [])}
									class="rounded-lg border border-slate-300 px-2.5 py-1.5 text-[11px] font-bold text-slate-600 hover:bg-slate-50"
								>
									선택 초기화
								</button>
							</div>
							<div class="flex max-h-40 flex-wrap gap-1.5 overflow-y-auto pt-1">
								{#each filteredVehiclePoolForPick as v}
									<button
										type="button"
										onclick={() => toggleTargetVehicle(v.vehicle_no)}
										class="rounded-lg border px-2.5 py-1 text-xs font-bold {form.vehicle_target.vehicle_nos.includes(
											v.vehicle_no
										)
											? 'border-indigo-600 bg-indigo-100 text-indigo-800'
											: 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'}"
									>
										{v.vehicle_no}호 <span class="text-[10px] text-slate-400">({v.route})</span>
									</button>
								{/each}
							</div>
						</div>
					{:else if form.vehicle_target.mode === 'RANGE'}
						<div
							class="flex flex-wrap items-center gap-2 rounded-xl border border-indigo-100 bg-white p-3"
						>
							<span class="text-xs font-black text-slate-700">차량번호 구간:</span>
							<input
								type="text"
								bind:value={form.vehicle_target.range_start}
								placeholder="시작 번호 (예: 200)"
								class="w-36 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-bold"
							/>
							<span class="text-xs font-black text-slate-400">~</span>
							<input
								type="text"
								bind:value={form.vehicle_target.range_end}
								placeholder="끝 번호 (예: 299)"
								class="w-36 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-bold"
							/>
							<span class="text-[11px] font-medium text-slate-500">
								차량번호 숫자 기준 구간 필터링
							</span>
						</div>
					{/if}

					<div class="flex flex-wrap items-center gap-1.5 text-[11px]">
						<span class="font-black text-indigo-900">
							매칭 대상: {resolvedTargetVehicles.length}대
						</span>
						{#each resolvedTargetVehicles.slice(0, 15) as mv}
							<span class="rounded bg-white px-2 py-0.5 font-bold text-slate-700 shadow-xs">
								{mv.vehicle_no}호
							</span>
						{/each}
						{#if resolvedTargetVehicles.length > 15}
							<span class="font-bold text-indigo-600">
								외 {resolvedTargetVehicles.length - 15}대
							</span>
						{/if}
					</div>
				</div>
			{/if}

			<!-- 대상자 지정 -->
			<div class="rounded-2xl border border-slate-200 bg-slate-50 p-4">
				<div class="mb-2 flex flex-wrap items-center justify-between gap-2">
					<span class="text-xs font-black text-slate-800">
						{form.submit_scope === 'VEHICLE' ? '작성 가능 사원 범위 (조사원)' : '대상자 범위'}
					</span>
					<div class="flex gap-2">
						{#each ['ALL', 'GROUP', 'USER'] as t}
							<button
								type="button"
								onclick={() => (form.target_type = t as 'ALL' | 'GROUP' | 'USER')}
								class="rounded-lg px-3 py-1 text-xs font-black {form.target_type === t
									? 'bg-indigo-600 text-white'
									: 'border border-slate-300 bg-white text-slate-600'}"
							>
								{t === 'ALL' ? '전 직원' : t === 'GROUP' ? '특정 그룹' : '특정 사원'}
							</button>
						{/each}
					</div>
				</div>
				{#if form.target_type === 'GROUP'}
					<div class="mt-2 flex flex-wrap gap-1.5">
						{#each groups as g}
							{@const gname = g.name || g.code || g}
							<button
								type="button"
								onclick={() => toggleGroup(gname)}
								class="rounded-lg border px-2.5 py-1 text-xs font-bold {form.target_groups.includes(
									gname
								)
									? 'border-indigo-600 bg-indigo-100 text-indigo-800'
									: 'border-slate-300 bg-white text-slate-600'}"
							>
								{gname}
							</button>
						{/each}
					</div>
				{:else if form.target_type === 'USER'}
					<div class="mt-2 flex max-h-36 flex-wrap gap-1.5 overflow-y-auto">
						{#each users as u}
							<button
								type="button"
								onclick={() => toggleUser(u.id)}
								class="rounded-lg border px-2.5 py-1 text-xs font-bold {form.target_user_ids.includes(
									u.id
								)
									? 'border-indigo-600 bg-indigo-100 text-indigo-800'
									: 'border-slate-300 bg-white text-slate-600'}"
							>
								{u.real_name || u.username}
							</button>
						{/each}
					</div>
				{/if}
				<div class="mt-3 flex flex-wrap gap-4 text-xs font-bold text-slate-700">
					<label class="inline-flex items-center gap-1.5">
						<input
							type="checkbox"
							bind:checked={form.allow_edit}
							class="rounded text-indigo-600"
						/>
						<span>마감 전 제출자 수정 허용</span>
					</label>
					<label class="inline-flex items-center gap-1.5">
						<input
							type="checkbox"
							bind:checked={form.push_on_open}
							class="rounded text-indigo-600"
						/>
						<span>배포 시 대상자 Web Push 자동 발송</span>
					</label>
				</div>
			</div>

			<!-- 질문 빌더 -->
			<div class="space-y-3">
				<div class="flex items-center justify-between">
					<span class="text-sm font-black text-slate-900"
						>질문 문항 구성 ({form.fields.length}개)</span
					>
					<button
						type="button"
						onclick={addField}
						class="inline-flex items-center gap-1 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-black text-white hover:bg-slate-700"
					>
						<Icon icon="ph:plus-bold" class="text-xs" />
						<span>질문 추가</span>
					</button>
				</div>

				{#each form.fields as field, idx}
					<div class="space-y-3 rounded-2xl border border-slate-300 bg-slate-50/70 p-4">
						<div class="flex flex-wrap items-center justify-between gap-2">
							<span class="text-xs font-black text-indigo-700">문항 #{idx + 1}</span>
							<div class="flex items-center gap-1">
								<button
									type="button"
									onclick={() => moveField(idx, -1)}
									class="rounded px-2 py-1 text-xs font-bold text-slate-500 hover:bg-slate-200"
									>▲</button
								>
								<button
									type="button"
									onclick={() => moveField(idx, 1)}
									class="rounded px-2 py-1 text-xs font-bold text-slate-500 hover:bg-slate-200"
									>▼</button
								>
								<button
									type="button"
									onclick={() => removeField(idx)}
									class="rounded px-2 py-1 text-xs font-bold text-rose-600 hover:bg-rose-100"
									>삭제</button
								>
							</div>
						</div>

						<div class="grid grid-cols-1 gap-3 sm:grid-cols-3">
							<div>
								<label class="mb-1 block text-[11px] font-black text-slate-600">질문 제목 *</label
								>
								<input
									type="text"
									bind:value={field.label}
									class="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold"
								/>
							</div>
							<div>
								<label class="mb-1 block text-[11px] font-black text-slate-600"
									>질문 Key (영문)</label
								>
								<input
									type="text"
									bind:value={field.key}
									class="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs"
								/>
							</div>
							<div>
								<label class="mb-1 block text-[11px] font-black text-slate-600">입력 타입</label>
								<select
									value={field.type}
									onchange={(e) =>
										onFieldTypeChange(idx, e.currentTarget.value as SurveyFieldSchema['type'])}
									class="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold"
								>
									{#each FIELD_TYPE_OPTIONS as opt}
										<option value={opt.value}>{opt.label}</option>
									{/each}
								</select>
							</div>
						</div>

						<div class="flex flex-wrap items-center gap-4 text-xs font-bold text-slate-700">
							<label class="inline-flex items-center gap-1.5">
								<input
									type="checkbox"
									bind:checked={field.required}
									class="rounded text-indigo-600"
								/>
								<span>필수 입력</span>
							</label>
							{#if field.type === 'text' || field.type === 'textarea'}
								<input
									type="text"
									bind:value={field.placeholder}
									placeholder="입력 힌트(placeholder)"
									class="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs"
								/>
							{:else if field.type === 'number'}
								<input
									type="text"
									bind:value={field.unit}
									placeholder="단위 (예: 개)"
									class="w-32 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs"
								/>
							{/if}
						</div>

						{#if ['radio', 'checkbox', 'select'].includes(field.type)}
							<div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
								<div>
									<label class="mb-1 block text-[11px] font-black text-slate-600"
										>선택지 (쉼표 구분)</label
									>
									<input
										type="text"
										value={(field.options || []).join(', ')}
										oninput={(e) => {
											field.options = e.currentTarget.value
												.split(',')
												.map((s) => s.trim())
												.filter(Boolean);
										}}
										class="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
									/>
								</div>
								<div>
									<label class="mb-1 block text-[11px] font-black text-rose-600"
										>이상/교체 판정 값 (쉼표 구분)</label
									>
									<input
										type="text"
										value={(field.issue_values || []).join(', ')}
										oninput={(e) => {
											field.issue_values = e.currentTarget.value
												.split(',')
												.map((s) => s.trim())
												.filter(Boolean);
										}}
										placeholder="예: 교체 필요, 불량"
										class="w-full rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-xs"
									/>
								</div>
							</div>
						{:else if field.type === 'number_group'}
							<div class="space-y-2">
								<div class="flex items-center justify-between">
									<span class="text-[11px] font-black text-slate-600">하위 수량 항목</span>
									<button
										type="button"
										onclick={() => {
											const subIdx = (field.fields?.length || 0) + 1;
											field.fields = [
												...(field.fields || []),
												{
													key: `s${subIdx}`,
													label: `항목${subIdx}`,
													unit: '개',
													min: 0,
													default: 0
												}
											];
										}}
										class="rounded border border-indigo-200 bg-white px-2 py-0.5 text-[11px] font-bold text-indigo-600"
									>
										+ 하위 항목 추가
									</button>
								</div>
								<div class="flex flex-wrap gap-2">
									{#each field.fields || [] as sub, sIdx}
										<div
											class="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs"
										>
											<input
												type="text"
												bind:value={sub.label}
												placeholder="라벨"
												class="w-16 border-b border-slate-200 font-bold"
											/>
											<input
												type="text"
												bind:value={sub.key}
												placeholder="key"
												class="w-16 border-b border-slate-200 font-mono text-[11px]"
											/>
											<input
												type="text"
												bind:value={sub.unit}
												placeholder="단위"
												class="w-10 border-b border-slate-200 text-center"
											/>
											<button
												type="button"
												onclick={() =>
													(field.fields = (field.fields || []).filter((_, j) => j !== sIdx))}
												class="font-bold text-rose-500">×</button
											>
										</div>
									{/each}
								</div>
							</div>
						{/if}
					</div>
				{/each}
			</div>
		</div>

		<div
			class="mt-6 flex flex-wrap items-center justify-end gap-2 border-t border-slate-200 pt-4"
		>
			<button
				type="button"
				onclick={() => {
					templateNameInput = form.title.trim();
					showSaveTemplateBox = true;
				}}
				class="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-4 py-2.5 text-xs font-black text-slate-700 hover:bg-slate-100"
			>
				<Icon icon="solar:bookmark-bold" class="text-sm text-indigo-600" />
				<span>템플릿으로 저장</span>
			</button>
			<button
				type="button"
				onclick={onPreview}
				class="mr-auto inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-4 py-2.5 text-xs font-black text-blue-700 hover:bg-blue-100"
			>
				<Icon icon="solar:eye-bold" class="text-sm" />
				<span>미리보기</span>
			</button>
			<button
				type="button"
				onclick={onClose}
				class="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-black text-slate-700 hover:bg-slate-50"
			>
				취소
			</button>
			<button
				type="button"
				disabled={saving}
				onclick={() => onSave(false)}
				class="rounded-xl border border-indigo-300 bg-indigo-50 px-5 py-2.5 text-xs font-black text-indigo-700 hover:bg-indigo-100 disabled:opacity-50"
			>
				저장만 하기 ({form.status})
			</button>
			<button
				type="button"
				disabled={saving}
				onclick={() => onSave(true)}
				class="rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-black text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50"
			>
				저장 및 즉시 배포(알림 발송)
			</button>
		</div>
	</div>
</div>
