<script lang="ts">
	export interface RouteFormData {
		route_name: string;
		route_type: string;
		start_date: string;
		vehicle_count: number;
		start_turn_seq: number;
		is_regular_duty: boolean;
	}

	interface Props {
		open: boolean;
		editingRouteMasterId: number | null;
		routeForm: RouteFormData;
		onClose: () => void;
		onSave: () => void;
	}

	let {
		open,
		editingRouteMasterId,
		routeForm = $bindable<RouteFormData>(),
		onClose,
		onSave
	}: Props = $props();
</script>

<!-- 1단계 노선 정의 생성/수정 모달 -->
{#if open}
	<!-- svelte-ignore a11y_click_events_have_key_events -->
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div
		onclick={onClose}
		class="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
	>
		<div
			onclick={(e) => e.stopPropagation()}
			class="w-full max-w-md space-y-4 rounded-3xl border-2 border-slate-200 bg-white p-6 shadow-2xl"
		>
			<h3 class="text-lg font-black text-slate-900">
				1단계 · 노선 정의 {editingRouteMasterId ? '수정' : '등록'}
			</h3>
			<div class="space-y-3">
				<div>
					<label for="rm-name" class="mb-1 block text-xs font-black text-slate-700">노선명 *</label>
					<input
						id="rm-name"
						type="text"
						bind:value={routeForm.route_name}
						placeholder="예: 121/122"
						class="w-full rounded-xl border-2 border-slate-200 px-3.5 py-2.5 text-xs font-bold"
					/>
				</div>
				<div>
					<label for="rm-type" class="mb-1 block text-xs font-black text-slate-700">노선 유형</label
					>
					<select
						id="rm-type"
						bind:value={routeForm.route_type}
						class="w-full rounded-xl border-2 border-slate-200 px-3.5 py-2.5 text-xs font-bold"
					>
						<option value="REGULAR">정규 노선 (REGULAR)</option>
						<option value="TEMPORARY">임시 노선 (TEMPORARY)</option>
					</select>
				</div>
				{#if !editingRouteMasterId}
					<div class="grid grid-cols-1 gap-3 sm:grid-cols-3">
						<div>
							<label for="rm-start" class="mb-1 block text-xs font-black text-slate-700"
								>초기 적용 시작일</label
							>
							<input
								id="rm-start"
								type="date"
								bind:value={routeForm.start_date}
								class="w-full rounded-xl border-2 border-slate-200 px-3 py-2 text-xs font-bold"
							/>
						</div>
						<div>
							<label for="rm-veh" class="mb-1 block text-xs font-black text-slate-700"
								>초기 로번 수</label
							>
							<input
								id="rm-veh"
								type="number"
								min="1"
								bind:value={routeForm.vehicle_count}
								class="w-full rounded-xl border-2 border-slate-200 px-3 py-2 text-xs font-bold"
							/>
						</div>
						<div>
							<label for="rm-start-turn" class="mb-1 block text-xs font-black text-slate-700"
								>시작 로번 (표 맨 위)</label
							>
							<input
								id="rm-start-turn"
								type="number"
								min="1"
								max={Math.max(1, Number(routeForm.vehicle_count) || 50)}
								bind:value={routeForm.start_turn_seq}
								class="w-full rounded-xl border-2 border-slate-200 px-3 py-2 text-xs font-bold"
							/>
						</div>
					</div>
				{:else}
					<div>
						<label for="rm-start-turn-edit" class="mb-1 block text-xs font-black text-slate-700"
							>시작 로번 (표 제일 위 로번 번호)</label
						>
						<input
							id="rm-start-turn-edit"
							type="number"
							min="1"
							bind:value={routeForm.start_turn_seq}
							class="w-full rounded-xl border-2 border-slate-200 px-3 py-2 text-xs font-bold"
						/>
					</div>
				{/if}
				<label
					class="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-700"
				>
					<input
						type="checkbox"
						bind:checked={routeForm.is_regular_duty}
						class="h-4 w-4 rounded border-slate-300 text-blue-600"
					/>
					<span>당연 근무 노선</span>
				</label>
			</div>
			<div class="flex justify-end gap-2 pt-2">
				<button
					type="button"
					onclick={onClose}
					class="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600"
					>취소</button
				>
				<button
					type="button"
					onclick={onSave}
					class="rounded-xl bg-blue-600 px-5 py-2 text-xs font-black text-white hover:bg-blue-700"
					>저장</button
				>
			</div>
		</div>
	</div>
{/if}
