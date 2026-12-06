<script lang="ts">
	import * as api from '$lib/api/blackbox';
	import { toast } from '$lib/runes/toast.svelte';
	import { formatApiError } from '$lib/utils/error';

	interface Props {
		editingVideo: any | null;
		onClose: () => void;
		onSaved: () => Promise<void> | void;
	}

	let { editingVideo, onClose, onSaved }: Props = $props();

	function getLocalDateNow(): string {
		const d = new Date();
		const pad = (n: number) => String(n).padStart(2, '0');
		return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
	}

	function getLocalDateTimeNow(): string {
		const d = new Date();
		const pad = (n: number) => String(n).padStart(2, '0');
		return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
	}

	let videoForm = $state({
		video_no: editingVideo?.video_no || '',
		display_num: editingVideo?.display_num || '',
		manufacturer: editingVideo?.manufacturer || '',
		spec: editingVideo?.spec || '',
		serial_no: editingVideo?.serial_no || '',
		purchase_date: editingVideo ? editingVideo.purchase_date || '' : getLocalDateNow(),
		disposal_date: editingVideo?.disposal_date || '',
		location_type: editingVideo?.location_type || 'OFFICE',
		current_vehicle_no: editingVideo?.current_vehicle_no || '',
		mounted_at: editingVideo ? '' : getLocalDateTimeNow(),
		notes: editingVideo?.notes || ''
	});

	async function saveVideo(e: Event) {
		e.preventDefault();
		try {
			if (editingVideo?.id) {
				await api.adminUpdateBlackboxVideo(editingVideo.id, {
					video_no: videoForm.video_no.trim() || undefined,
					display_num: videoForm.display_num.trim(),
					manufacturer: videoForm.manufacturer.trim() || null,
					spec: videoForm.spec.trim() || null,
					serial_no: videoForm.serial_no.trim() || null,
					purchase_date: videoForm.purchase_date || null,
					disposal_date: videoForm.disposal_date || null,
					notes: videoForm.notes.trim() || null
				});
				toast.success('비디오 정보가 수정되었습니다.');
			} else {
				await api.adminCreateBlackboxVideo({
					video_no: videoForm.video_no.trim() || null,
					display_num: videoForm.display_num.trim(),
					manufacturer: videoForm.manufacturer.trim() || null,
					spec: videoForm.spec.trim() || null,
					serial_no: videoForm.serial_no.trim() || null,
					purchase_date: videoForm.purchase_date || null,
					disposal_date: videoForm.disposal_date || null,
					location_type: videoForm.location_type,
					current_vehicle_no:
						videoForm.location_type === 'VEHICLE' ? videoForm.current_vehicle_no.trim() : null,
					mounted_at:
						videoForm.location_type === 'VEHICLE' && videoForm.mounted_at
							? videoForm.mounted_at
							: null,
					notes: videoForm.notes.trim() || null
				});
				toast.success('신규 비디오가 장부에 등록되었습니다.');
			}
			onClose();
			await onSaved();
		} catch (err) {
			toast.error(formatApiError(err, '비디오 저장에 실패했습니다.'));
		}
	}
</script>

<!-- 모달 1: 비디오 등록/수정 -->
<div class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
	<form onsubmit={saveVideo} class="w-full max-w-lg space-y-4 rounded-3xl bg-white p-6 shadow-2xl">
		<div class="flex items-center justify-between border-b border-slate-200 pb-3">
			<h3 class="text-base font-black text-slate-900">
				{editingVideo?.id ? '비디오 정보 수정' : '신규 비디오 등록'}
			</h3>
			<button type="button" onclick={onClose} class="btn btn-circle btn-ghost btn-xs">✕</button>
		</div>

		<div class="grid grid-cols-2 gap-3">
			<div>
				<label for="vf-disp" class="mb-1 block text-xs font-black text-slate-600"
					>육안번호 (0~999, 중복불가)</label
				>
				<input
					id="vf-disp"
					type="text"
					inputmode="numeric"
					maxlength="3"
					required
					bind:value={videoForm.display_num}
					placeholder="예: 0~999"
					class="input input-bordered input-sm w-full rounded-xl font-mono font-black"
				/>
			</div>
			<div>
				<label for="vf-vno" class="mb-1 block text-xs font-black text-slate-600"
					>관리번호 (비우면 자동부여)</label
				>
				<input
					id="vf-vno"
					type="text"
					bind:value={videoForm.video_no}
					placeholder="예: BB-0001"
					class="input input-bordered input-sm w-full rounded-xl font-mono font-bold"
				/>
			</div>
			<div>
				<label for="vf-mfr" class="mb-1 block text-xs font-black text-slate-600">제조사</label>
				<input
					id="vf-mfr"
					type="text"
					bind:value={videoForm.manufacturer}
					placeholder="예: 삼성전자 / 샌디스크"
					class="input input-bordered input-sm w-full rounded-xl"
				/>
			</div>
			<div>
				<label for="vf-spec" class="mb-1 block text-xs font-black text-slate-600">스펙</label>
				<input
					id="vf-spec"
					type="text"
					bind:value={videoForm.spec}
					placeholder="예: 128GB MLC PRO Endurance"
					class="input input-bordered input-sm w-full rounded-xl"
				/>
			</div>
			<div>
				<label for="vf-pdate" class="mb-1 block text-xs font-black text-slate-600">구매일</label>
				<input
					id="vf-pdate"
					type="date"
					bind:value={videoForm.purchase_date}
					class="input input-bordered input-sm w-full rounded-xl"
				/>
			</div>
			<div>
				<label for="vf-ddate" class="mb-1 block text-xs font-black text-slate-600"
					>폐기일 (운용중이면 공란)</label
				>
				<input
					id="vf-ddate"
					type="date"
					bind:value={videoForm.disposal_date}
					class="input input-bordered input-sm w-full rounded-xl"
				/>
			</div>
		</div>

		{#if !editingVideo?.id}
			<div class="grid grid-cols-2 gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-3">
				<div>
					<label for="vf-loc" class="mb-1 block text-xs font-black text-slate-600">초기 위치</label>
					<select
						id="vf-loc"
						bind:value={videoForm.location_type}
						class="select select-bordered select-sm w-full rounded-xl font-bold"
					>
						<option value="OFFICE">사무실 (OFFICE)</option>
						<option value="VEHICLE">차량 (VEHICLE)</option>
					</select>
				</div>
				{#if videoForm.location_type === 'VEHICLE'}
					<div>
						<label for="vf-cvno" class="mb-1 block text-xs font-black text-slate-600"
							>장착 차량번호</label
						>
						<input
							id="vf-cvno"
							type="text"
							required
							bind:value={videoForm.current_vehicle_no}
							placeholder="예: 1234"
							class="input input-bordered input-sm w-full rounded-xl font-bold"
						/>
					</div>
				{/if}
			</div>
		{/if}

		<div>
			<label for="vf-notes" class="mb-1 block text-xs font-black text-slate-600">비고</label>
			<input
				id="vf-notes"
				type="text"
				bind:value={videoForm.notes}
				class="input input-bordered input-sm w-full rounded-xl"
			/>
		</div>

		<div class="flex justify-end gap-2 pt-2">
			<button type="button" onclick={onClose} class="btn btn-sm btn-ghost rounded-xl font-bold"
				>취소</button
			>
			<button
				type="submit"
				class="btn btn-sm rounded-xl border-none bg-blue-600 px-5 font-black text-white">저장</button
			>
		</div>
	</form>
</div>
