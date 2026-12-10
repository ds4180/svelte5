<script lang="ts">
	/**
	 * OfficeAttendanceSection.svelte
	 * @description Lv.2+ 공통 하단 사무실 출근·휴무자 현황 섹션
	 */
	import { MOCK_OFFICE_ATTENDANCE } from './landingData';
	import Icon from '@iconify/svelte';

	let showDayoffStaff = $state(false);
</script>

<section class="space-y-4 border-t border-slate-200 pt-6">
	<div class="flex flex-wrap items-center justify-between gap-2">
		<div class="flex items-center gap-2">
			<h2 class="text-base font-black text-slate-900">사무실 출근 직원</h2>
			<span class="badge badge-sm font-bold badge-success text-white">
				{MOCK_OFFICE_ATTENDANCE.working_staff.length}명 출근
			</span>
		</div>
		<span class="text-xs font-medium text-slate-400">임시 목 데이터</span>
	</div>

	<div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
		{#each MOCK_OFFICE_ATTENDANCE.working_staff as staff (staff.id)}
			<div class="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-2xs">
				<div>
					<div class="flex items-center gap-1.5">
						<span class="text-sm font-black text-slate-900">{staff.name}</span>
						<span class="text-xs font-bold text-slate-400">{staff.rank}</span>
					</div>
					<span class="text-xs font-medium text-slate-500">{staff.group}</span>
				</div>
				{#if staff.phone}
					<a
						href={`tel:${staff.phone}`}
						class="inline-flex items-center gap-1 rounded-xl bg-slate-100 px-2.5 py-1.5 font-mono text-xs font-bold text-slate-700 transition hover:bg-blue-50 hover:text-blue-700"
					>
						<Icon icon="solar:phone-bold" class="text-sm" />
						<span>{staff.phone}</span>
					</a>
				{/if}
			</div>
		{/each}
	</div>

	<div class="rounded-2xl border border-slate-200 bg-slate-50">
		<button
			type="button"
			onclick={() => (showDayoffStaff = !showDayoffStaff)}
			class="flex w-full items-center justify-between px-4 py-3 text-left text-xs font-black text-slate-700"
		>
			<span class="flex items-center gap-2">
				<span>오늘 사무실 휴무자</span>
				<span class="badge badge-sm badge-ghost font-bold">
					{MOCK_OFFICE_ATTENDANCE.dayoff_staff.length}명
				</span>
			</span>
			<Icon
				icon="solar:alt-arrow-down-bold"
				class="text-base text-slate-400 transition-transform {showDayoffStaff ? 'rotate-180' : ''}"
			/>
		</button>

		{#if showDayoffStaff}
			<div class="grid grid-cols-1 gap-2 border-t border-slate-200 p-4 sm:grid-cols-2 lg:grid-cols-4">
				{#each MOCK_OFFICE_ATTENDANCE.dayoff_staff as staff (staff.id)}
					<div class="flex items-center justify-between rounded-xl bg-white px-3.5 py-2.5 text-xs">
						<div>
							<span class="font-black text-slate-800">{staff.name}</span>
							<span class="ml-1 text-slate-400">({staff.group})</span>
							<span class="ml-1.5 badge badge-xs badge-warning font-bold">{staff.type}</span>
						</div>
						{#if staff.phone}
							<a
								href={`tel:${staff.phone}`}
								class="font-mono font-bold text-slate-500 hover:text-blue-600"
							>
								{staff.phone}
							</a>
						{/if}
					</div>
				{/each}
			</div>
		{/if}
	</div>
</section>
