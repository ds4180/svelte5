<script lang="ts">
	import Icon from '@iconify/svelte';

	interface SummaryData {
		total_videos: number;
		active_videos: number;
		office_count: number;
		vehicle_count: number;
		disposed_count: number;
		pending_requests: number;
		device_count: number;
	}

	interface Props {
		summary: SummaryData;
	}

	let { summary }: Props = $props();
</script>

<!-- 2. 상단 4대 요약 카드 -->
<div class="grid grid-cols-2 gap-2.5 sm:gap-4 md:gap-5 xl:grid-cols-4">
	<div
		class="flex min-w-0 flex-col justify-between rounded-2xl border-2 border-slate-200 bg-white p-3.5 shadow-sm sm:rounded-[1.75rem] sm:p-5"
	>
		<div class="flex w-full items-center justify-between gap-1.5 sm:gap-2">
			<span
				class="min-w-0 truncate text-[10px] font-black tracking-wider text-slate-400 uppercase sm:text-xs"
				>Total Videos</span
			>
			<div
				class="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 sm:h-9 sm:w-9"
			>
				<Icon icon="mdi:sd" class="text-lg sm:text-xl" />
			</div>
		</div>
		<div class="mt-2.5 sm:mt-4">
			<div class="text-xl font-black text-slate-900 sm:text-3xl">
				{summary.active_videos}<span
					class="ml-1 text-[11px] font-normal text-slate-500 sm:text-xs">개 운용</span
				>
			</div>
			<div class="mt-1 truncate text-[11px] font-semibold text-slate-400 sm:text-xs">
				폐기 {summary.disposed_count}개 포함 총 {summary.total_videos}개
			</div>
		</div>
	</div>

	<div
		class="flex min-w-0 flex-col justify-between rounded-2xl border-2 border-slate-200 bg-white p-3.5 shadow-sm sm:rounded-[1.75rem] sm:p-5"
	>
		<div class="flex w-full items-center justify-between gap-1.5 sm:gap-2">
			<span
				class="min-w-0 truncate text-[10px] font-black tracking-wider text-slate-400 uppercase sm:text-xs"
				>Location Split</span
			>
			<div
				class="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 sm:h-9 sm:w-9"
			>
				<Icon icon="mdi:bus-marker" class="text-lg sm:text-xl" />
			</div>
		</div>
		<div class="mt-2.5 sm:mt-4">
			<div class="text-xl font-black text-slate-900 sm:text-3xl">
				{summary.vehicle_count}<span
					class="ml-0.5 text-[11px] font-normal text-slate-500 sm:ml-1 sm:text-xs">차량</span
				>
				<span class="mx-0.5 text-slate-300 sm:mx-1">/</span>
				{summary.office_count}<span
					class="ml-0.5 text-[11px] font-normal text-slate-500 sm:ml-1 sm:text-xs">사무실</span
				>
			</div>
			<div class="mt-1 truncate text-[11px] font-semibold text-emerald-600 sm:text-xs">
				차량 · 사무실 실시간 추적
			</div>
		</div>
	</div>

	<div
		class="flex min-w-0 flex-col justify-between rounded-2xl border-2 border-slate-200 bg-white p-3.5 shadow-sm sm:rounded-[1.75rem] sm:p-5"
	>
		<div class="flex w-full items-center justify-between gap-1.5 sm:gap-2">
			<span
				class="min-w-0 truncate text-[10px] font-black tracking-wider text-slate-400 uppercase sm:text-xs"
				>Swap Requests</span
			>
			<div
				class="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 sm:h-9 sm:w-9"
			>
				<Icon icon="solar:bell-bing-bold-duotone" class="text-lg sm:text-xl" />
			</div>
		</div>
		<div class="mt-2.5 sm:mt-4">
			<div
				class="text-xl font-black sm:text-3xl {summary.pending_requests > 0
					? 'text-amber-600'
					: 'text-slate-900'}"
			>
				{summary.pending_requests}<span
					class="ml-1 text-[11px] font-normal text-slate-500 sm:text-xs">건 대기</span
				>
			</div>
			<div class="mt-1 truncate text-[11px] font-semibold text-slate-400 sm:text-xs">
				기사 교체 요청
			</div>
		</div>
	</div>

	<div
		class="flex min-w-0 flex-col justify-between rounded-2xl border-2 border-slate-200 bg-white p-3.5 shadow-sm sm:rounded-[1.75rem] sm:p-5"
	>
		<div class="flex w-full items-center justify-between gap-1.5 sm:gap-2">
			<span
				class="min-w-0 truncate text-[10px] font-black tracking-wider text-slate-400 uppercase sm:text-xs"
				>Devices</span
			>
			<div
				class="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 sm:h-9 sm:w-9"
			>
				<Icon icon="mdi:cctv" class="text-lg sm:text-xl" />
			</div>
		</div>
		<div class="mt-2.5 sm:mt-4">
			<div class="text-xl font-black text-slate-900 sm:text-3xl">
				{summary.device_count}<span
					class="ml-1 text-[11px] font-normal text-slate-500 sm:text-xs">대</span
				>
			</div>
			<div class="mt-1 truncate text-[11px] font-semibold text-slate-400 sm:text-xs">
				차량 블랙박스 본체 등록
			</div>
		</div>
	</div>
</div>
