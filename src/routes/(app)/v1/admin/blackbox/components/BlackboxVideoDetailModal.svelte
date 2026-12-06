<script lang="ts">
	interface Props {
		video: any;
		onClose: () => void;
		onReverseLookup: (v: any) => void;
		onEdit: (v: any) => void;
	}

	let { video, onClose, onReverseLookup, onEdit }: Props = $props();
</script>

<!-- 모달 5: 비디오 상세보기 (제조사, 스펙, 구매일, 폐기일, 시리얼 등) -->
<div class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
	<div class="w-full max-w-md space-y-4 rounded-3xl bg-white p-6 shadow-2xl">
		<div class="flex items-center justify-between border-b border-slate-200 pb-3">
			<div class="flex items-center gap-2.5">
				<span
					class="inline-flex h-9 min-w-10 items-center justify-center rounded-xl bg-slate-900 px-2 font-mono text-base font-black text-amber-400"
				>
					{video.display_num}
				</span>
				<div>
					<h3 class="text-base font-black text-slate-900">{video.video_no} 상세 정보</h3>
					<p class="text-[11px] font-bold text-slate-500">{video.location_label}</p>
				</div>
			</div>
			<button type="button" onclick={onClose} class="btn btn-circle btn-ghost btn-xs">✕</button>
		</div>

		<dl class="grid grid-cols-2 gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs">
			<div>
				<dt class="font-bold text-slate-400">현재 위치</dt>
				<dd class="mt-0.5 font-black text-slate-900">{video.location_label}</dd>
			</div>
			<div>
				<dt class="font-bold text-slate-400">장착 일시</dt>
				<dd class="mt-0.5 font-mono font-bold text-slate-700">{video.mounted_at || '-'}</dd>
			</div>
			<div>
				<dt class="font-bold text-slate-400">제조사</dt>
				<dd class="mt-0.5 font-bold text-slate-800">{video.manufacturer || '-'}</dd>
			</div>
			<div>
				<dt class="font-bold text-slate-400">스펙</dt>
				<dd class="mt-0.5 font-bold text-slate-800">{video.spec || '-'}</dd>
			</div>
			<div>
				<dt class="font-bold text-slate-400">구매일</dt>
				<dd class="mt-0.5 font-mono font-bold text-slate-700">{video.purchase_date || '-'}</dd>
			</div>
			<div>
				<dt class="font-bold text-slate-400">폐기일</dt>
				<dd
					class="mt-0.5 font-mono font-bold {video.disposal_date
						? 'text-rose-600'
						: 'text-slate-700'}"
				>
					{video.disposal_date || '-'}
				</dd>
			</div>
			<div>
				<dt class="font-bold text-slate-400">시리얼번호</dt>
				<dd class="mt-0.5 font-mono text-slate-700">{video.serial_no || '-'}</dd>
			</div>
			<div>
				<dt class="font-bold text-slate-400">등록일시</dt>
				<dd class="mt-0.5 font-mono text-slate-700">{video.created_at || '-'}</dd>
			</div>
			<div class="col-span-2">
				<dt class="font-bold text-slate-400">비고</dt>
				<dd class="mt-0.5 text-slate-700">{video.notes || '-'}</dd>
			</div>
		</dl>

		<div class="flex justify-end gap-2">
			<button
				type="button"
				onclick={() => {
					const v = video;
					onClose();
					onReverseLookup(v);
				}}
				class="btn btn-sm btn-outline rounded-xl font-bold"
			>
				사용이력 보기
			</button>
			<button
				type="button"
				onclick={() => {
					const v = video;
					onClose();
					onEdit(v);
				}}
				class="btn btn-sm rounded-xl border-none bg-blue-600 font-black text-white"
			>
				정보 수정
			</button>
		</div>
	</div>
</div>
