<script lang="ts">
	import type { SurveyTemplate } from '$lib/api/survey';
	import { stripHtml } from '$lib/services/surveyAdminService';

	interface Props {
		templates: SurveyTemplate[];
		onApply: (tpl: SurveyTemplate) => void;
		onDelete: (tpl: SurveyTemplate) => void;
	}

	let { templates, onApply, onDelete }: Props = $props();
</script>

<!-- 탭 2: 템플릿 보관함 반응형 카드 그리드 -->
{#if templates.length === 0}
	<div
		class="rounded-3xl border-2 border-dashed border-slate-200 bg-white py-16 text-center text-xs font-bold text-slate-400"
	>
		저장된 조사 템플릿이 없습니다.
	</div>
{:else}
	<div class="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
		{#each templates as tpl (tpl.id)}
			<div
				class="flex flex-col justify-between rounded-3xl border-2 border-slate-200 bg-white p-5 shadow-sm transition hover:border-blue-400"
			>
				<div>
					<div class="mb-2 flex items-center justify-between gap-2">
						<span
							class="rounded-full px-2.5 py-0.5 text-[10px] font-black {tpl.is_builtin
								? 'bg-indigo-100 text-indigo-700'
								: 'bg-slate-100 text-slate-600'}"
						>
							{tpl.is_builtin ? '기본 제공' : '사용자 저장'}
						</span>
						<span class="text-[11px] font-bold text-slate-400">
							문항 {tpl.form_schema?.length || 0}개 · {tpl.submit_scope === 'VEHICLE'
								? '차량별'
								: '사원별'}
						</span>
					</div>
					<h3 class="text-base font-black text-slate-900">{tpl.name}</h3>
					{#if tpl.description}
						<p class="mt-1.5 line-clamp-2 text-xs text-slate-500">
							{stripHtml(tpl.description)}
						</p>
					{/if}
				</div>
				<div class="mt-4 flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
					<button
						type="button"
						onclick={() => onApply(tpl)}
						class="rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-black text-white hover:bg-blue-700"
					>
						이 템플릿으로 조사 만들기
					</button>
					{#if !tpl.is_builtin}
						<button
							type="button"
							onclick={() => onDelete(tpl)}
							class="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100"
						>
							삭제
						</button>
					{/if}
				</div>
			</div>
		{/each}
	</div>
{/if}
