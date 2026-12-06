<script lang="ts">
	import type { SurveySettings } from '$lib/api/survey';
	import { TARGET_CONFLICT_MODE_OPTIONS } from '$lib/services/surveyAdminService';
	import Icon from '@iconify/svelte';

	interface Props {
		surveySettings: SurveySettings;
		savingSettings: boolean;
		onSave: () => void;
	}

	let { surveySettings = $bindable(), savingSettings, onSave }: Props = $props();
</script>

<!-- 탭 3: 설정 (항상 마지막 위치 — 비즈니스 로직 제어) -->
<div
	class="max-w-4xl space-y-6 rounded-3xl border-2 border-slate-200 bg-white p-6 shadow-sm sm:p-8"
>
	<div class="border-b border-slate-200 pb-4">
		<h2 class="text-lg font-black text-slate-900">현장 조사·설문 비즈니스 로직 설정</h2>
		<p class="mt-1 text-xs font-medium text-slate-500">
			코드 수정 없이 새 조사 생성 기본값과 응답 제출·권한 정책을 중앙에서 제어합니다.
		</p>
	</div>

	<div class="grid grid-cols-1 gap-5 sm:grid-cols-2">
		<div>
			<label
				for="setting-default-category"
				class="mb-1.5 block text-xs font-black text-slate-700"
			>
				기본 조사 분류
			</label>
			<select
				id="setting-default-category"
				bind:value={surveySettings.default_category}
				class="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-bold text-slate-800"
			>
				<option value="GENERAL">일반 (GENERAL)</option>
				<option value="VEHICLE">차량 (VEHICLE)</option>
				<option value="SAFETY">안전 (SAFETY)</option>
				<option value="HR">인사/총무 (HR)</option>
			</select>
		</div>

		<div>
			<label for="setting-default-scope" class="mb-1.5 block text-xs font-black text-slate-700">
				기본 제출 단위
			</label>
			<select
				id="setting-default-scope"
				bind:value={surveySettings.default_submit_scope}
				class="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-bold text-slate-800"
			>
				<option value="USER">사원별 1건 (USER)</option>
				<option value="VEHICLE">차량별 1건 (VEHICLE)</option>
			</select>
		</div>

		<div>
			<label for="setting-max-photos" class="mb-1.5 block text-xs font-black text-slate-700">
				사진 첨부 문항 기본 최대 장수 (1~10)
			</label>
			<input
				id="setting-max-photos"
				type="number"
				min="1"
				max="10"
				bind:value={surveySettings.default_max_photos}
				class="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-xs font-bold text-slate-800"
			/>
		</div>

		<div>
			<label for="setting-conflict-mode" class="mb-1.5 block text-xs font-black text-slate-700">
				비사원 대상(차량 등) 중복 작성 정책
			</label>
			<select
				id="setting-conflict-mode"
				bind:value={surveySettings.target_conflict_mode}
				class="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-bold text-slate-800"
			>
				{#each TARGET_CONFLICT_MODE_OPTIONS as opt (opt.value)}
					<option value={opt.value}>{opt.label}</option>
				{/each}
			</select>
			<p class="mt-1 text-[11px] font-medium text-slate-500">
				{TARGET_CONFLICT_MODE_OPTIONS.find(
					(o) => o.value === surveySettings.target_conflict_mode
				)?.description || ''}
			</p>
		</div>
	</div>

	<div class="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
		<label class="flex cursor-pointer items-start gap-3">
			<input
				type="checkbox"
				bind:checked={surveySettings.default_allow_edit}
				class="checkbox mt-0.5 checkbox-sm checkbox-primary"
			/>
			<div>
				<span class="block text-xs font-black text-slate-800">마감 전 응답 수정 기본 허용</span>
				<span class="block text-[11px] text-slate-500">
					새 조사 작성 시 제출한 응답을 마감 전까지 수정할 수 있도록 기본 체크합니다.
				</span>
			</div>
		</label>

		<label class="flex cursor-pointer items-start gap-3">
			<input
				type="checkbox"
				bind:checked={surveySettings.default_push_on_open}
				class="checkbox mt-0.5 checkbox-sm checkbox-primary"
			/>
			<div>
				<span class="block text-xs font-black text-slate-800"
					>조사 배포 시 웹 푸시 알림 기본 발송</span
				>
				<span class="block text-[11px] text-slate-500">
					새 조사 생성/배포 시 대상자에게 푸시 알림을 보내도록 기본 체크합니다.
				</span>
			</div>
		</label>

		<label class="flex cursor-pointer items-start gap-3">
			<input
				type="checkbox"
				bind:checked={surveySettings.allow_untargeted_admin_submit}
				class="checkbox mt-0.5 checkbox-sm checkbox-primary"
			/>
			<div>
				<span class="block text-xs font-black text-slate-800"
					>관리자(Rank 4+) 비대상 조사 테스트·대리 제출 허용</span
				>
				<span class="block text-[11px] text-slate-500">
					해제 시 관리자라도 지정된 대상자 목록에 포함되지 않으면 응답을 제출할 수 없습니다.
				</span>
			</div>
		</label>
	</div>

	<div class="flex justify-end border-t border-slate-100 pt-4">
		<button
			type="button"
			disabled={savingSettings}
			onclick={onSave}
			class="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-2.5 text-xs font-black text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-50"
		>
			<Icon icon="solar:diskette-bold" class="text-base" />
			<span>{savingSettings ? '저장 중...' : '설정 저장'}</span>
		</button>
	</div>
</div>
