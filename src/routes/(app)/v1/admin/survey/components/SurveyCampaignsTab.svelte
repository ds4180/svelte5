<script lang="ts">
	import type { SurveyCampaign } from '$lib/api/survey';
	import SurveyStatsReport from '$lib/components/survey/SurveyStatsReport.svelte';
	import Icon from '@iconify/svelte';

	interface Props {
		campaigns: SurveyCampaign[];
		loading: boolean;
		activeReportCampaign: SurveyCampaign | null;
		filterStatus: string;
		filterCategory: string;
		filterYear: string;
		filterKeyword: string;
		onSearch: () => void;
		onCreate: () => void;
		onPreview: (c: SurveyCampaign) => void;
		onPublish: (c: SurveyCampaign) => void;
		onCloseCampaign: (c: SurveyCampaign) => void;
		onEdit: (c: SurveyCampaign, asClone: boolean) => void;
		onSaveAsTemplate: (c: SurveyCampaign) => void;
		onDelete: (c: SurveyCampaign) => void;
	}

	let {
		campaigns,
		loading,
		activeReportCampaign = $bindable(),
		filterStatus = $bindable(),
		filterCategory = $bindable(),
		filterYear = $bindable(),
		filterKeyword = $bindable(),
		onSearch,
		onCreate,
		onPreview,
		onPublish,
		onCloseCampaign,
		onEdit,
		onSaveAsTemplate,
		onDelete
	}: Props = $props();
</script>

