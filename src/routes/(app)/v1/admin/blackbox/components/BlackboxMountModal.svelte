<script lang="ts">
	interface Props {
		targetVideo: any;
		vehicles: Array<{ vehicle_no: string; route: string }>;
		mountVehicleNo: string;
		mountDateTime: string;
		mountNotes: string;
		onClose: () => void;
		onSubmit: (e: Event) => void;
	}

	let {
		targetVideo,
		vehicles,
		mountVehicleNo = $bindable(),
		mountDateTime = $bindable(),
		mountNotes = $bindable(),
		onClose,
		onSubmit
	}: Props = $props();
</script>

<!-- 모달 2: 차량 장착/이동 -->
<div class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
	<form onsubmit={onSubmit} class="w-full max-w-md space-y-4 rounded-3xl bg-white p-6 shadow-2xl">
		<div class="flex items-center justify-between border-b border-slate-200 pb-3">
			<h3 class="text-base font-black text-slate-900">
				비디오 장착 · 이동 ({targetVideo.video_no} #{targetVideo.display_num})
			</h3>
			<button type="button" onclick={onClose} class="btn btn-circle btn-ghost btn-xs">✕</button>
		</div>
		<div>
			<label for="mf-vno" class="mb-1 block text-xs font-black text-slate-600">대상 차량번호</label>
			<input
				id="mf-vno"
				type="text"
				required
				bind:value={mountVehicleNo}
				placeholder="예: 1234"
				list="vehicle-pool-list"
				class="input input-bordered input-sm w-full rounded-xl font-bold"
			/>
			<datalist id="vehicle-pool-list">
				{#each vehicles as v}
					<option value={v.vehicle_no}>{v.vehicle_no} ({v.route})</option>
				{/each}
			</datalist>
		</div>
		<div>
			<label for="mf-dt" class="mb-1 block text-xs font-black text-slate-600"
				>장착 일시 (비우면 현재 시각)</label
			>
			<input
				id="mf-dt"
				type="datetime-local"
				bind:value={mountDateTime}
				class="input input-bordered input-sm w-full rounded-xl"
			/>
		</div>
		<div>
			<label for="mf-note" class="mb-1 block text-xs font-black text-slate-600">작업 메모</label>
			<input
				id="mf-note"
				type="text"
				bind:value={mountNotes}
				placeholder="예: 정기 교체 장착"
				class="input input-bordered input-sm w-full rounded-xl"
			/>
		</div>
		<p class="text-[11px] font-medium text-slate-500">
			※ 해당 차량에 기존 장착된 비디오가 있으면 자동으로 사무실 회수 및 사용이력 종료 처리됩니다.
		</p>
		<div class="flex justify-end gap-2">
			<button type="button" onclick={onClose} class="btn btn-sm btn-ghost rounded-xl font-bold"
				>취소</button
			>
			<button
				type="submit"
				class="btn btn-sm rounded-xl border-none bg-blue-600 px-5 font-black text-white"
				>장착 확정</button
			>
		</div>
	</form>
</div>
