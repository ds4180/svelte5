<script lang="ts">
	import type { CustomFieldDef } from './types';

	interface Props {
		fieldsDef: CustomFieldDef[];
		fieldsJsonMode: boolean;
		fieldsJsonText: string;
		onToggleJsonMode: () => void;
		onAddField: () => void;
		onRemoveField: (idx: number) => void;
	}

	let {
		fieldsDef = $bindable<CustomFieldDef[]>([]),
		fieldsJsonMode,
		fieldsJsonText = $bindable('[]'),
		onToggleJsonMode,
		onAddField,
		onRemoveField
	}: Props = $props();
</script>

<!-- 동적 커스텀 폼 필드 정의 (fields_def) -->
<div class="space-y-3 rounded-2xl border-2 border-slate-200 bg-slate-50/70 p-4 sm:p-5">
	<div class="flex flex-wrap items-center justify-between gap-2">
		<div>
			<h4 class="text-xs font-black text-slate-800">동적 커스텀 필드 (fields_def)</h4>
			<p class="text-[11px] text-slate-500">
				글 작성 폼에 추가 입력 필드(텍스트·숫자·날짜·선택)를 동적으로 구성합니다.
			</p>
		</div>
		<div class="flex items-center gap-2">
			<button
				type="button"
				onclick={onToggleJsonMode}
				class="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-[11px] font-bold text-slate-700 transition hover:bg-slate-100"
			>
				{fieldsJsonMode ? '시각적 편집기로 보기' : 'JSON 직접 편집'}
			</button>
			{#if !fieldsJsonMode}
				<button
					type="button"
					onclick={onAddField}
					class="rounded-xl bg-slate-900 px-3 py-1.5 text-[11px] font-black text-white transition hover:bg-blue-600"
				>
					+ 필드 추가
				</button>
			{/if}
		</div>
	</div>

	{#if fieldsJsonMode}
		<textarea
			bind:value={fieldsJsonText}
			rows="6"
			class="w-full rounded-xl border-2 border-slate-200 bg-white p-3 font-mono text-xs text-slate-800 focus:border-blue-600 focus:outline-none"
			placeholder={`[{"key": "department", "label": "부서", "type": "text", "placeholder": "예: 운수팀"}]`}
		></textarea>
	{:else if !fieldsDef || fieldsDef.length === 0}
		<p
			class="rounded-xl border border-dashed border-slate-300 bg-white/80 py-4 text-center text-xs font-medium text-slate-400"
		>
			추가된 커스텀 필드가 없습니다. (+ 필드 추가 또는 JSON 직접 편집)
		</p>
	{:else}
		<div class="space-y-2.5">
			{#each fieldsDef as field, idx}
				<div
					class="grid grid-cols-1 gap-2 rounded-xl border border-slate-200 bg-white p-3 sm:grid-cols-12 sm:items-center"
				>
					<input
						type="text"
						bind:value={field.key}
						placeholder="키 (영문)"
						class="rounded-lg border border-slate-200 px-2.5 py-1.5 font-mono text-xs font-bold sm:col-span-2"
					/>
					<input
						type="text"
						bind:value={field.label}
						placeholder="라벨명"
						class="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-bold sm:col-span-3"
					/>
					<select
						bind:value={field.type}
						class="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-bold sm:col-span-2"
					>
						<option value="text">텍스트</option>
						<option value="textarea">장문(Textarea)</option>
						<option value="number">숫자</option>
						<option value="date">날짜</option>
						<option value="select">선택(Select)</option>
						<option value="checkbox">체크박스</option>
					</select>
					{#if field.type === 'select'}
						<input
							type="text"
							bind:value={field.options_text}
							placeholder="옵션 (쉼표 구분)"
							class="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs sm:col-span-3"
						/>
					{:else}
						<input
							type="text"
							bind:value={field.placeholder}
							placeholder="안내 문구(placeholder)"
							class="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs sm:col-span-3"
						/>
					{/if}
					<label class="flex cursor-pointer items-center justify-center gap-1 text-[11px] font-bold text-slate-600 sm:col-span-1">
						<input type="checkbox" bind:checked={field.required} class="h-3.5 w-3.5 rounded" />
						<span>필수</span>
					</label>
					<button
						type="button"
						onclick={() => onRemoveField(idx)}
						class="rounded-lg px-2 py-1.5 text-xs font-bold text-rose-500 hover:bg-rose-50 sm:col-span-1"
						title="필드 삭제"
					>
						삭제
					</button>
				</div>
			{/each}
		</div>
	{/if}
</div>
