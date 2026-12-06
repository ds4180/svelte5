<script lang="ts">
	interface Props {
		usages: any[];
		usageVideoQuery: string;
		usageVehicleNo: string;
		usageStartDate: string;
		usageEndDate: string;
		onSearch: () => void;
	}

	let {
		usages,
		usageVideoQuery = $bindable(),
		usageVehicleNo = $bindable(),
		usageStartDate = $bindable(),
		usageEndDate = $bindable(),
		onSearch
	}: Props = $props();
</script>

<section
	class="space-y-4 rounded-2xl border-2 border-slate-200 bg-white p-3.5 shadow-xs sm:rounded-3xl sm:p-5"
>
	<div class="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-5">
		<div>
			<label for="usage-vq" class="mb-1 block text-xs font-black text-slate-600"
				>비디오번호 / 육안번호(0~999)</label
			>
			<input
				id="usage-vq"
				type="text"
				bind:value={usageVideoQuery}
				placeholder="예: BB-0001 또는 125"
				class="input input-bordered input-sm w-full rounded-xl font-bold"
			/>
		</div>
		<div>
			<label for="usage-vno" class="mb-1 block text-xs font-black text-slate-600">차량번호</label>
			<input
				id="usage-vno"
				type="text"
				bind:value={usageVehicleNo}
				placeholder="예: 1234"
				class="input input-bordered input-sm w-full rounded-xl font-bold"
			/>
		</div>
		<div>
			<label for="usage-sd" class="mb-1 block text-xs font-black text-slate-600">시작일</label>
			<input
				id="usage-sd"
				type="date"
				bind:value={usageStartDate}
				class="input input-bordered input-sm w-full rounded-xl font-bold"
			/>
		</div>
		<div>
			<label for="usage-ed" class="mb-1 block text-xs font-black text-slate-600">종료일</label>
			<input
				id="usage-ed"
				type="date"
				bind:value={usageEndDate}
				class="input input-bordered input-sm w-full rounded-xl font-bold"
			/>
		</div>
		<div class="flex items-end gap-2 sm:col-span-2 md:col-span-1">
			<button
				type="button"
				onclick={onSearch}
				class="btn btn-sm flex-1 rounded-xl border-none bg-slate-900 font-black text-white"
			>
				역조회
			</button>
			<button
				type="button"
				onclick={() => {
					usageVideoQuery = '';
					usageVehicleNo = '';
					usageStartDate = '';
					usageEndDate = '';
					onSearch();
				}}
				class="btn btn-sm btn-outline rounded-xl font-bold"
			>
				초기화
			</button>
		</div>
	</div>

	<!-- 모바일 카드 리스트 (< md) -->
	<div class="space-y-2.5 md:hidden">
		{#if usages.length === 0}
			<div
				class="rounded-2xl border border-dashed border-slate-200 py-10 text-center text-xs font-bold text-slate-400"
			>
				조건에 해당하는 사용이력이 없습니다.
			</div>
		{:else}
			{#each usages as u (u.id)}
				<div class="space-y-1.5 rounded-2xl border border-slate-200 bg-slate-50/50 p-3.5">
					<div class="flex items-center justify-between gap-2">
						<div class="flex min-w-0 items-center gap-2">
							<span
								class="inline-flex h-7 min-w-8 shrink-0 items-center justify-center rounded-lg bg-slate-900 px-1.5 font-mono text-xs font-black text-amber-400"
							>
								{u.display_num}
							</span>
							<span class="truncate font-mono text-xs font-bold text-slate-900">{u.video_no}</span>
							<span class="shrink-0 text-xs font-black text-blue-700">{u.vehicle_no}호</span>
						</div>
						{#if u.is_active}
							<span class="badge badge-xs badge-success shrink-0 font-bold text-white"
								>현재 장착중</span
							>
						{/if}
					</div>
					<div class="font-mono text-[11px] text-slate-600">
						장착: {u.started_at}
						{#if !u.is_active && u.ended_at}
							<br />종료: {u.ended_at}
						{/if}
					</div>
					{#if u.notes}
						<div class="text-[11px] text-slate-500">{u.notes}</div>
					{/if}
				</div>
			{/each}
		{/if}
	</div>

	<div class="hidden overflow-x-auto md:block">
		<table class="w-full text-left text-xs">
			<thead class="border-b border-slate-200 bg-slate-50 font-black text-slate-500">
				<tr>
					<th class="px-3 py-2.5">육안번호</th>
					<th class="px-3 py-2.5">비디오 관리번호</th>
					<th class="px-3 py-2.5">차량번호</th>
					<th class="px-3 py-2.5">장착 일시</th>
					<th class="px-3 py-2.5">탈거/종료 일시</th>
					<th class="px-3 py-2.5">비고</th>
				</tr>
			</thead>
			<tbody class="divide-y divide-slate-100">
				{#if usages.length === 0}
					<tr>
						<td colspan="6" class="py-10 text-center font-bold text-slate-400"
							>조건에 해당하는 사용이력이 없습니다.</td
						>
					</tr>
				{:else}
					{#each usages as u (u.id)}
						<tr class="hover:bg-slate-50">
							<td class="px-3 py-2.5">
								<span
									class="inline-flex h-7 min-w-8 items-center justify-center rounded-lg bg-slate-900 px-1.5 font-mono text-xs font-black text-amber-400"
								>
									{u.display_num}
								</span>
							</td>
							<td class="px-3 py-2.5 font-mono font-bold text-slate-900">{u.video_no}</td>
							<td class="px-3 py-2.5 font-black text-blue-700">{u.vehicle_no}호</td>
							<td class="px-3 py-2.5 font-mono text-slate-700">{u.started_at}</td>
							<td class="px-3 py-2.5 font-mono">
								{#if u.is_active}
									<span class="badge badge-sm badge-success font-bold text-white">현재 장착중</span>
								{:else}
									{u.ended_at}
								{/if}
							</td>
							<td class="px-3 py-2.5 text-slate-500">{u.notes || '-'}</td>
						</tr>
					{/each}
				{/if}
			</tbody>
		</table>
	</div>
</section>
