<script lang="ts">
	import * as api from '$lib/api/blackbox';
	import { toast } from '$lib/runes/toast.svelte';
	import { formatApiError } from '$lib/utils/error';

	interface Props {
		editingDevice: any | null;
		vehicles: Array<{ vehicle_no: string; route: string }>;
		onClose: () => void;
		onSaved: () => Promise<void> | void;
	}

	let { editingDevice, vehicles, onClose, onSaved }: Props = $props();

	function getLocalDateNow(): string {
		const d = new Date();
		const pad = (n: number) => String(n).padStart(2, '0');
		return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
	}

	let deviceForm = $state({
		vehicle_no: editingDevice ? editingDevice.vehicle_no || '' : (vehicles[0]?.vehicle_no ?? ''),
		manufacturer: editingDevice?.manufacturer || '',
		model_name: editingDevice?.model_name || '',
		channels: editingDevice?.channels || '2CH',
		led_count: editingDevice ? Number(editingDevice.led_count ?? 0) : 2,
		serial_no: editingDevice?.serial_no || '',
		installed_date: editingDevice ? editingDevice.installed_date || '' : getLocalDateNow(),
		status: editingDevice?.status || 'NORMAL',
		notes: editingDevice?.notes || ''
	});

	async function saveDevice(e: Event) {
		e.preventDefault();
		try {
			const payload = {
				vehicle_no: deviceForm.vehicle_no.trim(),
				manufacturer: deviceForm.manufacturer.trim() || null,
				model_name: deviceForm.model_name.trim() || null,
				channels: deviceForm.channels.trim() || null,
				led_count: Number(deviceForm.led_count || 0),
				serial_no: deviceForm.serial_no.trim() || null,
				installed_date: deviceForm.installed_date || null,
				status: deviceForm.status,
				notes: deviceForm.notes.trim() || null
			};
			if (editingDevice?.id) {
				await api.adminUpdateBlackboxDevice(editingDevice.id, payload);
				toast.success('본체 정보가 수정되었습니다.');
			} else {
				await api.adminCreateBlackboxDevice(payload);
				toast.success('차량 블랙박스 본체가 등록되었습니다.');
			}
			onClose();
			await onSaved();
		} catch (err) {
			toast.error(formatApiError(err, '본체 저장 실패'));
		}
	}
</script>

<!-- 모달 4: 차량 본체 등록/수정 -->
<div class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
	<form onsubmit={saveDevice} class="w-full max-w-lg space-y-4 rounded-3xl bg-white p-6 shadow-2xl">
		<div class="flex items-center justify-between border-b border-slate-200 pb-3">
			<h3 class="text-base font-black text-slate-900">
				{editingDevice?.id ? '본체 정보 수정' : '차량 블랙박스 본체 등록'}
			</h3>
			<button type="button" onclick={onClose} class="btn btn-circle btn-ghost btn-xs">✕</button>
		</div>
		<div class="grid grid-cols-2 gap-3">
			<div>
				<label for="df-vno" class="mb-1 block text-xs font-black text-slate-600">차량번호</label>
				<input
					id="df-vno"
					type="text"
					required
					bind:value={deviceForm.vehicle_no}
					list="vehicle-pool-list"
					placeholder="예: 1234"
					class="input input-bordered input-sm w-full rounded-xl font-bold"
				/>
				<datalist id="vehicle-pool-list">
					{#each vehicles as v}
						<option value={v.vehicle_no}>{v.vehicle_no} ({v.route})</option>
					{/each}
				</datalist>
			</div>
			<div>
				<label for="df-status" class="mb-1 block text-xs font-black text-slate-600">장비 상태</label
				>
				<select
					id="df-status"
					bind:value={deviceForm.status}
					class="select select-bordered select-sm w-full rounded-xl font-bold"
				>
					<option value="NORMAL">정상 (NORMAL)</option>
					<option value="REPAIR">점검/수리 (REPAIR)</option>
					<option value="REPLACED">교체됨 (REPLACED)</option>
				</select>
			</div>
			<div>
				<label for="df-mfr" class="mb-1 block text-xs font-black text-slate-600">제조사</label>
				<input
					id="df-mfr"
					type="text"
					bind:value={deviceForm.manufacturer}
					placeholder="예: 아이나비 / 파인뷰"
					class="input input-bordered input-sm w-full rounded-xl"
				/>
			</div>
			<div>
				<label for="df-model" class="mb-1 block text-xs font-black text-slate-600">모델명</label>
				<input
					id="df-model"
					type="text"
					bind:value={deviceForm.model_name}
					placeholder="예: QXD8000"
					class="input input-bordered input-sm w-full rounded-xl"
				/>
			</div>
			<div>
				<label for="df-ch" class="mb-1 block text-xs font-black text-slate-600">채널 수</label>
				<input
					id="df-ch"
					type="text"
					bind:value={deviceForm.channels}
					placeholder="예: 2CH / 4CH"
					class="input input-bordered input-sm w-full rounded-xl"
				/>
			</div>
			<div>
				<label for="df-led" class="mb-1 block text-xs font-black text-slate-600"
					>LED 개수 (`led_count`)</label
				>
				<input
					id="df-led"
					type="number"
					min="0"
					max="99"
					required
					bind:value={deviceForm.led_count}
					class="input input-bordered input-sm w-full rounded-xl font-mono font-bold"
				/>
			</div>
			<div>
				<label for="df-sn" class="mb-1 block text-xs font-black text-slate-600">시리얼번호</label>
				<input
					id="df-sn"
					type="text"
					bind:value={deviceForm.serial_no}
					class="input input-bordered input-sm w-full rounded-xl"
				/>
			</div>
			<div>
				<label for="df-idate" class="mb-1 block text-xs font-black text-slate-600">설치일</label>
				<input
					id="df-idate"
					type="date"
					bind:value={deviceForm.installed_date}
					class="input input-bordered input-sm w-full rounded-xl"
				/>
			</div>
		</div>
		<div>
			<label for="df-notes" class="mb-1 block text-xs font-black text-slate-600">비고</label>
			<input
				id="df-notes"
				type="text"
				bind:value={deviceForm.notes}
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
