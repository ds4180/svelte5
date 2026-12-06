<script lang="ts">
	import Icon from '@iconify/svelte';

	interface Props {
		uniqueRoutes: any[];
		selectedRouteName: string;
		segmentRows: any[];
		savingSegments: boolean;
		onSave: () => void;
	}

	let {
		uniqueRoutes,
		selectedRouteName = $bindable(''),
		segmentRows = $bindable<any[]>([]),
		savingSegments,
		onSave
	}: Props = $props();

	const totalSegmentMinutes = $derived(
		segmentRows.reduce((acc, s) => acc + Math.max(0, Number(s.duration_min) || 0), 0)
	);

	function addSegmentRow() {
		const nextSeq = segmentRows.length + 1;
		const prevEnd = segmentRows[segmentRows.length - 1]?.end_stop || '';
		segmentRows = [
			...segmentRows,
			{
				seq: nextSeq,
				segment_name: prevEnd ? `${prevEnd} → ` : `구간 ${nextSeq}`,
				start_stop: prevEnd,
				end_stop: '',
				duration_min: 10,
				distance_km: '',
				memo: ''
			}
		];
	}

	function moveSegmentRow(idx: number, delta: number) {
		const next = [...segmentRows];
		const target = idx + delta;
		if (target < 0 || target >= next.length) return;
		[next[idx], next[target]] = [next[target], next[idx]];
		segmentRows = next.map((s, i) => ({ ...s, seq: i + 1 }));
	}

	function removeSegmentRow(idx: number) {
		segmentRows = segmentRows.filter((_, i) => i !== idx).map((s, i) => ({ ...s, seq: i + 1 }));
	}
</script>

<!-- [탭 3] 구간 시간 입력 -->
<div class="space-y-4">
	<div
		class="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4"
	>
		<div class="flex flex-wrap items-center gap-3">
			<label for="seg-route-select" class="text-xs font-black text-slate-700">대상 노선:</label>
			<select
				id="seg-route-select"
				bind:value={selectedRouteName}
				class="rounded-xl border-2 border-slate-200 bg-white px-3.5 py-2 text-xs font-black text-slate-900"
			>
				{#each uniqueRoutes as r}
					<option value={r.route_name}>{r.route_name}</option>
				{/each}
			</select>
			<span
				class="rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-black text-amber-800"
			>
				총 소요시간: {totalSegmentMinutes}분 ({Math.floor(totalSegmentMinutes / 60)}시간 {totalSegmentMinutes %
					60}분)
			</span>
		</div>
		<div class="flex items-center gap-2">
			<button
				type="button"
				onclick={addSegmentRow}
				class="inline-flex items-center gap-1.5 rounded-xl border-2 border-slate-300 bg-white px-4 py-2 text-xs font-black text-slate-700 hover:bg-slate-50"
			>
				<Icon icon="ph:plus-bold" />
				<span>구간 추가</span>
			</button>
			<button
				type="button"
				disabled={savingSegments}
				onclick={onSave}
				class="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-5 py-2 text-xs font-black text-white shadow-sm hover:bg-amber-700 disabled:opacity-50"
			>
				<Icon icon="ph:floppy-disk-bold" />
				<span>{savingSegments ? '저장 중...' : '구간 시간 저장'}</span>
			</button>
		</div>
	</div>

	<div class="overflow-x-auto rounded-2xl border-2 border-slate-200 bg-white">
		{#if segmentRows.length === 0}
			<div class="py-12 text-center text-xs font-bold text-slate-400">
				등록된 구간이 없습니다. `구간 추가` 버튼을 눌러 노선의 구간별 소요시간을 입력하세요.
			</div>
		{:else}
			<table class="w-full text-left text-xs">
				<thead class="border-b border-slate-200 bg-slate-50 text-[11px] font-black text-slate-500">
					<tr>
						<th class="px-4 py-3">순번</th>
						<th class="px-4 py-3">구간명</th>
						<th class="px-4 py-3">출발 정류장</th>
						<th class="px-4 py-3">도착 정류장</th>
						<th class="px-4 py-3">소요시간 (분)</th>
						<th class="px-4 py-3">거리 (km)</th>
						<th class="px-4 py-3">비고</th>
						<th class="px-4 py-3 text-right">관리</th>
					</tr>
				</thead>
				<tbody class="divide-y divide-slate-100">
					{#each segmentRows as seg, idx}
						<tr>
							<td class="px-4 py-2.5 font-black text-slate-800">{idx + 1}</td>
							<td class="px-4 py-2.5">
								<input
									type="text"
									bind:value={seg.segment_name}
									placeholder="예: 터미널 → 연동"
									class="w-40 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-bold"
								/>
							</td>
							<td class="px-4 py-2.5">
								<input
									type="text"
									bind:value={seg.start_stop}
									placeholder="출발지"
									class="w-28 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
								/>
							</td>
							<td class="px-4 py-2.5">
								<input
									type="text"
									bind:value={seg.end_stop}
									placeholder="도착지"
									class="w-28 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
								/>
							</td>
							<td class="px-4 py-2.5">
								<input
									type="number"
									min="0"
									bind:value={seg.duration_min}
									class="w-20 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-black text-amber-700"
								/>
							</td>
							<td class="px-4 py-2.5">
								<input
									type="text"
									bind:value={seg.distance_km}
									placeholder="예: 4.5"
									class="w-20 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
								/>
							</td>
							<td class="px-4 py-2.5">
								<input
									type="text"
									bind:value={seg.memo}
									placeholder="메모"
									class="w-32 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
								/>
							</td>
							<td class="space-x-1 px-4 py-2.5 text-right">
								<button
									type="button"
									disabled={idx === 0}
									onclick={() => moveSegmentRow(idx, -1)}
									class="rounded border border-slate-200 px-1.5 py-1 text-[10px] font-black disabled:opacity-30"
									>▲</button
								>
								<button
									type="button"
									disabled={idx === segmentRows.length - 1}
									onclick={() => moveSegmentRow(idx, 1)}
									class="rounded border border-slate-200 px-1.5 py-1 text-[10px] font-black disabled:opacity-30"
									>▼</button
								>
								<button
									type="button"
									onclick={() => removeSegmentRow(idx)}
									class="px-2 py-1 font-bold text-rose-500 hover:underline">삭제</button
								>
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		{/if}
	</div>
</div>
