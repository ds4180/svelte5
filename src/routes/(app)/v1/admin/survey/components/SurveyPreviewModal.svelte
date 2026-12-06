<script lang="ts">
	import type { SurveyCampaign } from '$lib/api/survey';
	import SurveyFormEngine from '$lib/components/survey/SurveyFormEngine.svelte';
	import Icon from '@iconify/svelte';

	interface Props {
		campaign: SurveyCampaign;
		onClose: () => void;
	}

	let { campaign, onClose }: Props = $props();
</script>

<!-- 설문 양식 미리보기 모달 -->
<div
	class="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/70 p-4 backdrop-blur-sm"
>
	<div
		class="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl sm:p-8"
	>
		<div class="mb-4 flex items-center justify-between border-b border-slate-200 pb-4">
			<div class="flex items-center gap-2">
				<span class="rounded-full bg-blue-100 px-3 py-1 text-xs font-black text-blue-700">
					미리보기
				</span>
				<h2 class="text-lg font-black text-slate-900">사용자 설문 화면 미리보기</h2>
			</div>
			<button
				type="button"
				onclick={onClose}
				class="rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
				aria-label="미리보기 닫기"
			>
				<Icon icon="ph:x-bold" class="text-lg" />
			</button>
		</div>

		<SurveyFormEngine {campaign} previewMode={true} />
	</div>
</div>
