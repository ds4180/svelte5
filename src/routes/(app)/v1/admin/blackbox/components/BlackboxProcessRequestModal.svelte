<script lang="ts">
	interface Props {
		request: any;
		officeVideos: any[];
		processStatus: 'PREPARING' | 'COMPLETED' | 'REJECTED';
		replacementVideoId: string;
		processAdminNote: string;
		onClose: () => void;
		onSubmit: (e: Event) => void;
	}

	let {
		request,
		officeVideos,
		processStatus = $bindable(),
		replacementVideoId = $bindable(),
		processAdminNote = $bindable(),
		onClose,
		onSubmit
	}: Props = $props();
</script>

<!-- 모달 3: 기사 교체 요청 처리 -->
<div class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
	<form onsubmit={onSubmit} class="w-full max-w-md space-y-4 rounded-3xl bg-white p-6 shadow-2xl">
		<div class="flex items-center justify-between border-b border-slate-200 pb-3">
			<h3 class="text-base font-black text-slate-900">교체 요청 처리 ({request.vehicle_no}호)</h3>
			<button type="button" onclick={onClose} class="btn btn-circle btn-ghost btn-xs">✕</button>
		</div>
		<div>
			<label for="pr-status" class="mb-1 block text-xs font-black text-slate-600">처리 결과</label>
			<select
				id="pr-status"
				bind:value={processStatus}
				class="select select-bordered select-sm w-full rounded-xl font-bold"
			>
				<option value="PREPARING">준비 중 · 사무실 확인 (PREPARING)</option>
				<option value="COMPLETED">교체 완료 (COMPLETED)</option>
				<option value="REJECTED">반려 (REJECTED)</option>
			</select>
		</div>
		{#if processStatus === 'COMPLETED'}
			<div>
				<label for="pr-vid" class="mb-1 block text-xs font-black text-slate-600"
					>투입할 새 비디오 (사무실 보관 목록)</label
				>
				<select
					id="pr-vid"
					bind:value={replacementVideoId}
					class="select select-bordered select-sm w-full rounded-xl font-bold"
				>
					<option value="">-- 비디오 미지정(단순 완료) --</option>
					{#each officeVideos as ov (ov.id)}
						<option value={String(ov.id)}
							>#{ov.display_num} · {ov.video_no} ({ov.spec || '스펙미상'})</option
						>
					{/each}
				</select>
			</div>
		{/if}
		<div>
			<label for="pr-note" class="mb-1 block text-xs font-black text-slate-600">관리자 메모</label>
			<input
				id="pr-note"
				type="text"
				bind:value={processAdminNote}
				placeholder="예: 사무실에서 확인 후 #07로 교체 완료"
				class="input input-bordered input-sm w-full rounded-xl"
			/>
		</div>
		<div class="flex justify-end gap-2">
			<button type="button" onclick={onClose} class="btn btn-sm btn-ghost rounded-xl font-bold"
				>취소</button
			>
			<button
				type="submit"
				class="btn btn-sm rounded-xl border-none bg-blue-600 px-5 font-black text-white"
				>처리 확정</button
			>
		</div>
	</form>
</div>
