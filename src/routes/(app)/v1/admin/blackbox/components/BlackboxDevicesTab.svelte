<script lang="ts">
	import Icon from '@iconify/svelte';

	interface Props {
		devices: any[];
		deviceSearch: string;
		onSearch: () => void;
		onCreate: () => void;
		onEdit: (d: any) => void;
		onRemove: (d: any) => void;
	}

	let {
		devices,
		deviceSearch = $bindable(),
		onSearch,
		onCreate,
		onEdit,
		onRemove
	}: Props = $props();
</script>

<section
	class="space-y-4 rounded-2xl border-2 border-slate-200 bg-white p-3.5 shadow-xs sm:rounded-3xl sm:p-5"
>
	<div class="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
		<div class="flex w-full items-center gap-2 sm:w-auto">
			<input
				type="text"
				bind:value={deviceSearch}
				onkeydown={(e) => e.key === 'Enter' && onSearch()}
				placeholder="차량번호, 제조사, 모델명 검색..."
				class="input input-bordered input-sm flex-1 rounded-xl font-medium sm:w-64 sm:flex-none"
			/>
			<button
				type="button"
				onclick={onSearch}
				class="btn btn-sm btn-outline shrink-0 rounded-xl font-bold">검색</button
			>
		</div>
		<button
			type="button"
			onclick={onCreate}
			class="btn btn-sm w-full rounded-xl border-none bg-blue-600 font-black text-white hover:bg-blue-700 sm:w-auto"
		>
			<Icon icon="solar:add-circle-bold" class="text-base" />
			차량 본체 등록
		</button>
	</div>

	<!-- 모바일 카드 리스트 (< md) -->
	<div class="space-y-2.5 md:hidden">
		{#if devices.length === 0}
			<div
				class="rounded-2xl border border-dashed border-slate-200 py-10 text-center text-xs font-bold text-slate-400"
			>
				등록된 블랙박스 본체가 없습니다.
			</div>
		{:else}
			{#each devices as d (d.id)}
				<div class="space-y-2 rounded-2xl border border-slate-200 bg-slate-50/50 p-3.5">
					<div class="flex items-start justify-between gap-2">
						<div class="min-w-0">
							<div class="text-sm font-black text-slate-900">{d.vehicle_no}호</div>
							<div class="truncate text-xs font-bold text-slate-700">
								{d.manufacturer || '-'} {d.model_name || ''}
							</div>
						</div>
						<span
							class="badge badge-xs shrink-0 font-bold {d.status === 'NORMAL'
								? 'badge-success text-white'
								: 'badge-warning'}">{d.status}</span
						>
					</div>
					<div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-600">
						<span>채널: <strong class="text-slate-800">{d.channels || '-'}</strong></span>
						<span>LED: <strong class="font-mono text-blue-700">{d.led_count}개</strong></span>
						<span class="font-mono text-slate-400">설치: {d.installed_date || '-'}</span>
					</div>
					{#if d.serial_no}
						<div class="font-mono text-[11px] text-slate-400">S/N: {d.serial_no}</div>
					{/if}
					{#if d.notes}
						<div class="text-[11px] text-slate-500">{d.notes}</div>
					{/if}
					<div class="flex items-center justify-end gap-2 border-t border-slate-200/80 pt-2">
						<button
							type="button"
							onclick={() => onEdit(d)}
							class="rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-blue-700"
							>수정</button
						>
						<button
							type="button"
							onclick={() => onRemove(d)}
							class="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-600"
							>삭제</button
						>
					</div>
				</div>
			{/each}
		{/if}
	</div>

	<div class="hidden overflow-x-auto md:block">
		<table class="w-full text-left text-xs">
			<thead class="border-b border-slate-200 bg-slate-50 font-black text-slate-500">
				<tr>
					<th class="px-3 py-2.5">차량번호</th>
					<th class="px-3 py-2.5">제조사 · 모델명</th>
					<th class="px-3 py-2.5">채널</th>
					<th class="px-3 py-2.5">LED 개수</th>
					<th class="px-3 py-2.5">설치일 / 상태</th>
					<th class="px-3 py-2.5">비고</th>
					<th class="px-3 py-2.5 text-right">관리</th>
				</tr>
			</thead>
			<tbody class="divide-y divide-slate-100">
				{#if devices.length === 0}
					<tr>
						<td colspan="7" class="py-10 text-center font-bold text-slate-400"
							>등록된 블랙박스 본체가 없습니다.</td
						>
					</tr>
				{:else}
					{#each devices as d (d.id)}
						<tr class="hover:bg-slate-50">
							<td class="px-3 py-2.5 font-black text-slate-900">{d.vehicle_no}호</td>
							<td class="px-3 py-2.5">
								<div class="font-bold">{d.manufacturer || '-'} {d.model_name || ''}</div>
								{#if d.serial_no}
									<div class="font-mono text-[11px] text-slate-400">S/N: {d.serial_no}</div>
								{/if}
							</td>
							<td class="px-3 py-2.5 font-bold">{d.channels || '-'}</td>
							<td class="px-3 py-2.5 font-mono font-black text-blue-700">{d.led_count}개</td>
							<td class="px-3 py-2.5">
								<span
									class="badge badge-xs font-bold {d.status === 'NORMAL'
										? 'badge-success text-white'
										: 'badge-warning'}">{d.status}</span
								>
								<div class="mt-0.5 font-mono text-[11px] text-slate-400">
									{d.installed_date || '-'}
								</div>
							</td>
							<td class="px-3 py-2.5 text-slate-500">{d.notes || '-'}</td>
							<td class="px-3 py-2.5 text-right">
								<div class="inline-flex gap-3">
									<button
										type="button"
										onclick={() => onEdit(d)}
										class="text-xs font-bold text-blue-600 hover:underline">수정</button
									>
									<button
										type="button"
										onclick={() => onRemove(d)}
										class="text-xs font-bold text-rose-600 hover:underline">삭제</button
									>
								</div>
							</td>
						</tr>
					{/each}
				{/if}
			</tbody>
		</table>
	</div>
</section>
