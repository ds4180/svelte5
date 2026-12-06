<script lang="ts">
	interface Props {
		requests: any[];
		requestStatusFilter: string;
		onFilterChange: () => void;
		onMarkPreparing: (r: any) => void;
		onOpenProcess: (r: any) => void;
	}

	let {
		requests,
		requestStatusFilter = $bindable(),
		onFilterChange,
		onMarkPreparing,
		onOpenProcess
	}: Props = $props();

	const REASON_LABELS: Record<string, string> = {
		CHECK: '영상 확인 요청',
		ACCIDENT: '사고 영상 확인',
		COMPLAINT: '민원·운행 확인',
		MALFUNCTION: '녹화/본체 이상',
		ROUTINE: '정기 교체',
		ETC: '기타'
	};
</script>

<section
	class="space-y-4 rounded-2xl border-2 border-slate-200 bg-white p-3.5 shadow-xs sm:rounded-3xl sm:p-5"
>
	<div class="flex flex-wrap items-center justify-between gap-2">
		<select
			bind:value={requestStatusFilter}
			onchange={onFilterChange}
			class="select select-bordered select-sm rounded-xl font-bold"
		>
			<option value="">전체 상태</option>
			<option value="PENDING">대기 중 (PENDING)</option>
			<option value="PREPARING">준비 중 (PREPARING)</option>
			<option value="COMPLETED">교체 완료 (COMPLETED)</option>
			<option value="REJECTED">반려 (REJECTED)</option>
		</select>
		<span class="text-xs font-bold text-slate-400">총 {requests.length}건</span>
	</div>

	<!-- 모바일 카드 리스트 (< md) -->
	<div class="space-y-2.5 md:hidden">
		{#if requests.length === 0}
			<div
				class="rounded-2xl border border-dashed border-slate-200 py-10 text-center text-xs font-bold text-slate-400"
			>
				교체 요청 내역이 없습니다.
			</div>
		{:else}
			{#each requests as r (r.id)}
				<div class="space-y-2 rounded-2xl border border-slate-200 bg-slate-50/50 p-3.5">
					<div class="flex items-start justify-between gap-2">
						<div>
							<div class="text-sm font-black text-slate-900">
								{r.vehicle_no}호 · {r.requester_name}
							</div>
							<div class="font-mono text-[11px] text-slate-400">{r.created_at}</div>
						</div>
						<span
							class="badge badge-sm shrink-0 font-black {r.status === 'COMPLETED'
								? 'badge-success text-white'
								: r.status === 'REJECTED'
									? 'badge-error text-white'
									: r.status === 'PREPARING'
										? 'badge-info text-white'
										: 'badge-warning'}"
						>
							{r.status === 'COMPLETED'
								? '교체완료'
								: r.status === 'REJECTED'
									? '반려'
									: r.status === 'PREPARING'
										? '준비중'
										: '대기'}
						</span>
					</div>

					<div class="space-y-1 text-xs">
						<div class="font-mono text-slate-600">
							장착 비디오: <span class="font-bold text-slate-900"
								>{r.current_video_no
									? `${r.current_video_no} (#${r.current_display_num})`
									: '-'}</span
							>
						</div>
						<div class="font-bold text-slate-800">
							{REASON_LABELS[r.reason_type] || r.reason_type}
							{#if r.incident_date}
								<span class="ml-1 font-mono text-[11px] text-blue-600">({r.incident_date})</span>
							{/if}
						</div>
						{#if r.reason_detail}
							<div class="text-[11px] text-slate-500">{r.reason_detail}</div>
						{/if}
						{#if r.replacement_video_no}
							<div class="font-bold text-emerald-700">
								투입: {r.replacement_video_no} (#{r.replacement_display_num})
							</div>
						{/if}
						{#if r.admin_note}
							<div class="text-[11px] text-slate-500">{r.admin_note}</div>
						{/if}
						{#if r.processed_by}
							<div class="text-[11px] text-slate-400">{r.processed_by} · {r.processed_at}</div>
						{/if}
					</div>

					{#if r.status === 'PENDING' || r.status === 'PREPARING'}
						<div class="flex items-center justify-end gap-2 border-t border-slate-200/80 pt-2">
							{#if r.status === 'PENDING'}
								<button
									type="button"
									onclick={() => onMarkPreparing(r)}
									class="btn btn-xs rounded-lg border border-sky-200 bg-sky-50 font-black text-sky-700 hover:bg-sky-100"
								>
									준비중
								</button>
							{/if}
							<button
								type="button"
								onclick={() => onOpenProcess(r)}
								class="btn btn-xs rounded-lg border-none bg-blue-600 font-black text-white hover:bg-blue-700"
							>
								교체 처리
							</button>
						</div>
					{/if}
				</div>
			{/each}
		{/if}
	</div>

	<div class="hidden overflow-x-auto md:block">
		<table class="w-full text-left text-xs">
			<thead class="border-b border-slate-200 bg-slate-50 font-black text-slate-500">
				<tr>
					<th class="px-3 py-2.5">상태</th>
					<th class="px-3 py-2.5">요청 기사 · 차량</th>
					<th class="px-3 py-2.5">장착 비디오</th>
					<th class="px-3 py-2.5">사유 / 확인일시</th>
					<th class="px-3 py-2.5">교체 처리 결과</th>
					<th class="px-3 py-2.5 text-right">처리</th>
				</tr>
			</thead>
			<tbody class="divide-y divide-slate-100">
				{#if requests.length === 0}
					<tr>
						<td colspan="6" class="py-10 text-center font-bold text-slate-400"
							>교체 요청 내역이 없습니다.</td
						>
					</tr>
				{:else}
					{#each requests as r (r.id)}
						<tr class="hover:bg-slate-50">
							<td class="px-3 py-2.5">
								<span
									class="badge badge-sm font-black {r.status === 'COMPLETED'
										? 'badge-success text-white'
										: r.status === 'REJECTED'
											? 'badge-error text-white'
											: r.status === 'PREPARING'
												? 'badge-info text-white'
												: 'badge-warning'}"
								>
									{r.status === 'COMPLETED'
										? '교체완료'
										: r.status === 'REJECTED'
											? '반려'
											: r.status === 'PREPARING'
												? '준비중'
												: '대기'}
								</span>
							</td>
							<td class="px-3 py-2.5">
								<div class="font-black text-slate-900">
									{r.vehicle_no}호 · {r.requester_name}
								</div>
								<div class="text-[11px] text-slate-400">{r.created_at}</div>
							</td>
							<td class="px-3 py-2.5 font-mono">
								{r.current_video_no ? `${r.current_video_no} (#${r.current_display_num})` : '-'}
							</td>
							<td class="px-3 py-2.5">
								<div class="font-bold text-slate-800">
									{REASON_LABELS[r.reason_type] || r.reason_type}
									{#if r.incident_date}
										<span class="ml-1 font-mono text-[11px] text-blue-600"
											>(확인일시: {r.incident_date})</span
										>
									{/if}
								</div>
								<div class="text-[11px] text-slate-500">{r.reason_detail || '-'}</div>
							</td>
							<td class="px-3 py-2.5">
								{#if r.replacement_video_no}
									<div class="font-bold text-emerald-700">
										투입: {r.replacement_video_no} (#{r.replacement_display_num})
									</div>
								{/if}
								{#if r.admin_note}
									<div class="text-[11px] text-slate-500">{r.admin_note}</div>
								{/if}
								{#if r.processed_by}
									<div class="text-[11px] text-slate-400">
										{r.processed_by} · {r.processed_at}
									</div>
								{/if}
							</td>
							<td class="px-3 py-2.5 text-right">
								{#if r.status === 'PENDING' || r.status === 'PREPARING'}
									<div class="inline-flex items-center justify-end gap-1.5">
										{#if r.status === 'PENDING'}
											<button
												type="button"
												onclick={() => onMarkPreparing(r)}
												class="btn btn-xs rounded-lg border border-sky-200 bg-sky-50 font-black text-sky-700 hover:bg-sky-100"
											>
												준비중
											</button>
										{/if}
										<button
											type="button"
											onclick={() => onOpenProcess(r)}
											class="btn btn-xs rounded-lg border-none bg-blue-600 font-black text-white hover:bg-blue-700"
										>
											교체 처리
										</button>
									</div>
								{:else}
									<span class="text-[11px] text-slate-400">완료</span>
								{/if}
							</td>
						</tr>
					{/each}
				{/if}
			</tbody>
		</table>
	</div>
</section>
