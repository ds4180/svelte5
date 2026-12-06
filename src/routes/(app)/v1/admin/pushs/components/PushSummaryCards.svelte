<script lang="ts">
	import Icon from '@iconify/svelte';
	import type { PushTaskSummary, QueueFilter } from './types';

	interface Props {
		stats: {
			total: number;
			chrome: number;
			firefox: number;
			appleOther: number;
		};
		queueSummary: PushTaskSummary;
		onSelectDevices: () => void;
		onSelectQueueFilter: (filter: QueueFilter) => void;
	}

	let { stats, queueSummary, onSelectDevices, onSelectQueueFilter }: Props = $props();
</script>

<div
	data-print-section="웹 푸시·큐 관제 통계"
	class="grid grid-cols-2 gap-3.5 md:gap-5 xl:grid-cols-4 print:break-inside-avoid"
>
	<button
		type="button"
		onclick={onSelectDevices}
		class="flex flex-col justify-between rounded-[1.75rem] border-2 border-slate-200 bg-white p-5 text-left shadow-sm transition hover:border-blue-300"
	>
		<div class="flex w-full items-center justify-between gap-2">
			<span class="min-w-0 truncate text-[11px] font-black tracking-wider text-slate-400 uppercase"
				>Active Devices</span
			>
			<div
				class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-100 text-blue-600"
			>
				<Icon icon="solar:devices-bold-duotone" class="text-xl" />
			</div>
		</div>
		<div class="mt-4">
			<div class="text-2xl font-black text-slate-900 sm:text-3xl">
				{stats.total.toLocaleString()}
				<span class="text-xs font-bold text-slate-500">대</span>
			</div>
			<div class="mt-1 truncate text-[11px] font-semibold text-slate-500">
				Chrome {stats.chrome} · Firefox {stats.firefox} · 기타 {stats.appleOther}
			</div>
		</div>
	</button>

	<button
		type="button"
		onclick={() => onSelectQueueFilter('active')}
		class="flex flex-col justify-between rounded-[1.75rem] border-2 border-slate-200 bg-white p-5 text-left shadow-sm transition hover:border-indigo-300"
	>
		<div class="flex w-full items-center justify-between gap-2">
			<span class="min-w-0 truncate text-[11px] font-black tracking-wider text-slate-400 uppercase"
				>Queue Active</span
			>
			<div
				class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-100 text-indigo-600"
			>
				<Icon
					icon="solar:refresh-circle-bold-duotone"
					class="text-xl {queueSummary.pending_count + queueSummary.running_count > 0
						? 'animate-spin'
						: ''}"
				/>
			</div>
		</div>
		<div class="mt-4">
			<div class="text-2xl font-black text-slate-900 sm:text-3xl">
				{(queueSummary.pending_count + queueSummary.running_count).toLocaleString()}
				<span class="text-xs font-bold text-slate-500">건</span>
			</div>
			<div class="mt-1 flex items-center gap-1.5 text-[11px] font-semibold text-emerald-600">
				<span class="h-2 w-2 shrink-0 rounded-full bg-emerald-500"></span>
				대기 {queueSummary.pending_count} · 발송중 {queueSummary.running_count}
			</div>
		</div>
	</button>

	<button
		type="button"
		onclick={() => onSelectQueueFilter('all_sent')}
		class="flex flex-col justify-between rounded-[1.75rem] border-2 border-slate-200 bg-white p-5 text-left shadow-sm transition hover:border-emerald-300"
	>
		<div class="flex w-full items-center justify-between gap-2">
			<span class="min-w-0 truncate text-[11px] font-black tracking-wider text-slate-400 uppercase"
				>24h Delivered</span
			>
			<div
				class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-600"
			>
				<Icon icon="solar:plain-bold" class="text-xl" />
			</div>
		</div>
		<div class="mt-4">
			<div class="text-2xl font-black text-slate-900 sm:text-3xl">
				{queueSummary.sent_24h.toLocaleString()}
				<span class="text-xs font-bold text-slate-500">건</span>
			</div>
			<div class="mt-1 text-[11px] font-semibold text-slate-500">
				전원 성공 작업 {queueSummary.all_sent_count}건
			</div>
		</div>
	</button>

	<button
		type="button"
		onclick={() =>
			onSelectQueueFilter(queueSummary.partial_failed_count > 0 ? 'partial_failed' : 'all_failed')}
		class="flex flex-col justify-between rounded-[1.75rem] border-2 {queueSummary.failed_24h > 0
			? 'border-amber-200 bg-amber-50/40'
			: 'border-slate-200 bg-white'} p-5 text-left shadow-sm transition hover:border-amber-400"
	>
		<div class="flex w-full items-center justify-between gap-2">
			<span class="min-w-0 truncate text-[11px] font-black tracking-wider text-slate-400 uppercase"
				>24h Failed</span
			>
			<div
				class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl {queueSummary.failed_24h >
				0
					? 'bg-amber-100 text-amber-700'
					: 'bg-slate-100 text-slate-500'}"
			>
				<Icon icon="solar:bell-off-bold" class="text-xl" />
			</div>
		</div>
		<div class="mt-4">
			<div
				class="text-2xl font-black {queueSummary.failed_24h > 0
					? 'text-amber-700'
					: 'text-slate-900'} sm:text-3xl"
			>
				{queueSummary.failed_24h.toLocaleString()}
				<span class="text-xs font-bold text-slate-500">건</span>
			</div>
			<div class="mt-1 text-[11px] font-semibold text-slate-500">
				일부실패 {queueSummary.partial_failed_count} · 전원실패 {queueSummary.all_failed_count} · 정리
				{queueSummary.cleaned_24h}
			</div>
		</div>
	</button>
</div>
