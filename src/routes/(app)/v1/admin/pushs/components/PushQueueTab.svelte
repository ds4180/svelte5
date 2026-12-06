<script lang="ts">
	import Icon from '@iconify/svelte';
	import type { PushTaskItem, PushTaskSummary, QueueFilter } from './types';

	interface Props {
		pushTasks: PushTaskItem[];
		queueSummary: PushTaskSummary;
		queueFilter: QueueFilter;
		queueLoading: boolean;
		expandedTaskId: number | null;
		resendingKey: string | null;
		onSelectFilter: (next: QueueFilter) => void;
		onRefreshQueue: () => void;
		onResendTask: (task: PushTaskItem, scope: 'failed_only' | 'all') => void;
	}

	let {
		pushTasks,
		queueSummary,
		queueFilter,
		queueLoading,
		expandedTaskId = $bindable<number | null>(null),
		resendingKey,
		onSelectFilter,
		onRefreshQueue,
		onResendTask
	}: Props = $props();

	function getDeliveryBadge(ds: string): { label: string; cls: string } {
		switch (ds) {
			case 'PENDING':
				return { label: '대기 중', cls: 'border-slate-300 bg-slate-100 text-slate-700' };
			case 'RUNNING':
				return { label: '발송 중', cls: 'border-blue-200 bg-blue-50 text-blue-700' };
			case 'ALL_SENT':
				return { label: '전원 성공', cls: 'border-emerald-200 bg-emerald-50 text-emerald-700' };
			case 'PARTIAL_FAILED':
				return { label: '일부 실패', cls: 'border-amber-300 bg-amber-50 text-amber-800' };
			case 'ALL_FAILED':
				return { label: '전원 실패', cls: 'border-rose-300 bg-rose-50 text-rose-700' };
			case 'NO_TARGETS':
				return { label: '대상 없음', cls: 'border-slate-200 bg-slate-50 text-slate-500' };
			case 'CANCELLED':
				return { label: '취소됨', cls: 'border-slate-200 bg-slate-100 text-slate-500' };
			default:
				return { label: ds, cls: 'border-slate-200 bg-slate-50 text-slate-600' };
		}
	}

	function getModeLabel(task: PushTaskItem): string {
		if (task.is_test) return '단건 테스트';
		if (task.retry_scope === 'failed_only') return '실패 재발송';
		if (task.retry_scope === 'all') return '전체 재발송';
		switch (task.mode) {
			case 'all':
				return '전체 발송';
			case 'subscriptions':
				return '지정 기기';
			case 'user':
				return '개인 알림';
			case 'users':
				return '다중 사원';
			case 'rank':
				return '등급 대상';
			case 'groups':
				return '그룹 대상';
			case 'app_users':
				return '앱 권한자';
			case 'board_readers':
				return '게시판 독자';
			default:
				return task.mode;
		}
	}

	function formatDateTime(iso: string | null): string {
		if (!iso) return '-';
		const d = new Date(iso);
		if (Number.isNaN(d.getTime())) return iso;
		const pad = (n: number) => String(n).padStart(2, '0');
		return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
	}
</script>

<!-- 발송 큐 필터 툴바 -->
<div class="rounded-2xl border-2 border-slate-200 bg-white p-4 shadow-sm print:hidden">
	<div class="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
		<div class="flex flex-wrap items-center gap-2">
			{#each [
				{ key: 'all', label: '전체', count: queueSummary.total },
				{ key: 'active', label: '대기·진행', count: queueSummary.pending_count + queueSummary.running_count },
				{ key: 'all_sent', label: '전원 성공', count: queueSummary.all_sent_count },
				{ key: 'partial_failed', label: '일부 실패', count: queueSummary.partial_failed_count },
				{ key: 'all_failed', label: '전원 실패', count: queueSummary.all_failed_count }
			] as f (f.key)}
				<button
					type="button"
					onclick={() => onSelectFilter(f.key as QueueFilter)}
					class="inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-black transition {queueFilter ===
					f.key
						? 'border-slate-900 bg-slate-900 text-white'
						: 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'}"
				>
					<span>{f.label}</span>
					<span
						class="rounded-full px-1.5 py-0.5 text-[10px] {queueFilter === f.key
							? 'bg-white/20 text-white'
							: 'bg-slate-200/80 text-slate-700'}"
					>
						{f.count}
					</span>
				</button>
			{/each}
		</div>

		<div class="flex items-center gap-2">
			<button
				type="button"
				onclick={onRefreshQueue}
				disabled={queueLoading}
				class="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
			>
				<Icon icon="solar:restart-bold" class="text-sm {queueLoading ? 'animate-spin' : ''}" />
				<span>큐 갱신</span>
			</button>
			<a
				href="/v1/admin/tasks"
				class="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 transition hover:bg-slate-100"
			>
				<span>전체 시스템 작업 관제 →</span>
			</a>
		</div>
	</div>
