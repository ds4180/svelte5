<script lang="ts">
	import type { SurveyTemplate } from '$lib/api/survey';
	import { stripHtml } from '$lib/services/surveyAdminService';
	import Icon from '@iconify/svelte';

	interface Props {
		templates: SurveyTemplate[];
		onClose: () => void;
		onApply: (tpl: SurveyTemplate) => void;
		onDelete: (tpl: SurveyTemplate) => void;
	}

	let { templates, onClose, onApply, onDelete }: Props = $props();
</script>

<!-- 템플릿 보관함 / 불러오기 모달 -->
<div
	class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
>
	<div
		class="max-h-[88vh] w-full max-w-3xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl sm:p-8"
	>
		<div class="flex items-center justify-between border-b border-slate-200 pb-4">
			<div>
				<h2 class="text-xl font-black text-slate-900">조사 양식 템플릿 보관함</h2>
				<p class="mt-0.5 text-xs font-medium text-slate-500">
					저장된 양식 템플릿을 불러와 바로 새 조사를 만들거나, 더 이상 쓰지 않는 사용자 템플릿을
					삭제합니다.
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

		<div class="mt-5 grid grid-cols-1 gap-3">
			{#each templates as tpl}
				<div
					class="flex flex-col justify-between gap-3 rounded-2xl border-2 border-slate-200 bg-slate-50/50 p-4 sm:flex-row sm:items-center"
				>
					<div class="space-y-1">
						<div class="flex flex-wrap items-center gap-1.5">
							<span
								class="rounded-full px-2 py-0.5 text-[10px] font-black {tpl.is_builtin
									? 'bg-slate-900 text-white'
									: 'bg-indigo-100 text-indigo-700'}"
							>
								{tpl.is_builtin ? '기본 제공' : '저장됨'}
							</span>
							<span
								class="rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-black text-slate-600"
							>
								{tpl.category} · {tpl.submit_scope === 'VEHICLE' ? '차량별' : '사원별'}
							</span>
							<span class="text-[11px] font-bold text-slate-500"
								>{tpl.form_schema?.length || 0}문항</span
							>
						</div>
						<h3 class="text-sm font-black text-slate-900">{tpl.name}</h3>
						{#if stripHtml(tpl.description)}
							<p class="line-clamp-2 text-xs font-medium text-slate-500">
								{stripHtml(tpl.description)}
							</p>
						{/if}
						<div class="flex flex-wrap gap-1 pt-1">
							{#each tpl.form_schema || [] as f}
								<span
									class="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-bold text-slate-600"
								>
									{f.label}
								</span>
							{/each}
						</div>
					</div>

					<div class="flex shrink-0 items-center gap-2">
						<button
							type="button"
							onclick={() => onApply(tpl)}
							class="rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-black text-white shadow-sm hover:bg-indigo-700"
						>
							이 템플릿으로 생성
						</button>
						{#if !tpl.is_builtin}
							<button
								type="button"
								onclick={() => onDelete(tpl)}
								class="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-black text-rose-700 hover:bg-rose-100"
							>
								삭제
							</button>
						{/if}
					</div>
				</div>
			{:else}
				<div class="py-12 text-center text-xs font-bold text-slate-400">
					등록된 템플릿이 없습니다.
				</div>
			{/each}
		</div>
	</div>
</div>