{#if activeReportCampaign}
	<div class="rounded-3xl border-2 border-indigo-200 bg-white p-6 shadow-md">
		<SurveyStatsReport
			campaign={activeReportCampaign}
			onClose={() => (activeReportCampaign = null)}
		/>
	</div>
{/if}

<!-- 과거 이력 & 상태 검색 바 -->
<div
	class="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
>
	<select
		bind:value={filterStatus}
		onchange={onSearch}
		class="rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold text-slate-700"
	>
		<option value="">전체 상태</option>
		<option value="OPEN">진행중 (OPEN)</option>
		<option value="DRAFT">작성중 (DRAFT)</option>
		<option value="CLOSED">마감/과거이력 (CLOSED)</option>
	</select>
	<select
		bind:value={filterCategory}
		onchange={onSearch}
		class="rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold text-slate-700"
	>
		<option value="">전체 분류</option>
		<option value="VEHICLE">차량 (VEHICLE)</option>
		<option value="SAFETY">안전 (SAFETY)</option>
		<option value="HR">인사/총무 (HR)</option>
		<option value="GENERAL">일반 (GENERAL)</option>
	</select>
	<input
		type="number"
		bind:value={filterYear}
		placeholder="연도 (예: 2026)"
		class="w-32 rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold text-slate-700"
	/>
	<input
		type="text"
		bind:value={filterKeyword}
		onkeydown={(e) => e.key === 'Enter' && onSearch()}
		placeholder="제목 또는 캠페인 코드 검색..."
		class="min-w-[220px] flex-1 rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold text-slate-700"
	/>
	<button
		type="button"
		onclick={onSearch}
		class="rounded-xl bg-slate-900 px-4 py-2 text-xs font-black text-white hover:bg-slate-700"
	>
		조회
	</button>
</div>

<!-- 캠페인 반응형 카드 그리드 (모바일 1열 / 태블릿 2열 / 데스크탑 3열) -->
{#if loading}
	<div
		class="rounded-3xl border-2 border-slate-200 bg-white py-16 text-center text-xs font-bold text-slate-400"
	>
		조사 캠페인 불러오는 중...
	</div>
{:else if campaigns.length === 0}
	<div class="rounded-3xl border-2 border-dashed border-slate-200 bg-white py-16 text-center">
		<Icon icon="solar:clipboard-list-broken" class="mx-auto mb-3 text-4xl text-slate-300" />
		<p class="text-sm font-bold text-slate-500">등록된 조사 캠페인이 없습니다.</p>
		<button
			type="button"
			onclick={onCreate}
			class="mt-4 rounded-xl bg-blue-600 px-4 py-2 text-xs font-black text-white hover:bg-blue-700"
		>
			첫 조사 만들기
		</button>
	</div>
{:else}
	<div class="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
		{#each campaigns as c (c.id)}
			<div
				class="flex flex-col justify-between rounded-3xl border-2 border-slate-200 bg-white p-5 shadow-sm transition hover:border-blue-400"
			>
				<div>
					<div class="mb-3 flex items-center justify-between gap-2">
						<span
							class="rounded-full px-2.5 py-1 text-[10px] font-black {c.status === 'OPEN'
								? 'bg-emerald-100 text-emerald-700'
								: c.status === 'DRAFT'
									? 'bg-amber-100 text-amber-700'
									: 'bg-slate-200 text-slate-600'}"
						>
							{c.status}
						</span>
						<span
							class="rounded-lg bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-bold text-slate-500"
						>
							{c.category} · {c.submit_scope === 'VEHICLE' ? '차량별' : '사원별'}
						</span>
					</div>

					<h3 class="text-base font-black tracking-tight text-slate-900">{c.title}</h3>
					<p class="mt-1 font-mono text-[11px] font-bold text-slate-400">
						코드: {c.code} · 문항 {c.form_schema?.length || 0}개 · 대상 {c.target_type}
					</p>

					<div class="mt-4 grid grid-cols-2 gap-2 rounded-2xl bg-slate-50 p-3 text-xs">
						<div>
							<div class="text-[10px] font-bold text-slate-400">제출 현황</div>
							<div class="font-black text-indigo-700">
								{c.response_count ?? 0}{c.submit_scope === 'VEHICLE' ? '대' : '건'}
								<span class="font-bold text-slate-400">
									/ {c.target_count ?? 0}{c.submit_scope === 'VEHICLE' ? '대' : '명'}
								</span>
							</div>
						</div>
						<div>
							<div class="text-[10px] font-bold text-slate-400">이상/교체</div>
							{#if (c.issue_count ?? 0) > 0}
								<span
									class="inline-block rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-black text-rose-700"
								>
									{c.issue_count}건
								</span>
							{:else}
								<span class="font-bold text-slate-500">0건</span>
							{/if}
						</div>
					</div>

					<div
						class="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400"
					>
						<span>마감: {c.due_at ? c.due_at.replace('T', ' ').slice(0, 16) : '상시'}</span>
						<span>생성: {c.created_at}</span>
					</div>
				</div>

				<div class="mt-4 flex flex-wrap gap-1.5 border-t border-slate-100 pt-4">
					<button
						type="button"
						onclick={() => onPreview(c)}
						class="rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-[11px] font-black text-blue-700 hover:bg-blue-100"
					>
						미리보기
					</button>
					<button
						type="button"
						onclick={() => (activeReportCampaign = c)}
						class="rounded-lg bg-indigo-600 px-2.5 py-1.5 text-[11px] font-black text-white hover:bg-indigo-700"
					>
						통계·응답
					</button>
					{#if c.status === 'DRAFT'}
						<button
							type="button"
							onclick={() => onPublish(c)}
							class="rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-black text-white hover:bg-emerald-700"
						>
							배포
						</button>
					{:else if c.status === 'OPEN'}
						<button
							type="button"
							onclick={() => onCloseCampaign(c)}
							class="rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-[11px] font-black text-amber-800 hover:bg-amber-100"
						>
							마감
						</button>
					{/if}
					<button
						type="button"
						onclick={() => onEdit(c, false)}
						class="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-50"
					>
						수정
					</button>
					<button
						type="button"
						onclick={() => onEdit(c, true)}
						class="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-50"
					>
						복제
					</button>
					<button
						type="button"
						onclick={() => onSaveAsTemplate(c)}
						class="rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-[11px] font-bold text-indigo-700 hover:bg-indigo-100"
					>
						템플릿 저장
					</button>
					<button
						type="button"
						onclick={() => onDelete(c)}
						class="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] font-bold text-rose-700 hover:bg-rose-100"
					>
						삭제
					</button>
				</div>
			</div>
		{/each}
	</div>
{/if}