</div>

<!-- 발송 큐 목록 -->
<div class="overflow-hidden rounded-2xl border-2 border-slate-200 bg-white shadow-sm">
	{#if queueLoading && pushTasks.length === 0}
		<div class="flex flex-col items-center justify-center py-20 text-slate-400">
			<Icon icon="solar:refresh-circle-bold-duotone" class="h-10 w-10 animate-spin text-blue-600" />
			<span class="mt-3 text-xs font-bold">WEB_PUSH 작업 큐 이력을 불러오는 중입니다...</span>
		</div>
	{:else if pushTasks.length === 0}
		<div class="py-20 text-center text-slate-400">
			<Icon icon="solar:bell-off-bold" class="mx-auto h-12 w-12 text-slate-300" />
			<p class="mt-2 text-sm font-bold">조건에 해당하는 푸시 발송 작업 이력이 없습니다.</p>
		</div>
	{:else}
		<div class="divide-y divide-slate-200">
			{#each pushTasks as task (task.id)}
				{@const badge = getDeliveryBadge(task.delivery_status)}
				{@const isExpanded = expandedTaskId === task.id}
				<div class="p-4 transition hover:bg-slate-50/60 sm:p-5">
					<div class="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
						<!-- 좌측: 작업 번호 + 상태 + 내용 -->
						<div class="min-w-0 flex-1 space-y-1.5">
							<div class="flex flex-wrap items-center gap-2">
								<span class="font-mono text-xs font-black text-slate-500">#{task.id}</span>
								<span
									class="inline-flex items-center rounded-lg border px-2 py-0.5 text-[11px] font-black {badge.cls}"
								>
									{badge.label}
								</span>
								<span
									class="inline-flex items-center rounded-lg border border-slate-200 bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-700"
								>
									{getModeLabel(task)}
								</span>
								{#if task.retry_of_task_id}
									<span
										class="inline-flex items-center rounded-lg border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[11px] font-bold text-indigo-700"
									>
										원본 #{task.retry_of_task_id} 재발송
									</span>
								{/if}
								<span class="text-[11px] font-medium text-slate-400">
									P{task.priority} · {formatDateTime(task.created_at)}
								</span>
							</div>

							<div class="text-sm font-black text-slate-900">
								{task.title}
							</div>
							<p class="line-clamp-2 text-xs font-medium text-slate-600">
								{task.body || '(본문 없음)'}
							</p>
						</div>

						<!-- 중앙: 실행 결과 집계 -->
						<div class="flex flex-wrap items-center gap-2 lg:shrink-0">
							<div
								class="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-black"
							>
								<span class="text-emerald-700">성공 {task.result.sent}</span>
								<span class="text-slate-300">/</span>
								<span class={task.result.failed > 0 ? 'text-rose-600' : 'text-slate-500'}>
									실패 {task.result.failed}
								</span>
								{#if task.result.cleaned > 0}
									<span class="text-slate-300">/</span>
									<span class="text-amber-700">정리 {task.result.cleaned}</span>
								{/if}
							</div>

							<!-- 우측: 통합 액션 버튼 -->
							<div class="flex flex-wrap items-center gap-1.5">
								{#if task.result.retryable_failed_count > 0}
									<button
										type="button"
										disabled={resendingKey !== null}
										onclick={() => onResendTask(task, 'failed_only')}
										class="inline-flex items-center gap-1 rounded-xl border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-black text-amber-800 transition hover:bg-amber-600 hover:text-white active:scale-95 disabled:opacity-40"
										title="성공한 기기는 제외하고 실패한 기기에만 재발송합니다"
									>
										<Icon icon="solar:restart-bold" class="text-sm" />
										<span>
											{resendingKey === `${task.id}:failed_only`
												? '등록 중...'
												: `실패 ${task.result.retryable_failed_count}대 재발송`}
										</span>
									</button>
								{/if}

								<button
									type="button"
									disabled={resendingKey !== null}
									onclick={() => onResendTask(task, 'all')}
									class="inline-flex items-center gap-1 rounded-xl border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-black text-blue-700 transition hover:bg-blue-600 hover:text-white active:scale-95 disabled:opacity-40"
									title="동일한 내용으로 전체 대상에 재발송합니다"
								>
									<Icon icon="solar:plain-bold" class="text-sm" />
									<span>{resendingKey === `${task.id}:all` ? '등록 중...' : '전체 재발송'}</span>
								</button>

								<button
									type="button"
									onclick={() => (expandedTaskId = isExpanded ? null : task.id)}
									class="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 transition hover:bg-slate-100"
								>
									<span>{isExpanded ? '닫기' : '상세'}</span>
								</button>
							</div>
						</div>
					</div>

					<!-- 확장 상세 패널: 실패 사유·기기별 원인·워커 메타 -->
					{#if isExpanded}
						<div
							class="mt-4 space-y-3 rounded-2xl border border-slate-200 bg-slate-50/90 p-4 text-xs"
						>
							<div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
								<div>
									<div class="text-[10px] font-bold text-slate-400">워커 / 태스크 상태</div>
									<div class="mt-0.5 font-mono font-bold text-slate-700">
										{task.worker_id || '-'} ({task.status})
									</div>
								</div>
								<div>
									<div class="text-[10px] font-bold text-slate-400">클릭 이동 URL</div>
									<div class="mt-0.5 truncate font-mono font-bold text-slate-700">{task.url}</div>
								</div>
								<div>
									<div class="text-[10px] font-bold text-slate-400">착수 시각</div>
									<div class="mt-0.5 font-mono font-bold text-slate-700">
										{formatDateTime(task.started_at)}
									</div>
								</div>
								<div>
									<div class="text-[10px] font-bold text-slate-400">완료 시각</div>
									<div class="mt-0.5 font-mono font-bold text-slate-700">
										{formatDateTime(task.completed_at)}
									</div>
								</div>
							</div>

							{#if task.error_message}
								<div
									class="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 font-mono text-[11px] font-bold text-rose-700"
								>
									태스크 오류: {task.error_message}
								</div>
							{/if}

							{#if Object.keys(task.result.status_summary || {}).length > 0}
								<div class="flex flex-wrap items-center gap-1.5">
									<span class="text-[11px] font-black text-slate-500">실패 코드 집계:</span>
									{#each Object.entries(task.result.status_summary) as [code, cnt] (code)}
										<span
											class="rounded-lg border border-rose-200 bg-rose-50 px-2 py-0.5 font-mono text-[11px] font-bold text-rose-700"
										>
											HTTP {code}: {cnt}건
										</span>
									{/each}
								</div>
							{/if}

							{#if task.result.failed_details.length > 0}
								<div class="overflow-x-auto rounded-xl border border-slate-200 bg-white">
									<table class="w-full text-left text-[11px]">
										<thead class="border-b border-slate-200 bg-slate-100/80 font-black text-slate-500">
											<tr>
												<th class="px-3 py-2">사원</th>
												<th class="px-3 py-2">구독 ID</th>
												<th class="px-3 py-2">상태 코드</th>
												<th class="px-3 py-2">처리 상태</th>
												<th class="px-3 py-2">실패 사유</th>
											</tr>
										</thead>
										<tbody class="divide-y divide-slate-100">
											{#each task.result.failed_details as fd, idx (`${task.id}-${fd.sub_id ?? idx}`)}
												<tr>
													<td class="px-3 py-2 font-bold text-slate-800">{fd.user_label}</td>
													<td class="px-3 py-2 font-mono text-slate-500">#{fd.sub_id ?? '-'}</td>
													<td class="px-3 py-2 font-mono font-bold text-rose-600">
														{fd.status_code ?? 'ERR'}
													</td>
													<td class="px-3 py-2">
														{#if fd.cleaned}
															<span
																class="rounded bg-amber-100 px-1.5 py-0.5 font-bold text-amber-800"
																>만료 자동정리</span
															>
														{:else if fd.still_registered}
															<span class="rounded bg-blue-50 px-1.5 py-0.5 font-bold text-blue-700"
																>재발송 가능</span
															>
														{:else}
															<span
																class="rounded bg-slate-100 px-1.5 py-0.5 font-bold text-slate-500"
																>구독 삭제됨</span
															>
														{/if}
													</td>
													<td
														class="max-w-md truncate px-3 py-2 font-mono text-slate-600"
														title={fd.error}
													>
														{fd.error || '-'}
													</td>
												</tr>
											{/each}
										</tbody>
									</table>
								</div>
							{:else if task.result.failed > 0}
								<div
									class="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-medium text-amber-800"
								>
									이전 버전에서 실행된 기록이라 개별 실패 기기 상세(`failed_details`)가 저장되어
									있지 않습니다. 이후 발송되는 작업부터 기기별 실패 코드와 사유가 자동으로
									기록됩니다.
								</div>
							{/if}
						</div>
					{/if}
				</div>
			{/each}
		</div>
	{/if}
</div>
