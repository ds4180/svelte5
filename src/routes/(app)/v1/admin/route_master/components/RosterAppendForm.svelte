<script lang="ts">
	export interface AppendRosterFormData {
		route_type: string;
		start_date: string;
		end_date: string;
		vehicle_count: number;
		start_turn_seq: number;
		version: string;
		is_regular_duty: boolean;
	}

	interface Props {
		selectedRouteName: string;
		appendForm: AppendRosterFormData;
		appendTimetables: any[];
		appending: boolean;
		onCancel: () => void;
		onSubmit: () => void;
	}

	let {
		selectedRouteName,
		appendForm = $bindable<AppendRosterFormData>(),
		appendTimetables = $bindable<any[]>([]),
		appending,
		onCancel,
		onSubmit
	}: Props = $props();

	function format24hTime(val: string): string {
		const digits = String(val || '')
			.replace(/\D/g, '')
			.slice(0, 4);
		if (digits.length <= 2) return digits;
		return `${digits.slice(0, 2)}:${digits.slice(2)}`;
	}
</script>

<div class="space-y-4 rounded-3xl border-2 border-emerald-300 bg-white p-6 shadow-md">
	<div class="flex items-center justify-between border-b border-slate-100 pb-3">
		<div>
			<h3 class="text-base font-black text-slate-900">
				[{selectedRouteName}] 새 로번 버전 추가 (Append-Only)
			</h3>
			<p class="text-[11px] text-slate-500">
				기존 과거·미래 버전은 삭제되지 않으며, 겹치는 직전 버전의 종료일이 시작일 전날로 자동
				마감됩니다.
			</p>
		</div>
		<button
			type="button"
			onclick={onCancel}
			class="text-xs font-bold text-slate-400 hover:text-slate-700"
		>
			닫기
		</button>
	</div>

	<div class="grid grid-cols-1 gap-4 sm:grid-cols-3 lg:grid-cols-6">
		<div>
			<label for="app-start-date" class="mb-1 block text-[11px] font-black text-slate-700"
				>적용 시작일 *</label
			>
			<input
				id="app-start-date"
				type="date"
				bind:value={appendForm.start_date}
				class="w-full rounded-xl border-2 border-slate-200 px-3 py-2 text-xs font-bold"
			/>
		</div>
		<div>
			<label for="app-end-date" class="mb-1 block text-[11px] font-black text-slate-700"
				>적용 종료일 (선택)</label
			>
			<input
				id="app-end-date"
				type="date"
				bind:value={appendForm.end_date}
				class="w-full rounded-xl border-2 border-slate-200 px-3 py-2 text-xs font-bold"
			/>
		</div>
		<div>
			<label for="app-vehicle-count" class="mb-1 block text-[11px] font-black text-slate-700"
				>배차 로번 수</label
			>
			<input
				id="app-vehicle-count"
				type="number"
				min="1"
				max="50"
				bind:value={appendForm.vehicle_count}
				class="w-full rounded-xl border-2 border-slate-200 px-3 py-2 text-xs font-bold"
			/>
		</div>
		<div>
			<label for="app-start-turn" class="mb-1 block text-[11px] font-black text-slate-700"
				>시작 로번 (표 맨 위)</label
			>
			<input
				id="app-start-turn"
				type="number"
				min="1"
				max={Math.max(1, Number(appendForm.vehicle_count) || 50)}
				bind:value={appendForm.start_turn_seq}
				class="w-full rounded-xl border-2 border-slate-200 px-3 py-2 text-xs font-bold"
			/>
		</div>
		<div>
			<label for="app-version" class="mb-1 block text-[11px] font-black text-slate-700"
				>버전명 (비우면 자동)</label
			>
			<input
				id="app-version"
				type="text"
				bind:value={appendForm.version}
				placeholder="예: v2, 2026-하계"
				class="w-full rounded-xl border-2 border-slate-200 px-3 py-2 text-xs font-bold"
			/>
		</div>
		<div class="flex items-end pb-2">
			<label class="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-700">
				<input
					type="checkbox"
					bind:checked={appendForm.is_regular_duty}
					class="h-4 w-4 rounded border-slate-300 text-emerald-600"
				/>
				<span>당연 근무</span>
			</label>
		</div>
	</div>

	<div class="overflow-x-auto rounded-2xl border border-slate-200">
		<table class="w-full text-left text-xs">
			<thead class="border-b border-slate-200 bg-slate-50 text-[11px] font-black text-slate-500">
				<tr>
					<th class="px-3 py-2.5">로번</th>
					<th class="px-3 py-2.5">시작(24H)</th>
					<th class="px-3 py-2.5">종료(24H)</th>
					<th class="px-3 py-2.5">기점</th>
					<th class="px-3 py-2.5">종점</th>
					<th class="px-3 py-2.5">출고/입고 차고지</th>
					<th class="px-3 py-2.5 text-center">당연 근무</th>
				</tr>
			</thead>
			<tbody class="divide-y divide-slate-100">
				{#each appendTimetables as row, idx}
					<tr>
						<td class="px-3 py-2 font-black text-slate-800">{idx + 1}로번</td>
						<td class="px-3 py-2">
							<input
								type="text"
								value={row.start_time}
								oninput={(e) => (row.start_time = format24hTime(e.currentTarget.value))}
								class="w-20 rounded-lg border border-slate-200 px-2 py-1 font-mono text-xs font-bold"
							/>
						</td>
						<td class="px-3 py-2">
							<input
								type="text"
								value={row.end_time}
								oninput={(e) => (row.end_time = format24hTime(e.currentTarget.value))}
								class="w-20 rounded-lg border border-slate-200 px-2 py-1 font-mono text-xs font-bold"
							/>
						</td>
						<td class="px-3 py-2">
							<input
								type="text"
								bind:value={row.start_location}
								class="w-28 rounded-lg border border-slate-200 px-2 py-1 text-xs"
							/>
						</td>
						<td class="px-3 py-2">
							<input
								type="text"
								bind:value={row.end_location}
								class="w-28 rounded-lg border border-slate-200 px-2 py-1 text-xs"
							/>
						</td>
						<td class="flex gap-1 px-3 py-2">
							<input
								type="text"
								bind:value={row.start_garage}
								placeholder="출고"
								class="w-16 rounded-lg border border-slate-200 px-2 py-1 text-xs"
							/>
							<input
								type="text"
								bind:value={row.end_garage}
								placeholder="입고"
								class="w-16 rounded-lg border border-slate-200 px-2 py-1 text-xs"
							/>
						</td>
						<td class="px-3 py-2 text-center">
							<input
								type="checkbox"
								bind:checked={row.is_regular_duty}
								class="h-4 w-4 rounded border-slate-300 text-emerald-600"
								aria-label={`${idx + 1}로번 당연 근무`}
							/>
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>

	<div class="flex justify-end gap-2">
		<button
			type="button"
			onclick={onCancel}
			class="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600"
		>
			취소
		</button>
		<button
			type="button"
			disabled={appending}
			onclick={onSubmit}
			class="rounded-xl bg-emerald-600 px-5 py-2 text-xs font-black text-white hover:bg-emerald-700 disabled:opacity-50"
		>
			{appending ? '저장 중...' : 'Append-Only 로번 등록'}
		</button>
	</div>
</div>
